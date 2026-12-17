# 换故事时保留原版画风与动作

只读当前模式。根据本次所选画幅打开原版样片和字幕对照，先画一个有因果的动作，检查动作前、发生时、结果停住时的画面。每次换故事重定台词时间、道具、角色和镜头，不复制上一个工程的人物和时间表。沿用所属模式对素材来源、角色生图、配音、审片和授权的要求。

## B1–B4 试画

优先用内置图层。确需定制绘制时，在用户工程内编写和检查本地代码。导入安装目录的 `scripts/autopilot-render.mjs`，直接复用原版相机、分层和 sample-v2 字幕。不要复制修改渲染器。项目清单只放数据，不加载脚本。用如下方式在内存试画。

```js
// Add {type:'group', id:'actors', children:[]} to the relevant study shots.
// project is the current loaded sample-v2 study. Preload the approved art.
const frame = await painter(project, {
  storyLayers: new Map([['actors', (ctx,t,{localTime,shotId,plane}) => {
    drawCurrentShot(ctx, shotId, localTime, t, plane)
  }]])
})
const canvas = frame(timeInSeconds)
```

回调只同步绘制组内画面，使用当前组坐标，遵循可见时段、父级变换与遮挡。每镜每个名字仅留一个空组，B4 开场禁用。不要在回调中重绘字幕或重复加显像滤镜。普通命令行不会执行回调。交回普通工程时用模式允许的素材、图层和关键帧落实试排，去掉空占位，按原生入口重新验证。试画、局部截图和数值记录都不能替代成片或签发审片结论。

- **B1** 画出实物的支点、受力处、变化前后的形态。人物保持完整姿势。按讲到的词让标线、物件或数值变化，定住让人看到结果。用 `fixedPose` 检查，换故事先去掉人物看因果还在不在。
- **B2** 先看无动作的薄彩底画和纸纹，人物与道具共享细墨线。用 `scripts/b-staging.cjs` 的 `shotView({focus:[x,y],center:[cx,cy],zoom})`。把底画、前景、附着物和遮罩放进同一个 `view.draw(ctx, paint)`。用 `view.project([x,y])` 把接触点投到画面中，比对推近前、中、后三处。避免背景单独漂移。
- **B3** 先在无光效底图确定地面、光源、主体、投影接收面与视线。用 `heading({from,to,art,held})` 传入主体在世界中的起止横坐标和原画朝向（右 1，左 -1）。停步时用 held 保持朝向，倒退用 backwards，真实镜像才用 mirror。足部特写与普通投影沿用主体朝向，勿按相机或影子中心移动方向判定。头十秒逐镜看，检查光源与主体距离变化是否解释影子大小。保留单次原生 CRT，原尺寸检查光晕、暗部层次与白字，再看手机尺寸。亮边统计只提示复查。
- **B4** 保持原版海报开场、标题节奏和正文样式。按声音线索切到新的插画构图，关键物件或角色有明确状态变化。复看海报结束前一帧、正文首帧和第一句旁白，避免重叠。保留原生图片与文字分开审看。

## B5 主持人

使用 `scripts/b5-caption-rig-kit.mjs`。给 `computeSpeechLevels(voicePath, duration, fps, leadSeconds)` 传人声干轨和混音时加入的实际延迟。干轨自带的留白不要再加，勿用整段含音效的音量驱动嘴形。按实际帧号调用 `drawB5PresenterRig`。若用眨眼图，提供与 closed、mid、open 对应且同尺寸同锚点的 `blinkHeads`，只在眨眼帧传 `blinking:true`。头部图不带旧手。先空手势表，确有提示对象再短暂举手，眨眼跨过手势峰值时仍只有两臂。

## B6 先查人物，再查取景

新工程先完成正式绘制角色和实际视图登记，在旁白制作前执行工作流中的 `cast-preflight`。示范、诊断或旧片角色不能代替本次生图与绑定。完成原生分镜、场景代码、字幕、音轨和输入登记后，检查本地代码再按 `camera-probe` 试取景。示意命令中的时间和画幅应换成当前作品的值。

```sh
python3 run.py probe . --ratio 9:16 --trusted-code --events 1.85,4.1,4.17,8.55 --output outputs/probe-01
```

时间从片头开始。传入推近极值、遮挡最重时刻、道具抓取及交接起止，短暂双人持物应覆盖整个区间。程序另取首尾、切点两侧和事件前后相邻帧。看 `contact-sheet.jpg`、原尺寸帧、`limb-frames.jsonl` 和 `probe.json`。长片拼板可能只收部分帧，按 indices 和 sheet_indices 找到未入板的帧。

`framing_review` 在原生预览报告中也会出现。核对露手不露肩是否有意特写，检查字幕框与头、手、脚及道具的交叠。头部范围包含遮挡前的外接框，提示可能落在空白区域。逐帧看实际画面后，先调取景、动作位置或分镜，保留原版字号和基线。肢体验证报错时定位对应帧和演员，修复后用新输出目录重查。稀疏帧不能证明连续运动自然，仍走完整预览和动作审看。

## B9 白板

用与软件操作无关的独立故事试读，按叙事选择需要复制、比较或移动的物体。用 `scripts/b9_sketch_kit.py` 的 `SerialPen.add_path`，按长边 1280 的设计尺寸选择 role。主体 contour、场景 scenery、物件 object、细节 detail、细线 fine、标签 label 分别从 4.85、4.50、4.25、2.90、2.25、2.25 开始。可显式传 width。正文字幕仍用原生静态手写字。

`draw_stroke(draw, stroke, t, offset=(x,y), ss=2, scale=1)` 按弧长推进，返回绘制中的笔尖坐标，落笔前与收笔后返回 None。ss 是超采样倍数，scale 是设计尺寸到当前画板的倍率，偏移和返回值均按超采样前的画板坐标。复制、拖动时复用已经完成的同一组笔迹，只改偏移。编辑时停笔，箭头尖端跟随抓取点，松手撤框。比较同尺寸的主线、细节和标签，再看编码后的 pen_review，勿用单一笔宽覆盖所有层次。

## B10 落脚与握持

沿用窗口样例的 `walkPose`。使用 `scripts/b-staging.cjs` 的 `stance({first,last,frames,grips,tolerance})` 检查同一画面坐标下连续承重的帧段。每帧记录 `{frame,floor,soles:[[heel,toe],[heel,toe]],palm,grip}`。脚跟、脚尖、掌心与道具实际握点均为二维坐标，floor 是当前地面纵坐标。grips 为包含两端的持物帧段数组，每段含 first、last。跳起和落地分开，斜坡先换算到局部地面。不要用掌心坐标冒充道具测量值。继续原速看脚滑、重心、停步和反应先后。
