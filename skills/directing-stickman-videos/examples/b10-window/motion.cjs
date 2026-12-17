// Stage units in 1080 by 1920, y down. Pose channels are authored in each actor's facing space.
const {sin,cos,PI,atan2,hypot,sqrt,acos,min,max}=Math, R=PI/180
const sat=x=>min(1,max(0,x)), ease=x=>(x=sat(x),x*x*(3-2*x)),step=(t,a,b)=>ease((t-a)/(b-a)),win=(t,a,b,c,d)=>step(t,a,b)*(1-step(t,c,d)),mix=(a,b,t)=>a+(b-a)*t
function keys(t,K){
 if(t<=K[0][0])return K[0].slice(1)
 for(let i=1;i<K.length;i++)if(t<K[i][0])return K[i].slice(1).map((v,j)=>mix(K[i-1][j+1],v,step(t,K[i-1][0],K[i][0])))
 return K.at(-1).slice(1)
}
const plans=require('./timing-plan.json')
const tracks=[
 {id:'homecoming',times:plans.foot_contacts[0],start:115,floor:1356,facing:1,stride:69,scarf:true},
 {id:'host',times:[],start:792,floor:1120,facing:-1,stride:0,scarf:false},
 {id:'my-turn',times:plans.foot_contacts[1],start:863,floor:1120,facing:-1,stride:57,scarf:true},
 {id:'answer',times:plans.foot_contacts[2],start:220,floor:1356,facing:1,stride:71,scarf:false}
]
const near0=13, L=56, S=61, top=76, U=49,V=48
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]),to=(p,l,deg)=>[p[0]+l*sin(deg*R),p[1]+l*cos(deg*R)]
function joint(a,b,r,s,side,id){
 const d=dist(a,b)
 if(!(Math.abs(r-s)+.002<d&&d<r+s-.002))throw Error(JSON.stringify({id,a,b,d,r,s}))
 const along=(r*r-s*s+d*d)/(2*d), off=side*sqrt(r*r-along*along),x=(b[0]-a[0])/d,y=(b[1]-a[1])/d
 return [a[0]+along*x-off*y,a[1]+along*y+off*x]
}
// Roll the rounded heel or the tip about a fixed world-space pivot.
function roll(x,a){
 const p=a>0?7:-3,rad=R*a
 return [x+p-p*cos(rad),-6-p*sin(rad),a]
}
function foot(x,t,steps){
 for(let [l,h,next] of steps){
  if(t<l)return roll(x,0)
  let leave=l+.16*(h-l)
  if(t<leave)return roll(x,24*step(t,l,leave))
  if(t<h){
   let q=(t-leave)/(h-leave),u=ease(q),a=roll(x,24),b=roll(next,-14)
   return [mix(a[0],b[0],u),mix(a[1],b[1],u)-sin(PI*q)**2*13-4*sin(PI*q),mix(a[2],b[2],u)]
  }
  if(t<h+.075)return roll(next,-14*(1-step(t,h,h+.075)))
  x=next
 }
 return roll(x,0)
}
function walking(tr,t){
 const {times:T,stride}=tr,steps=[[],[]],n=T.length-1,contacts=[0],xx=[-near0,near0]
 let center=0,rise=0,weight=0,sway=0
 for(let j=0;j<n;j++){
  const f=j%2,dx=j===n-1?26:stride
  xx[f]=xx[1-f]+dx
  steps[f].push([T[j]+(j?0.018:0),T[j+1],xx[f]])
  contacts.push((xx[0]+xx[1])/2)
 }
 if(n>0){
  const end=T[n]+.24
  contacts[n]-=min(13,stride*.22)
  contacts.push((xx[0]+xx[1])/2)
  const times=T.concat(end),i=min(n,times.slice(1).filter(v=>v<=t).length)
  let duration=times[i+1]-times[i],u=sat((t-times[i])/duration)
  const v=k=>k===0||k===n+1?0:(contacts[k+1]-contacts[k-1])/(times[k+1]-times[k-1])
  center=mix(contacts[i],contacts[i+1],ease(u))+duration*(v(i)*u*(1-u)**2-v(i+1)*u*u*(1-u))
  for(let j=1;j<=n;j++)rise+=win(t,T[j]-.24,T[j]+.02,T[j]+.024,T[j]+.29)*(j===n?3.5:6.3)
  weight=win(t,T[0]-.15,T[0]+.23,T[n]-.12,end+.08)
  sway=(i===n?1-ease(u):1)*cos(PI*(i+u))*weight
 }
 const feet=[foot(-near0,t,steps[0]),foot(near0,t,steps[1])]
 // Plan the pelvis height inside BOTH support arcs. The IK below never shortens or reaches past a bone.
 const height=feet.reduce((y,[x,y0])=>{let limit=sqrt((L+S-.65)**2-(center-x)**2)-y0;return .5*(limit+y-sqrt((limit-y)**2+.22))},121.45-rise)
 return {center,feet,weight,sway,height}
}
// Transfer to a different shot. Times are lift-off followed by the successive plants.
function walkPose({times,start,floor,stride,facing=1,scale=1},t) {
 if (!Array.isArray(times)||times.length<2||times.some((x,j)=>!Number.isFinite(x)||(j&&x-times[j-1]<=.095))||
     ![start,floor,stride,t,scale].every(Number.isFinite)||!(scale>0&&stride>0)||![1,-1].includes(facing))
    throw Error('Use ordered contacts with room for toe-off and landing, finite anchors, facing ±1 and positive stride/scale')
 const {center,height,feet,weight,sway}=walking({times,stride},t)
 const world=([x,y])=>[start+x*scale*facing,floor+y*scale]
 const hip=[center,-height]
 const legs=feet.map((p,j)=>[hip,joint(hip,p,L,S,-1,['walk',j,t]),p].map(world))
 const soles=feet.map(p=>[-3,7].map(v=>world([p[0]+v*cos(p[2]*R),p[1]+v*sin(p[2]*R)+6])))
 const gap=soles.map(a=>floor-max(...a.map(p=>p[1])))
 if (absMin(gap)>1e-5) throw Error('Check foot pivots and ground at '+t)
 return {hip:world(hip),legs,soles,gap,weight,sway,angles:feet.map(p=>p[2]*facing)}
}
function absMin(gaps){return Math.abs(Math.min(...gaps))}

