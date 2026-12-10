# B10 暖色两片：编码帧审查记录（本地，不发布）

结论：本次实际编码帧检查未确认必须返修的 P0/P1 媒体硬伤，建议保留暖竖 warm-v7 与暖横 landscape-warm-v1。暖横用户验收仍为 pending。本记录完成的是抽帧、接触细查、字幕动效抽样和编码音轨量测，**没有完成正常速度整片视觉审看，也没有完成最终编码音轨整片实听**；六项最终验收都保持 `not_checked`，不构成发布通过。

## 当前文件与证据绑定

- **warm-v7**：1080×1920，60 fps，16.000 s。SHA256 `b6ca24d8bb2cb9e0e5082c9e4dd40814a15fc972111ecf167781d89e13670507`；[源成片](skills/directing-stickman-videos/assets/b10/warm-v7/reference.mp4)；[全片拼板 1](historical-project/work/b10-final-review-20261115/warm/warm-v7/overview-1.jpg)、[2](historical-project/work/b10-final-review-20261115/warm/warm-v7/overview-2.jpg)、[3](historical-project/work/b10-final-review-20261115/warm/warm-v7/overview-3.jpg)、[4](historical-project/work/b10-final-review-20261115/warm/warm-v7/overview-4.jpg)；[高风险接触精查](historical-project/work/b10-final-review-20261115/warm/warm-v7/contact-exact.jpg)；[字幕过渡](historical-project/work/b10-final-review-20261115/warm/warm-v7/caption-transitions.jpg)；[末帧](historical-project/work/b10-final-review-20261115/warm/warm-v7/last-frame.png)。完整 ffmpeg 解码返回 0。
- **landscape-warm-v1**：1920×1080，60 fps，16.000 s。SHA256 `29a5a9b68411957a83f1d227553bd4dfe1bae7dd49e3279c47239f1d665d2649`；[源成片](skills/directing-stickman-videos/assets/b10/landscape-warm-v1/reference.mp4)；[全片拼板 1](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/overview-1.jpg)、[2](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/overview-2.jpg)、[3](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/overview-3.jpg)、[4](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/overview-4.jpg)；[高风险接触精查](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/contact-exact.jpg)；[字幕过渡](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/caption-transitions.jpg)；[末帧](historical-project/work/b10-final-review-20261115/warm/landscape-warm-v1/last-frame.png)。完整 ffmpeg 解码返回 0。

全片拼板按实际输入帧 n=0,15,…945 抽取，即 0–15.75 s 每 0.25 s；接触细查另取 8.5–12.5 s 每 0.1 s，以及关键点前后的相邻/近相邻输入帧。所有现有证据均从当前 SHA 对应文件解码。旧历史拼板的时间/哈希绑定不足，未用它代替本次检查。

## 实际帧发现

| 时段 | 编码帧可见事实 | 判断与边界 |
| --- | --- | --- |
| 0–2 s | 人物坐在热食前拿手机，开头即有刷屏；热气、手机屏幕、手指、头/躯干有不同程度变化 | 不只是静画加计数器；正常速度的动作力度仍需审看 |
| 2–8.5 s | 目光/体态改变、后续刷屏、热气变弱，时钟和温度随失去注意力的后果推进 | 一场景内保持连续空间和因果；中前段克制的动幅不是凭抽样即可认定的缺陷 |
| 8.6–9.3 s | 空闲手向碗靠近并触碰，身体前倾、短暂反应 | 有“发现饭凉”的动作；没有看见拿勺情节 |
| 9.7–10.5 s | 手机旋转、贴近桌面，约 10.2–10.3 s 已在碗左侧桌面；手随后松开/收回 | 不是放到腿上或桌下；检查帧未见脱手悬浮或穿桌 |
| 10.9–12.5 s | 手重新靠向碗，两手形成支撑，随后碗离开餐盘上举 | 因果为“放下手机后端碗”；未见物体瞬移、无接触搬运等确证硬伤 |
| 12.8–15.9833 s | 手机继续面朝下放桌，人物端碗；结束字幕淡出，房间末帧保留 | 选择已付诸行动，结尾没有突然换道具或恢复热气；没有在检查到的末帧出现黑尾 |

