# Dependencies, attribution and rights

No third-party model weights or node implementation code are redistributed. Download from the respective authors, read their terms, and select the installed files in the loaders. Publication of this package does not grant commercial rights to every dependency.

## Node providers

| Provider / author | Required classes | Source / recorded revision | License evidence |
| --- | --- | --- | --- |
| Comfy-Org / MiniMax H3 core contributors | Native H3 Ref2Video, AddGuide, SigmaShift, AV split/concat, loaders, sampler, video/audio decode/save | [ComfyUI](https://github.com/Comfy-Org/ComfyUI); original node schema snapshot is bundled | Core source license applies; exact executed core commit is not recorded here. Matching H3-era dynamic inputs are required |
| Zironic | `H3MemoryOptimization` | [H3-Optimizations](https://github.com/Zironic/H3-Optimizations) | Local provider identified by its git remote and pyproject. No LICENSE was found in that local checkout; do not infer a license from availability |
| 亦诚 / yichengup | `H3SigmaRefiner` | [YCNodes](https://github.com/yichengup/ComfyUI-YCNodes-MiniMax-H3), `efbe83f69ffa97a251a575ce42edc7bf8005da0c` | Local source LICENSE: MIT. Runtime used a small `ComparisonSigma` wrapper; class/port schema retained, wrapper not bundled |
| T8mars / T8 | `MiniMaxH3SemanticBridgeConfigT8`, `MiniMaxH3SemanticBridgeApplyT8` | [T8 nodes](https://github.com/T8mars/comfyui-minimax-h3-audio-T8), `2820d285ce2b563008715a4a04b8b000727f3de7` | Runtime exposed `ComparisonBridge` wrappers around T8 implementation; require these exact classes and ports in your installation, not an assumed latest-version substitute |
| LBH-123-AI | `MinimaxH3LatentUpscaler3D` | [Original latent upscaler](https://github.com/LBH-123-AI/Comfyui_Minimax_h3_latent_Upscaler), `f34cadb19f10fee7e36091b690cac39b4eb40573` | Local node LICENSE: MIT; weights have separate model-card terms |

The three pinned custom-node revisions describe the source checkouts used for comparison/runtime preparation; they are not an exact full environment lock. Recorded schemas are in [node-schemas.json](provenance/node-schemas.json). Runtime local module names are disclosed rather than passed off as newly authored nodes. No installation, environment upgrade, queue submission or CUDA generation is part of this packaging task.

## Model files, in chain order

| Node | Exact selected filename / setting | Author and acquisition source | Terms / unresolved details |
| --- | --- | --- | --- |
| 1 | `Minimax-h3_Singularity_ref2va_Pruned_v1.3_int8.safetensors` | Local Singularity Ref2VA v1.3 adaptation; underlying [MiniMaxAI H3](https://huggingface.co/MiniMaxAI/MiniMax-H3) | Exact Singularity uploader, byte identity and derivative terms remain **unverified**. Do not rename another base and call it equivalent |
| 2 | `qwen3vl_32b_minimax_h3_int8_convrot.safetensors`, type `minimax` | [Comfy-Org MiniMax-H3](https://huggingface.co/Comfy-Org/MiniMax-H3) conversion family | Exact executed file hash/revision not established by this package |
| 3/4 | `minimax_h3_video_vae_fp16.safetensors`, `minimax_h3_audio_vae_fp32.safetensors` | [Comfy-Org MiniMax-H3](https://huggingface.co/Comfy-Org/MiniMax-H3) / MiniMaxAI | Same limitation; follow upstream model terms |
| 6 | `lightx2v_hybrid-4to8step-Turbo_r48_DasiwaREF2VAHybridV1_curveproj1025_compat_v001-T8.safetensors`, model1.0 / clip1.0 | [RunningHubAI conversion/mirror](https://huggingface.co/RunningHubAI/rh-lightx2v-hybrid-4to8step-turbo-r48-dasiwaref2vahybridv1-curveproj1025-compat-v001-t8-lora); original LightX2V / Dasiwa recipe credited by filename | Source metadata did not declare a license. Original-author/license chain still requires clarification; do not redistribute |
| 7 | `wushu_spatial_physics_clean_3000_pruned.safetensors`, model0.3 / clip1.0 | [Jojocodex spatial physics](https://huggingface.co/Jojocodex/minimax-h3-spatial-physics-lora) | Recorded model card: Apache-2.0. This is3000, not the unavailable2500 original-author filename |
| 8 | `wushu_action_v7_fl2va_aitoolkit_adaln_full-int8convrot_bf16te_2000step.safetensors`, model0.75 / clip1.0 | [Jojocodex Wushu V7](https://huggingface.co/Jojocodex/wushu-action-v7-minimax-h3-fl2va-ref2va-lora) | Card says `other`; retain attribution and read author's conditions. Do not label it MIT/Apache by inference |
| 9 | `camera_motion_h3_lora_v1_3000_pruned.safetensors`, model0.3 / clip1.0 | [Jojocodex camera motion](https://huggingface.co/Jojocodex/minimax-h3-Camera-Motion-lora) | Recorded card: Apache-2.0 |
| 10 | `H3_Combat_V2.safetensors`, model0.3 / clip1.0 | [FourBunny / JOKER141 Combat V2](https://huggingface.co/JOKER141/MiniMax-H3-Combat-Base-V2) | Recorded card: `other`; consult upstream H3-community terms |
| 11 | `Motion_Repair.safetensors`, model0.3 / clip1.0 | [FourBunny / JOKER141 continuity repair](https://huggingface.co/JOKER141/MiniMax-H3-General-Motion-Continuity-Repair) | Recorded card: `other`; this LoRA is not the AddGuide continuation mechanism |
| 15 | `t8_compat/BUNNY_H3_ActionLogic_Bridge_V1_T8_Compat.safetensors`, alpha0.1 | Original [BUNNY / FourBunny / JOKER141](https://huggingface.co/JOKER141/BUNNY_H3_Conditioning_Bridge); [T8 compatibility conversion](https://huggingface.co/t8star/Semantic-Bridge-Comfy) | MiniMax H3 Community License Agreement per model cards. Independent BUNNY weights, not a conversion of speach1sdef178's different bridge; original semantic-bridge research is credited upstream |
| 24 | `minimax_h3_latent_upscaler_3d_fp16.safetensors`, inference BF16 | [LBH-123-AI 3D latent upscaler](https://huggingface.co/LBH-123-AI/Minimax_h3_latent_Upscaler) | Recorded model card: Apache-2.0. FP16 storage and BF16 inference differ. Do not substitute the later2D network or `CONSERVATIVE_v5` |

Loader locations: base in `models/diffusion_models/`, encoder in `models/text_encoders/`, VAEs in `models/vae/`, LoRAs in `models/loras/`, bridge in `models/semantic_bridge/t8_compat/`, upscaler in `models/latent_upscale_models/`. The actual configured filename remains authoritative; some ComfyUI distributions use aliases/extra model paths.

[weight-sources.json](provenance/weight-sources.json) retains historical download revisions, SHA256 and LFS verification where available. It includes comparison alternatives for provenance; **only files selected in the graphs/table above are required**. In particular, the recorded newer `3d_conv_v1_bf16` comparison download is not evidence of the older FP16 file's hash. No claim of complete weight identity is made for the unverified local base/encoder/VAE/upscaler files.

## Workflow, inputs and skills

- Adapted double-pass lineage: [Jojocodex's current V7 workflow](https://huggingface.co/Jojocodex/wushu-action-v7-minimax-h3-fl2va-ref2va-lora); [historical RunningHub page](https://www.runninghub.ai/post/2095211630756974594). The local adaptation is not byte-identical to either historical page. A separate explicit license for the upstream workflow JSON has not been located; publication review should resolve that separately from model weights.
- Input pictures are project-generated assets. The original courtyard was generated using built-in image_gen; the two request portraits were edits of generated film frames; the main/ending references are the selected project turnarounds and empty courtyard. User explicitly authorized sharing this episode's production pictures. Hashes preserve exact bytes. The project provenance does not certify external actor likeness rights or give rights to arbitrary replacement references.
- No private reference voices, music tracks, weights or full video are included. The existing scored example is linked, not rehosted. Suno plan/creation-account and redistribution permissions are unresolved.
- [H3 Fight by huangserva / contributors](https://github.com/huangserva/h3-fight): MIT code, CC BY-NC4.0 specified prompt library/media with third-party exceptions. It is optional prompt support, not a custom node or another library skill. [Hong Kong Action Camera](https://github.com/ai2764/ai-video-skills) is a separate local synthesis for coverage/editing; its publication license is pending. Neither skill's license changes third-party model/workflow rights.
