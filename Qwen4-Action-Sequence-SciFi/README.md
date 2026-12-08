# Qwen4 action-sequence sci-fi example

[Download the revised two-pass workflow and continuation example](download-v6.zip) · [Original example ZIP](download.zip)

This is the connected Tao/Mia example demonstrated in the local-model video. The user brief is only **Two people get into a fight.** Qwen proposes the role-labelled action sequence; the saved proposal and six-section prompt are included.

## Install

1. Back up your current ShotWorkspace installation. Use the included `custom_nodes/ComfyUI-ShotWorkspace` snapshot **instead of**, not alongside, another copy with the same node IDs. This snapshot adds the demonstrated Description mode / Action sequence review step and excludes the separate Storyboard development feature.
2. Copy `input/shot-v5-scifi` to your ComfyUI `input` directory, keeping the subfolder name.
3. Install the H3/Bridge node packages and model files referenced by the loader nodes. No weights are included. See `DEPENDENCIES.json` for actual node classes/model filenames, and [the shared provider/download guide](../H3-KungFu-Courtyard/DEPENDENCIES.md). Required Bridge, Sigma and upscaler classes must be registered before import; missing nodes can drop connections.
4. Import `tao-mia-scifi.workflow.json` in ComfyUI. `tao-mia-scifi.api.json` is the equivalent API-format graph.
5. Open LLM connection. Replace `http://127.0.0.1:8081/v1` with **your** OpenAI-compatible server URL. Enter the exact writing and vision model IDs served by your server; the demonstrated alias is `qwen4-35b-a3b-q4`. Run Test connection before authoring.
6. Select Action sequence, review/edit the proposed lines, confirm, generate the prompt, then Generate this shot. Normal Shot description is a separate mode. Image descriptions are saved; the original images pass to H3 in Picture order.

The first shot has motion context disabled. To continue an existing shot, connect actual downstream media/context nodes; the text model does not need to reread tail frames. This is a runnable graph specification, not a guarantee of identical generated motion or contacts. The video uses the actual saved model output without claiming all proposed moves are followed exactly.

No private voice references, music, endpoint credentials, model weights or proprietary skill libraries are bundled. The source snapshot retains the upstream MIT license and third-party notices; generated reference images are included as this example's assets.
