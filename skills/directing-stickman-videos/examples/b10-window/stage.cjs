const {createCanvas,GlobalFonts}=require('@napi-rs/canvas')
const fs=require('fs'),path=require('path')
const {figure,step,keys,win,tug,cast,mix,sat,ease,dist}=require('./motion.cjs')
const tl=require('./timing-plan.json')
const {sin,cos,abs,PI,max,min,round,exp}=Math
GlobalFonts.registerFromPath(path.join(__dirname,'Poppins-Bold.ttf'),'Title')
const H=1920,W=1080,main=createCanvas(W,H),ctx=main.getContext('2d')
let d=ctx
const rng=k=>{let x=sin(k*47.719+32.7)*19342.787;return x-Math.floor(x)}
const rgb=c=>[0,1,2].map(i=>parseInt(c.substr(i*2+1,2),16))
function col(c,a){if(a==1)return c;let [r,g,b]=rgb(c);return 'rgba('+[r,g,b,sat(a)].join(',')+')'}
const lerp=(a,b,q)=>q<=0?a:q>=1?b:'#'+rgb(a).map((c,i)=>round(mix(c,rgb(b)[i],q)).toString(16).padStart(2,'0')).join('')
function withA(a,fn){if(a<.002)return;d.save();d.globalAlpha*=sat(a);fn();d.restore()}
function box(x,y,w,h,c,r=0){d.fillStyle=c;if(!r){d.fillRect(x,y,w,h);return}d.beginPath();d.roundRect(x,y,w,h,r);d.fill()}
function disk(x,y,a,b,c){d.fillStyle=c;d.beginPath();d.ellipse(x,y,a,b,0,0,2*PI);d.fill()}
const dot=(x,y,a,c)=>disk(x,y,a,a,c)
function poly(pts,c){d.beginPath();pts.forEach(([x,y],j)=>j?d.lineTo(x,y):d.moveTo(x,y));d.closePath();d.fillStyle=c;d.fill()}
function line(pts,c,w){d.strokeStyle=c;d.lineWidth=w;d.lineJoin='round';d.lineCap='round';d.beginPath();pts.forEach(([x,y],j)=>j?d.lineTo(x,y):d.moveTo(x,y));d.stroke()}
function linear(y1,y2,p,x1=0,x2=x1){let u=d.createLinearGradient(x1,y1,x2,y2);p.forEach((c,i)=>u.addColorStop(i/(p.length-1),c));return u}
function glow(x,y,r,c,a=.3){if(a<.002)return;let g=d.createRadialGradient(x,y,0,x,y,r);for(let [f,m] of [[0,1],[.19,.7],[.43,.3],[.68,.10],[1,0]])g.addColorStop(f,col(c,a*m));box(x-r,y-r,r*2,r*2,g)}
function badge(s,x,y,size,c='#f5fbff',align='center'){
 d.font=size+'px Title';d.textAlign=align;d.textBaseline='middle';d.fillStyle=c;d.fillText(s,x,y)
}
const ice='#fcfdfd',ink='#0b1020',amber='#ffca64',blue='#82c5ff'
function sky(t,day){
 const u=step(t,9.22,11.43),dayrise=step(t,9.19,10.23),night=step(t,10.39,11.55)
 const dawn=win(t,9.16,9.70,9.74,10.17)+win(t,10.58,11.01,11.05,11.43)
 const fade=(a,b,c)=>lerp(lerp(a,b,day),c,dawn*.88)
 box(0,-60,1080,1510,linear(-30,1200,[fade('#080e1c','#5785ae','#5a476e'),fade('#15223c','#9ed5f6','#bf7384'),fade('#394b71','#eaeac7','#ffbc78'),fade('#677387','#ffdbb0','#e4a263')]))
 for(let i=1;i<210;i++){
  let r=rng(i)*1.34+.37,x=1080*rng(i*13),y=915*rng(i*71)
  const v=(.35+.33*rng(i*15)+.14*sin(t*2+i))*(1-day)
  dot(x,y,r,col('#e7f5ff',v))
  if(i%26===0){line([[x-3,y],[x+3,y]],col(ice,v*.64),1.2);line([[x,y-4],[x,y+4]],col(ice,v*.66),1.1)}
 }
 function moon(x,y,a){
  withA(a,()=>{glow(x,y,298,'#e3eeff',.25);glow(x,y,116,'#dbeaff',.34)
  dot(x,y,57,linear(y-60,y+60,['#fffefa','#dce3ed']))
  for(let j=0;j<17;j++){let r=11+33*rng(j);dot(x+cos(j*23)*r,y+sin(j*23)*r,2+rng(3*j)*8,'#a4b2ce32')}
  disk(x-14,y-12,18,13,'#dbe5f43a')})
 }
 moon(874+dayrise*264,470+dayrise*386,1-dayrise)
 moon(689+184*night,835-night*365+200*win(t,11.6,12.44,16.65,17.56),night)
 if(day>.001){
  let x=-90+1160*u,y=829-496*sin(PI*u)
  glow(x,y,350,'#ffdf8c',.56*day);dot(x,y,68,col('#fff4d2',day))
 }
 for(let k=0;k<10;k++){
  let x=(k*391+3*t+u*683)%1473-210,y=530+85*sin(k*43)+k*29
  for(let i=0;i<5;i++)disk(x+43*i,y+sin(7*i)*6,85,6+5*rng(k*9+i),col('#d4e0f6',.035+.04*day))
 }
 for(let j=0;j<3;j++){
  let pts=[[-4,1260]]
  for(let x=-4;x<1120;x+=32)pts.push([x,688+76*j+sin(x*.011+j*14)*37+sin(6+j+x*.028)*14+12*rng(x+j)])
  poly([...pts,[1124,1260]],lerp(['#24354e','#1e2b43','#15253b'][j],['#96acb7','#7a97ad','#556878'][j],day))
 }
 for(let i=-1;i<23;i++){
  let x=i*51,y=763+140*rng(37*i)
  box(x,y,52,290,lerp('#132137','#465e73',day))
  if(i%3===0)box(x+12,y-42,3,43,'#20324a')
  for(let k=0;k<9;k++)if(rng(i*k+17)>.37)box(x+9+k%3*13,y+14+Math.floor(k/3)*18,5,9,col('#a5c7e4',.18*(1-day)))
 }
}
function panes(x,y,w,h,day){
 box(x-8,y-9,w+16,h+18,'#0d1422',3)
 box(x-5,y-6,w+10,h+12,lerp('#42526a','#a29378',day),2)
 box(x,y,w,h,linear(y,y+h,[lerp('#1d293e','#7a99af',day),lerp('#0c1321','#41557a',day)]))
 poly([[x+4,y+5],[x+w*.35,y+5],[x+w*.95,y+h-6],[x+w*.7,y+h-6]],'#a6d7f011')
 box(x+w/2-3,y,6,h,'#303a4d');box(x,y+h*.42,w,5,'#303a4d')
 box(x-11,y+h+6,w+22,8,lerp('#485771','#aba697',day));box(x-9,y+h+14,w+18,5,'#080e17')
}
function houses(t,day){
 for(let i=-1;i<=1;i++){
  let x=17+i*306,top=849+i*19
  box(x,top,305,1320-top,linear(top,1310,[lerp('#283345','#937f73',day),lerp('#0b1322','#5d5450',day)]))
  box(x+216,top-99,25,65,'#152137');box(x+210,top-100,36,9,'#2e3b51')
  poly([[x-35,top],[x+154,top-103],[x+348,top]],lerp('#101725','#433f4d',day))
  line([[x-15,top-7],[x+154,top-103],[x+345,top]],lerp('#4a586d','#9a8b7b',day),5)
  box(x-9,top,323,8,'#101726')
  for(let k=0;k<2;k++)panes(x+32+131*k,top+48,100,155,day)
  panes(x+32,top+267,98,122,day)
  box(x+167,top+268,92,1315-(top+268),'#0c1423');box(x+176,top+278,73,80,'#202f43')
  dot(x+240,top+380,4,'#5d5662')
  box(x+150,1302,116,12,'#273349')
 }
 // The cutaway and the lamp retain their coordinates in the wide and the detail view.
 const wall=lerp('#1b2536','#837676',day),roof=lerp('#0c1422','#514457',day)
 box(524,749,606,582,linear(749,1332,[wall,lerp('#0f1724','#655952',day)]))
 for(let y=768;y<1330;y+=23)line([[525,y],[1110,y]],'#94acbb0e',1)
 box(966,616,48,99,wall);box(957,610,69,14,lerp('#2d3544','#6c6271',day))
 poly([[466,754],[788,585],[1117,734],[1110,760]],roof)
 line([[468,754],[789,585],[1130,740]],lerp('#42526a','#a18a7d',day),7)
 box(497,750,610,14,'#090f1a');box(512,764,588,6,'#273348')
 for(let i=0;i<2;i++)panes(606+i*258,1178,153,108,day)
 box(537,782,8,516,'#0f192a');box(542,782,3,512,'#38485c')
 box(518,1304,580,14,'#2c3544')
 // Two quiet silhouettes define the left edge.
 for(let i=0;i<3;i++){let x=39+i*46,y=1189+i*24
  box(x-6,y-12,11,130,ink)
  for(let j=0;j<4;j++)disk(x+22*cos(j*3.8),y-48+34*j,45,59,lerp('#101d2e','#325b51',day))
 }
}
const lampX=642
function room(t,on,day){
 let w=lerp(lerp('#171e2d','#454954',day),'#694338',on),light=lerp('#1d2739','#9b6541',on)
 box(552,777,492,368,'#080c14',4)
 box(560,785,476,352,lerp('#41495e','#a77e5c',on))
 box(569,794,458,326,linear(794,1108,[w,light,w]))
 for(let x=578;x<1028;x+=24)box(x,798,2,297,'#e2d6f00b')
 box(569,1090,458,10,lerp('#121829','#452e2e',on))
 box(569,1100,458,20,lerp('#2d3547','#865746',on))
 for(let j=0;j<10;j++)line([[579+48*j,1100],[572+48*j,1120]],'#120d172d',2)
 // Art, a shelf of books, and a sleeping plant behind the character.
 box(899,834,95,67,lerp('#364155','#b18156',on))
 box(905,840,83,55,'#24364b')
 dot(961,859,8,'#d3c4a3')
 poly([[905,892],[934,858],[949,877],[964,863],[987,892]],'#486174')
 box(893,943,107,7,'#171e29')
 for(let j=0;j<7;j++)box(897+12*j,943-25-14*rng(j),10,25+14*rng(j),['#7a5049','#3f5565','#908369','#3c3a50'][j%4])
 for(let j=0;j<6;j++){
  let x=973+cos(j*4)*33,y=1028+sin(j*3.6)*28
  line([[973,1086],[x,y]],'#456154',3);disk(x,y,10,18,lerp('#304942','#547556',on))
 }
 poly([[947,1072],[999,1072],[991,1118],[956,1118]],lerp('#4c3840','#af6653',on))
 glow(lampX,923,353,'#ffa43b',.59*on)
 poly([[590,903],[698,903],[857,1119],[570,1119],[570,941]],linear(903,1119,[col('#ffdc80',.26*on),col('#ffc450',.09*on)]))
 box(594,1048,10,72,'#281f29');box(688,1048,10,72,'#281f29')
 box(584,1000,121,63,lerp('#30293a','#694135',on),3)
 box(590,1011,109,40,lerp('#4a3b42','#97603d',on),2)
 dot(645,1031,5,lerp('#978563','#ecd09a',on))
 box(578,995,134,12,lerp('#625454','#d09058',on),3)
 box(638,887,7,104,lerp('#707275','#d5a866',on));disk(642,989,35,5,lerp('#766455','#c69a61',on))
 const color=lerp('#72645e','#ffdb8c',on)
 glow(643,883,152,'#ffd168',on*.68)
 poly([[610,830],[675,830],[706,900],[579,900]],linear(830,902,[color,lerp('#595159','#ffefad',on)]))
 for(let j=1;j<6;j++)line([[610+10*j,831],[580+20*j,897]],'#442e2924',1.5)
 disk(642.5,900,64,5,lerp('#8d7763','#fff8d2',on))
 glow(643,910,72,'#fffacd',on*.8)
 const cord=tug(t,t<10?-8.51:0)
 line([[701,900],cord],lerp('#e9ca87','#fff7bd',on),3)
 dot(...cord,6.4,lerp('#ffc960','#ffb22f',on))
}
function foreground(t,day,on){
 box(0,1318,1080,38,linear(1318,1356,[lerp('#3a4658','#9f9e9c',day),lerp('#263548','#80838b',day)]))
 box(0,1356,1080,15,lerp('#142032','#565565',day));box(0,1357,1080,3,'#64738a')
 for(let j=0;j<14;j++)line([[j*85,1319],[j*88-21,1355]],'#11162677',2)
 box(0,1371,1080,600,linear(1371,1865,[lerp('#121e31','#485976',day),lerp('#0d1522','#253d55',day),'#070e18']))
 const beam=linear(1120,1520,[col('#ffbd54',.28*on),col('#ffba55',.025*on)])
 poly([[570,1120],[952,1120],[719,1520],[108,1520]],beam)
 for(let j=0;j<172;j++){
  const x=rng(j*37.2)*1080,y=1375+rng(j*73)**2*438
  let v=(1-(y-1370)/502)**2,hot=on*max(0,1-abs(x-506+(.41*(y-1370)))/220)
  box(x,y,rng(j*53)*138+12,1+rng(j*9)*2,col(lerp('#82a5d1','#ffcd65',hot),v*(.09+.19*hot)+.01))
 }
 for(let j=0;j<4;j++)box(-35+345*j,1584,190,6,'#a2b7ce14')
}
function express(t){
 const x=1456-470*t-354*t*t
 if(x< -40)return
 for(let j=0;j<3;j++){
  const p=x-668*j
  if(p-675>1080||p< -20)continue
  for(let k=0;k<2;k++){disk(p-101-465*k,1298,34,34,'#0b1220');dot(p-101-465*k,1298,16,'#222a3a')}
  box(p-668,1016,668,233,'#131926')
  box(p-655,953,651,338,linear(950,1291,['#456079','#2f4663','#182438']),22)
  box(p-645,971,633,9,'#526982',4)
  box(p-655,1178,651,10,'#d97c56');box(p-655,1194,651,3,'#fab581')
  for(let k=0;k<4;k++){
   let q=p-620+151*k;box(q,1000,128,132,'#15243a',8)
   box(q+6,1006,116,119,linear(1000,1129,['#557081','#354558']),4)
   box(q+8,1009,112,5,'#c7e0e8a8')
   poly([[q+7,1008],[q+42,1008],[q+117,1124],[q+78,1124]],'#a0d9e627')
  }
  if(j===0)for(let l=0;l<2;l++){let r=1234-66*l;dot(p-22,r,11,'#ff7854');glow(p-21,r,86,'#ff7055',.67)
   line([[p-9,r],[p+116,r]],linear(0,0,['#f86b4999','#dc533000'],p-9,p+116),5)}
 }
}


