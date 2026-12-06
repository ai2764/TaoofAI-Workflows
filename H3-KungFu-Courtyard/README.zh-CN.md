# H3 功夫：旧庭院双工装男工作流与制作示例

这是现有节点组成的**工作流分享包**，不另建原创节点仓库。Wushu 属于 Jojocodex，BUNNY 属于 FourBunny / JOKER141；本期整理的是适配图、素材、提示词、选片和剪辑过程。[完整说明及链接](README.md) · [依赖与署名](DEPENDENCIES.md) · [核验与许可缺口](REVIEW.md)

## 导入

1. 将 `inputs/` 内十个文件复制到 `ComfyUI/input/hk-kungfu/`，文件名保持不变；包含实际六张人物/场景参考图与四个无声引导片。
2. 在 ComfyUI 导入编号 UI JSON，按依赖表选择自己安装的模型。`api/` 是独立 API 执行图，提交时放入 `/prompt` 请求的 `prompt` 字段。
3. UI 提示词的花括号有反斜线转义，防止 dynamic prompt 剥掉 JSON 括号；API 中仍是原始六字段 JSON 字符串。两种显示形式不要混贴。
4. 01 是原介绍首段，02 是独立生成的原核心打斗，03 是请求开场，04/05 是实际双路 AddGuide 续拍/收尾；06 是教学生产源图。五段实际图有成功执行记录；重新整理的 UI 没有新增 CUDA 出片。

## 真实参数与示例

- Singularity v1.3 INT8 底模；Wushu V7 模型强度0.75；BUNNY V1 T8兼容 Bridge alpha0.1。完整模型文件名、LoRA顺序/强度、seed、节点来源见 `provenance/` 与依赖表。
- 全部低采样512×288；原开场/介绍/核心高采样1024×576，新main/ending及教学图高采样1280×704。每遍配置12步并保留 SigmaRefiner 的尾部细化。不是640×352，也不是前后各半的24步。
- 04/05 用实际前段22帧，分别在低/高latent上用AddGuide重新编码，再各走Bridge/Guider。引导音频不接入，也不是像素拷贝或Motion Context缓存。
- 03 用原介绍开头39帧在生成时间轴119帧处做后缀引导；不能把它写成tail22。
- [本期认可V35扩充示例](https://drive.google.com/file/d/1jX0HmBUM31BQ1OHaE4J1BedaFyWJOSEE/view)：911帧、24fps、37.958秒，由五段剪辑而成。Drive访问权限未在本次验证。

`prompts/` 保存全部真实六字段提示词，`inputs/` 保存实际输入副本，`provenance/assets.json` 记录SHA256与来源。`example/final-five-segment-edl.json` 是完整五段时间轴；另有原前段EDL、V34主EDL、tail22帧区与ffmpeg截取命令。原前段最终放大至704，新段原生704；V35只是对V34画面加配乐，不是一条提示词一次生成。

换seed/提示词生成自己的main后，ending必须从**实际选中的新main**重截最后22帧。样例ending尾帧仅复现本期素材链。先验看接缝再删重复22帧，不把AddGuide当硬锁定。

本期图片分享已获用户明确授权，原场景为image_gen生成，头像从本期生成帧编辑，后续定妆/空场沿项目素材链记录。没有打包权重、私有声音、Suno音乐或带配乐成片；音乐的账户授权/再分发权未核实，保留链接。第三方模型和上游workflow授权缺口见核验文档。固定seed不保证跨环境精确复刻；接触、踢法、停顿与短暂腕控等局限保留在实际QC中。
