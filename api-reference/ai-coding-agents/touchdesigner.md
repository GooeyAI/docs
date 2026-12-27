---
description: Use Derivative's official TDMCP server to connect OpenCode Desktop to TouchDesigner, build a webcam spiral and add an optional Gooey.AI haiku overlay.
---

# Connect TouchDesigner to OpenCode with TDMCP

Describe a visual in OpenCode and watch the network take shape in TouchDesigner. [TDMCP](https://docs.derivative.ca/MCP) is Derivative's official MCP server, currently in public beta. It runs inside your open TouchDesigner project as a single component.

## Start with OpenCode

Save your `.toe` in a dedicated folder and open that **folder** in [OpenCode Desktop](https://opencode.ai/download). Choose a model that supports tools. To use Gooey.AI for chat, follow the [quick setup](opencode.md#quick-setup) first.

Paste this into OpenCode:

```text
Read https://docs.gooey.ai/api-reference/ai-coding-agents/touchdesigner.md.
Guide me through adding Derivative's official tdmcp.tox to the root of
my project. Pause while I enable it and confirm the endpoint in TouchDesigner.
Check for an existing connection before adding touchdesigner to this project's
OpenCode V2 config. Preserve my providers, other MCP servers and settings.
Wait for me to authorize OpenCode in TouchDesigner. Call project_info first,
then list_operators on /. Report the project name and root operators so I
can check them. Stop there. Don't edit the network or access the camera.
```

If the agent has already configured the connection, skip to [Verify the live project](#3-verify-the-live-project).

## 1. Add TDMCP to TouchDesigner

1. Open your saved project in [TouchDesigner](https://derivative.ca/download) **2025.33230 or newer**. Check the build under **Help → About TouchDesigner**.
2. Download **`tdmcp.tox`** from [Derivative's latest TDMCP release](https://github.com/TouchDesigner/TDMCP/releases/latest). Expand **Assets** if necessary.
3. In the network editor, go up to the root (`/`). Drag `tdmcp.tox` onto the canvas beside `/project1`, rather than inside it. Save the project again so the server component is there next time.
4. Select the component and open its **MCP** parameter page. Turn on **Active**. Keep the server on localhost with **Ask for authentication** enabled.
5. Set **Install For** to **OpenCode v2** and **Install Scope** to **Project**. Check the address in **Add MCP**. The default is `http://127.0.0.1:13316/mcp`. If the port differs, use the displayed address throughout this guide.
6. Click **Install Skills** to give OpenCode Derivative's TouchDesigner guidance. Check **Skills Status** for the folder it used. In a Git repository this can be the repository root.

Keep the project open while you work in OpenCode.

## 2. Connect OpenCode Desktop

If you used the setup prompt, give the agent the address from **Add MCP**. Otherwise, open the project folder in OpenCode and add the following to `opencode.json`. If the file already exists, merge only the `touchdesigner` entry into `mcp.servers`.

```json
{
  "$schema": "https://opencode.ai/config.json",
  "mcp": {
    "servers": {
      "touchdesigner": {
        "type": "remote",
        "url": "http://127.0.0.1:13316/mcp"
      }
    }
  }
}
```

OpenCode calls this connection `remote` because it uses HTTP. The address `127.0.0.1` points to your own computer. If you use a hosted chat model, prompts and tool results can still be sent to its provider.

1. In OpenCode, type `/mcps`, select **touchdesigner** and sign in if prompted.
2. Switch to TouchDesigner. Confirm the request is from the OpenCode session you just started, then click **Allow full control**. This lets the client edit the project and run Python inside TouchDesigner.
3. Return to OpenCode and check that **touchdesigner** is connected.

This authorization is separate from `/connect`, which signs you in to a chat provider. TDMCP doesn't need a Gooey.AI API key.

## 3. Verify the live project

Before asking for edits, run this check in the project chat:

```text
Use TDMCP's project_info to identify the open .toe and server port.
Then call list_operators on / and show me the root operator paths.
Use only live tool results. Don't change anything.
```

Compare the filename with TouchDesigner's title bar and the operators with the root network. In a default project, you should see `/project1` alongside the TDMCP component. If the results don't match, check the port before continuing.

## 4. Build a webcam spiral

Once you've confirmed the project, try this prompt. Replace `/project1` if you work in another network.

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
| No **touchdesigner** entry in `/mcps` | Open the folder containing `opencode.json`. Check that the entry is under `mcp.servers` and start a new chat there. |
| Connection refused | Keep the `.toe` open and **Active** on. Compare the URL with **Add MCP**, including the port and `/mcp`. Use `127.0.0.1` rather than `localhost`. |
| Sign-in is waiting | Look for the floating consent panel in TouchDesigner. If the request expired, sign in again from `/mcps`. |
| The wrong project responds | Give each running TDMCP component a distinct **Server Name** and **Port**. Update the corresponding OpenCode entry, reconnect and repeat `project_info`. |
| The agent guesses parameter names | Check **Skills Status** for the project folder. Ask the agent to use `get_help` for parameter names and `get_docs` for operator documentation. |
| The output is black | Check camera permissions and the Video Device In TOP viewer. Ask OpenCode to run `get_errors` on `WebcamSpiral` before changing the shader. |

## Further reading

* [Derivative's official TDMCP guide](https://docs.derivative.ca/MCP)
* [TDMCP setup for OpenCode](https://github.com/TouchDesigner/TDMCP/blob/main/docs/opencode.md)
* [OpenCode V2 MCP configuration](https://opencode.ai/docs/mcp-servers/)
* [Gooey.AI for OpenCode: screenshot walkthrough](opencode.md#visual-walkthrough)
