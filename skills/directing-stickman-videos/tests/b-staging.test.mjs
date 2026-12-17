import test from 'node:test'
import assert from 'node:assert/strict'
import staged from '../scripts/b-staging.cjs'
import {styleCheck} from '../scripts/b-style-check.mjs'
test('Holding the character does not freeze the other layers',()=>{
 const layer={path:'scene.png',x:20,y:30}
 assert.equal(staged.fixedPose({layer}),'scene.png')
 assert.throws(()=>staged.fixedPose({layer:{...layer,keys:[{t:1,y:42}]}}))
})
test('Exterior view occludes passenger',()=>{
 const opening=[140,120,322,421]
 assert(staged.within({opening,visible:[165,162,274,421]}))
 assert.throws(()=>staged.within({opening,visible:[165,162,274,581]}))
})
test('Hands down most of the time',()=>{
 const series=Array.from({length:9},(_,i)=>({start:i*2+.5,end:i*2+1.29}))
 assert(staged.sparse({seconds:20,events:series}).review)
 assert(!staged.sparse({seconds:20,events:series.slice(1,2)}).review)
})
test('A change of scale on one set cannot supply a second space',()=>{
 const a={space:'garden',plate:'wide',view:'top',reason:'arrival',near:[150,0],far:[20,0]}
 assert(staged.depth({shots:[a,{...a,view:'close'}]}).review)
 assert(!staged.depth({shots:[a,{...a,space:'house',plate:'back'}]}).review)
})
test('Pen and pointer cannot overlap',()=>{
 assert.throws(()=>staged.ink({strokes:[[1,1.2]],edits:[[1.1,1.8]]}))
 assert.equal(staged.ink({strokes:[[1,1.2]],edits:[[1.2,1.8]]}).edits,1)
})
test('New users see direction in the selected profile',()=>{
 for(const [style,rx] of Object.entries({B1:/固定人物/,B2:/水彩/,B3:/视点/,B5:/双手/,B6:/空间转场/,B9:/手写小字/})){
  const v=styleCheck({style,ratio:'16:9'}).checks
  assert.match(v.performance.direction,rx)
  assert.match(v.action,rx)
 }
})


test('A held illustration cannot drift along a single axis or fade',()=>{
 for(const name of ['h','scaleX','scaleY','alpha']){
  const layer={path:'held.png',h:320,keys:[{[name]:.9}]}
  assert.throws(()=>staged.fixedPose({layer}),/Moving held/)
 }
})
test('Projected anchors require both ends and every frame in between',()=>{
 const frames=[4,5,6].map(frame=>({frame,actual:[frame,2],target:[frame,2.5]}))
 const a={first:4,last:6,frames,tolerance:.5}
 assert.deepEqual(staged.anchors(a),{frames:3,maxError:.5})
 assert.throws(()=>staged.anchors({...a,tolerance:.4}),/frame 4/)
 for(const change of [{frames:frames.slice(1)},{last:7},{first:3},{tolerance:Infinity},
   {frames:[frames[0],frames[0],frames[2]]},{frames:[frames[0],{...frames[1],target:[2,NaN]},frames[2]]}])
   assert.throws(()=>staged.anchors({...a,...change}))
})
test('Style check gives actionable shot guidance to a clean install',()=>{
 for(const [style,pattern] of Object.entries({B1:/实物落点/,B3:/逐帧在成片坐标/,B6:/跟随物/,B9:/原笔迹/}))
  assert.match(styleCheck({style,ratio:'16:9'}).checks.performance.direction,pattern)
})

import {penSections} from '../scripts/b-style-check.mjs'
import {artBrief} from '../scripts/b-art-direction.mjs'
test('Display-size ink separates faint details, strong contour, blank board and red marks',()=>{
 const w=120,h=84
 function strokes(thickness,c=16){
   const rgb=Buffer.alloc(w*h*3,255)
   for(let y=0;y<h;y++)for(let x=45;x<45+thickness;x++){
     const i=3*(y*w+x);rgb[i]=c;rgb[i+1]=rgb[i+2]=16
   }
   const a=penSections(rgb,w,h).sort((a,b)=>a-b)
   return a[Math.floor(a.length/2)]
 }
 assert.equal(strokes(0),undefined)
 assert.equal(strokes(4,212),undefined)
 for(const n of [2,3,4,5,6])assert(Math.abs(strokes(n)-n)<.4)
 assert.throws(()=>penSections(Buffer.alloc(3),100,100),/RGB/)
})
test('A common camera preserves an attachment through a push, an extra pan detaches it',()=>{
 const frames=[1,1.1,1.4,1.5].map((z,frame)=>({frame,
   actual:[130*z+25,72*z+8],target:[(150-20)*z+25,(54+18)*z+8]}))
 const data={first:0,last:3,frames,tolerance:.75}
 assert.equal(staged.anchors(data).maxError,0)
 frames[2].actual[1]+=2
 assert.throws(()=>staged.anchors(data),/frame 2/)
})
test('A new brief keeps story locations independent and highlights specific evidence',()=>{
 for(const [style,word] of Object.entries({B1:/路径避开脸/,B3:/主观视点/,B6:/相机投影/,B9:/pen_review/}))
  assert.match(styleCheck({style,ratio:'9:16'}).checks.performance.direction,word)
 const job=artBrief({style:'B6',asset:'plate',prompt:'A desert observatory.',suggest:true})
 // Preserve the role sentence used to verify archived B6 art receipts.
 assert(job.prompt.includes("Paint an original unoccupied 2D animation set or prop in the exact drawing hand of the two attached B6 exterior and interior paintings. Match their edge weight, matte material, detail density and midtone range. Use independent depth planes and clear space for the action. No people, lettering, labels or watermarks. Preserve the requested setting and subject."))
 assert.match(job.prompt,/desert observatory/)
 assert.match(job.prompt,/Choose the place from the brief/)
 assert.doesNotMatch(job.prompt,/Eiffel|Paris|France/i)
})

