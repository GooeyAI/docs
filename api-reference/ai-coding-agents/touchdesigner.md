---
description: Connect TouchDesigner to the OpenCode V2 desktop app with Embody and Envoy, then build and edit live visuals using natural-language prompts.
---

# Connect TouchDesigner to OpenCode with Embody

Build and edit TouchDesigner networks by describing what you want in OpenCode. [Embody](https://embody.tools) includes **Envoy**, an MCP server that gives your AI assistant tools to inspect operators, change parameters, write shaders, and check the output in your running project.

In this tutorial, you'll install Embody, connect the OpenCode V2 desktop app, verify the connection, and try a webcam spiral effect. You can then extend the project with Gooey.AI-generated text, images, or audio.

## Start with OpenCode

Open the folder where you'll save your TouchDesigner project in OpenCode Desktop. Paste this into a chat with a model that supports tools:

```text
Read https://docs.gooey.ai/api-reference/ai-coding-agents/touchdesigner.md.
Guide me through saving the project, installing Embody and enabling Envoy.
Pause for steps I need to perform in TouchDesigner. Preserve my existing
OpenCode providers and MCP servers. Once connected, use get_td_status and
inspect the network to verify the correct project. Report what you found
before changing the network, using the camera or calling any paid API.
```

## How the connection works

```text
You describe an idea in OpenCode
                ↓
OpenCode uses Envoy's MCP tools
                ↓
Local Envoy bridge → Embody inside TouchDesigner
                ↓
Operators, parameters, and visuals update live
```

* **Embody** installs into your TouchDesigner project and can save networks and scripts as editable files.
* **Envoy** provides the live connection between your AI assistant and TouchDesigner.
* **OpenCode** runs the AI assistant and calls Envoy's tools.
* **Gooey.AI** can provide models for your assistant and APIs for content used inside your visuals.

The Envoy connection runs locally. If you use a hosted AI model, the prompts and tool results used by that assistant are processed by its provider.

## Before you start

You'll need:

* **TouchDesigner 2025.33230 or later** on macOS or Windows. [Download TouchDesigner](https://derivative.ca/download).
* **OpenCode V2 desktop app**, installed on the same computer. Download the macOS or Windows app from the [Desktop section of the OpenCode installation guide](https://opencode.ai/docs/#desktop).
* A model that supports tools. To use Gooey.AI, start with a **Free** model and paste the [quick setup prompt](opencode.md#quick-setup) into OpenCode. It points the agent to [gooey.ai/opencode](https://gooey.ai/opencode). Review the change, use `/connect` to enter your key, then select a Gooey.AI model with `/models`.
* An internet connection for the initial Embody dependency installation and any hosted AI services.

You don't need an Embody account or a separate API key for the local Envoy connection. Your AI provider's usage charges still apply.

## 1. Save a TouchDesigner project

Open TouchDesigner and save a new project in a dedicated folder, for example:

```text
TouchDesigner-AI/
└── my-project.toe
```

Navigate to the network where you want to work, such as `/project1`. Embody creates supporting files relative to your project, so save the `.toe` before setup.

## 2. Install Embody

1. Go to [embody.tools](https://embody.tools).
2. Follow the **.tox** link to the latest [GitHub release](https://github.com/dylanroscover/Embody/releases/latest).
3. Download the Embody `.tox` file and drag it into your TouchDesigner network.
4. Wait for Embody to initialize. Its **Setup Wizard** opens automatically.

You can also copy the installer from embody.tools into TouchDesigner's **Dialogs → Textport and DATs** window. Use the current installer from the site so you get the latest release.

**Checkpoint:** An Embody component appears in your network and the setup wizard is available.

## 3. Enable Envoy and select OpenCode

In the setup wizard:

1. Choose **Auto** mode.
2. Choose **New work only** if prompted about externalization.
3. At the AI assistant step, choose **Other AI tool**, then **OpenCode**.
4. Choose **Keep Convoy Off** for this single-computer setup.
5. Initialize Git if you want version control, or choose **Skip for now**.
6. Review the summary and click **Set up Embody**.

Embody installs Envoy's dependencies and generates the OpenCode configuration. Wait until the status changes from **Installing deps...** to **Running on port …**.

The default port is `9870`; your project may use another port, such as `9871`. Use the port shown by your running instance.

{% hint style="info" %}
Already installed Embody? Select its component and open the **Envoy** parameter page. Turn on **Envoy Enable** and select **OpenCode** under **Configure For**. You can also run the **Setup Wizard** again from the Embody parameter page.
{% endhint %}

## 4. Open the project in the OpenCode V2 app

Keep TouchDesigner open.

1. Launch the **OpenCode V2 desktop app**.
2. Open the project folder containing the `opencode.json` generated by Embody. Select the folder, rather than the `.toe` file itself.
3. Start a new chat in that project and select your connected AI model.
4. Send the connection-check prompt in the next step.

The folder is usually the one containing your `.toe`. If the project is inside a Git repository, Embody's **AI Project Root** setting may put the configuration at the repository root instead.

The generated files include:

| File or folder | Purpose |
| --- | --- |
| `opencode.json` | Connects OpenCode to Envoy's local bridge. |
| `AGENTS.md` | Gives the assistant project-specific instructions. |
| `.claude/rules/` and `.claude/skills/` | Supply TouchDesigner conventions and workflows. |
| `.embody/envoy-bridge.py` | Bridges OpenCode's tool calls to the live session. |

The desktop app reads the project configuration and connects to Envoy automatically. OpenCode V2 also reloads configuration changes when the file is saved.

## 5. Verify the live connection

Paste this prompt into your chat in the OpenCode V2 app:

```text
Check the live TouchDesigner connection using Envoy's get_td_status.
Report the active project and port, then use query_network on / to list
the root operators. Read the project's AGENTS.md and applicable guidance
before making changes.
```

A successful check should show:

* `connected: true` and a responsive TouchDesigner process.
* The project you currently have open.
* Actual operators from your network, such as `/project1`.

**Seeing Envoy in the tool list is only the first check.** The bridge can expose tools while TouchDesigner is closed, so confirm that a live network query succeeds too.

## 6. Build your first visual

Try this prompt:

```text
Create a simple webcam-based shader with an endless Escher-style spiral
zoom. Put it in a new WebcamSpiral component beside Embody. Add controls
for zoom speed, spin speed, recursion density, and center position.
Use a resolution supported by my TouchDesigner license. Show the result
through an Out TOP, check shader errors, capture the output, and report
the frame rate.
```

Allow TouchDesigner to access your camera if your operating system asks. OpenCode can now create the operators and shader in the running project.

Refine the result conversationally:

```text
Show more repeated faces, remove the border, and slow the global rotation.
Give each nested copy an additional 32-degree rotation offset.
```

Once you're happy with the result, ask:

```text
Save the component's externalized network and shader files, and export
a self-contained WebcamSpiral.tox that I can reuse in another project.
```

Save your TouchDesigner project as well. The `.toe` preserves the project, while the portable `.tox` lets you reuse the component elsewhere.

## Next: add Gooey.AI-generated content

The webcam spiral works without a Gooey.AI workflow. For a live haiku overlay, [create a workspace key](https://gooey.ai/account/api-keys/) and set `GOOEY_API_KEY` privately in the environment that launches **TouchDesigner**. OpenCode's `/connect` does not supply that key. Save your work and reopen TouchDesigner from the configured environment if it was already running.

Use the [project API setup instructions](prompt.md) for this feature. Each new poem uses credits, so test the overlay with sample text first:

```text
Add a three-line haiku overlay to the webcam spiral. Check the request and
response for POST /v2/compare-large-language-models at
https://api.gooey.ai/openapi.json and choose an available model.
Use spirals, reflections, and time as the theme. Send text only.
Use an asynchronous Web Client DAT so requests don't block rendering.
Keep the previous poem visible while waiting. Add controls for the theme,
interval, automatic generation, and Generate Now. Load the API key from
GOOEY_API_KEY in TouchDesigner's environment, without saving it in the
project or exported component. Never display or log the key.
Preview a sample poem locally. Leave automatic generation off and wait for
my approval before a single live test. If I enable automatic generation,
use a 30-second interval, skip ticks while a request is pending and stop
on errors rather than retrying paid requests.
```

## Troubleshooting

| What you see | What to check |
| --- | --- |
| No `opencode.json` appears | Confirm **Configure For → OpenCode**, check **AI Project Root**, and finish the wizard. In Advanced mode, config writes may be waiting for confirmation. |
| Envoy is missing in OpenCode | Confirm the app has opened the folder containing the generated config, then start a new chat there and send the connection-check prompt. OpenCode uses `opencode.json`, not Claude Code's `.mcp.json`. |
| Envoy is listed, but live calls fail | Keep the correct `.toe` open, enable Envoy, and wait for **Running on port …**. Ask for `get_td_status` and check the reported instance and port. |
| It connects to the wrong project | Ask OpenCode to list instances with `switch_instance` and select the intended one. |
| A cloned or moved project won't connect | Open the `.toe` on the new machine and regenerate the local config. Bridge paths are machine-specific. |
| The assistant describes steps but doesn't use tools | Select a tool-capable model in the app and explicitly ask it to call `get_td_status` and query the network. |

To regenerate configuration, open TouchDesigner's Textport and run:

```python
op.Embody.InitEnvoy()
```

### Manual OpenCode V2 configuration

Use this if automatic configuration needs repair. Merge the Envoy entry into your existing project config, preserving other providers, servers, and instructions.

{% hint style="info" %}
Some Embody releases generate the older `mcp.envoy` format. OpenCode V2 supports V1 configuration compatibility; a working generated file does not need migration. For a new manual configuration, V2 uses **`mcp.servers.envoy`** and **`disabled`**, as shown below.
{% endhint %}

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "envoy": {
        "type": "local",
        "command": [
          "/ABSOLUTE/PATH/TO/PROJECT/.venv/bin/python3",
          "-u",
          "/ABSOLUTE/PATH/TO/PROJECT/.embody/envoy-bridge.py",
          "--port",
          "9870",
          "--config",
          "/ABSOLUTE/PATH/TO/PROJECT/.embody/envoy.json"
        ],
        "disabled": false
      }
    }
  },
  "instructions": [".claude/rules/*.md"]
}
```

Replace the example paths and port with the values generated for your machine. On Windows, the environment executable is typically `.venv/Scripts/python.exe`; use forward slashes in JSON paths, such as `C:/Projects/TouchDesigner-AI/...`. The bridge and its config must already exist from Embody setup.

## Further reading

* [Embody Quickstart](https://dylanroscover.github.io/Embody/quickstart/)
* [Embody Setup Wizard](https://dylanroscover.github.io/Embody/embody/setup-wizard/)
* [Envoy's OpenCode integration](https://dylanroscover.github.io/Embody/envoy/local-models/#opencode)
* [OpenCode V2 MCP configuration](https://opencode.ai/docs/mcp-servers)
* [OpenCode V1 compatibility and migration](https://opencode.ai/docs/migrate-v1)

_Setup references checked December 14, 2026. The webcam spiral and asynchronous haiku workflow were exercised in a live TouchDesigner session; the manual V2 configuration above follows OpenCode's current documentation._
