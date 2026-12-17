import fs from 'node:fs'
import path from 'node:path'
import {ROOT, FFMPEG, hashFile, run} from './autopilot-core.mjs'
const notes={
 B1:'新图解用固定整姿和有落点的局部变化。试画用 painter 的 storyLayers，先查引线起落和切图时刻。固定人物整姿，依词时引导视线到实物落点。先确定要看清的原因和结果，再选局部、对照、数字或图标。换意思就换整幅插图或切到物件细节，默认不走路、不摆臂、不做关节动画。同一意思先保留整姿，逐步展示必要信息。只在展示新证据时换构图，连续两幅近似图解先合并试看。不要照搬示例的图标排布。删掉装饰后，观众应能指出变化发生在哪里。引线终点要准，路径避开脸和四肢。',
 B2:'推近时用 shotView 同步底画、附着物和遮罩，核对远近两端。先看无动作的单帧。大面积水彩薄洗，明暗随纸纤维起伏，少量留白，细墨线略微不齐。人物与桌面物件都应像同一支笔画出。用稳定坐姿、眼神与物件插镜。先做一版稳定全身姿势，用眼神、头、道具和插镜推动情节。动手时从同一肩点沿同侧肘到手，检查收回和遮挡。翻页可只动纸角。禁止断臂和无意穿身。',
 B3:'用 heading 统一主体、足部特写和投影的朝向。检查转身前后，显像效果只加一次。首帧先交代完整空间，保留黑底和少量无五官剪影。只改变叙事需要的一个关系。外景先查遮挡与支撑，内景另切，禁止两个视点拼在一起。先在无光效底图查开头十秒。座位或地面承重明确，前后景与视线一致。轮胎最低点与路面共用世界坐标，悬挂只作用于车身。对照原始尺寸 CRT 和远近层次。同一机位先看清比较对象，再做速度对比。若使用视线，逐帧在成片坐标核对两端，明确区分旧位置和实时位置。分镜写明谁在看、看见什么。若连续多个意思都靠同一全景，检查能否改用主观视点、特写或远景。附着物跟随主体的同一时钟。',
 B5:'用 computeSpeechLevels 的第四个参数传入干声在混音中的实际延迟秒数。blinkHeads 与三种口型一一配对。双手通常在画外，口型和眨眼独立驱动。先用空手势表，在确需提示的转折处加一次短手势再收回。不要逐词举手。每侧仅一条手臂。整姿与分件互斥。检查静止、起手、峰值、落手四帧的肩、袖、手，眨眼和口型切换不得带出旧手。普通预览在原来的一次带声审看内检查。',
 B6:'先 preflight，再用原生 probe 检查切点、推镜极值与每次接手。逐项查看 framing_review，保留字幕基线，调整取景。美术先用 V44 室内和街景原画核对。外部动效参考只提取运镜、节奏、前后景速度和遮挡变化，勿将动效截图传给绘景模型。再排空间转场。远景定位、随前景掠过进入第二空间、反打或局部特写，结果镜用熟悉的地标接回。每个空间都要有独立构图，同一背景的裁放只算一个机位。把基准角色同中性、极端表情并排看，保留偏斜眉眼、宽脸、墨线和色块。用同一事件时间采样现场姿势、闪光、声音和后续重现的照片。明确预备、失控、余波、笑点。跨空间先定跟随物。前景遮挡、主体落位、远景停稳应有先后。道具接手后跟着它走，让原场景按空间关系出画。地点由故事决定，原画只供核对画法。柜脚等固定接触点与地面共用相机投影，用 anchors 逐帧查相对滑移。手持物单独跟手。',
 B9:'用 SerialPen 按 role 选择笔宽，draw_stroke 按弧长落笔。复制复用笔迹，不重新采样。先画出完整的一个想法，手写小字紧贴所指物。笔尖沿线条前进，编辑时才换箭头。松手撤框留白，下一层意思可以另起一页。鼠标操作只服务故事。先写一个听得懂的独立故事。旁白只讲事情，另列物体和操作。复制用于比较，拖动改变关系，保留源物和八柄，鼠标尖端抓实，松手后展示结果，不回放。明确要求软件教程时例外。同一比较尽量在一页完成。复制保留原笔迹，移动沿用同一组对象，逐帧核对抓取偏移，松手后让人看清结果。同画幅看成片与样片的主轮廓、细节、字和落笔。长短笔段按弧长推进，保留自然转折。查看 pen_review 提示后再对照原图，勿整页等比压细。',
 B10:'用 stance 检查每段承重的逐帧脚底和持物区间的掌心、握点。默认沿用窗口样例的动作方法。先视线再移重，脚跟与脚尖绕支点滚动，落脚制动。手与目标同轨，受力短暂屈膝，松手后分离再站稳。对方看见之后再回应。检查动机、接触、反应和声音。'
}
export function acting(style){
 if(!Object.hasOwn(notes,style))return
 const files=['references/b-action-review.md','scripts/b-acting.cjs']
 files.push('references/b-story-transfer.md','scripts/b-staging.cjs')
 if(['B1','B2','B3'].includes(style))files.push('scripts/autopilot-render.mjs')
 if(style==='B9')files.push('scripts/b9_sketch_kit.py')
 if(style==='B6')files.push('scripts/b6_exposures.py','scripts/b6_production.py','scripts/b6_puppet.py')
 if(style==='B5')files.push('scripts/b5-caption-rig-kit.mjs')
 if(style==='B10')for(const f of ['README.md','motion.cjs','stage.cjs','render.py','Poppins-Bold.ttf','timing-plan.json','audio/original.m4a'])files.push('examples/b10-window/'+f)
 return {direction:notes[style],resources:files.map(file=>({file,sha256:hashFile(path.join(ROOT,file))})),
   ...(style==='B10'?{study:'python3 examples/b10-window/render.py --out <NEW_EXTERNAL_DIR> --test',transfer:'examples/b10-window/motion.cjs → walkPose, joint, foot, figure'}:{})}
}
export function parseTimes(beats,duration){
 const values=String(beats).split(',').map(x=>x.trim()===''?NaN:Number(x))
 if(!values.length||values.some((v,i)=>!(v>0&&v<duration)||!Number.isFinite(v)||(i&&v<=values[i-1])))throw Error('Use increasing --beats in seconds strictly inside the film, e.g. 1.2,3.8')
 return values
}
// Sample before / at / after real editorial beats in the encoded film.
export function sampleActions(times,v,dir){
 const portrait=v.height>v.width,w=portrait?270:480,h=portrait?480:270
 return times.map((t,i)=>{
  const image=path.join(dir,'action-'+i+'.jpg')
  const delta=Math.min(.24,t*.8,(v.duration-t)*.8)
  const at=[t-delta,t,t+delta]
  const graph=at.map((_,j)=>'['+j+':v]scale='+w+':'+h+',setsar=1[p'+j+']').join(';')+';[p0][p1][p2]hstack=inputs=3'
  run(FFMPEG,['-v','error',...at.flatMap(a=>['-ss',String(a),'-i',v.file]),'-an','-filter_complex',graph,'-frames:v','1','-q:v','2',image])
  if(!fs.existsSync(image))throw Error('Choose a beat with frames on either side of '+t)
  return {at,image,sha256:hashFile(image)}
 })
}

