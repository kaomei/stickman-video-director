# B 模式的生图结果与人物核对

从安装目录运行 `node scripts/autopilot.mjs style-check --style B8 --ratio 16:9`。先按返回的 `checks.source_policy` 选择素材做法，再读该模式的制作流程。另一种画风的成功经验不能覆盖当前人物规则。

- B1 保留原手绘路线。B2 生成人物以外的空场景，再按原规则用代码加圆白头人物。B4 保留故事插画、白手套与前后状态约束。B5 复杂主持人用模型或已认可的现成图。B6 使用匹配的彩绘分件与原有绑定。模型新画的图都要记录结果。
- B3、B7、B9 各自保留原生代码绘制。B10 走原有分层场景。不要强行给这些路线登记虚构的生图作业。
- B8 从提案第一张图开始，所有出现的人物、远景背影、群众和手部都要有实际生图结果，或逐像素匹配的同一人物内置整姿裁图。禁止用 Canvas、SVG、程序线条先画一个人占位。暂时不能生图时，提交文字分镜并注明具体缺图。空景明确填 `characters: []`。不得把有人物的图当空景。

## B1、B4、B6 的素材处理

APIMart 默认推荐 `gpt-image-2.6-sunburst`（medium），备选 Nano Banana 3（`--model nano-banana-3`）。仅在明确选择后切换，失败不自动重试。保留原有内置生图路线和费用确认流程。

从 `style-check` 的 `art_preparation` 取命令。内置生图和已保存原图都能离线处理。下面文件名和坐标只是示例，选区要按本镜实际变化确定。

```sh
node scripts/b-cutout.mjs --b-style B1 --asset character --input actor.png --output ready.png
node scripts/b-cutout.mjs --b-style B1 --asset prop --input prop.png --output object.png
node scripts/b-cutout.mjs --b-style B6 --asset character --input pose.jpg --output pose-ready.png
node scripts/b4-lock-region.mjs --before before.png --after after.png --region 320,90,250,360 --plane 1280x720 --feather 11 --output locked.png
```

- B1 全身姿势从肩到手沿线检查，确认两条手臂、两个合理握点、转动件没有被手穿过。道具保留白色材料，把速度线、路径和标签留给动画。先查闭合轮廓、成对触点及相连部件，再决定垫白或去底。对照原图，在深浅两色底上按原尺寸及成片尺寸检查白脸、双手、鞋、握柄、细实心件和白色道具。两臂之间的空隙即使近方形或倾斜也须透底。不可按颜色一键删白或填满所有闭孔。
- B1 人物抠图在 `.prep.json` 记录 `alpha_checks`，含角色部位、原图坐标、像素量和异常数。成图按识别区域逐一验透明度。未覆盖的部位仍须目检。登记和校验处理图都会根据原图复算，旧记录的空 `issues` 不能放行有缺陷的图。可单独运行 `node scripts/b-cutout.mjs --check-b1-alpha --input actor.png --prepared ready.png`。漏空、残底、接触不明或多余笔画先复核，保留原图并另存修正版。`.review.png` 或退出码 2 表示隔离待查，禁止改名使用或用代码重绘肢体。
- B6 白底人物（包括 Nano Banana 3 的白底 JPEG）先按上面的 B6 命令抠图。仅对四角为白纸的全不透明原图，在透明边缘沿深墨线估算混入的白底色和原有覆盖率。发丝间的小块残纸需符合白脸相对位置、纸色和外缘条件才清除。原生透明图跳过这项去白边处理。白底图的 `.prep.json` 中 `edge_checks` 记录处理的墨线像素数及发丝间隙原图坐标。
- 登记及 `verify-art --for-layer` 会从白底原图复算边缘和透空区。可离线运行 `node scripts/b-cutout.mjs --check-b6-edges --input pose.jpg --prepared pose-ready.png`。若报告 `B6_EDGE_CHECK` 或 `B6_CROP_CHECK`，保留旧记录，用原图重新处理到新路径，重新登记并做人物验收，无需重新生图。复算只能核对处理是否一致。深底放大检查帽檐、卷发末端和肘弯是否有白色锯齿，同时检查深色细线是否断裂。浅色笔触、内侧高光和不确定的孔隙仍要目检。
- B6 完整姿势检查双臂线宽和肘腰间隙。分件按指定部位生成，禁止把整人要求套到单个头或外套。先放在深色衬底，再按实际尺寸放回实景，检查瞳孔、白脸、手套、衣服、发丝和内侧白边。形状不明确时保留原像素，人工复核蒙版。不得一键删白或全局填孔。
- B4 仅同机位局部变化锁区。生成时附本镜原底图和规定的原画参考。检查区内确有变化、区外逐像素相同，再看边缘、落点和阴影。画幅变化、超出边界或目标被切断时先复核构图和选区。全新镜头另走原流程。
- 走 APIMart 时带 `--b-style B1` 或 `--b-style B6`、对应 `--asset`、全部必要参考和 `--cutout`。B4 局部改动用 `--b-style B4 --asset scene --reference before.png --lock-before before.png --lock-region x,y,w,h`。已得到处理图时无需再抠一次。保留原始返回文件 `<输出>.source.*`、请求记录及 `<输出>.prep.json`。
- 登记时给原有 `record-art` 命令传 `--image 原始文件 --prepared 处理图.png`，两者都放入工程。`verify-art --image 处理图.png` 核对原图、处理图和处理记录的指纹。图层使用处理图，B6 的 `art_results[].path` 也指向它。新 B1 生图人物和道具图层须经过这一步。检查通过只说明来源和文件匹配，不能代替目视审查。遇到原画错误只退回该素材。

## 空景与人物分工

B6 新人物须按[人物验收流程](b6-installed-production.md#character-review)生成 V21b 等脸宽对照，逐项目视记录，再用 `verify-art --for-layer` 核对。普通 `verify-art` 只核对来源。重复出镜需同时附上本角色定稿，不能用上一张偏移图当定稿。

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

