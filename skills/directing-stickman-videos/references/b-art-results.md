# B 模式的生图结果与人物核对

从安装目录运行 `node scripts/autopilot.mjs style-check --style B8 --ratio 16:9`。先按返回的 `checks.source_policy` 选择素材做法，再读该模式的制作流程。另一种画风的成功经验不能覆盖当前人物规则。

- B1 保留原手绘路线。B2 生成人物以外的空场景，再按原规则用代码加圆白头人物。B4 保留故事插画、白手套与前后状态约束。B5 复杂主持人用模型或已认可的现成图。B6 使用匹配的彩绘分件与原有绑定。模型新画的图都要记录结果。
- B3、B7、B9 各自保留原生代码绘制。B10 走原有分层场景。不要强行给这些路线登记虚构的生图作业。
- B8 从提案第一张图开始，所有出现的人物、远景背影、群众和手部都要有实际生图结果，或逐像素匹配的同一人物内置整姿裁图。禁止用 Canvas、SVG、程序线条先画一个人占位。暂时不能生图时，提交文字分镜并注明具体缺图。空景明确填 `characters: []`。不得把有人物的图当空景。

## 空景与人物分工

B6、B8 的 `plate` 任务自动带对应空景原画。参考它的笔触、色阶和空间，不照搬建筑、地名或光照时段。人物图不替代环境参考。B8 的人物任务仍携共同画风板与本人设定，角色造型以本人原图优先。旧版空景若缺少新要求的来源，保留原图及原记录，按实际来源单独复核，不伪造新增附件。

## 从原图到工程

以下以已有 `../story` 工程的波塞冬 S02 为例。共同画风板由命令加入，另把真正的个人设定图复制到工程内。内置神祇使用对应的小写 ID（`zeus`、`poseidon`、`hades`、`athena`、`prometheus`）。新人物先用模型与共同画风板、相近的已认可范例做独立人设并保存原始输出，经审看定稿后作为此人参考。禁止借用别人的单人设定冒名。多人同框为每个人重复 `--reference` 和 `--character`。

```sh
node scripts/autopilot.mjs art-brief --style B8 --asset character \
  --reference ../story/assets/poseidon-states-sheet.jpg \
  --prompt 'Poseidon recoils before sneezing. Keep the shoulder, bent elbow, compact hand and trident grip visible. Match his exact beard silhouette.' \
  > ../story/S02-brief.json
```

`brief_only` 只说明准备好了提示词。把完整的 `prompt` 和全部 `references` 实际交给支持参考图的生图工具。按当前授权使用工具，保留未改动的输出和原始工具记录。模型返回的原文件放到 `../story/assets/S02.png`。以下 `RESULT_ID` 取自实际作业或宿主保存的原始产物标识，`imagegen` 改成实际工具。缺原始记录时暂停，不填假值。命令不发起生图、上传或付费。

```sh
node scripts/autopilot.mjs record-art --project ../story --style B8 --asset character \
  --brief ../story/S02-brief.json --image ../story/assets/S02.png \
  --tool imagegen --result-id "$RESULT_ID" --character poseidon --receipt assets/S02-result.json
node scripts/autopilot.mjs verify-art --project ../story --style B8 --asset character \
  --image ../story/assets/S02.png --character poseidon --receipt assets/S02-result.json
```

`--image` 和 `--brief` 从当前目录定位。`--receipt`、`--sheet` 和工程中的文件路径均相对工程目录。结果记录不可覆盖。变更生成结果时换新文件名。核对工具、提示词、附件、输出与实际文件。记录是离线可复查的来源说明，无法独立证明供应商执行过请求。审看者还需回查原始生图记录。

## B8 专项检查

1. 在 `project.json` 的 `drawing_family.references` 保留共同画风板。`characters` 中人物 `id` 和 `references` 指向本人及其工程内原图。每镜列全 `characters`，`proposal_composition_asset` 指向已登记的构图资产，例如 `D2`。资产的 `path` 与 `sha256` 对应实际文件。含人物的构图即使标为 `background` 也要核对来源。正式表演层和每个换姿均使用 `kind: "cel"`、`whole_pose: true` 和对应的 `character_id`。
2. 绑定前先登记资产。执行 `node scripts/autopilot.mjs bind-art ../story --asset D2 --receipt assets/S02-result.json`。若从原图提取整姿，附 `--crop LEFT TOP RIGHT BOTTOM`，按原图像素填写，右、下边界不含在内。只允许原像素与去背景透明度，缩放在合成阶段完成。复用内置原姿时，以 `--sheet assets/poseidon-states-sheet.jpg --crop LEFT TOP RIGHT BOTTOM` 替换 `--receipt …`。原表必须匹配，不得把整张设定表当作一个姿势。缺少适合的整姿就用模型新画，禁止补线、延臂或拼人。
3. 绑定改变会移除该素材原审看结论。先查实际原图，再看 `proposal` 或 `keyposes` 产生的角色板和对应镜头板。逐镜对照每个人的 `compare_cast`，在 `silhouette_and_proportions` 写明头、发、胡须与身体比例，在 `shoulders_arms_and_hands` 写明肩臂长度、接点、手形和握点。保留两张板的证据与具体观察。发现偏差标为返修，只换受影响姿势。禁止批量填通过。
4. 执行 `node scripts/autopilot.mjs validate ../story --review 报告实际路径`。技术核对、看图、原速审片、听音和用户接受分别记录。用户确认只能引用当次对该版的明确答复。老工程请用新版安装目录的命令检查。旧工程自带运行时仍保持原样。

## 其他模式如何登记

先按本模式的 `art-brief` 选合法的 `--asset`。B1、B2、B6 与 B5 主持人自动带对应参考，B4 明确指定合适的本风格参考。用同样的 `record-art` 和 `verify-art` 核对真实输出，无须 B8 的绑定命令。

- B1、B2、B4 的生成图层写 `source: "image_model"`、`art_role` 与 `art_receipt`。B5 主持人以 `scene` 为 `--project`，在 `production.json` 的 `presenter.source` 写 `type: "image_tool"`、原始 `prompt` 与 `art_receipt`，保留模式原有字段。
- B6 在工程的 `art_results` 数组中逐项记录 `role`（`character` 或 `plate`）、`path` 与 `receipt`。文件须在本工程实际使用的输入或角色文件中。
- 以上检查核对已登记素材。检查者仍须对照逐镜素材清单与实际画面，找出漏登或错标。不得拿参考图、测试图、提示词或审核记录代替新生成的图。