// A complete silhouette is composited before the halo, with separated far limbs.
const body=createCanvas(820,944),bd=body.getContext('2d')
function act(a,t,on,opacity=1){
 if(opacity<.001)return
 const [hx,hy]=a.hip
 disk(hx,a.floor+2,53,5,col('#080d19',.48*opacity))
 const prev=d
 d=bd;d.setTransform(1,0,0,1,0,0);d.clearRect(0,0,820,944)
 const ox=round(hx)-205,oy=round(hy)-296
 d.setTransform(2,0,0,2,-2*ox,-2*oy)
 const rear=lerp('#d9e4ee','#ffeacf',on),front=lerp('#f8fbff','#fffaf0',on)
 for(let j of [1,0]){
  let col=j?rear:front
  line(a.legs[j],col,18.5);line(a.sole[j],col,12)
 }
 line(a.far,rear,16.5)
 line([a.hip,a.sh],front,24);line([a.sh,a.head],front,15.2)
 line(a.near,ice,16.8)
 const [x,y]=a.sh
 if(a.scarf){
  let v=5*a.sw+3*sin(t*11)*a.w
  const f=a.f
  poly([[x-f*4,y-13],[x-f*20,y-7],[x-f*(37+7*a.w),y+18+v],[x-f*(20+7*a.w),y+17+v],[x+f*4,y-4]],'#dc723f')
  line([[x-14,y-8],[x,y-6],[x+14,y-8]],'#ff9d4e',11)
 }
 dot(...a.head,28,front)
 d=prev;d.save();d.globalAlpha*=opacity
 d.shadowColor=on>.4?'#ffcc7944':'#c8e8ff4d';d.shadowBlur=16
 d.drawImage(body,ox,oy,410,472);d.restore()
}
function title(t){
 const cues=[
  [[['I used to hate',ice]],[['the ',ice],['last train.',amber]]],
  [[['Every window',ice]],[['was ',ice],['dark.',blue]]],
  [[['Except ',ice],['one.',amber]]],
  [[['Now it’s ',ice],['my turn',amber]]],
  [[['to leave ',ice],['a light on.',amber]]]]
 const sizes=[71,75,84,77,70],boxes=[]
 for(let [j,ev] of tl.captions.entries()){
  if(t<ev.start||t>=ev.end)continue
  const rows=cues[j],a=t-ev.start,r=ev.end-t
  if(rows.map(row=>row.map(p=>p[0]).join('')).join(' ')!==ev.text)throw Error('script '+j)
  const alpha=step(a,0,.12)*step(r,0,.145)
  rows.forEach((row,k)=>{
   const size=sizes[j]+(k===1?3:0)
   const z=.91+.125*step(a,.025*k,.157+.025*k)-.035*step(a,.157+.025*k,.32+.025*k)
   const base=rows.length===1?(j>=3?275:310):269+88*k,cy=base+17*(1-step(a,0,.18))-5*(1-step(r,0,.13))
   d.save();d.font=size+'px Title';d.textBaseline='middle';d.textAlign='left'
   const width=row.reduce((v,[s])=>v+d.measureText(s).width,0)
   if(width*z>972)throw Error('text '+width*z)
   d.translate(540,cy);d.scale(z,z)
   let x=-width/2
   for(let [s,c] of row){
    const hi=c!==ice
    const y=hi?-3.8*win(a,.08,.17,.18,.33):0
    d.globalAlpha=alpha*(hi?step(a,.015,.135):1)
    d.lineWidth=8;d.lineJoin='round';d.strokeStyle='#04101dcf'
    d.shadowColor='#03091de0';d.shadowBlur=14;d.shadowOffsetY=6;d.strokeText(s,x,y)
    d.shadowOffsetY=0;d.shadowColor=hi?col(c,.53):'#d4e5ff40';d.shadowBlur=hi?15:6;d.fillStyle=c;d.fillText(s,x,y)
    let m=d.measureText(s)
    if(d.globalAlpha>.05)boxes.push([ev.id,540+(x-m.actualBoundingBoxLeft)*z,cy+(y-m.actualBoundingBoxAscent)*z,540+(x+m.actualBoundingBoxRight)*z,cy+(y+m.actualBoundingBoxDescent)*z])
    x+=m.width
   }
   d.restore()
  })
 }
 return boxes
}
function clock(t,day){
 const alpha=win(t,.72,1.04,12.15,12.39)+win(t,17.17,17.58,19.58,19.94)
 let first=t<9.4||t>=11.06,tm=t<9.4?'23:58':t<9.93?'06:30':t<10.62?'12:00':t<11.36?'18:45':'23:58'
 let coords=first&&t>11?'NEXT NIGHT':tm
 if(t>=17)coords='23:58'
 withA(alpha,()=>{
  const x=540,y=506
  const r=coords.length>5?178:119
  if(t>9.1&&t<11.6)glow(x,y,210,'#111c3e',.14)
  box(x-r,y-38,r*2,76,'#000811a6',38)
  box(x-r+2,y-36,r*2-4,72,lerp('#526885','#998770',day),36)
  box(x-r+5,y-33,r*2-10,66,'#101828',34)
  if(coords.length<6){
   let a=(parseInt(coords)/12-.25)*PI*2,b=(parseInt(coords.slice(3))/60-.25)*2*PI
   dot(468,y,19,blue);dot(468,y,16,'#152443')
   line([[468+cos(a)*9,y+sin(a)*9],[468,y],[468+cos(b)*13,y+sin(b)*13]],ice,3)
   badge(coords,568,y-1,43)
  }else badge(coords,x,y-1,40,amber)
 })
}
function reaction(a,t,i){
 const [x,y]=a.head
 let mom=i===0?7.18:18.77
 let v=step(t,mom,mom+.42)
 if(v>0&&v<1)withA(win(v,0,.22,.46,1),()=>{
   for(let j=0;j<3;j++){
    let th=-1.36+j*.44
    line([42+v*13,44+v*42].map(l=>[x+l*cos(th),y+l*sin(th)]),amber,4.5)
   }
 })
 for(let t0 of (i===0?[1.36,6.22]:[17.79])){
  let b=step(t,t0,t0+.79)
  if(b>0&&b<1)withA(win(b,0,.16,.26,1),()=>{
    for(let j=0;j<6;j++)disk(x+23+58*b+7*j*b,y+20-b*42+9*sin(j*7),4+9*b,3+7*b,'#dceaff32')
  })
 }
}
function frame(k){
 const t=k/60
 d=ctx;d.setTransform(1,0,0,1,0,0);d.clearRect(0,0,W,H)
 const day=win(t,9.27,9.98,10.58,11.35)
 const on=win(t,6.967,7.096,9.225,9.42)+step(t,15.48,15.585)
 const sparkle=win(t,6.975,7.053,7.06,7.29)+win(t,15.48,15.57,15.61,15.84)
 const close=win(t,11.59,12.45,16.77,17.54)
 sky(t,day)
 d.save()
 const z=1+close*.98
 // Pivot to a room-scale insert. Draw the same layers and hand targets at every scale.
 d.translate(540,1000+close*99);d.scale(z,z);d.translate(-540-close*242,-1000+close*36)
 houses(t,day);room(t,on,day);foreground(t,day,on)
 const people=cast(t).map(i=>[i,figure(i,t)])
 for(const [i,a] of people)if(i===1||i===2)act(a,t,on,i===1?(1-step(t,9.17,9.45))*(.095+.18*step(t,5.90,6.48)+on*.725):step(t,11.22,11.6))
 box(548,1120,501,14,lerp('#3c495d','#80614c',on));box(548,1134,501,5,'#0b101c')
 glow(655,929,299,'#fff2a4',.24*sparkle)
 express(t)
 for(const [i,a] of people)if(i===0||i===3)act(a,t,on*.4,i===0?1-step(t,9.15,9.46):step(t,16.86,16.93))
 for(const [i,a] of people)if(i===0||i===3)reaction(a,t,i)
 d.restore()
 const focus=close*(.28+.21*on)
 if(focus>0)box(0,0,1080,700,linear(0,700,[col('#070e20',focus),col('#060b18',focus),'#00000000']))
 // Time and text remain anchored at display scale.
 clock(t,day)
 let boxes=title(t)
 const fade=step(t,19.72,20)
 if(fade)box(0,0,1080,1920,col('#060c16',.24*fade))
 return boxes
}
if(require.main===module){
 const opt=process.argv.slice(2)
 if(opt[0]==='samples'){
  const dir=opt[1];fs.mkdirSync(dir,{recursive:true})
  for(let p of opt.slice(2)){
   let k=round(+p*60);frame(k);fs.writeFileSync(path.join(dir,k+'.png'),main.toBuffer('image/png'))
  }
 }else if(opt[0]==='scan'){
  const a=[]
  for(let k=0;k<1200;k++){
   a.push(frame(k))
   if(k%300===0)console.error(k)
  }
  fs.writeFileSync(opt[1],JSON.stringify(a))
 }else{
  const a=[]
  const lo=+(opt[1]||0),hi=+(opt[2]||1200)
  for(let k=lo;k<hi;k++){
   a.push(frame(k));let b=main.data()
   for(let i=0;i<b.length;){i+=fs.writeSync(1,b,i,b.length-i)}
   if((k-lo)%60===0)console.error(k,new Date().toISOString())
  }
  if(opt[3])fs.writeFileSync(opt[3],JSON.stringify(a))
 }
}
module.exports={frame,main}

