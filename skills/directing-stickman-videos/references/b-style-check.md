# B1–B10 样片校准与复核

For new stories inspect `checks.captions` before composing. Use `delivery.captions` alongside `delivery.compare` and follow the [encoded caption review and test route](b-caption-simulation.md) before verification.

B1、B2、B3、B5、B6、B9、B10 按[动作检查](b-action-review.md)安排关键姿势。用 --beats 指定片中的实际秒数复核。

先按[分画风参考来源](b-reference-roles.md)核对通道、时刻和局部表演。再看所选模式的 `source_policy`。用生图模型制作的素材必须保留[结果与参考图记录](b-art-results.md)，再按当前模式核对画面。

从已安装的 Skill 目录执行。按实际选择替换 B2 和画幅。命令离线运行，适用于全部十种画风。它只解决基准和复核问题，制作仍走各自的入口。

```sh
node scripts/autopilot.mjs style-check --style B2 --ratio 16:9
node scripts/autopilot.mjs style-check --style B2 --ratio 16:9 --media ../story/preview.mp4 --output ../story/review-01
```

1. **画之前**。按 [风格索引](b-style-profiles.json) 核验参考片的 SHA-256，先看同画幅的认可样片，再读对应风格的制作、角色、表演与声音规范。其他画幅可对照角色和表演，B3、B6、B8 还要核对光影。构图和安全区始终按目标画幅设计。B5 竖屏需单独设计并核对安全区。B6 优先看 V44 表演。B8 看角色板与 Midas 动作。B9 结合两个鼠标操作展示案例。B10 在同画幅中选择适合故事的色调。
2. **先画代表动作**。保留人物轮廓、线宽、色调、字幕样式与交互节奏。先将开场、接触或反应、结果这三个实际姿态与样片并排检查，再扩展。B2 检查白圆头、独立点眼、细线和物件景别。B3 人物看无五官粗剪影，动物看独立体形。两者不能套用对方的画法。样片剧情、机位、镜数、特效和声音次数不自动成为新故事的硬规则。
3. **编码后**。拼板保留参考原比例。B10 只列同画幅冷暖两套。B5 没有已认可的竖屏基准，竖屏另查构图和安全区。B3 的 review.json 另列出每个影片的 full_resolution 原尺寸 PNG。使用新的输出目录。打开 compare.jpg，上面按 review.json 顺序排列参考，下方为当前视频。每行等分六段取中间帧。另抽二十个时间点诊断外围构图和变化量。低变化可能来自留白、黑底或有意停顿。警告只用于定位，不能据此强加转场，也不能用未报警证明画风正确。
4. **复核**。按原速带声检查动作过程、角色比例、接触、遮挡、字幕断句与音乐拟音。记录问题的具体时间及修复结果。技术检测、人工观感、用户批准分开记录。无法连续审看听审时说明范围并保留待审状态。已经认可的旧成片不自动重做。

参考丢失或校验失败时，先核对所安装的版本与对应文件。禁止自行更新哈希掩盖缺失，也不把参考片重新编码当作新故事。

## 光影与材质

画之前分别选定角色、环境和最终成片的依据。记录参考片和时间、主光方向、最亮处、中间调、暗部细节、用色范围与边缘质感。在最终画幅先核对一张有明暗交叠的代表画面，再扩展到其他动作。用到生图时，分别指定角色板和环境样片的用途，保留实际传入的参考文件、提示词及已知的模型信息。无法核实的版本写未知。跨批次复用已确认参考，避免只以上一张新生成的图为依据。

B3 用代码绘制。原始参考可用时，按原始参考校光。竖屏也要对照狗与夜间信号两条公开样片。检查原尺寸的白色主体、灰阶遮挡、暗部光晕、左右微色差和字幕，再检查手机尺寸。缩略图只用于定位镜头。B6 的场景质感要单独看认可成片，B8 分开核对神话角色板、Midas 的分层光影和动作。保留每个风格各自的用色和材质。

## 生图与局部修复

先读 `documents`，打开 `artwork` 和 `references`。先在已授权的作品里做最有可能跑偏的一个动作，按实际画幅检查准备、接触、结果。将它和基准的头身比例、线条、颜色、阴影、接触点逐项对照。发现偏差就按 `checks.repair` 修该层。保留通过的原画、声音和时间，不默认追加审批或重复付费。

`art-brief` 仅在本地准备文字和路径。用本次镜头的动作、构图、视角、接触边界和留白替换下面的示例。禁止把样片剧情写死到新故事。完整要求继续遵循对应制作指南。

```sh
node scripts/autopilot.mjs art-brief --style B2 --asset plate --prompt 'Rain behind a café window. Keep an open aisle on the left and room for an umbrella stand.'
```

