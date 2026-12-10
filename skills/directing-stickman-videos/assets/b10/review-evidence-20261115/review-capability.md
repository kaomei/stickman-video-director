# B10 正常速度审片与最终编码听审：可执行边界

本报告只读核对当前工具声明、四份既有分析、B10 六项验收、模板与完整性校验器；未调用新的云端分析、访问外网、读取密钥、修改候选/Skill/发布包。结论针对当前暴露的接口，不推断所有 AI 工具都没有视听能力。

## 结论

`Renoise analyze_media` 的工具说明明确说它会看和听媒体，分析内容、对白、音乐和情绪。应将成功调用记为**模型视听分析已完成**，不能错误描述成“只读元数据、没看没听”。

但当前接口和返回并不提供“原速连续播放、逐帧/全音轨覆盖、指定观察任务逐项完成”的可核验收据。因此，现有四份泛化分析可以支持其实际描述范围内的机器观察，**不能单独支持严格的 `full_normal_speed_playback` / `final_encoded_listening` 感官验收通过**。B10 实际模板对应 `playback`、`listening`；这些字段不仅要求文字存在，还承诺真实全范围、正常速度的审看/实听。

不能用“完整文件已提交”偷换“模型逐秒按 1× 感知了全片”，也不能把播放器确实播放了 16 秒与模型另行收到一份概述拼成“模型看听了这次播放”。

## 当前工具究竟给了什么

工具参数只有：

```text
analyze_media({ language, mode?: standalone|template,
                reference: material:<id>|task:<id>,
                target?: image|video|audio })
```

没有可设置的播放速度、采样密度、区间、专用问题/审查 rubric、完整覆盖承诺字段或设备回放收据。工具声明还提醒：手势方向等可能误判；精确切点、节拍和时长需要本地测量。当前四份结果含 `summary / durationSeconds / composition / timeline / onScreenText / subjects / audio` 等结构化字段，未返回 `speed:1`、逐事件审查表、音轨采样覆盖或正常速度实际观察的审计信息。

现有结果均警告精确时长未知、时长为估算。四片实际均为 16 秒，分析估算包括 15 秒和 15.6 秒。相同 AAC/解码 PCM 的横竖配对，被描述成不同的曲风、乐器和效果，说明描述包含模型解释误差与画面语境影响。它仍是有效辅助视听证据，但不是逐项准确的混音鉴定。

`mode=template` 用于复刻结构和替换槽位，并不是“更严格验收”开关；不能借切换模式获得接口从未承诺的 1× 收据。`target=audio` 可让最终编码音轨单独接受音频分析，减少画面语境干扰，但也不自动获得原速连续实听认证。

当前可见的 `show_result` / 本地媒体链接负责给用户展示；`view_image` 负责图片。打开播放器、让脚本等到 `ended`、截屏或导出音频波形，均不等于观察者已经完整看见/听见。不得为填模板编造耳机、手机外放、人工检查者或逐段实听经历。

## 标准与校验器需要的最小证据

所有记录先绑定当前实际 MP4 的绝对路径、SHA-256、真实时长/尺寸/比例及范围。输出变化后，复用未受影响证据须说明指纹和范围依据；更新候选哈希不能自动迁移旧感官结论。

| 项目 | 最小实际记录 | 可自动核实 | 自动核实本身不能证明 |
|---|---|---|---|
| `story_progress` | 全范围语义 beat；各段起止、trigger/action/consequence、画面进展证据、字幕/声音关联 | 时段覆盖、事件 ID、文件哈希、计划交叉引用 | 因果是否看得懂、停顿与演出节奏是否自然 |
| `character_contact` | 全部接触/握持/承重的 before/contact/after；接触时刻与对象归属；`performance_review` 全范围；有走动时逐段 gait 观察 | 接触坐标/骨长/碰撞、事件覆盖、数据完整性 | 真实重量、肢体自然度、正常速度是否怪异 |
| `scene_native_layout` | 实际比例、逻辑画布，首中尾与镜头变化处的人物焦点、动作、背景材质/光影及安全区观察 | 尺寸、边界/占位、局部图像与编码帧 | 焦点是否被背景抢走、画面是否同等完成、镜头是否有故事作用 |
| `caption_language_motion` | 每条原文/时段、实际行数、实际字体与许可/覆盖；进入、稳定、强调、退出的成片观察 | 原文完整性、语义候选断点、cmap、渲染行数、裁切/像素变化 | 微动画是否可感知且高级、阅读节奏是否适合剧情 |
| `audio_sync_mix` | 来源/许可/署名；原音指纹；cue 与实际画面接触对应；最终编码测量；最终编码音轨全范围实听记录 | AAC/PCM 同一性、分轨对齐、响度/真峰、空流/解码异常、计划时间对应 | 音乐/SFX/环境声平衡、材质自然、掩蔽、疲劳、尾音与情绪合适 |
| `encoded_continuous_review` | 当前最终文件全范围连续视觉播放及独立编码听审；方法、检查者、每段具体观察及问题处置 | 可解码、时长帧率、黑尾/停帧候选、播放事件日志 | 观察者实际感知了这些内容、所有衔接自然 |

六项均需唯一 gate ID、`verdict`、非空具体 `findings` 和当前输出证据。单个 evidence 的核心字段是 `start / end / file / sha256 / output_sha256 / observation`；涉及正常速度动作证据还须真实 `speed:1`。原 MP4 本身可作为证据文件，但填写其路径不能证明被观看。

`playback` 与 `listening` 最少需要：

