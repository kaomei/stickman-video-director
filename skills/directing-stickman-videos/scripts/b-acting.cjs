'use strict'
// Scene-space helpers. Call while constructing real poses, before camera transforms.
const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
function contact(a,b,tolerance=1,event='contact') {
 if(!point(a)||!point(b)||!Number.isFinite(tolerance)||tolerance<0||distance(a,b)>tolerance) throw Error(event+' detached '+JSON.stringify([a,b]))
 return distance(a,b)
}
// A simple frontal, uncrossed arm. Specify side in screen space.
// Use a separately authored crossing pose for an intentional reach across the body.
function outsideElbow(shoulder,hand,upper,fore,side){
 const d=contact(shoulder,hand,upper+fore,'reach')
 if(![upper,fore].every(v=>v>0&&Number.isFinite(v))||d<=Math.abs(upper-fore)||![-1,1].includes(side))throw Error('Invalid arm geometry')
 const [x,y]=shoulder,u=(hand[0]-x)/d,v=(hand[1]-y)/d
 const a=(upper*upper-fore*fore+d*d)/(2*d)
 const b=Math.sqrt(Math.max(0,upper*upper-a*a))
 const candidates=[1,-1].map(s=>[x+a*u-s*b*v,y+a*v+s*b*u])
 const elbow=candidates.sort((p,q)=>side*(q[0]-p[0]))[0]
 if(side*(elbow[0]-x)<-1e-5)throw Error('Elbow crossed the torso. Repose the hand or author the crossover.')
 return elbow
}
function supportedY(floor,baseInArt,scale=1){
 if(![floor,baseInArt,scale].every(Number.isFinite)||scale<=0)throw Error('Invalid support plane')
 return floor-baseInArt*scale
}
// Allocate arms exactly once. A complete posed cutout owns both slots, even for an occluded limb.
function armSlots(embedded=[],rigged=['left','right']){
 const slots=[...embedded,...rigged]
 if(slots.length!==2||!slots.includes('left')||!slots.includes('right')) throw Error('Duplicate or missing presenter arm. Isolate the head or use a complete pose alone.')
 return rigged
}
function storyText(text,{tutorial=false}={}){
 if(typeof text!=='string'||!text.trim())throw Error('Supply the actual narration or silent story')
 const steps=text.match(/(?:^|[.?!。？！,，;；\n]\s*|\b(?:then|now|and)\s+)(?:please\s+)?(?:select|copy|paste|click|drag|resize|snap|deselect|duplicate)\b|(?:先|再|然后|接着|现在|[，。]|^)(?:选中|复制|粘贴|拖动|拖拽|点击|缩放|取消选择)/gim)||[]
 if(!tutorial&&steps.length>=2)throw Error('B9 narration sounds like editor commands. Restore the story, or set tutorial only for an explicitly requested tutorial.')
 return text
}
function dragPath(samples,{copy=false,tolerance=1}={}){
 if(!Array.isArray(samples)||samples.length<3)throw Error('Trace pickup, travel and release')
 const first=samples[0],last=samples.at(-1)
 if(!point(first.tip)||!point(first.item))throw Error('Missing pointer hotspot or item')
 const delta=first.tip.map((v,i)=>v-first.item[i])
 let traveled=false
 for(const [i,s] of samples.entries()){
  if(!Number.isFinite(s.time)||(i&&s.time<=samples[i-1].time)||!point(s.item)) throw Error('Missing or unordered drag sample')
  contact(s.tip,s.item.map((v,j)=>v+delta[j]),tolerance,'Pointer hotspot')
  if(copy)contact(s.source,first.source,tolerance,'Original during copy')
  if(i&&i<samples.length-1&&distance(s.item,first.item)>tolerance&&distance(s.item,last.item)>tolerance)traveled=true
 }
 if(!traveled||distance(first.item,last.item)<=tolerance)throw Error('No visible travel between pickup and release')
 return samples.length
}
module.exports={contact,outsideElbow,supportedY,armSlots,storyText,dragPath}

