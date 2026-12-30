---
description: Use Derivative's official TDMCP server to connect OpenCode Desktop to TouchDesigner, build a webcam spiral and add an optional Gooey.AI haiku overlay.
---

# Connect TouchDesigner to OpenCode with TDMCP

Describe a visual in OpenCode and watch the network take shape in TouchDesigner. [TDMCP](https://docs.derivative.ca/MCP) is Derivative's official MCP server, currently in public beta. It runs inside your open TouchDesigner project as a single component.

## Before you start

You need [OpenCode Desktop](https://opencode.ai/download) and [TouchDesigner](https://derivative.ca/download) **2025.33230 or newer**. To use Gooey.AI for chat, follow the [quick setup](opencode.md#quick-setup) first.

## 1. Add TDMCP to TouchDesigner

1. Download [**tdmcp.tox** (version 1.1.64)](https://github.com/TouchDesigner/TDMCP/releases/download/1.1.64/tdmcp.tox). You can check for newer versions on the [TDMCP releases page](https://github.com/TouchDesigner/TDMCP/releases).
2. In TouchDesigner, drag `tdmcp.tox` into `/project1`.
3. Double-click the **TDMCP** box to open the component's page and switch **Active** on.

## 2. Connect OpenCode

Open the OpenCode app and paste this into the chat:

{% code overflow="wrap" %}
```text
Add remote MCP server touchdesigner at http://127.0.0.1:13316/mcp to global opencode.json. Keep everything else in my config, including my Gooey provider settings.
```
{% endcode %}

## 3. Sign in

Type `/mcps`, select **touchdesigner** and approve it in your browser.

## 4. Test the connection

Ask:

```text
What TouchDesigner project is open?
```

## 5. Add skills

1. In TouchDesigner, open the **MCP** tab on the TDMCP component's page.
2. In the **Install for** dropdown, select **Opencode v2**.
3. Click the **Pulse** button to install the skills.

## Build a webcam spiral

Once OpenCode can see your project, try this prompt. Replace `/project1` if you work in another network.

```text
In /project1, create a new Base COMP named WebcamSpiral. If that name
already exists, stop and ask me. Use a Video Device In TOP and a GLSL TOP
to make an endless spiral zoom. Add controls for zoom speed, spin speed,
recursion density and center position. Finish with an Out TOP.
Use get_help to check parameter names for my build and get_errors to check
the finished network. Tell me which operator to view in TouchDesigner.
Keep camera frames local: don't capture or send images to chat.
```

Allow TouchDesigner to use the camera if your operating system asks. Open the output viewer in `WebcamSpiral`. You should see the live image repeat toward the center. To refine it, try:

```text
Show more repetitions, remove the border and slow the global rotation.
Give each nested copy an additional 32-degree rotation offset.
```

Save the `.toe` to keep the project. To reuse just the visual, right-click **WebcamSpiral** and choose **Save Component .tox**.

## Next: add Gooey.AI-generated content

The webcam spiral works without a Gooey.AI workflow. For a live haiku overlay, [create a workspace key](https://gooey.ai/account/api-keys/) and set `GOOEY_API_KEY` privately in the environment that launches **TouchDesigner**. OpenCode's `/connect` does not supply that key. If you reopen TouchDesigner, verify the live connection again.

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
| No **touchdesigner** entry in `/mcps` | Check that your global `opencode.json` has a `touchdesigner` entry under `mcp.servers`, then start a new chat. |
| Connection refused | Keep the `.toe` open and **Active** on. Compare the URL with the address shown on the component's **MCP** tab, including the port and `/mcp`. Use `127.0.0.1` rather than `localhost`. |
| Sign-in is waiting | Look for the approval page in your browser. If the request expired, sign in again from `/mcps`. |
| The wrong project responds | Give each running TDMCP component a distinct **Server Name** and **Port**. Update the corresponding OpenCode entry, reconnect and repeat `project_info`. |
| The agent guesses parameter names | Install the skills again from [Add skills](#5-add-skills). Ask the agent to use `get_help` for parameter names and `get_docs` for operator documentation. |
| The output is black | Check camera permissions and the Video Device In TOP viewer. Ask OpenCode to run `get_errors` on `WebcamSpiral` before changing the shader. |

## Further reading

* [Derivative's official TDMCP guide](https://docs.derivative.ca/MCP)
* [TDMCP setup for OpenCode](https://github.com/TouchDesigner/TDMCP/blob/main/docs/opencode.md)
* [OpenCode V2 MCP configuration](https://opencode.ai/docs/mcp-servers/)
* [Gooey.AI for OpenCode: screenshot walkthrough](opencode.md#visual-walkthrough)
