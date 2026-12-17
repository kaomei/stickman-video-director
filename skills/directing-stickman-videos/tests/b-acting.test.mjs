import {test} from 'node:test'
import assert from 'node:assert/strict'
import {styleCheck} from '../scripts/b-style-check.mjs'
import {parseTimes} from '../scripts/b-action-review.mjs'
import helpers from '../scripts/b-acting.cjs'
import {isolatePresenterHead} from '../scripts/b5-caption-rig-kit.mjs'
import {createCanvas} from '@napi-rs/canvas'
import window from '../examples/b10-window/motion.cjs'
test('Action direction is installed and scoped',()=>{
 for(let i=1;i<=10;i++){
   const r=styleCheck({style:'B'+i,ratio:'16:9'})
   assert.equal(!!r.checks.performance,![4,7,8].includes(i))
 }
 assert.throws(()=>parseTimes('0,.5',20))
 assert.throws(()=>parseTimes('3,1',20))
 assert.deepEqual(parseTimes('1.3,3.4',20),[1.3,3.4])
})
test('Contact, stable arm and road support',()=>{
 const {outsideElbow,contact,supportedY}=helpers
 assert(outsideElbow([0,-156],[-24,-83],48,46,-1)[0]<-24)
 assert.throws(()=>outsideElbow([0,0],[100,9],42,42,1))
 assert.throws(()=>contact([0,1214+454*504/908],[0,1555]))
 assert.equal(contact([0,supportedY(1555,454,504/908)+454*504/908],[0,1555]),0)
})
test('Reject a third arm or a crop that retains the old branches',()=>{
 assert.throws(()=>helpers.armSlots(['left']))
 assert.deepEqual(helpers.armSlots(['left','right'],[]),[])
 assert.throws(()=>isolatePresenterHead(createCanvas(600,614),{cropHeight:572,firstBranch:523}))
})
test('B9 starts from the story and requires real motion',()=>{
 assert.throws(()=>helpers.storyText('Select a wheel. Copy it. Paste it.'))
 assert.throws(()=>helpers.storyText('选中这个轮子。复制它。'))
 helpers.storyText('Select this. Copy it.',{tutorial:true})
 helpers.storyText('A sprig of mint on my shelf.')
 const samples=[0,1,2].map(time=>({time,source:[0,0],tip:[time*15+2,4],item:[time*15,0]}))
 helpers.dragPath(samples,{copy:true})
 samples[1].source[0]=8
 assert.throws(()=>helpers.dragPath(samples,{copy:true}))
 samples[1].tip[1]=24
 assert.throws(()=>helpers.dragPath(samples))
})
test('Window study, world anchors across a new mirrored walk',()=>{
 for(let k=0;k<1200;k++)for(const i of window.cast(k/60))window.figure(i,k/60)
 for(const facing of [-1,1]){
  const trip={times:[.25,.73,1.24,1.78],start:540,floor:710,facing,stride:58,scale:.75}
  for(let k=0;k<145;k++){
   const p=window.walkPose(trip,k/60)
   assert(Math.abs(Math.min(...p.gap))<1e-5)
   assert(Math.abs(window.dist(...p.legs[0].slice(0,2))-56*.75)<1e-5)
  }
 }
})

