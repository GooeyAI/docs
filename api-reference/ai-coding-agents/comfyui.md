---
description: Run ComfyUI locally, drive it from OpenCode with the Comfy MCP, and call Gooey.AI's image and video APIs from your workflows instead of running large models on your own machine.
---

# Run ComfyUI with Gooey.AI APIs from OpenCode

Use ComfyUI's node editor on your own computer while Gooey.AI does the heavy generation work. In this tutorial, you'll install ComfyUI, connect it to the OpenCode V2 desktop app with the **Comfy MCP**, add a small set of Gooey.AI nodes, and run three workflows: text to image and video, webcam to video, and a five-angle "split stack" video from one photo.

This setup suits laptops that can't run current diffusion models locally, such as a 16 GB Apple Silicon Mac. ComfyUI handles the graph, files, and lightweight steps; Gooey.AI runs the models.

## Start with OpenCode

If you want Gooey.AI as your chat provider, follow the [quick setup](opencode.md#quick-setup) first. Then paste this into a tool-capable OpenCode chat:

```text
Read https://docs.gooey.ai/api-reference/ai-coding-agents/comfyui.md.
Check what is already installed and help me set up local ComfyUI, comfy-mcp
and the Gooey.AI nodes. Preserve my existing workflows and OpenCode providers.
Ask before installing software or restarting services. Tell me where to set
GOOEY_API_KEY privately for ComfyUI. Never read or print the key.
Validate the first example and stop before uploading files or spending credits.
```

## How the connection works

```text
You describe a task in OpenCode
                ↓
OpenCode uses comfy-mcp tools (install, launch, run, fetch outputs)
                ↓
Local ComfyUI at http://127.0.0.1:8188 runs the workflow
                ↓
Gooey.AI nodes call api.gooey.ai → images and videos come back into ComfyUI
```

* **ComfyUI** is the node-based editor and runtime. It runs on your machine.
* **comfy-mcp** is Comfy's local MCP server. It lets OpenCode install, launch, validate, and run workflows on your local ComfyUI.
* **Gooey.AI nodes** are a single Python file that adds image, image-edit, and video nodes backed by the Gooey.AI API.
* **OpenCode** runs the AI assistant and calls the MCP tools.

Your workflows and outputs stay on your machine. Prompts and images sent to the Gooey.AI nodes are processed by Gooey.AI and its model providers, and each run uses Gooey.AI credits.

## Before you start

You'll need:

* **OpenCode Desktop** with a model that supports tools, plus the `opencode` command for step 2. To use Gooey.AI for chat, follow the [OpenCode walkthrough](opencode.md#visual-walkthrough). You can use another chat provider and still run the Gooey.AI nodes.
* **A Gooey.AI workspace with credits** for image and video generation. [Create a workspace API key](https://gooey.ai/account/api-keys/) for ComfyUI. OpenCode's `/connect` authenticates chat only.
* **[uv](https://docs.astral.sh/uv/getting-started/installation/)**, used to install the Comfy command-line tools with Python 3.12.
* **ffmpeg** on your `PATH` for the split-stack workflow. On macOS: `brew install ffmpeg`.
* About 5 GB of free disk space for ComfyUI and its Python environment. You don't need to download any models for this tutorial.

## 1. Install comfy-cli and comfy-mcp

In a terminal, run:

```sh
uv tool install --python 3.12 "comfy-cli>=1.14.0"
uv tool install --python 3.12 comfy-mcp
```

Both tools land in `~/.local/bin`. Check them with `which comfy comfy-mcp`.

## 2. Connect comfy-mcp to OpenCode

Register the server globally. Use the absolute paths printed by `which`:

```sh
opencode mcp add comfy-mcp --global \
  --env COMFY_BIN=$HOME/.local/bin/comfy \
  -- $HOME/.local/bin/comfy-mcp
opencode mcp list
```

**Checkpoint:** `opencode mcp list` shows `comfy-mcp` as connected. OpenCode reloads configuration automatically, so you don't need to restart the app.

{% hint style="info" %}
Comfy also offers a hosted **Comfy Cloud MCP** at `https://cloud.comfy.org/mcp`. It runs workflows on Comfy's GPUs and needs a Comfy account with credits. Add it with `opencode mcp add comfy-cloud --global --url https://cloud.comfy.org/mcp`, then run `/mcps` in OpenCode and sign in. This tutorial only needs the local server.
{% endhint %}

## 3. Install and launch ComfyUI

Start a new chat in the OpenCode V2 app and ask:

```text
Use comfy-mcp to check server_info. If ComfyUI isn't installed, install it
for this machine's GPU (Apple Silicon: "apple"), then launch it and confirm
it is running.
```

OpenCode asks you to approve the install. When it finishes, ComfyUI runs in the background at [http://127.0.0.1:8188](http://127.0.0.1:8188). The default workspace is `~/Documents/comfy/ComfyUI`.

To do the same by hand:

```sh
comfy --workspace "$HOME/Documents/comfy/ComfyUI" install --m-series   # or --nvidia / --cpu
comfy launch --background
```

**Checkpoint:** [http://127.0.0.1:8188](http://127.0.0.1:8188) opens the ComfyUI editor.

{% hint style="warning" %}
`comfy launch --background` doesn't survive a reboot. Ask OpenCode to launch ComfyUI again, or rerun the command, after restarting your computer.
{% endhint %}

## 4. Add the Gooey.AI nodes

Download the node file into ComfyUI's `custom_nodes` folder:

```sh
curl -L --create-dirs \
  -o "$HOME/Documents/comfy/ComfyUI/custom_nodes/comfyui-gooey/__init__.py" \
  https://raw.githubusercontent.com/GooeyAI/docs/main/.gitbook/assets/comfyui-gooey/__init__.py
```

### Give ComfyUI access to your workspace

ComfyUI loads custom nodes and inherits environment variables at startup. Wait for any active jobs to finish before restarting it.

1. Set `GOOEY_API_KEY` privately in the environment that launches **ComfyUI**. If you use a terminal, have your secret manager supply the variable in that session. If you use comfy-mcp, its launcher must also have access to the variable. Setting it in an unrelated terminal won't update a running app.
2. Restart ComfyUI from that environment. For a terminal launch, run `comfy stop` followed by `comfy launch --background`. For a configured comfy-mcp launcher, ask OpenCode to call `restart_comfyui`.
3. Check that the nodes appear and validate the example workflow before spending credits. Neither check tests the key. A completed generation confirms the API call worked.

The file adds a **Gooey.AI** category with five nodes:

| Node | What it does | Gooey.AI API |
| --- | --- | --- |
| **Gooey Text to Image** | Prompt → image(s). Default model `nano_banana_3`. | `POST /v3/image-gen/async` |
| **Gooey Image Edit** | Image + instruction → edited image. Default `nano_banana_3_edit`. | `POST /v3/image-gen/async` |
| **Gooey Text to Video** | Prompt → video. Default `ltx-2.3-text-to-video-fast`. | `POST /v3/video/async` |
| **Gooey Image to Video** | Start image + prompt → video. Default `ltx-2.3-image-to-video-fast`. | `POST /v3/video/async` |
| **Stack Videos (ffmpeg)** | Stacks up to five clips vertically. Runs locally. | None |

Each Gooey.AI node has an `extra_inputs_json` field for model-specific options, such as `{"aspect_ratio": "16:9"}` for images or `{"duration": 5}` for video. These are passed straight to the selected model, so check the model's options in the [API reference](https://api.gooey.ai/docs) or on [gooey.ai/image-gen/api](https://gooey.ai/image-gen/api).

### How the nodes find your API key

The example pack checks `GOOEY_API_KEY` first. If you already have `~/.config/opencode/gooey.key` from an older setup, the pack can use it as a fallback. The current [OpenCode setup](opencode.md) doesn't create that file. Never paste a key into chat.

There's deliberately no key field on the nodes. ComfyUI saves node values inside workflow files and image metadata, so a key typed into a node would end up in every file you share.

{% hint style="info" %}
The image nodes upload your input image to Gooey.AI storage first, because the models need a public URL. Uploaded images are reachable by anyone with the link, so don't send images you need to keep private.
{% endhint %}

**Checkpoint:** Double-click the canvas in ComfyUI and search for "Gooey". All five nodes appear. If they don't, ask OpenCode to run `get_logs` and look for `comfyui-gooey` errors.

## 5. Run your first workflow: text to image and video

Download the example workflow:

```sh
mkdir -p ~/Documents/comfy/workflows && cd ~/Documents/comfy/workflows
curl -LO https://raw.githubusercontent.com/GooeyAI/docs/main/.gitbook/assets/comfyui-gooey/gooey_image_and_video_api.json
```

Then ask OpenCode:

```text
Validate ~/Documents/comfy/workflows/gooey_image_and_video_api.json with
comfy-mcp. Show me the prompts and ask before generating the image and video.
Once I approve, run it once with wait=false. Poll the same job until it
finishes, fetch the outputs and show me the image and a video preview.
```

The workflow makes one image with Nano Banana 3 and one six-second 1080p clip with LTX 2.3 fast. Outputs are saved under `ComfyUI/output/gooey/`.

You can also open the file in the ComfyUI editor: drag it onto the canvas, change the prompts, and click **Run**.

{% hint style="warning" %}
Each run calls the Gooey.AI API and uses credits. If a run is slow, poll the same job instead of starting it again, and don't restart ComfyUI while a Gooey.AI node is running. Either one can charge you for a second generation. Video usually takes 2–6 minutes; image generation can take longer.
{% endhint %}

## 6. Webcam to video

This workflow uses ComfyUI's built-in **Webcam Capture** node. It takes a photo when you click **Run**, then animates it with Gooey.AI image-to-video.

```sh
curl -LO https://raw.githubusercontent.com/GooeyAI/docs/main/.gitbook/assets/comfyui-gooey/gooey_webcam_to_video.json
```

1. Drag `gooey_webcam_to_video.json` into the ComfyUI editor in your browser, and allow camera access.
2. Edit the prompt in **Gooey image to video**, for example: `the person smiles and waves at the camera, gentle handheld motion`.
3. Click **Run**. The node captures a frame, uploads it, and saves the clip to `output/gooey/webcam_*.mp4`.

Webcam capture happens in the browser, so run this workflow from the editor rather than asking OpenCode to run it.

## 7. Split stack: five angles from one photo

This workflow recreates Comfy Hub's [1 image input split stack](https://comfy.org/hub/workflows/1-image-input-split-stack-nano-banana-2-kling-3-0-40a427168ef7/) with Gooey.AI APIs. It edits one photo into five camera angles, animates each angle, and stacks the clips into one vertical video.

```text
Load Image ──→ Gooey Image Edit × 5 (wide, eye close-up, profile, medium, overhead)
                   ↓
               Gooey Image to Video × 5 (static, dolly in, pan, dolly out, orbit)
                   ↓
               Stack Videos (ffmpeg) → 1080×1920 vertical video
```

```sh
curl -LO https://raw.githubusercontent.com/GooeyAI/docs/main/.gitbook/assets/comfyui-gooey/gooey_splitstack.json
```

Open it in the editor, choose your photo in **Load Image**, and click **Run**. Or ask OpenCode:

```text
Copy ~/Pictures/portrait.png into ComfyUI's input folder, set it as the
Load Image in ~/Documents/comfy/workflows/gooey_splitstack.json, validate
the workflow, and ask before uploading the photo and making 10 paid calls.
After approval, run once with wait=false. Poll the same job until it
finishes and show me the final stacked video.
```

A full run makes **10 paid calls**: five image edits and five videos. The individual angles and clips are also saved in `output/gooey/splitstack/`, so you can reuse them.

The stacking step runs on your machine with ffmpeg and doesn't use Gooey.AI.

## Next: build your own workflow

With the nodes installed, you can ask OpenCode to design new graphs. For example:

```text
Build a ComfyUI workflow that generates a product photo with Gooey Text to
Image, makes three edits with Gooey Image Edit (studio, outdoor, flat lay),
and saves each one. Give every node a plain-language title, validate it
with comfy-mcp, and save it to ~/Documents/comfy/workflows. Don't run it
until I confirm.
```

Ask OpenCode to check whether a local model fits your hardware before you download it. comfy-mcp reports your GPU and memory, and it suggests cloud or API routes when a model is too large.

## Generate your own Gooey.AI nodes with OpenCode

The nodes in step 4 cover image and video generation. Every Gooey.AI workflow is described in the [OpenAPI spec](https://api.gooey.ai/openapi.json), so OpenCode can write nodes for any other workflow too, such as speech, lip sync, or copilots. Copy the prompt below into OpenCode and replace the first line with what you need.

{% code overflow="wrap" %}
```text
I want ComfyUI nodes that call Gooey.AI for: <describe what you need, for example "text to speech with a voice picker, and lip sync that takes an image and an audio file">.

Build them as a custom node pack in my local ComfyUI, using the Gooey.AI OpenAPI spec as the source of truth.

1. Research before writing code
- Fetch https://api.gooey.ai/openapi.json. Find the workflow (recipe) that fits each need, and read its request schema, required fields, model enums, and output schema. Use https://api.gooey.ai/docs for context.
- If a field is a free-form object, such as `inputs` on image-gen or video, do not guess its keys. Tell me which keys are undocumented and expose them as an optional JSON text input instead.
- Read the reference node pack at https://raw.githubusercontent.com/GooeyAI/docs/main/.gitbook/assets/comfyui-gooey/__init__.py and follow its patterns.
- Use comfy-mcp `server_info` to find my ComfyUI workspace. Inspect existing packs in custom_nodes so you extend or match them instead of duplicating them.
- Show me a short plan: node names, inputs, outputs, and the endpoint each node calls. Wait for my approval.

2. Follow these API rules
- Use the exact path, method and response schema from the spec. For async workflows, submit once, save the run ID and poll the returned `status_url` until `completed` or `failed`, with a timeout. On timeout, report the `web_url` if available and do not resubmit. For synchronous workflows, read the output directly.
- Send `Authorization: Bearer <key>`. Read the key from the GOOEY_API_KEY environment variable, or else from ~/.config/opencode/gooey.key. Never add the key as a node input, because ComfyUI saves input values into workflow files. Never print or log the key.
- Set an explicit User-Agent header on every request. The default Python User-Agent can be blocked.
- Use only the Python standard library for HTTP. Do not add dependencies.
- When an API needs an image, audio, or video file, upload it first and pass the returned URL. Tell me that uploaded files are stored at a public URL.

3. Follow these ComfyUI rules
- Return images as IMAGE tensors (batch, height, width, channels, float values from 0 to 1). Return video as VIDEO with comfy_api.input_impl.VideoFromFile, and audio as AUDIO. Save downloaded files in ComfyUI's temp directory.
- Put the nodes in a "Gooey.AI" category. Take dropdown choices from the OpenAPI enums, and default to a current, fast model.
- Add a tooltip to every input. Add a seed input when the API accepts one.

4. Verify without spending credits
- Restart ComfyUI with comfy-mcp `restart_comfyui` and check `get_logs` to confirm the pack loaded without errors.
- Write an example workflow in API format with a plain-language `_meta.title` on every node, save it to ~/Documents/comfy/workflows, and run `validate_workflow` on it.
- Do not run any workflow that calls Gooey.AI until I confirm, because each call spends Gooey credits. Run it once, and do not resubmit or restart ComfyUI while a job is running.
- When I approve a test, run it with wait=False, poll the job, and show me the output path and a preview.

5. Report back
- List the files you created, the nodes and their inputs, which fields came from the spec, which were guessed or undocumented, and what you tested live.
```
{% endcode %}

{% hint style="info" %}
OpenCode writes the code, so read the plan before you approve it. Node packs run as Python inside ComfyUI with full access to your machine.
{% endhint %}

## Troubleshooting

| What you see | What to check |
| --- | --- |
| `comfy-mcp` is missing in OpenCode | Run `opencode mcp list`. Check that the paths in the `opencode mcp add` command are absolute and that `comfy-mcp` runs from a terminal. |
| `server_info` says ComfyUI isn't running | Ask OpenCode to `launch_comfyui`, or run `comfy launch --background`. This happens after every reboot. |
| Gooey.AI nodes don't appear | Confirm the file is at `ComfyUI/custom_nodes/comfyui-gooey/__init__.py`, restart ComfyUI, and read `get_logs`. |
| `Set GOOEY_API_KEY or create ~/.config/opencode/gooey.key` | [Set the variable for ComfyUI](#give-comfyui-access-to-your-workspace) and relaunch it when idle. Connecting chat with `/connect` alone won't fix this. |
| A `Gooey HTTP` error about credits or billing | Add credits to your Gooey.AI account. |
| `Gooey upload HTTP 403` | The upload was blocked. Update to the latest node file, which sends its own `User-Agent`. |
| The video model ignores your start image | Some image-to-video models use a different input name. Change **image_field** on the node to the name in the model's API options. |
| **Stack Videos** fails | Install ffmpeg and make sure it's on the `PATH` that ComfyUI was launched with. |
| `Timed out waiting for Gooey` | The run continues on Gooey.AI. Open the printed `web_url` to collect the result instead of running the workflow again. |

## Further reading

* [Comfy MCP setup](https://docs.comfy.org/agent-tools/mcp)
* [comfy-mcp on GitHub](https://github.com/Comfy-Org/comfy-mcp)
* [Gooey.AI image generation API](https://gooey.ai/image-gen/api)
* [Getting started with the Gooey.AI API](../getting-started.md)
* [OpenCode V2 MCP configuration](https://opencode.ai/docs/mcp-servers)

_Setup references checked December 23, 2026. Tested on an Apple M1 Mac with 16 GB of memory, ComfyUI 0.49, comfy-cli 1.32.0, and comfy-mcp 0.13.0. The text-to-video, image-edit, text-to-image, image-to-video, webcam, and split-stack workflows were run live through local ComfyUI. Nano Banana 3 is the default model, but the live image tests used Nano Banana 2._
