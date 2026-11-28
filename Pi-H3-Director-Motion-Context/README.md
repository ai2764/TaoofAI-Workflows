# pi-h3 + Director Node + Motion Context

Two ComfyUI workflows from Tao of AI's pi-h3 episode: plan and supply independent assets with the **Director / Shot Workspace node**, sample with pi-h3 in **2 or 4 steps**, then continue a scene using the previous generation's native video/audio latent.

**[Download the complete example ZIP](https://raw.githubusercontent.com/ai2764/TaoofAI-Workflows/main/downloads/pi-h3-director-motion-context.zip)** — both workflows, four-step variants, all three API shots, five input pictures and setup notes.

## Download the two workflows

| Workflow | Open in ComfyUI | What it does |
| --- | --- | --- |
| 1. Director → pi-h3 | [01-director-pi-h3.json](01-director-pi-h3.json) | Generates Shot 1, saves its video and full AV latent in slot 1. |
| 2. Director → pi-h3 + Motion Context | [02-director-pi-h3-motion-context.json](02-director-pi-h3-motion-context.json) | Loads slot 1, generates Shot 2 with inherited picture and sound, trims the repeated head and saves slot 2. |

Both main files default to **2 steps**. The [4-step variants](variants/4step/) have separate cache paths. The [API folder](api/) contains all three shots preconfigured for each step setting. Download a JSON with its **Raw / Download raw file** button and drag it into ComfyUI.

## Included example: The Thirsty Tulip

Mia finds a drooping tulip, waters it, then watches it straighten and open. The three authoring shots are consecutive generation segments in one continuing scene.

| Segment | Raw frames | Inherited head | Delivered video |
| --- | ---: | ---: | ---: |
| Shot 1 | 192 | 0 | 8.0 s |
| Shot 2 | 209 | 5 | 8.5 s |
| Shot 3 | 209 | 5 | 8.5 s |
| Total | | | **25.0 s at 24 fps** |

Five independent picture assets are bundled in [input/](input/): Mia's body/wardrobe, Mia's face, the empty greenhouse, a brass watering can and the tulip. They are appearance references, **not a layout or opening-frame composition**. Copy the contents of that folder into `ComfyUI/input/`, preserving the filenames. The supplied workspace already contains the written prompts; an LLM service is optional if you want to rewrite them.

## Run the example

1. Install the dependencies and models listed below. Copy the five input images into `ComfyUI/input/`.
2. Open workflow **01**. The Director node has Shot 1 selected. Run it once and wait for the video and latent to save.
3. Open workflow **02**. Shot 2 is selected, Load Latent reads slot **1**, and Save Latent writes slot **2**. Run it once.
4. For Shot 3, stay in workflow 02, select **Shot 3** in the Director node, set Load Latent's `clip_index` to **2**, Save Latent's `clip_index` to **3**, Random Noise's seed to **2026112803**, and the Save Video prefix to `pi_h3_director/2steps/shot-3/video`. The Director supplies the new prompt and frame count. Run it once. Alternatively, use the ready-made [Shot 3 API graph](api/2step/shot-3.api.json).
5. Join the three saved videos in order at their native speed. Shot 2/3 already have their inherited five-frame picture/audio head removed. Do not trim that head twice.

For four steps, start again with the two files in [variants/4step/](variants/4step/) and follow the same sequence. Their caches live under `pi_h3_director/4steps/`, separate from the two-step chain. The four-step Shot 3 Save Video prefix is `pi_h3_director/4steps/shot-3/video`.

**Start a fresh cache folder for a new story or a changed first segment.** Load reads the completed previous sampler output, never the current sampler's latent. Rerolling a clip overwrites its numbered cache slot, so regenerate its later continuations as well. The normal output folders are `ComfyUI/output/pi_h3_director/2steps/` and `.../4steps/`.

## What connects where

| Purpose | Connection |
| --- | --- |
| Shot plan and assets | Shot Workspace → Workflow Interface |
| Prompt | Interface `prompt` → H3 Reference To Video `prompt` |
| Dimensions / frame count | Interface → H3 `width`, `height`, `length` |
| Independent assets | Interface `ref_image_0` through `ref_image_4` → H3's five picture inputs |
| pi-h3 sampling | Base model → 2/4-step DWD adapter switch → Sigma Shift → Spark → Guider |
| Step count | The **Steps (2 or 4)** integer drives the adapter switch, scheduler and Spark step count together |
| First clip | H3 conditioning → Guider; sampler output → Save full AV latent |
| Continuation | Load previous full AV latent → Motion Context `context_latent`; current H3 conditioning → Motion Context → Guider |
| New sampling latent | Current H3 reference node's latent → Sampler, separately from the context conditioning |
| Decode / trim | Sampler output → DWD Decode + audio VAE decode → Motion Context Trim → Create/Save Video |

The saved context is the **full sampler AV latent**, not the DWD pixel output. These continuations use **5 video frames / 18 audio context frames**, at the same 1248 × 704 resolution. Only the picture head is five frames; the audio window is configured separately. The Trim node removes the native pinned head from picture and sound together.

## Dependencies and models

- [ComfyUI](https://github.com/Comfy-Org/ComfyUI) with native MiniMax H3 and current math/switch nodes.
- [Director / ComfyUI-ShotWorkspace](https://github.com/ai2764/ComfyUI-ShotWorkspace).
- [ComfyUI-piFlow](https://github.com/Lakonik/ComfyUI-piFlow) and its [pi-H3 model/setup guide](https://github.com/Lakonik/ComfyUI-piFlow/blob/main/docs/piH3.md).
- [Spark-H3](https://github.com/zechengtang/Spark-H3/blob/main/comfyui/README.md), including matching compiled kernels. These files use the **SM89 / RTX 40-series** node. For another supported GPU family, select its matching Spark node and installation.
- [ComfyUI-H3-Motion-Context](https://github.com/NikoDemon80/ComfyUI-H3-Motion-Context).

| Folder under `ComfyUI/models/` | Filename used in this example |
| --- | --- |
| `diffusion_models/` | `minimax_h3_ref2va_pruned_int8_convrot.safetensors` |
| `text_encoders/` | `qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors` |
| `vae/` | `minimax_h3_video_vae_int8_convrot.safetensors` |
| `vae/` | `minimax_h3_audio_vae_fp32.safetensors` |
| `loras/` | `pi_h3_2step_dwd_adapter_int8_convrot.safetensors` |
| `loras/` | `pi_h3_4step_dwd_adapter_int8_convrot.safetensors` |

Model weights are downloaded separately and retain their own licenses. Select matching installed filenames if your distribution names them differently. This episode uses native **Ref2AV / REF2VA** with five pictures; the official pi-H3 starter workflows use **FL2VA**. These are distinct conditioning paths. DWD skips video VAE **decoding** here; a video VAE remains connected for reference/context preparation, and an audio VAE still decodes sound.

The recorded generation environment was ComfyUI **0.46.3**, Python 3.12, PyTorch 2.12 / CUDA 13 and Spark-H3 0.2.0 on one RTX 4090 24 GB. [environment.json](environment.json) records the tested revisions. Check the upstream installation guides when combining versions, especially Spark's compiled kernels.

## Recorded result

| Condition | Delivered film | Sum of its three generation times |
| --- | ---: | ---: |
| 2 steps | 25.0 s | **183.2 s** |
| 4 steps | 25.0 s | **268.7 s** |

The four-step sequence took **1.47×** the generation time of the two-step sequence. Prompts, seeds, five assets, resolution and context windows were matched. These totals sum the three clips selected for each film; the earlier prompt/window calibration attempts are listed separately in [generation-attempts.json](evidence/generation-attempts.json). See the [per-segment timings](evidence/timings.json) and [frame budget](evidence/frame-budget.json).

Four steps reduced visible errors in this example. Both versions retain synthetic texture/saturation and some residual water from a stationary spout. The films use direct joins at 1× without crossfades or frame morphing. The workflow package was prepared from those executed graphs with portable cache paths, fixed seeds, a shared step control and simplified first-clip wiring; publication checks cover node schemas, links, inputs and UI/API consistency without submitting another GPU generation.

The **17.6-second** figure in the episode title belongs to the separate **five-second I2V test**, not to this 25-second Director film.

Assets in this example were AI-generated for this demonstration. No private voice references, credentials, model weights or generated latent caches are bundled.