- 使用内置生图时，将返回的 `prompt` 作为完整提示词，逐张附上 `references` 里的实际图片。工具无法接收图片时，暂停依赖该参考的生成。只写文件名无法传入像素。
- B1、B2、B4、B5、B6、B8 优先沿用用户选定或可用的内置生图工具。需要推荐 API、无法按要求生图，或核对提示词和参考图后画风、人物仍与样片不符时，按[服务选择说明](recommended-api-providers.md)推荐 APIMart 的 GPT Image 2.6 Sunburst（`gpt-image-2.6-sunburst`）。未经授权不得切换服务、上传参考图或付费。
- 使用 `apimart-image.mjs` 或 `gemini-media.mjs` 时，在已获授权的原命令里加 `--b-style B2 --asset plate --reference assets/b2/approved-style-board.jpg`。每张参考各用一次 `--reference`。这些参数会在提交前合并画风说明、核对指定参考，并在请求记录中保存实际文字和图片指纹。遗漏整组 B 参数会走通用接口，无法自动识别画风。不得把未授权的私人图像交给外部服务。
- B1 可选 `character/prop`，带两张原始依据。B2 可选 `plate/prop`，背景保留纸色和分层空间，人物、字幕、标题、箭头、手持物分开。B4 可选 `scene/plate`，用 `--reference` 指明五张手套原画中与本镜最相关的一张或多张，自动合入原版绘画规范。
- B5 可选 `character/prop`，指定主持人时同时沿用其获准身份图。笔触参考只控制线条和形状。B6 可选 `character/plate`，检查 V44 的光照和表演，角色参考不应把人物带进空景。B8 可选 `character/plate/prop`，保留原生 `prompts` 的镜头内容与角色绑定。人物整姿另附获准身份图，诸神先建立相应三视图。工具核对文件，身份和姿势须看实际图。
- B3、B7、B9 走代码绘制。B10 走项目内的分层场景制作。不要把通用生图说明套给它们。

## 词时与动作

B1、B2 对随旁白出现的文字、箭头和重点道具，依据完整录音的实际词时设置 `layer.from` 与对应关键帧。`wordAt` 使用影片时间。`relWordAt(words, shot.start, word, {lead, shotEnd:shot.end})` 返回镜头内时间。`lead` 是词时表相对影片的实际偏移，已计入片头时填 0。同词重复时按镜头内从 0 开始的 `occurrence` 选择。按语义和发音停顿整理字幕，检查相邻句、原稿与全片，自动分组只作草稿。

将有明确对应词的图层写到工程 `project.json` 的 `word_cues`。下例仅展示字段。`shot` 从 0 开始，`layer` 对应那一镜中的唯一图层 ID。`file` 接受词数组或含 `words` 的文件。

```json
{"word_cues":{"file":"vo/words.json","lead":0.32,"items":[{"shot":3,"layer":"gap","word":"gap"}]}}
```

`validate` 和渲染会把词时表纳入指纹，错过目标词超过一帧会中止。`not_measured` 表示缺少绑定。不要把画到背景上的标签登记为独立动作。合成、透明度、遮挡和未登记部分仍须看实际视频。B2 用 `withB2Action` 或同步关键帧让空景、人物、物件和渐显的手绘箭头在同一空间移动。字幕留在画面安全区。静镜按剧情选用。

## 复核实际文件

`style-check` 的 `delivery` 包含完整参数。先生成拼板，再沿用该画风自己的审片和完整性记录。完成后对实际送审文件执行下列离线核对。把占位路径换为本次文件，正式成片用 `final_delivery`。单独运行 `b-delivery-completeness.mjs check` 仅核对记录内部。

```sh
node scripts/autopilot.mjs verify-delivery --style B2 --ratio 16:9 --scope local_preview --media ../story/preview.mp4 --comparison ../story/review-01/review.json --report ../story/completeness.json
```

- B3 看 `lighting_review` 与 `full_resolution`。新建工程从 0.37 起步。原片可用时以原片为先。`source_study` 只保存原片 6 帧的统计值，不含私有素材。原尺寸抽取候选 3 帧，按短边 720 折算，量白边向暗侧 4 和 12 像素相对 40 像素的亮度差。原片的外圈光比两支公开样片强。即使读数超出两支公开样片的范围，也要看具体边缘再决定是否调整。亮度随场景和压缩变化，提示只定位偏差。查看白芯、暗底、光晕和字心，再原速带声看手机尺寸。
- B5 普通预览仍只做一次实际带声审看并记短评，无需正式 JSON。严格预览加 `--strict-b5` 并核对正式记录。成片必须核对正式记录。
- B6、B8 加 `--project` 指向实际工程目录。B6 渲染输入须与工程内容相符，B8 重新核对作品与逐镜指纹。B8 的工程仍为 schema_version 1。视觉复核使用第 2 版，每镜记录镜头语言，整片另核对静音时能否看懂因果。送审片不能充当自己的参考。已有独立脚本的试片仍可供研究，不能据此宣称安装流程通过。
- B7 在实际像素画面检查手物落点和结尾逐字声画。B9 加 `--project` 指向实际声音计划所在目录。核对选中、复制、拖放和落点，以及笔是否让位。存在音乐来源清单时核对曲名、署名与源文件。B10 的字幕、动作、音乐、拟音用同一时间轴的唯一 ID。记录计算帧数、保存帧号与观看区间，分别说明。
- 报告与影片、参考、拼板或工程不符时只更新失效部分。未能播放、未听完、缺少必要验收或发现偏差，保留待验状态，写明时间和缺项。通过核对只说明记录对应，用户批准与发布授权另计。
