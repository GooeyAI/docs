---
description: Instructions for coding agents to add a Gooey.AI workflow to an existing project, handle credentials and verify the integration.
---

# Setup Prompt

## Choose the right setup

Follow the user's goal, even when the coding agent itself is OpenCode.

* **Use Gooey.AI models inside OpenCode:** Follow [OpenCode Setup](https://gooey.ai/opencode) and stop here. Leave the project files alone.
* **Build a Gooey.AI feature into an application:** Follow the steps below. Leave the coding agent's provider settings alone.
* **Unclear request:** Ask whether the user wants to change their coding model or add a feature to their app. If they want a feature, ask what input it should accept and what result it should return.

For example prompts to send to your agent, see [AI Coding Agents](README.md).

## 1. Find the workflow and plan the change

Inspect the project's instructions, server code, existing HTTP client, configuration conventions and tests. Identify where the user will trigger the feature and where the result belongs. Reuse the project's language and framework. Implement only the requested feature.

1. Find the closest recipe in [Explore](https://gooey.ai/explore). If the user supplied a saved workflow, use its **API** tab to identify the configuration and inputs they want to reuse.
2. Read [the OpenAPI spec](https://api.gooey.ai/openapi.json). In `paths`, find the exact operation. Follow `$ref` links into `components.schemas` for request fields, model IDs, response types and errors. Check the workflow's **API** tab for model-specific `inputs` that the schema leaves open.
3. Choose a synchronous call for a quick result or an asynchronous call for a long job. If the schema is unavailable, ask for the generated API example with credentials removed. Don't invent field names or model IDs.

### Common workflows

| Task | Recipe slug | Input to check |
| --- | --- | --- |
| Ask a Copilot a question | `agent` | `input_prompt`, `messages` |
| Compare language models | `compare-large-language-models` | `input_prompt`, `selected_models` |
| Search or summarize documents | `doc-search`, `doc-summary` | Document URLs and query or instructions |
| Transcribe audio or video | `speech` | `documents` |
| Generate speech | `compare-text-to-speech-engines` | `text_prompt`, `tts_provider` |
| Generate or edit an image | `image-gen` | `selected_model`, `inputs` |
| Generate video | `video` | `selected_models`, `inputs` |
| Sync lips to audio | `lipsync-maker` | Source media and audio |
| Process spreadsheet rows | `bulk` | Spreadsheet and workflow configuration |
| Run custom code or generate a QR code | `functions`, `qr-code` | See the selected recipe's API tab |

## 2. Configure credentials privately

Use `https://api.gooey.ai` for workflow requests. Read `GOOEY_API_KEY` from the server environment and send it as a bearer token. For browser apps, make authenticated requests from the backend.

* Ask the user to select their workspace, [create an API key](https://gooey.ai/account/api-keys/) and set it privately in the application's environment or secret manager. Tell them exactly where the project expects it. OpenCode's `/connect` is separate from application credentials.
* Never ask for the key in chat, print it, commit it or expose it to the browser. If the project has a sample environment file, document the variable there with an empty value. Leave real secret files alone.
* If the key is missing, continue with local tests. To verify authentication when the key is available, use `GET /v1/balance/` from the configured server environment. Report whether it succeeded without logging headers. A balance check doesn't test the feature itself.

```bash
curl --fail --silent --show-error https://api.gooey.ai/v1/balance/ \
  -H "Authorization: Bearer $GOOEY_API_KEY"
```

## 3. Implement the request and handle the result

Use `Content-Type: application/json` for JSON requests. For files, use a URL the service can access or the upload method shown in the recipe's **API** tab. Don't make private files public to obtain a URL.

The examples below illustrate request shapes. Running a workflow can spend workspace credits. Use test fixtures until the user requests a live run.

### Synchronous example

`POST /v2/<slug>` returns a finished run on HTTP `200`. Read the recipe-specific `output`. For example, Compare LLMs returns `output.output_text` as a map of model IDs to lists of answers.

{% tabs %}
{% tab title="curl" %}
```bash
curl --fail-with-body https://api.gooey.ai/v2/compare-large-language-models \
  -H "Authorization: Bearer $GOOEY_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input_prompt":"Write a haiku about the ocean.","selected_models":["claude_sonnet_5"]}'
```
{% endtab %}
{% tab title="Python" %}
```python
import os
import requests

response = requests.post(
    "https://api.gooey.ai/v2/compare-large-language-models",
    headers={"Authorization": "Bearer " + os.environ["GOOEY_API_KEY"]},
    json={"input_prompt": "Write a haiku about the ocean.", "selected_models": ["claude_sonnet_5"]},
    timeout=60,
)
response.raise_for_status()
answers = response.json()["output"]["output_text"]
print(answers["claude_sonnet_5"][0])
```
{% endtab %}
{% endtabs %}

For a Copilot request, send `{"input_prompt":"Hello, who are you?"}` to `POST /v2/agent`. Here `output.output_text` is a list of replies, not a model map.

### Asynchronous example

For image generation, submit `POST /v3/image-gen/async` with a body such as:

```json
{
  "selected_model": "nano_banana_3",
  "inputs": {"prompt": "A watercolor painting of mountains at sunset"}
}
```

1. On HTTP `202`, save `run_id` and `status_url`. The job has been accepted, not completed.
2. Check that the status URL belongs to `https://api.gooey.ai` before sending the bearer token. Poll it with `GET`, a delay between requests and an overall deadline.
3. For `standby`, `starting` or `running`, keep waiting. On `completed`, read `output.output_images`, a map of model IDs to lists of image URLs. On `failed`, stop and report the error without secrets.
4. If the deadline expires, retain the run ID and resume checking the same job later. Don't submit a duplicate job after a timeout.

### Handle errors

Check the HTTP status before reading `output`. For `401` or `403`, check credentials and workspace access. For `402`, check credits. For `422`, compare the request with the schema. For `429`, back off and respect retry guidance. If a submission fails with a server error or loses its connection, check whether a run already exists before retrying.

### Stream Copilot replies

For an existing web integration, use the `integration_id` from the Copilot's **Integrations** tab. Follow the [streaming example](../getting-started.md#quickstart). This endpoint uses the integration ID instead of a workspace API key.

```text
POST https://api.gooey.ai/v3/integrations/stream
Content-Type: application/json

{"integration_id":"<integration ID>","input_prompt":"Hello, world!"}
```

Read `stream_url` from the response and open it as a Server-Sent Events stream. Close the stream when the response finishes or the user cancels.

## 4. Verify and hand off

* Run the project's relevant checks. Test a successful response, a missing key and an API error without spending credits. For async jobs, also test completion, failure and timeout.
* If the user requests a live test, use a small, non-sensitive input. Verify the expected result reaches the application. A successful submission alone doesn't confirm a completed job.
* Report what changed, how to set `GOOEY_API_KEY`, how to run the feature, which checks passed and what still needs verification. If only local tests ran, say so explicitly.

[Interactive API docs](https://api.gooey.ai/docs) · [Rate limits](../rate-limits.md) · [Error codes](../error-codes.md) · [Support](mailto:support@gooey.ai)
