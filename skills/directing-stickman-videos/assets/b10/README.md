# B10：生活哲思风 · 制作参考

深色夜景与暖色生活是同一风格的两个色调分支；可换其他场景和配色，保留同一绘制、动作与叙事方法。默认无旁白，以人物动作、短字幕、背景乐、同步音效和环境声共同叙事。已确认补充参考、旧样片、原音轨与可编辑源码均保留。

## 原生横屏样片

| 深色夜景 · 横屏 V5 | 暖色生活 · 横屏 V1 |
| --- | --- |
| [观看深色横屏](landscape-dark-v5/reference.mp4) | [观看暖色横屏](landscape-warm-v1/reference.mp4) |
| 卧室近景、宽窗夜色到日出、可见插接与次日后果 | 原生餐厅构图、饭菜变凉与放下手机 |
| 16:9 · 1920×1080 · 16 秒 · 60fps | 16:9 · 1920×1080 · 16 秒 · 60fps |

横屏深色 V5 保留 V4 的卧室构图和原音轨，补足手持插头接近、插入手机和充电反馈。暖色 V1 以滑屏、温度下降和放下手机串起餐桌故事。两版均已通过全片原速审看和最终音轨听审。

横屏源码在各自 `source/` 中，复制到外部工程运行 `python3 build_landscape.py`。V4 顶层时间线的 `aspect_ratio` 已纠正为16:9，与1920×1080和`ratio`一致；原V4媒体不变，嵌套的竖屏来源档案仍是历史资料。

深色横屏V1因全景过杂、人物弱、右侧客厅无叙事作用被否定；V2聚焦人物后背景仍单调；V3补充统一材质与光影；V4扩大窗外视野，黑夜、黎明和太阳升起与时钟呼应。旧文件原样保留，不作最新完整通过基准。

## 竖屏 · 制作参考

| 深色夜景 · V20 插接与两行结尾 | 暖色生活 · V7 |
| --- | --- |
| [观看当前深色修订](dark-v20/reference.mp4) · [V19](dark-v19/reference.mp4) · [原V18](dark-v18/reference.mp4) | [观看暖色样片](warm-v7/reference.mp4) |
| 冷白微光人物、可见插接、夜间空间与次日后果 | 柔白人物、暖色餐桌与饭菜变凉的后果 |
| 9:16 · 16 秒 · 60fps · 背景乐与动作音效 | 9:16 · 16 秒 · 60fps · 背景乐与动作音效 |

V20继承V19两行语义结尾，局部修复开头充电接触；保持原镜头、字体与完整AAC。用户已确认本条V20插接动作与两行结尾的画面效果，以及上方暖色横屏V1的构图、人物焦点和叙事节奏；[确认记录](review-fixes-20261115/user-visual-confirmations.json)绑定各自成片指纹。2026-12-10，用户确认原速看完并听完全部四条，接受当前四版。[四条成片及验收记录](release-readiness.json)。按已有主页惯例，竖屏保存在制作参考页，不增加主页竖屏展示。横竖版原生安排场景、人物、道具与文字，不能用裁切或拉伸冒充适配。

## 规格与检查

- [制作标准](../../references/b10-scene-storytelling.md)
- [六项硬性验收](../../references/b10-scene-storytelling-acceptance.md)
- [动作、步态与镜头标准](../../references/b10-performance-direction.md)
- [已安装工作流](../../references/b10-installed-workflow.md)
- [参考指纹、元数据与批准范围](reference-index.json)
- [当前发布准备状态](release-readiness.json)
- [本轮局部修复证据](review-fixes-20261115/README.md)

冷色V18有风格反馈；暖色顶部减轻遮罩的预览获准应用，V7随后交付。保留这些原批准范围，不推定为各新输出或其他尺寸的全片批准。旧模型视听分析、时间戳、测量、抽帧证据见[先前审查](review-evidence-20261115/README.md)，其绑定的历史输出不改。当前四版的原速审看、最终音轨听审、六项审核与通用完整性报告见[发布验收记录](release-readiness.json)。

## 离线源码与声音复用

在运行前检查源码，把选中 `source/` 复制到外部项目目录。依赖Python3、Pillow、NumPy、FFmpeg/FFprobe；音频合成另需SciPy，安装遵循当前授权。不要在已安装Skill资产中写渲染输出。

```sh
python3 -m pip install -r requirements.txt
python3 build_video.py
```

深色原音频另存于 `dark-v18/audio-editing-archive/`，含原分轨、16秒PCM及历史配方，见[来源审查](source-audit/README.md)；旧脚本的兄弟目录依赖按档案说明处理。V20/V5画面修改继续原样复用 `audio.m4a`。暖色V7保留原音频母带、对齐分轨、合成程序、共用cue和字体许可；仅改画面时不得无故全量重做声音。

Poppins字体附完整SIL OFL；其他语言核验实际字形覆盖与许可。程序音源的来源按实际档案记录，不据此承诺Content ID安全。新故事的外部音乐/SFX执行B模式来源、许可与必要署名规则；不无故替换已认可样片配乐。

## 已确认补充动作参考

[雨站V3](performance-rain-v3/README.md) · [观看10秒竖屏](performance-rain-v3/reference.mp4)：完整身体演出、可见选择后果、连续步态与收步、手持接触。

[先种下，再等待V3](performance-seed-v3/README.md) · [观看18秒竖屏](performance-seed-v3/reference.mp4)：全身因果动作、有动机的细节切镜、醒目语义短字幕、放大日数与环境/结果互相印证的时间流逝。

两条画面均获用户确认，只补充内部制作方法，不增加主页样片，不改变四条主片的审核状态，不推定编码实听或发布授权。原源码、许可与分轨完整保留。

四条主样片的当前版本、指纹和审片范围见[发布验收记录](release-readiness.json)。
