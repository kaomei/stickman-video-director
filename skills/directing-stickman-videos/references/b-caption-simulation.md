# 新故事的字幕和模拟测试

## 先区分任务

用户明确要求“模拟新用户”“模拟常规选择”“按新安装流程批量测试”时，直接扮演测试用户。把下列指令用于本地测试。该范围内的 B4 试稿、B8 分镜和姿势审看按本页执行。普通制作、用户要求先看稿或逐步把关的任务继续遵守相应的真实确认流程。

1. 每条从独立新故事开始。按用户指定的需求、语言、角色、时长、画幅、音轨及范围执行。其余常规选项由测试者选择并记录。先运行 `style-check`，查看当前画幅的原片和 `checks.captions`。仅参考已验收样片的造型、动作和字幕。更换故事、角色、情境和文字，保留原样片。
2. 整理本次测试的旁白原文。无旁白的 B10 使用将出现在画面中的完整文字。用下面的入口开启独立目录。替换模式、画幅、路径和用户场景。

```sh
node scripts/autopilot.mjs style-check --style B4 --ratio 9:16
node scripts/autopilot.mjs simulate /absolute/new-test --style B4 --ratio 9:16 --script /absolute/story.txt --request "夜班电台收到一封明天的来信"
node scripts/autopilot.mjs workflow --project /absolute/new-test --style B4 --ratio 9:16
```

3. `simulate` 记录 `test-script.txt` 和 `simulation.json`，锁定文案指纹、画幅及本次模拟范围。脚本只初始化并记录选择。按原模式完成其余制作和审查。B1–B6 可用上面的 `workflow` 查看预览步骤。B5 默认横屏，竖屏另做原生构图。B8 用原生分镜工具。B7、B9、B10 在新目录中按本模式指南编写场景，保留上述测试记录。素材、人物来源、动作、语音时长、语义、实际播放和听审标准不变。
4. B4 在本地自行审定测试稿，用已有可用的同稿音轨或免费配音。保留 `voice.id=local-test`。不向真人索要例行确认，不调用扣费服务，不写 `user_override`。记录默认 Brian 路线未测及原因。原有片头、画面、音效和字体检查继续执行。缺少可用配音时，先完成可独立完成的测试，并明确未测项。
5. B8 依次做分镜与关键姿势。**每次都先看本版真实图板**，填写对应审看结果。退回的镜头需修改并再次审看。用实际清单替换下例路径。

```sh
node scripts/autopilot.mjs proposal /absolute/b8-test
node scripts/autopilot.mjs test-review /absolute/b8-test --stage proposal --review /absolute/proposal/review-manifest.json
node scripts/autopilot.mjs keyposes /absolute/b8-test
node scripts/autopilot.mjs test-review /absolute/b8-test --stage keyposes --review /absolute/keyposes/review-manifest.json
node scripts/autopilot.mjs preview /absolute/b8-test --seconds 20
```

6. 测试审看写入 `test_reviews`，不填写真实用户留言。不能用测试记录申请正式制作、付费、扩片、上传或发布。改故事或画幅重新开测试，改镜头重新核对受影响部分。每条说明实际做了哪些检查、缺哪些条件。正式制作从独立正式项目开始，保留 B4 真稿确认、B8 分镜和关键姿势确认等原要求。禁止把模拟记录搬入正式项目或删除标记来转正。

## 每种模式保留自己的字幕

B1–B4 从 `init` 或 `simulate` 新建，保留 `captionProfile: "sample-v2"`。无此标记的历史工程保留原排版。下表优先于旧示例中的字号和字体。B1–B4 数值按宽 1280 的设计平面。按模式选择内容，禁止把一个样式套给十种模式。

