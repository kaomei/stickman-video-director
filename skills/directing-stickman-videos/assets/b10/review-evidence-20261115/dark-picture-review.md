# B10 深色主样片实际文件审查

只审本地深色竖屏 V18 与深色横屏 V4；原样片、候选 Skill、待发布包均未修改。本次是编码抽帧与高风险连续帧审查，**不是全片 1× 实际观看或最终音轨实听通过**。

## 文件与覆盖

- 深色竖屏：1080×1920、60fps、16.000s；SHA256 `6d932abd02477b2f78fe62786e6bda17130462f0e193c0be358f787e14a512e3`。
- 深色横屏：1920×1080、60fps、16.000s；SHA256 `4c87527aa30936f69106ba1f9a779c67d6211ecdff25825e3dd20dcf3a18765e`。
- 两片均检查每 0.5s 编码帧拼板，另外逐帧检查充电动作 1.50–1.85s、松手落机 7.35–7.85s、取机接触 11.05–11.35s；补看接触前后 0.1s 帧、结尾及真实最后第 959 帧。
- 文件参数和 SHA 在 [metadata.json](historical-project/work/b10-final-review-20261115/dark/metadata.json)；连续帧范围在 [consecutive-frame-manifest.json](historical-project/work/b10-final-review-20261115/dark/consecutive-frame-manifest.json)；详细结论、分项状态及证据 SHA 在 [review.json](historical-project/work/b10-final-review-20261115/dark/review.json)。

## 必须解决的规则冲突

**DARK-CAP-01｜竖屏 V18 结尾超过两行，当前字幕 gate 不通过。**13.90–16.00s 的编码画面实际为：

> A better tomorrow
> begins with one small
> choice tonight.

当前 B10 六项标准和动作补充标准均写最多两行。14.20–15.80s 抽帧及最后一帧都确认是三行，并非源码推断。横屏的同句为两行。

证据：[竖屏结尾拼板](historical-project/work/b10-final-review-20261115/dark/dark-v18/ending-detail-board.jpg)、[竖屏最后原生帧](historical-project/work/b10-final-review-20261115/dark/dark-v18/final-frame-959.png)。

最小修改点是 `dark-v18/source/animation/render.py` 的 `CLOSING_LINES`（48–52 行）与 y 坐标（63 行）。建议保留原 V18，另做本地修正版，两行改成 `A better tomorrow begins` / `with one small choice tonight.`；保留字体、金色强调、13.90–16.00s 时段与全部原音。原字号 56px 下两行字形宽 734/858px，最小边距 111px。y 可用 196.5/237.5（逻辑坐标），维持原整体中心217。量测见 [caption-repair-measurements.json](historical-project/work/b10-final-review-20261115/dark/caption-repair-measurements.json)。

只需重算受影响末段 13.65–16.00s（原生帧819–959，共141帧）。13.65s 若非 IDR，不能盲目 concat-copy；拼接应保证准确960帧、16s，原AAC直接复用。此次尚未实施修补。

## 需要正常速度复核的细节

**DARK-ACT-02｜充电接触演出仍偏含蓄。**两片 1.50–1.85s 连续帧中，人物把手机压低到被子附近，电线随后渐显，旁边出现 click；手部大多被被子挡住，没有清楚可见的手持插头插入手机接口过程。电线、click、电量上涨表达了结果，但插入动作的物理因果主要靠暗示。此项记 needs_review，不根据分帧直接宣布人物接触全部失败，也不擅自重做既有已确认样片。若正常速度仍不清楚，可让墙端预先连接的线头保持可见，再演手机端插入与回位。

证据：[竖屏充电连续帧](historical-project/work/b10-final-review-20261115/dark/dark-v18/plug-consecutive-board.jpg)、[横屏充电连续帧](historical-project/work/b10-final-review-20261115/dark/landscape-dark-v4/plug-consecutive-board.jpg)。

**DARK-FOCUS-03｜竖屏结尾的实际手机尺寸焦点比较尚缺。**拉远后同时出现屋顶、室外前景和右侧房间，人物仍因柔白发光可辨，但占画幅较小。此为真实构图观察；尚不能仅靠拼板认定人物失焦。应在手机实际播放大小与选定参考比较，再决定是否需收窄。原竖屏已确认版本继续保留。

## 已观察到的有效部分

- 松手机的31张连续帧中，手机旋转落到被子上，手撤回；未看到明显无支撑跳变。
- 起身取机的19张接触连续帧和前后上下文中，身体有床面支撑手，另一只手接近并拿起手机，未看到明显关节翻面或手机瞬移。该区间的自然重量与节奏仍需1×判断。
- 抽样画面中有卧姿、蜷缩、松手、起身、迟取手机、疲惫坐姿等真实角色变化，故事不是单靠时钟与电量推进。
- 横屏 V4 的窗口承担黑夜到晨光的叙事，墙纸、床、窗帘、灯提供空间与材质；人物在所审帧中是主行动焦点，未恢复早期多余的右侧房间。
- 两片最后原生帧都是完整可见的场景与结尾文字，没有黑尾。此结论仅限端点和已检查区间。

## 未完成项与证据边界

六项 gate **不能因此全写 pass**。缺少全片正常速度实际观看、动作段1×自然度、字幕动画实际感知、实际播放尺寸的参考比较，以及最终编码音轨全范围实听。源码的动作/声音 cue 和技术参数不能替代这些证据。源代码与所审帧都表现为床上卧坐，未见走路；正式 `locomotion_review=not_applicable` 仍应基于全片正常速度的实际确认。

已读取上级保存的 Renoise 纯分析结果作旁证。其内容把变景框说成固定机位、把手机在被子上说成床头，时段与时长也不精确；因此不将这些泛化描述升级为1×完整审片或实听通过，猜测音色/呼噜等不进入确定结论。
