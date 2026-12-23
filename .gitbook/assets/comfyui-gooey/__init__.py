"""Minimal ComfyUI nodes that call the Gooey.AI API for images and video.

Key: GOOEY_API_KEY env var, else ~/.config/opencode/gooey.key.
"""

import io
import json
import os
import shutil
import subprocess
import time
import urllib.request

import numpy as np
import torch
from PIL import Image

import folder_paths
from comfy_api.input_impl import VideoFromFile

API = "https://api.gooey.ai"
KEY_FILE = os.path.expanduser("~/.config/opencode/gooey.key")

IMAGE_MODELS = ["nano_banana_3", "nano_banana_pro", "seedream_v5_pro_text_to_image", "flux_3",
                "z_image_turbo", "gpt_image_2"]
VIDEO_MODELS = ["ltx-2.3-text-to-video-fast", "ltx-2.3-text-to-video", "wan-3.0-text-to-video",
                "minimax-h3-text-to-video", "kling-video-v3-turbo-standard-text-to-video",
                "seedance-2-5-text-to-video", "veo-3", "sora2-text-2-video"]
I2V_MODELS = ["ltx-2.3-image-to-video-fast", "ltx-2.3-image-to-video", "wan-3.0-image-to-video",
              "minimax-h3-image-to-video", "kling-video-v3-turbo-pro-image-to-video",
              "seedance-2-5-image-to-video", "veo3.1-fast-image-to-video", "sora-2-image-to-video"]
EDIT_MODELS = ["nano_banana_3_edit", "nano_banana_pro_edit", "seedream_v5_pro_edit",
               "flux_3_edit", "gpt_image_2_edit"]


def _key():
    key = os.environ.get("GOOEY_API_KEY")
    if not key and os.path.exists(KEY_FILE):
        with open(KEY_FILE) as f:
            key = f.read().strip()
    if not key:
        raise RuntimeError("Set GOOEY_API_KEY or create ~/.config/opencode/gooey.key")
    return key


def _request(url, payload=None, timeout=60):
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode() if payload is not None else None,
        headers={"Authorization": f"Bearer {_key()}", "Content-Type": "application/json"},
        method="POST" if payload is not None else "GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Gooey HTTP {e.code}: {e.read()[:1000].decode(errors='replace')}")


def run_gooey(recipe, payload, timeout_s=900):
    submitted = _request(f"{API}/v3/{recipe}/async", payload)
    status_url = submitted["status_url"]
    print(f"[gooey] {recipe} run: {submitted.get('web_url')}")
    deadline = time.time() + timeout_s
    while time.time() < deadline:
        result = _request(status_url)
        if result.get("status") == "completed":
            return result["output"]
        if result.get("status") == "failed":
            raise RuntimeError(f"Gooey run failed: {json.dumps(result.get('detail'))[:1000]}")
        time.sleep(3)
    raise RuntimeError(f"Timed out waiting for Gooey; run continues at {submitted.get('web_url')}")


def _download(url):
    with urllib.request.urlopen(url, timeout=300) as r:
        return r.read()


def _image_gen(model, inputs):
    """Run /v3/image-gen (inputs go straight to the model's fal schema) and return an IMAGE batch."""
    output = run_gooey("image-gen", {"selected_model": model, "inputs": inputs})
    urls = output["output_images"].get(model) or next(iter(output["output_images"].values()), [])
    if not urls:
        raise RuntimeError(f"Gooey returned no images: {json.dumps(output)[:500]}")
    images = [Image.open(io.BytesIO(_download(u))).convert("RGB") for u in urls]
    size = images[0].size  # IMAGE batches must share one size
    arrays = [np.asarray(i.resize(size)).astype(np.float32) / 255.0 for i in images]
    return torch.from_numpy(np.stack(arrays))


class GooeyTextToImage:
    CATEGORY = "Gooey.AI"
    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "generate"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "prompt": ("STRING", {"multiline": True, "default": "a cozy reading nook, warm light"}),
            "model": (IMAGE_MODELS,),
            "num_images": ("INT", {"default": 1, "min": 1, "max": 4}),
            "seed": ("INT", {"default": 42, "min": 0, "max": 2**31 - 1}),
            "extra_inputs_json": ("STRING", {"default": "{}", "tooltip": "Extra fal inputs, e.g. {\"aspect_ratio\": \"16:9\"}"}),
        }}

    def generate(self, prompt, model, num_images, seed, extra_inputs_json):
        inputs = {"prompt": prompt, "num_images": num_images, "seed": seed, **json.loads(extra_inputs_json or "{}")}
        return (_image_gen(model, inputs),)


class GooeyTextToVideo:
    CATEGORY = "Gooey.AI"
    RETURN_TYPES = ("VIDEO",)
    FUNCTION = "generate"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "prompt": ("STRING", {"multiline": True, "default": "slow dolly shot through a misty forest at dawn"}),
            "model": (VIDEO_MODELS,),
            "extra_inputs_json": ("STRING", {"default": "{}", "tooltip": "Extra model inputs, e.g. {\"duration\": 5}"}),
        }}

    def generate(self, prompt, model, extra_inputs_json):
        inputs = {"prompt": prompt, **json.loads(extra_inputs_json or "{}")}
        return (_run_video(model, inputs),)


def _run_video(model, inputs):
    output = run_gooey("video", {"selected_models": [model], "inputs": inputs})
    url = output["output_videos"].get(model) or next(iter(output["output_videos"].values()), None)
    if not url:
        raise RuntimeError(f"Gooey returned no video: {json.dumps(output)[:500]}")
    path = os.path.join(folder_paths.get_temp_directory(), f"gooey_{int(time.time() * 1000)}.mp4")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(_download(url))
    return VideoFromFile(path)