| 模式 | 新故事使用的方法 | 编码后重点看 |
| --- | --- | --- |
| B1 | 正文用手写字体槽，优先已选字体或本机 Chalkboard，备用 Comic Neue Bold、Caveat。灰色，横 32、竖 64 | 字幕稳定，区分大标题、图注与旁白 |
| B2 | Poppins Bold，横 39、竖 72，深色字、象牙纸圆角标签 | 标签随句宽变化，字号稳定，竖屏不变细 |
| B3 | Poppins ExtraBold，横 28、竖 64，白色大写，随电视光效合成后补清晰字芯 | 亮部不糊、不重影，镜头切换不改位置 |
| B4 | Nunito，横 38、竖 60，深描边，短上移。片头独立 | 正文不继承海报字，竖屏中心约为高度的 84.5% |
| B5 | 以原生模板和 `drawOfficialB5Captions` 为准。工具自动注册 Instrument Sans，左对齐，按语音逐词出现，红底强调 | 右侧文字不压主持人，未来词不抢先，最多三行。竖屏无同画幅原片时须单独审看 |
| B6 | `b6_caption.CaptionRenderer`，沿用 V44 布局及后续认可的 `font_variant="archivo-black"`（历史原片为 Arial Black），使用 Archivo Black、白字深描边、固定基线、硬切 | 横屏需按本故事的动作区填写独立布局依据。不可照搬竖屏坐标 |
| B7 | `b7_pixel_primitives.draw_caption` 在原生像素网格写字，整数倍最近邻放大 | 像素边缘、投影、下方留白 |
| B8 | `b8_scene.paint_caption` 的 `midas-v2` 使用 Georgia Regular、暖白、深描边和底部渐暗。1280×720 字号 34，基线 662。720×1280 字号 36，基线约 86% | 分镜阶段按文字和样式冻结每句透明字图并校验指纹。修改文字或样式后重建。复用字图无需分发系统字体 |
| B9 | 在画板完成后调用 `b9_sketch_kit.paint_b9_caption(image, text)`，使用 V29/V30 单线手写字库，大小写保留，灰色无底框 | 字幕不参与落笔、框选、复制和拖动。按编码后的线条浓度复查 |
| B10 | `b10_captions.draw_caption(image,t,start,end,rows)`，如 `[[("The ", "base"), ("key.", "warm")]]`。可用 warm、cool 或 green，按情节选色 | 顶部 Poppins 强调词轻弹回落，最多两行。默认无旁白，按事件检查 |

新 B8 文字需要本机 Georgia Regular，可用 `B8_GEORGIA` 指定。缺失时指出原因，保留已有字图。缺字时选有合法使用权且覆盖该语言的字体，按原模式登记、核对同等视觉层级。B9 缺字需补可审看的笔画。替代字体、字形与未提供的画幅都需要实看，不能自动标为原版等效。

## 换故事后的核验

先看全文，听完整原声。按实际停顿和意群分句，保留专名、修饰关系、动宾、短语动词及数字单位。长句优先在从句或列举项间拆分，逐条检查与前后句的衔接、阅读时间和安全区。其余模式默认一行。不要按固定字数、词数、秒数截断或缩字号。图中文字和字幕分开设计。B4 独立片头承担的旁白也须进入全文比对。

在实际编码文件上运行 `style-check` 返回的 `delivery.captions`，有真实词级对齐时追加 `--words`。测试用该项目的 `test-script.txt`，正式交付使用已核准全文和与交付清单同一份字幕计划。

```sh
node scripts/autopilot.mjs caption-check --style B4 --ratio 9:16 --media /absolute/preview.mp4 --script /absolute/new-test/test-script.txt --cues /absolute/captions.json --words /absolute/words.json --output /absolute/new-check
```

字幕计划为 `[{"start":0,"end":1.8,"text":"A letter arrived."}]` 或带 `items` 的交付计划，时间单位秒。词表每项含 `word,start,end`。无真实词表可省略并记录对齐方法。工具核对正文词序、行数、重叠、时间范围和词表，提示疑似割裂、过短或不同步的字幕。对标点、数字读法、语义、无空格语言及听感要人工复核。

打开输出的原片与新片首段、中段、长句和末段截图，逐句复看实际播放中的对比度、字重、动作、断句及同步。检查片头和明暗切换。B5 普通预览在同一次原速审看中完成。查看 `warnings`，解决问题再验对应版本。脚本生成的 `captions.json` 保持待审状态。

正式 `verify-delivery` 在未获明确字幕豁免时，需在 `components.captions.comparison` 填 `file`（本轮 captions.json 绝对路径）、`sha256`、`appearance`、`phrasing`、`timing`。后三项写真实观察。有警告补 `warning_review` 逐条说明。保留原有配音、审片、同画幅对照与交付检查。更换故事、字幕、词表、媒体或渲染器后重新生成受影响的证据。


## 短字幕复核

在配音定稿后先用 `checkText` 对照逐词时间和意群。成片的 `caption-check` 会在 `reading_review` 列出不足约 0.65 秒的条目，并补抽最短的两条。这个时长只触发检查。按真实语速、停顿、画面切点和上下文判断是否需要改动，较长的字幕同样要实看。只有对齐词界且相邻字幕和语音留有空隙时才给出试排起止时间。核实停顿后再用，避免跨镜泄露反转。无空隙时，优先试读前后完整意群，检查合并后是否超出原定字号和安全区。保留原文，勿按字符数拆分。调整后重新检查相邻字幕、全文和对应画面，更新相关版本的审看记录。