两片人物一直坐姿，臀部与椅面关系稳定，腿保持弯曲；本片没有走路动作。不能把“无走路”当作已完成整片步态审查。手臂随看手机、触碗、放手机、收回、端碗变化，未发现此前“持续架臂”式的统一默认姿态。低对比墙纸、木材、窗外夜景、植物和餐具保持房间质感，柔白人物仍是主视觉。横版做了原生宽屏布置与物件重新安排，没有拉伸竖版。

字幕按语义分组，检查到的英文无错字/漏字/缺字或溢出；两行分别为 `The next one / can wait.`、`The feed can wait. / Your life can't.`。2.0–2.2 s 与 9.8–10.0 s 的实际相邻帧能看到淡入、轻微缩放回弹，7.9–8.0 s 有退场，15.5–16 s 有尾部淡出。**证明实际动效存在，不代表已证明正常速度观看足够高级或显著**。Poppins 字体及 OFL 文件已核 SHA，实际可见英文已检查；未独立跑字体 cmap 全覆盖工具。

## 需要保留的提醒，非自动返修清单

- **P2，暖竖 9.80–约 10.15 s**：两行字幕进入与回拉期间，吊灯轮廓短暂出现在文字后方/行间。字仍能辨认。若正常速度观看确实干扰，最小改法只调该句字幕纵向位置或加轻量局部衬底；当前证据不足以要求重做已确认片段。
- **P2，暖横 0–8.5 s，小预览可读性风险**：横版人物和手机在小尺寸 README 缩略图里更小，细小刷屏和体态差异可能弱。完整尺寸的实际帧仍能读出动作因果。先在实际展示尺寸看，再判断是否需要局部动作镜头；暖横用户 pending，不扩展已批准范围。
- **P1 流程缺口，不是已确认媒体缺陷**：缺少当前两片完整 1× 视觉审片与最终音轨听审。因此不能发布判定通过，也不能因缺证就要求重生成。

## 音轨量测与真实边界

两片编码 AAC payload 相同：`3ed237c763537c08896b170b3038bb47fb9b7e35e44d2375723f10f2eb4f8d4a`。对最终编码音轨的量测为 **−16.63 LUFS、−3.29 dBTP、LRA 7.90**。这支持保留原音轨并复用量测，不能证明节奏好听、音效同步、没有遮蔽或刺耳。[完整量测日志](historical-project/work/b10-final-review-20261115/warm/warm-encoded-audio-measurements.log)。

源音效表为滑动、碗触碰、衣料、手机落木桌、抓握和端碗安排了时间点，音乐有节奏停顿及结尾淡出。这是源码/时间线事实；未通过实际听音验证。即使音效事件时间与抽帧接触接近，也不能写成“声画同步已过”。

## 外部分析纠错

Renoise 泛化分析把暖竖动作写成“拿勺、持勺”，把暖横手机落点写成“桌下或腿上”；本次实际接触帧均反驳这些说法。它又将镜头一概称为固定，实际拼板与源时间线有 2.8–3.5 s 的轻推及 9.7–10.4 s 的回拉；暖竖 15.6 s 说法也与实际 16 s probe 不符。外部分析只作线索，不用其声音描述、情绪判断与粗略时间戳盖最终通过章。

## 六项验收与最小下一步

`story_progress`、`character_contact`、`scene_native_layout`、`caption_language_motion`、`audio_sync_mix`、`encoded_continuous_review` 均 `not_checked`。JSON 逐项列出了已有正面证据和缺失条件。保留原片的理由是：实际编码帧已支持约定画风、注意力流失—饭凉—放手机—端碗的动作因果与字幕微动画，未确认 P0/P1 媒体硬伤。下一步只需补齐两片当前 SHA 的整片正常速度视觉与最终编码音轨实听，记录具体时段、观察者和结论；若出现实际硬伤，再仅修受影响部分。此轮没有重渲染、改样片、改 Skill 或改包。