function tug(t,offset){
 const q=t-offset
 const down=win(q,15.245,15.48,15.60,15.77),after=max(0,q-15.60)
 return [701+sin(30*after)*5*Math.exp(-6*after),946+32*down-4*sin(38*max(0,q-15.77))*Math.exp(-9*max(0,q-15.77))]
}
function figure(i,t){
 const tr=tracks[i], {facing:f,start,floor,id}=tr, {center:c,feet,weight:w,sway:sw,height}=walking(tr,t)
 const indoors=i===1||i===2,first=i===0,off=i===1?-8.51:0
 let forward=0,sink=0,bend=2,nod=0,arm=[-5,13],back=[-11,2],acquire=0,grip=false,reach=null
 if(indoors){
  const tt=t-off
  const [fwd,drop,a,h]=keys(tt,[[11.5,0,0,2,13],[11.97,0,0,1,10],[12.24,0,0,4,5],[12.48,0,2,7,1],[12.78,0,0,4,1],[13.88,0,0,2,1],[14.1,0,.8,-1,-2],[14.32,-2,1,-3,-2],[14.8,4,.1,7,3],[15.17,5,0,8,4],[15.23,6,.3,9,2],[15.485,3,8,5,6],[15.6,3,7,4,7],[15.81,0,.1,-2,-6],[16.12,0,0,2,-6],[16.5,0,0,2,1],[16.91,3,1,9,9],[17.42,4,2,11,14],[18.54,4,2,11,12],[18.75,5,5,14,9],[18.96,1,0,3,4],[19.69,1,0,5,6],[20.05,3,.4,7,10]])
  forward=fwd;sink=drop;bend=a+4*w;nod=h
  if(i===1&&t<6.18){bend=3;nod=7;forward=0;sink=0}
  if(i===1&&t>7.45){let z=step(t,7.45,7.7);bend=mix(bend,6,z);nod=mix(nod,11,z);forward=mix(forward,3,z)}
  acquire=win(tt,14.35,14.94,15.60,15.86)
  if(acquire>0)reach=tug(Math.min(t,15.60+off),off)
  grip=tt>=14.94&&tt<=15.60
  arm=keys(tt,[[12,-3,11],[14.17,-4,13],[14.36,-12,3],[14.67,10,64],[15.13,25,92],[15.65,5,62],[15.83,3,58],[16.08,-10,8],[16.35,-4,13],[16.86,3,23],[17.33,8,24],[18.85,7,18]])
  back=keys(tt,[[12,-12,0],[14.24,-12,1],[14.93,-21,-9],[15.24,-24,-8],[15.53,-33,-15],[15.96,-8,2],[16.36,-13,0],[17.4,-20,-9]])
  const phase=t-(i===1?7.44:18.63)
  const g=step(phase,-.04,.04)
  const wave=keys(phase,[[-.05,-19,-8],[.08,-33,-12],[.32,-79,-146],[.45,-103,-189],[.60,-94,-148],[.74,-105,-188],[.88,-92,-149],[1.01,-98,-181],[1.25,-53,-68],[1.43,-15,-4]])
  back=back.map((v,j)=>mix(v,wave[j],g))
 }else{
  const ta=first?0:11.12
  const k=first?[[0,2,2,13,14],[.44,0,1,7,-3],[.91,-2,0,2,-7],[1.20,-2,0,2,-7],[1.47,0,4,17,22],[1.7,1,4,16,19],[2,0,0,9,13],[4.55,0,0,8,13],[4.85,1,2,12,16],[5.09,0,0,6,8],[5.53,-2,0,-6,-19],[5.92,-2,0,-5,-13],[6.35,2,5,21,30],[6.92,2,5,21,30],[7.13,1,5,13,18],[7.35,-3,0,-11,-23],[7.56,0,0,-4,-16],[8.04,0,0,-3,-12],[8.15,3,6,5,-1],[8.38,0,0,-8,-12],[8.97,0,0,-5,-10],[9.4,0,1,-2,-9]]:[[17.0,0,0,7,13],[17.6,0,1,9,16],[18.51,0,0,6,8],[18.74,0,2,8,2],[18.96,-1,0,-6,-20],[19.13,0,0,-2,-15],[19.25,2,3,4,-3],[19.46,0,0,-6,-9],[19.98,0,0,-4,-14]]
  ;[forward,sink,bend,nod]=keys(t,k);bend+=w*3.2
  const q=first?t:Math.min(8.15,t-ta)+Math.max(0,t-ta-8.15)*1.47
  arm=keys(q,[[0,1,10],[.62,8,46],[1.07,9,46],[1.45,2,7],[5,-1,12],[5.62,4,18],[6.33,-3,10],[7.13,-3,10],[7.33,17,40],[7.6,6,19],[8.02,5,19],[8.16,-17,18],[8.33,49,116],[8.44,82,165],[8.57,73,128],[8.73,89,172],[8.91,75,135],[9.13,74,159],[9.31,37,67],[9.50,3,12]])
  back=keys(q,[[0,-12,-1],[6.4,-15,-3],[7.4,-22,-7],[8.07,-12,-3],[8.34,-35,-13],[8.64,-20,0],[9.02,-13,-1]])
 }
 arm[0]+=sw*24;arm[1]+=sw*25;back[0]-=sw*24;back[1]-=sw*25
 const hip=[c+forward,-height+sink], shoulder=to(hip,top,180-bend),head=to(shoulder,42,180-bend-nod),side=[shoulder[0]-3,shoulder[1]+2]
 const world=p=>[start+p[0]*f,floor+p[1]]
 const leg=feet.map((p,j)=>[hip,joint(hip,p,L,S,-1,[id,'knee',j,t]),p])
 const path=(p,[a,b])=>{const m=to(p,U,a);return [p,m,to(m,V,b)]}
 let near=path(shoulder,arm),far=path(side,back)
 if(reach){
  // After release keep the last contact angles and turn the arm away independently of the spring.
  const pivot=t-off>15.60 ? to([c+3,-height+7],top,176) : shoulder
  const goal=[(reach[0]-start)*f,reach[1]-floor],el=joint(pivot,goal,U,V,1,[id,'arm',t])
  const angle=(a,b)=>atan2(b[0]-a[0],b[1]-a[1])/R
  near=path(shoulder,[mix(arm[0],angle(pivot,el),acquire),mix(arm[1],angle(el,goal),acquire)])
 }
 if(grip&&dist(world(near[2]),reach)>1e-5)throw Error('closed hand disconnected '+t)
 const sole=feet.map(p=>[-3,7].map(v=>[p[0]+v*cos(p[2]*R),p[1]+v*sin(p[2]*R)]))
 const gap=sole.map(pair=>-6-max(...pair.map(p=>p[1])))
 if(min(...gap)<-.001||min(...gap)>.001)throw Error('stance '+id+' '+t+' '+gap)
 return {id,floor,f,hip:world(hip),sh:world(shoulder),head:world(head),legs:leg.map(x=>x.map(world)),near:near.map(world),far:far.map(world),sole:sole.map(s=>s.map(world)),gap,reach,grip,scarf:tr.scarf,w,sw}
}
const cast=t=>t<9.47?[0,1]:t<11.22?[]:t<16.86?[2]:[2,3]
module.exports={walkPose,walking,roll,foot,joint,tracks,figure,step,keys,win,tug,cast,mix,sat,ease,dist}
if(require.main===module){
 const audit=[]
 for(let k=0;k<1200;k++){let t=k/60; audit.push({k,t,actors:cast(t).map(i=>figure(i,t))})}
 require('fs').writeFileSync(process.argv[2]||'joints.json',JSON.stringify(audit))
 console.log(audit.length,'frames checked')
}

