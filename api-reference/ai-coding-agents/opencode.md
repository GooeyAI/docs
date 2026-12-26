---
description: Set up Gooey.AI in OpenCode Desktop with a free chat model, then connect your workspace API key and send your first message.
---

# OpenCode Setup

## Quick setup

In OpenCode Desktop, choose a model marked **Free** and send this prompt. If you haven't installed the app yet, [start with the screenshots](#visual-walkthrough).

{% code overflow="wrap" %}
```text
Set up Gooey.AI as a global OpenCode provider using the agent instructions at:
https://gooey.ai/opencode
Keep my other settings, show me the proposed change before saving, and guide me through /connect. Don't ask for my API key in chat.
```
{% endcode %}

After you approve the change, [create a workspace API key](https://gooey.ai/account/api-keys/). Type `/connect`, choose **Gooey.AI**, and paste the key into the API key field. Run `/models`, choose a **Gooey.AI** model, and send a test message.

## Instructions for AI coding agents

When the user asks you to set up Gooey.AI, use the JSON below as the source of truth. The user handles sign-in and key entry.

1. **Find the global config.** Check `~/.config/opencode/opencode.json` and `~/.config/opencode/opencode.jsonc` in the user's active OpenCode config directory. Use the existing file. If neither exists, propose creating `opencode.jsonc`. If both define Gooey.AI and you can't determine which takes precedence, ask before editing. Leave project files alone.
2. **Plan the merge.** For a new file, use the complete JSON below. For an existing file, merge only `providers.gooey`. If the required values already match, skip the write. Preserve comments, other providers, plugins, permissions, model overrides and defaults.
3. **Handle older setups.** If you find `provider.gooey` under the old singular `provider` key, propose migrating just that entry to `providers.gooey`. Replace the legacy `npm` and `options` fields with the package and settings below. Use discovery instead of recreating a static model list. Ask before removing custom models or resolving conflicting entries.
4. **Review and save.** Show a redacted summary of the proposed change and wait for approval. Before editing an existing file, make a private backup without overwriting an earlier backup. Never print credentials, read a key file, or substitute a secret for `{env:GOOEY_API_KEY}`.
5. **Validate the result.** Parse the saved file as JSON or JSONC as appropriate. Verify the provider fields against the block below and confirm unrelated settings are intact. If validation fails, undo only your edit and report the problem. Report the config path and whether you created, updated or verified the entry.
6. **Hand off to the user.** Ask them to follow steps 5–7 below. If they already have a key, start at `/connect`. A saved config means the provider is configured. A model listed under Gooey.AI means discovery works. Confirm end-to-end success only after the user gets a reply from a selected Gooey.AI model.

## Provider configuration

OpenCode uses this configuration to discover available models from Gooey.AI. Keep `{env:GOOEY_API_KEY}` exactly as written. Enter the actual key only in the `/connect` dialog.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "providers": {
    "gooey": {
      "name": "Gooey.AI",
      "package": "@opencode/ai/providers/openai-compatible",
      "settings": {
        "baseURL": "https://router.gooey.ai/v1",
        "apiKey": "{env:GOOEY_API_KEY}"
      },
      "discovery": {
        "format": "litellm"
      }
    }
  }
}
```

## Visual walkthrough

### 1. Install OpenCode Desktop

[Download OpenCode Desktop](https://opencode.ai/download) for your computer. Install the app, open it, and choose a project folder.

![The OpenCode download page with the desktop download highlighted.](../../.gitbook/assets/opencode-download.png)

### 2. Choose a free model

Start a new chat. Click the model name below the message box to open the model picker.

![The model name below the OpenCode message box opens the picker.](../../.gitbook/assets/opencode-picker.png)

Choose any chat model marked **Free**. The example uses DeepSeek. You'll only need this model for setup.

![A free DeepSeek model highlighted in the model picker.](../../.gitbook/assets/opencode-free.png)

### 3. Copy the setup prompt

Copy the [quick setup prompt](#quick-setup). It includes the link to this guide so OpenCode can read the provider settings directly.

### 4. Ask OpenCode to add Gooey.AI

Paste the prompt into the free chat and send it.

![An example setup prompt in OpenCode asking to preserve existing settings.](../../.gitbook/assets/opencode-prompt.png)

Check that the proposed change adds `providers.gooey` with `https://router.gooey.ai/v1` and keeps your other settings. Approve the change and wait for OpenCode to save it.

If the model can't read the page, paste the [agent instructions](#instructions-for-ai-coding-agents) and [provider JSON](#provider-configuration) into the same chat.

### 5. Create a Gooey.AI workspace key

Go to [Gooey.AI](https://gooey.ai/) and click **Login**.

![Login in the upper-right corner of the Gooey.AI homepage.](../../.gitbook/assets/opencode-login.png)

Click the workspace name at the bottom left. Choose the workspace whose credits you want to use. If your team uses **Aida**, select **Aida**. The screenshots show a different example workspace.

![The workspace menu at the bottom of the Gooey.AI sidebar.](../../.gitbook/assets/opencode-workspace.png)

Select **API** to open [API Keys](https://gooey.ai/account/api-keys/).

![API highlighted in the workspace menu.](../../.gitbook/assets/opencode-api.png)

Click **Create new API Key**. If prompted for a name, enter `OpenCode`.

![Create new API Key on the workspace API Keys page.](../../.gitbook/assets/opencode-create.png)

Click **Copy Secret Key** before leaving the page.

![Copy Secret Key in the confirmation panel, with the secret hidden.](../../.gitbook/assets/opencode-copy.png)

{% hint style="warning" %}
Paste the key only into the **Gooey.AI API key** field in step 6. Never paste it into chat or the configuration file.
{% endhint %}

### 6. Connect Gooey.AI in OpenCode

Back in OpenCode, **type** `/connect` and select the command. Typing it keeps your copied key on the clipboard.

![The /connect command selected in OpenCode.](../../.gitbook/assets/opencode-connect.png)

In **Integrations**, search for **Gooey.AI** and select it. If it already shows as connected, you can go straight to step 7 to test it.

![Gooey.AI in the Integrations list, shown here after connection.](../../.gitbook/assets/opencode-integrations.png)

Paste the key into the **Gooey.AI API key** field.

![The API key field in the Gooey.AI connection dialog.](../../.gitbook/assets/opencode-key.png)

Click **Continue**.

![Continue at the bottom right of the connection dialog.](../../.gitbook/assets/opencode-continue.png)

### 7. Switch to a Gooey.AI model

Click the model name below the message box again, or type `/models`. Choose a model labeled **Gooey.AI**. The same model may appear under more than one provider, so check the provider name.

![A model labeled Gooey.AI in the OpenCode model picker.](../../.gitbook/assets/opencode-model.png)

Send a message such as **What does this project do?** If you get a reply with the Gooey.AI model selected, you're ready to work.

![A first message sent with a Gooey.AI model selected.](../../.gitbook/assets/opencode-test.png)

## Troubleshooting

| What you see | What to try |
| --- | --- |
| Gooey.AI is missing from `/connect` | Ask OpenCode to check that it saved `gooey` under `providers` in your global configuration. Compare it with the provider JSON above. |
| Gooey.AI is connected but no models appear | Check that `settings.baseURL` is `https://router.gooey.ai/v1` and `discovery.format` is `litellm`. Then reopen `/models`. |
| You get a `401` or an invalid key error | Confirm you're in the right Gooey.AI workspace. Create a fresh key and use `/connect` to update the Gooey.AI connection. |