def _upload_png(image):
    """Upload the first frame of an IMAGE tensor to Gooey storage and return its public URL."""
    # shortcut: uses the web app's /__/file-upload/ endpoint (not in the public API docs); switch if Gooey documents one
    buf = io.BytesIO()
    Image.fromarray((image[0].cpu().numpy() * 255).clip(0, 255).astype(np.uint8)).save(buf, "PNG")
    boundary = f"gooey{int(time.time() * 1000)}"
    body = (f"--{boundary}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"webcam.png\"\r\n"
            f"Content-Type: image/png\r\n\r\n").encode() + buf.getvalue() + f"\r\n--{boundary}--\r\n".encode()
    req = urllib.request.Request("https://gooey.ai/__/file-upload/", data=body, method="POST", headers={
        "Authorization": f"Bearer {_key()}", "Content-Type": f"multipart/form-data; boundary={boundary}",
        # Cloudflare on gooey.ai blocks Python-urllib's default UA (error 1010)
        "User-Agent": "comfyui-gooey/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.loads(r.read())["url"]
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Gooey upload HTTP {e.code}: {e.read()[:500].decode(errors='replace')}")


class GooeyImageToVideo:
    CATEGORY = "Gooey.AI"
    RETURN_TYPES = ("VIDEO",)
    FUNCTION = "generate"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "image": ("IMAGE",),
            "prompt": ("STRING", {"multiline": True, "default": "the person smiles and waves at the camera, gentle handheld motion"}),
            "model": (I2V_MODELS,),
            "image_field": ("STRING", {"default": "image_url", "tooltip": "Input key the model expects for the start image"}),
            "extra_inputs_json": ("STRING", {"default": "{}", "tooltip": "Extra model inputs, e.g. {\"duration\": 5}"}),
        }}

    def generate(self, image, prompt, model, image_field, extra_inputs_json):
        url = _upload_png(image)
        print(f"[gooey] uploaded start image: {url}")
        inputs = {"prompt": prompt, image_field: url, **json.loads(extra_inputs_json or "{}")}
        return (_run_video(model, inputs),)


class GooeyImageEdit:
    CATEGORY = "Gooey.AI"
    RETURN_TYPES = ("IMAGE",)
    FUNCTION = "generate"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "image": ("IMAGE",),
            "prompt": ("STRING", {"multiline": True, "default": "Side profile of the subject"}),
            "model": (EDIT_MODELS,),
            "seed": ("INT", {"default": 42, "min": 0, "max": 2**31 - 1}),
            "extra_inputs_json": ("STRING", {"default": "{}", "tooltip": "Extra fal inputs, e.g. {\"aspect_ratio\": \"16:9\"}"}),
        }}

    def generate(self, image, prompt, model, seed, extra_inputs_json):
        inputs = {"prompt": prompt, "image_urls": [_upload_png(image)], "num_images": 1, "seed": seed,
                  **json.loads(extra_inputs_json or "{}")}
        return (_image_gen(model, inputs)[:1],)


class StackVideos:
    """Stack up to 5 clips vertically with ffmpeg, so full-res frames never sit in RAM."""
    CATEGORY = "Gooey.AI"
    RETURN_TYPES = ("VIDEO",)
    FUNCTION = "stack"

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {
            "video1": ("VIDEO",),
            "width": ("INT", {"default": 1080, "min": 64, "max": 4096, "step": 2}),
            "row_height": ("INT", {"default": 384, "min": 64, "max": 4096, "step": 2}),
            "fps": ("INT", {"default": 24, "min": 1, "max": 60}),
        }, "optional": {f"video{i}": ("VIDEO",) for i in range(2, 6)}}

    def stack(self, video1, width, row_height, fps, **more):
        videos = [video1] + [more[k] for k in sorted(more) if more[k] is not None]
        tmp = folder_paths.get_temp_directory()
        os.makedirs(tmp, exist_ok=True)
        args, filters = [], []
        for i, v in enumerate(videos):
            src = os.path.join(tmp, f"stack_in_{int(time.time() * 1000)}_{i}.mp4")
            v.save_to(src)
            args += ["-i", src]
            filters.append(f"[{i}:v]fps={fps},scale={width}:{row_height}:force_original_aspect_ratio=increase,"
                           f"crop={width}:{row_height},setsar=1[v{i}]")
        labels = "".join(f"[v{i}]" for i in range(len(videos)))
        filters.append(f"{labels}vstack=inputs={len(videos)}:shortest=1[out]" if len(videos) > 1 else "[v0]null[out]")
        out = os.path.join(tmp, f"stack_{int(time.time() * 1000)}.mp4")
        subprocess.run([shutil.which("ffmpeg") or "ffmpeg", "-y", *args, "-filter_complex", ";".join(filters),
                        "-map", "[out]", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", out],
                       check=True, capture_output=True)
        return (VideoFromFile(out),)


NODE_CLASS_MAPPINGS = {"GooeyTextToImage": GooeyTextToImage, "GooeyTextToVideo": GooeyTextToVideo,
                       "GooeyImageToVideo": GooeyImageToVideo, "GooeyImageEdit": GooeyImageEdit,
                       "StackVideos": StackVideos}
NODE_DISPLAY_NAME_MAPPINGS = {"GooeyTextToImage": "Gooey Text to Image", "GooeyTextToVideo": "Gooey Text to Video",
                              "GooeyImageToVideo": "Gooey Image to Video", "GooeyImageEdit": "Gooey Image Edit",
                              "StackVideos": "Stack Videos (ffmpeg)"}