```text
status, output_sha256, method, reviewer, normal_speed,
ranges[{start,end,speed:1,observation}],
observations[{start,end,observation}],
evidence[{start,end,file,sha256,output_sha256,observation}]
```

两类 ranges 与 observations 都须无缺口覆盖 0 到结束；`listening.source=final_encoded_output`。`performance_review` 另需全范围 1× 证据与每个实际动作的 preparation/action/consequence/recovery；实际走动须逐段 support_transfer/foot_roll/root_continuity/limb_naturalness/start_stop。确无行走才可有理由与证据的 `not_applicable`，不能用它跳过盘点。

通用完整性报告还要求真实 `reviewer.id / inspected_at / actual_picture_playback / actual_encoded_audio_listening`、`full_scope_review` 以及字幕/SFX/BGM 的全部计划项核实。

校验器源码开头明确写着它验证证据完整性，不自动判断含义、可听性或审美。它能重算哈希、检验结构、覆盖和 AAC/PCM，但无法检验某段 prose 是否来自真实感知。**让 JSON 通过不等于片子通过；不能借填满字段消除能力缺口。**

## 可立即执行的补完方案

以下是有结束条件的生产步骤，不启动等待用户审片的循环，不要求用户重复已经给过的制作授权，也不伪造 pass。

1. **冻结输入并复用已完成检查。** 四条 MP4、原音、源配方和字幕计划按已记录哈希复用；已通过的来源、字体、测量不重复跑。形成一个实际事件表：每条字幕、每个接触点、所有镜头/道具状态转折与结尾，给出源 PTS 和风险原因。
2. **对有证据缺口的部位做定向机器核查。** 帧序列/高风险接触前后核实实际编码画面；用几何、遮挡、字体覆盖、字幕位置与状态连贯检查发现确定缺陷。不能把新抽帧称为 1× 连续观看，也不因表格缺证就重画全片。
3. **现有全片模型分析保留其真实身份。** 记录工具名、material ID、提交文件哈希、返回原文、覆盖范围为“提交的完整文件”、实际可采纳的观察和模型局限；建议内部类别 `model_av_analysis`，不要改成 `normal_speed: true`。四份已有分析已覆盖此项，不为碰碰运气无止境重复同一分析。
4. **只为实际未解决问题做小量补充分析。** 可以将最终 MP4 音轨无损 demux 为 AAC/M4A，保存与 MP4 的 payload 同一性后 `target=audio` 分析；也可按真实语义事件导出有上下文的诊断短片供模型分析。所有片段保留原始 PTS 映射、哈希、导出方法和编码边界，分析结果只覆盖其真实范围。它能帮助发现漏 cue、额外声、明显含混或错动作，仍不强称证明正常速度全程听审。无需为了满足固定秒数机械切片。
5. **只有确定媒体缺陷才代码修复。** 以实际编码帧/音轨、可靠工具结论或可复现测量为依据；模型猜测“吉他/呼噜”等不单独触发改配乐。局部修人物/字幕/镜头时保留原 AAC；修声画 timing 也先调整受影响画面，除非证据要求改音。输出新版本、记录差异范围，只重验受影响项及最终完整解码，不擅自全量重配乐。
6. **本地待发布包照常完成更新与核验。** 收录实际修正后的候选、源代码、来源、已有测量、模型分析、完整性/缺项清单、预览链接；将“素材/技术与机器分析完成”与“严格 1× 感官门禁完成”拆开记录。没有真实 1× 观察收据的字段继续 `not_checked`，包保持待审/未发布，不能为打包成功写 `ready_for_user_review` 或发布就绪。
7. **本轮交付明确完成了什么与具体剩余边界。** 如当前环境仍无可让观察者直接接收连续原速视听流的接口，本轮无需原地等人或反复询问“能否开始审片”；交付已更新本地候选与完成证据，并直接说明严格感官两项尚无可验证执行手段。只有实际接入可回传连续视听内容/检查结论的能力后，才补这两项；若用户稍后给实际审片反馈，按其明确范围记录，不能倒推此前已完成。

若未来工具返回了真实的原速、全范围视听执行记录与逐事件观察，可以由模型工具担任 reviewer，诚实标明名称/版本/方法，不必须虚构为人类听审。现有 `analyze_media` 泛化接口与四份输出尚不具备该证据，不在本轮降低标准或改验收器放行。

## 本轮应避免的四种“假补完”

- 将泛化模型概述扩写成它从未报告的逐句字幕动画、足底滚动、耳机混音观察。
- 以 `afplay` / 浏览器播放成功与等待时长，声称模型实际听过；或以视频逐帧都可解码，声称正常速度观感通过。
- 将相同 AAC 的声音复用证明升级为新横屏画面所有接触点已同步。
- 先填 `pass` 再为满足校验器补 prose；或删除未能执行的 1× 感官要求，让脚本变绿。

## 本地依据

- B10 六项标准：`work/b10-integration/repo/skills/directing-stickman-videos/references/b10-scene-storytelling-acceptance.md` 第 7–13、25–35、49–69 行。
- 模板：同目录 `b10-scene-storytelling-review-template.json` 的 `checks/evidence_item_shape/playback/listening/performance_review/locomotion_review`。
- 校验器：`work/b10-integration/repo/skills/directing-stickman-videos/scripts/b-delivery-completeness.mjs` 第 2、36–45、47–84、101–119、228–263、419–423 行。
- 四份既有 Renoise 输出：`work/b10-final-review-20261115/renoise/{dark-v18,warm-v7,landscape-dark-v4,landscape-warm-v1}.json`。
- 声源/相同音轨的交叉证据：`work/b10-final-review-20261115/audio/source-and-analysis-crosscheck.md` 与 JSON。
