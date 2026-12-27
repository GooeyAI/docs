---
description: Use Gooey.AI models in OpenCode or ask a coding agent to add a Gooey.AI workflow to your app.
---

# AI Coding Agents

Choose what you want to do. You can use either setup independently.

* **[Chat with Gooey.AI models in OpenCode](#use-gooey-models-in-opencode)** to work on your code. This changes your OpenCode settings.
* **[Add a Gooey.AI feature to your app](#add-a-feature-to-your-app)**, such as transcription, image generation or document search. This changes your project code.

## Use Gooey models in OpenCode

[Download OpenCode Desktop](https://opencode.ai/download), open a project folder and choose a chat model marked **Free**. Send this prompt:

{% code overflow="wrap" %}
```text
Set up Gooey.AI as a global OpenCode provider using the agent instructions at:
https://gooey.ai/opencode
Keep my other settings, show me the proposed change before saving, and guide me through /connect. Don't ask for my API key in chat.
```
{% endcode %}

1. Review the proposed change and let OpenCode save it.
2. Sign in to Gooey.AI, select the workspace you want to use and [create an API key](https://gooey.ai/account/api-keys/). Click **Copy Secret Key**.
3. In OpenCode, type `/connect`, select **Gooey.AI**, paste the key into the API key field and click **Continue**.
4. Type `/models`, choose a model labeled **Gooey.AI** and ask **What does this project do?** A reply from the selected model confirms the connection.

[Follow the seven-step walkthrough with screenshots](opencode.md#visual-walkthrough) or [view the provider configuration](opencode.md#provider-configuration).

## Add a feature to your app

Open your project in OpenCode, Claude Code, Cursor, GitHub Copilot or another coding agent. Replace the first line with what your feature should do, including its input and expected output.

{% code overflow="wrap" %}
```text
Add a feature that transcribes an audio URL and returns the transcript as text.
Follow the Gooey.AI project setup instructions at:
https://docs.gooey.ai/api-reference/ai-coding-agents/prompt.md
Use my project's existing stack. Tell me where to set GOOEY_API_KEY privately, test without spending credits, and show me how to run the feature.
```
{% endcode %}

The agent should choose a workflow, check its [API schema](https://api.gooey.ai/openapi.json) and implement the request and response handling. If your agent can't open links, copy the [Setup Prompt](prompt.md) into chat with your feature request.

Set `GOOEY_API_KEY` in your server's environment or secret manager. Connecting OpenCode with `/connect` does **not** set this variable for your application. If you need a key, create one in your [workspace](https://gooey.ai/account/api-keys/). Never paste a key into chat or browser code.

Ask the agent which checks passed locally. When you're ready to use workspace credits, try one request with a small input and verify the result in your app.

## Key concepts

* **Recipe (workflow):** A task such as speech recognition. Its API name, or slug, appears in the endpoint, for example `speech` in `/v2/speech`.
* **Run:** One execution of a workflow. A synchronous request returns the result directly. An asynchronous request returns a status URL you can check later.
* **Published run:** A saved configuration you can reuse, such as a Copilot with a particular prompt and knowledge base.
* **Integration:** A deployment of a published run to a channel such as web or WhatsApp. For a deployed Copilot, use its `integration_id` to [stream replies](prompt.md#stream-copilot-replies).
* **Workspace:** The team or personal account that owns the API key and pays for runs. Credit usage depends on the workflow, model and requested outputs.
* **Retention:** How long inputs and outputs are kept. Check the workflow's `settings.retention_policy` options before sending sensitive data.

[Getting started with the API](../getting-started.md) · [Explore workflows](https://gooey.ai/explore) · [API reference](https://api.gooey.ai/docs)
