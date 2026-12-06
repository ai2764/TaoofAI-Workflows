# H3 Kung Fu — courtyard workflow and production example

[中文](README.zh-CN.md) · [Dependencies and credits](DEPENDENCIES.md) · [Review / verification](REVIEW.md)

This is a **workflow sharing package**, based on existing ComfyUI nodes and third-party models. It adds no independently installable custom node. Wushu is by Jojocodex; BUNNY is by FourBunny / JOKER141. The episode's contribution is the adapted workflow, reference preparation, prompts, selection and edit.

## Import and inputs

1. Install the matching dependencies in [DEPENDENCIES.md](DEPENDENCIES.md). No installer or model weights are included.
2. Copy the **contents** of [inputs/](inputs/) to `ComfyUI/input/hk-kungfu/`, retaining filenames. The ten files include six actual reference pictures and four silent guide clips; their hashes and provenance are in [assets.json](provenance/assets.json).
3. Drag a numbered `.json` into ComfyUI. Select your installed model files in each loader. Importable UI JSON and executable API JSON are separate formats; do not submit the UI canvas as the `/prompt` graph.
4. The UI prompt escapes literal braces as `\{` and `\}` for ComfyUI dynamic prompts. Its queued text should equal the corresponding API's six-field JSON string. When editing, preserve those escapes or use the API. Do not paste the escaped UI string into API requests. See the [official implementation](https://github.com/Comfy-Org/ComfyUI_frontend/blob/main/packages/shared-frontend-utils/src/formatUtil.ts).
5. API clients submit the object from `api/*.api.json` as the `prompt` member of the request body. Change filenames, output prefix and seed as needed. Import/structural checks do not establish reproducibility on another installation.

| UI / API | Purpose | Frames | Low → high | Inputs |
| --- | --- | --- | --- | --- |
| [01 first clip](01-first-clip.json) / [API](api/01-first-clip.api.json) | Actual original introduction | 192 | 512×288 → 1024×576 | Two-men courtyard Picture1 |
| [02 original action](02-original-action.json) / [API](api/02-original-action.api.json) | Actual original approved core | 243 | 512×288 → 1024×576 | Same Picture1; separately generated and edited |
| [03 request opening](03-request-opening.json) / [API](api/03-request-opening.api.json) | Added request before the intro | 158 | 512×288 → 1024×576 | Courtyard P1, indigo portrait P2, burgundy portrait P3; intro-head39 at frame119 |
| [04 main continuation](04-continuation-main.json) / [API](api/04-continuation-main.api.json) | New round after original action | 243 | 512×288 → 1280×704 | Indigo turnaround P1, burgundy turnaround P2, empty yard P3; actual-tail22 at0 |
| [05 ending continuation](05-continuation-ending.json) / [API](api/05-continuation-ending.api.json) | Finish the selected main | 158 | 512×288 → 1280×704 | Same three pictures; selected-main-tail22 at0 |
| [06 episode source](06-episode-source.json) / [API](api/06-episode-source.api.json) | Teaching production graph, 39 nodes / 61 links / seven groups | 192 | 512×288 → 1280×704 | Historical turn-a references and its own guide, not the final v34 main prompt |

The five actual segment graphs have successful source execution history. Their publication changes replace staged asset names and output prefixes; model settings, seeds, prompt text and API wiring are retained. Source hashes, parameters and input-slot mappings are in [workflow-manifest.json](provenance/workflow-manifest.json). The teaching graph is labelled separately and is not claimed to have generated the final film. No 640×352 variant is invented.

## Example: five generations, then an edit

[View the approved 37.96-second scored V35 example](https://drive.google.com/file/d/1jX0HmBUM31BQ1OHaE4J1BedaFyWJOSEE/view) (existing Drive link; recipient access has not been verified). The video and music are not redistributed in this repository.

All five exact [six-field prompts](prompts/) and actual reference inputs are included. Read [the five-segment EDL](example/final-five-segment-edl.json), [original prefix EDL](example/original-prefix-edl.json), [V34 master EDL](example/v34-master-edl.json), and [guide extraction ranges/command](example/tail-guide-provenance.json). Ranges are zero-based and end-exclusive, 24 fps:

| Timeline frames | Selected source range | What the audience sees |
| --- | --- | --- |
| 0–119 | Request opening 0–119 | Request to practise |
| 119–311 | Original intro 0–192 | Entire existing introduction |
| 311–554 | Original action 0–243 | Entire approved core |
| 554–775 | New main 22–243 | New round, guide overlap removed |
| 775–911 | New ending 22–158 | Short response, release and separation |

Save your outputs using the names in the EDL when rebuilding the edit. The bundled main guide is the **actual** original assembled tail [532,554). The ending guide is the selected main [221,243). For a new generation, extract its actual last22 frames and replace the sample ending guide. The request opening uses a **39-frame suffix** at frame119, not a tail22 continuation.

The final master scales the original 1024×576 front section to1280×704; only the new main/ending are native704. V35 adds [Suno music](https://suno.com/song/f869271e-f173-49f8-b38f-fbdd50eaabb1) to V34's picture edit. Account/subscription and redistribution rights for that music were not established, so no music or scored video is bundled. No external/private actor-voice input is present in the published graphs. Spoken lines in the opening/intro are model-generated prompt content.

## Why two Add Guide paths?

```mermaid
flowchart LR
  P[Three reference pictures + six-field prompt] --> R[H3 Reference To Video]
  T[Silent actual tail22] --> I[Get Video Components: images]
  R --> L[Add Guide low: latent14.1]
  I --> L
  L --> B[Bridge alpha0.1 → Guider → low sampler]
  B --> U[Separate AV → learned video latent upscale → concat AV]
  R --> H[Add Guide high: positive14.0]
  U --> H
  I --> H
  H --> HB[Bridge alpha0.1 → high Guider]
  U --> S[High sampler latent input]
  HB --> S
  S --> D[Decode video/audio → Save Video]
```

Video VAE connects to **both** Add Guide nodes. Low guide uses low latent14.1; high guide uses upscaled AV latent25.0. Add Guide outputs conditioning, not sampler latent. The high sampler must receive its high-pass guider. Guide audio is not connected. This is visual multi-frame conditioning, not Motion Context latent caching, Motion Repair, pixel copying or a hard identity lock. Each pass uses the same configured12-step simple/Euler schedule plus the existing sigma-refiner tail; it is not a split24-step schedule.

## Limits and reuse

The source QC records [main](example/main-a-observed-qc.json) and [ending](example/ending-a-observed-qc.json) disclose imperfect contact anatomy, a brief guard pause, an imprecise planned kick and a short wrist-control interval. Original opening/intro contain performance and spacing imperfections. Fixed seeds do not guarantee the same result across builds, weights, kernels or hardware. Prompts describe intent; the EDL and observed QC describe the selected result.

Prompt support is available in the separate [ai-video-skills collection](https://github.com/ai2764/ai-video-skills): H3 Fight is the upstream model/prompt-library skill; Hong Kong Action Camera addresses coverage, editing and QC. They are not node dependencies, and their libraries do not turn into another skill.

Read the [verification scope and remaining dependency rights gaps](REVIEW.md) before installing or redistributing dependencies.
