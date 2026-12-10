# B10 深色两片：客观声画时间证据补核

当前没有确证需要修改混音的错位、关键效果轨丢失或编码新增明显突刺。保留原混音；**最终音轨完整1×感官听审仍待完成，不能据此标记整片视听通过。** 本次只写审查证据，未改候选、包或原片，未调用生成。

## 实际输入与共享音轨

- 深竖 dark-v18：`6d932abd02477b2f78fe62786e6bda17130462f0e193c0be358f787e14a512e3`
- 深横 landscape-dark-v4：`4c87527aa30936f69106ba1f9a779c67d6211ecdff25825e3dd20dcf3a18765e`
- 两行字幕本地修版：`8ab711ea5a8200c6b6012d74d01100e8ed4eeec54fdbc6fcd3ec32a0c06211b4`
- 三者 AAC payload 相同：`2424282d4f7bd051a01a3465627f55b573d4acc7eac514ccf5d871473238d17a`
- 三者解码 f32le PCM 相同：`00d7ba512d871179b5f14ef28f8c8b92fc1071d8fb20d5a870bfb79ce22d96f0`，均48kHz双声道、16s、每声道768000采样。

因此声音证据可共享；竖横画面分别抽帧检查。较早横屏review中不同AAC hash不能覆盖这次对当前文件的实测。

## 真实音源链与量测

已核对archive内V14合成代码→V15真实音乐/FX/环境声WAV→V16保存master→当前AAC。V15是17s归档；V16取前16s并仅在末20ms施加cos²边缘渐出，关键cue不重排。按实际截断与渐出重建的三分轨求和，与16s master最大误差仅3.5763e-7、RMS误差−142.94dBFS。

当前AAC解码与真实master相关0.9999145；在±50ms扫描中最佳位移0采样，编码误差RMS−56.61dBFS。扣去真实音乐与环境声后的AAC残差，与真实FX分轨相关0.9997144、最佳位移0采样。局部效果证据如下，残差保留AAC编码误差，聚合相关不等于逐个子声源可辨性。

| 实际核查事件 | 窗口 | 残差/真实FX相关 | 最佳时移（±25ms） |
|---|---|---:|---:|
| charging connector and confirmation | 1.60–2.15s | 0.999966 | 0.0ms |
| phone lands on quilt | 7.74–8.00s | 0.999983 | 0.0ms |
| screen turns off | 8.06–8.12s | 0.998999 | 0.0ms |
| incoming phone call | 9.10–11.15s | 0.999973 | 0.0ms |
| missed-call notification | 11.15–11.63s | 0.999995 | 0.0ms |
| hand touches phone | 11.18–11.30s | 0.999998 | 0.0ms |

当前解码采样峰值−4.594dBFS，满幅采样0；root已有最终MP4量测−16.01LUFS/−4.58dBTP。与真实master高度对应可排除这次字幕/横屏复用导致的全局延迟或效果整体漏混；不能据此排除原混音的掩蔽、音色刺耳或感官节奏问题。

## 编码画面与音轨事件对照

- **1.60s充电：**两片1.50–1.85s连续帧显示手机降低、线缆显现和click字样，音轨对应塑料click及两音确认。物理插入点被被子/手遮挡，仍无法认定精确接触同步；保留既有DARK-ACT-02审片项。
- **7.74s落到被子：**7.35–7.85s原生连续帧显示手机旋转降低、贴近被子、手收走，7.7333/7.7500s跨越接触时段；真实FX存在低频软碰与布料回弹波形，零时移保留。柔软接触不适合从单帧硬定冲击点。
- **8.06s熄屏：**n480/8.0000s屏幕正在淡，n482/8.0333s很暗，n484/8.0667s视觉熄灭；quiet tick处在淡灭末端。其FX约−47.41dBFS RMS，整个混音约−29.95dBFS RMS，是否在手机外放中可辨仍需听。
- **9.10s来电：**两片n546/9.1000s仍黑屏；n547/9.1167s显示绿色来电UI和振动线，n552/9.2s有BZZZ。相对真实源来电音起点9.10s，画面在1帧（16.7ms）内响应。
- **11.15s未接：**两片n668/11.1333s为绿色、n669/11.1500s为红色未接状态；真实下行提示音也从11.15s起，波形在最终AAC中零时移保留。
- **11.18s触碰：**11.05–11.35s连续帧见手靠近和将要抬手机，精细指尖点仍受遮挡。触碰噪声与11.15s未接旋律重叠；局部聚合FX一致不能证明触碰声单独可辨，不强改增益。

音源是可追溯的本地原创程序合成链，清单声明无第三方录音与参考音频采样；这是本地来源证据，不是独立法律权属审查。

## 需保留的边界

未做完整正常速度感官听看、耳机/手机外放听审或所有声音逐项主观确认。最终听审重点：8.06s细tick、11.18s重叠触碰、来电与背景乐层次、结尾音乐自然收束。尚无确定音频缺陷，因此本次不重混、不重渲染。

另有低级元数据残留：横屏`source/timeline.json`实际resolution为1920×1080、ratio为16:9，但aspect_ratio仍为9:16。root可在候选集成时仅修主timeline字段；保留的animation/timeline.json属竖屏来源资料，本次未改。

## 证据入口

- [结构化报告](historical-project/work/b10-final-review-20261115/followup/dark-sync-audit.json)
- [完整数值量测](historical-project/work/b10-final-review-20261115/followup/dark-sync/measurements.json)
- [6组实际音轨能量图](historical-project/work/b10-final-review-20261115/followup/dark-sync/event-energy.png)
- [38个原生帧及指纹清单](historical-project/work/b10-final-review-20261115/followup/dark-sync/frame-manifest.json)
- [竖屏来电帧](historical-project/work/b10-final-review-20261115/followup/dark-sync/dark-v18-incoming-board.jpg) · [横屏来电帧](historical-project/work/b10-final-review-20261115/followup/dark-sync/landscape-dark-v4-incoming-board.jpg)
- [竖屏未接帧](historical-project/work/b10-final-review-20261115/followup/dark-sync/dark-v18-missed-board.jpg) · [横屏未接帧](historical-project/work/b10-final-review-20261115/followup/dark-sync/landscape-dark-v4-missed-board.jpg)
- [竖屏熄屏帧](historical-project/work/b10-final-review-20261115/followup/dark-sync/dark-v18-screen-off-board.jpg) · [横屏熄屏帧](historical-project/work/b10-final-review-20261115/followup/dark-sync/landscape-dark-v4-screen-off-board.jpg)

旧连续接触拼板的绝对路径及hash也收入结构化报告。所有新产物均在`historical-project/work/b10-final-review-20261115/followup/dark-sync`与本报告对，后台进程为空。
