'use strict'
// Check authored geometry before rendering. Separate checks for the different modes.
// Run directly on a JSON array of {kind, data} entries, or call individual functions.
const eq = (a,b) => a.length===b.length && a.every((v,i)=>v===b[i])
function fixedPose({layer,camera=[]}) {
  if (!layer || !layer.path || layer.sequence || layer.frames) throw Error('Use one intact illustration for a held pose')
  for (const k of [...(layer.keys||[]),...camera])
    for (const name of ['x','y','angle','w','h','scale','scaleX','scaleY','zoom','opacity','alpha'])
      if (k[name]!=null && k[name] !== (layer[name]??({angle:0,opacity:1,alpha:1,scale:1,scaleX:1,scaleY:1,zoom:1})[name]))
        throw Error('Moving held illustration: '+name+'. Keep the emphasis on a separate layer.')
  return layer.path
}
function within({opening, visible, label='occupant'}) {
  for (const b of [opening,visible])
    if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)||b[0]>=b[2]||b[1]>=b[3])
      throw Error('Expected [left,top,right,bottom] in the same view')
  if (visible.some((n,i)=>i<2?n<opening[i]:n>opening[i])) throw Error(label+' crosses the opening. Check mask or cut to a distinct interior.')
  return true
}
function sparse({events,seconds}) {
  if(!Number.isFinite(seconds)||seconds<=0||!Array.isArray(events)) throw Error('Use the recording and actual cue events')
  let end=0, raised=0
  for(const e of events){
    if(![e.start,e.end].every(Number.isFinite)||e.start<end||e.end<=e.start||e.end>seconds)throw Error('Check gesture times')
    end=e.end
    raised+=e.end-e.start
  }
  const rest=1-raised/seconds
  // Advisory even for a deliberate exception, never silently drop user cues.
  return {count:events.length,rest,review:rest<.85||events.length>Math.ceil(seconds/10)}
}
function depth({shots}) {
  if(!Array.isArray(shots)||!shots.length)throw Error('List the actual setups')
  const spaces=new Set(), plates=new Set()
  let travel=0
  for(const s of shots) {
    if (!s.space?.trim() || !s.view?.trim() || !s.plate?.trim() || !s.reason?.trim())
      throw Error('Name space, source plate or set, viewpoint, and what is revealed')
    spaces.add(s.space);plates.add(s.plate)
    if(s.near || s.far) {
      for(const v of [s.near,s.far])if(!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite))throw Error('Measure near and far displacement in the same view')
      if(!eq(s.near,s.far)&&Math.hypot(...s.near)>Math.hypot(...s.far)+1)travel++
    }
  }
  return {spaces:spaces.size,plates:plates.size,travel,review:spaces.size<2||plates.size<2||!travel}
}
function ink({strokes,edits}) {
  const spans=[...strokes,...edits].sort((a,b)=>a[0]-b[0])
  for(const [[a,b],i] of spans.map((s,i)=>[s,i])){
    if(![a,b].every(Number.isFinite)||b<=a||a<0||(i&&a<spans[i-1][1]-1e-5)) throw Error('Check stroke and pointer overlap, start or end')
  }
  return {marks:strokes.length,edits:edits.length}
}
// Both tracks must be projected into the output frame first.
function anchors({first,last,frames,tolerance=1}) {
  if(![first,last].every(Number.isSafeInteger)||first<0||last<first||
     !Array.isArray(frames)||frames.length!==last-first+1) throw Error('Expected one anchor per visible frame')
  const {contact}=require('./b-acting.cjs')
  let maxError=0
  for(let i=0;i<frames.length;i++){
    const p=frames[i]
    if(p?.frame!==first+i) throw Error('Missing or out-of-order anchor at frame '+(first+i))
    maxError=Math.max(maxError,contact(p.actual,p.target,tolerance,'Anchor at frame '+p.frame))
  }
  return {frames:frames.length,maxError}
}
// Evaluate all attachments under the same shot camera. Coordinates in design units.
function shotView({focus,center,zoom}) {
  if (![focus,center].every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)) ||
      !Number.isFinite(zoom)||zoom<=0) throw Error('Expected camera focus, center and positive zoom');
  const [x,y]=focus, [cx,cy]=center;
  return {
    project:([a,b])=>[cx+zoom*(a-x),cy+zoom*(b-y)],
    draw(ctx,paint) {
      ctx.save();
      try { ctx.translate(cx,cy); ctx.scale(zoom,zoom); ctx.translate(-x,-y); return paint(ctx); }
      finally { ctx.restore(); }
    }
  }
}
// Determine heading from the subject's world-space travel, never the camera
// or a changing shadow. A still, backed-up or mirrored shot needs explicit intent.
function heading({from,to,art=1,held,backwards=false,mirror=false}) {
  if (![from,to].every(Number.isFinite)||![-1,1].includes(art)||
      (from===to&&![-1,1].includes(held))) throw Error('Use world x positions and a held heading of -1 or 1 at rest');
  const facing = from===to ? held : Math.sign(to-from)*(backwards?-1:1);
  return {facing,scaleX:art*facing*(mirror?-1:1)};
}
// Measure the drawn toe/heel vertices and the prop's own grip point, not
// the character's origin or a duplicated wrist coordinate.
function stance({first,last,frames,grips=[],tolerance=1}) {
  if (![first,last].every(Number.isSafeInteger)||first<0||last<first||
      !Array.isArray(frames)||frames.length!==last-first+1||!Number.isFinite(tolerance)||tolerance<0)
    throw Error('Expected continuous stance samples');
  let maxGap=0;
  for(const [i,p] of frames.entries()) {
    if (p?.frame!==first+i||!Number.isFinite(p.floor)||!Array.isArray(p.soles)||p.soles.length!==2||
        !p.soles.every(s=>Array.isArray(s)&&s.length===2&&s.every(v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite))))
      throw Error('Missing heel/toe at frame '+(first+i));
    const gap=Math.abs(p.floor-Math.max(...p.soles.flat().map(v=>v[1])));
    if(gap>tolerance)throw Error('Floating or sunk foot at frame '+p.frame);
    maxGap=Math.max(maxGap,gap);
  }
  return {maxGap,grips:grips.map(g=>{
    if(g.first<first||g.last>last)throw Error('Grip outside sampled range');
    return anchors({first:g.first,last:g.last,tolerance,
      frames:frames.slice(g.first-first,g.last-first+1).map(p=>({frame:p.frame,actual:p.palm,target:p.grip}))});
  })};
}
module.exports={fixedPose,within,sparse,depth,ink,anchors,shotView,heading,stance}
if (require.main===module) {
 const requests=JSON.parse(require('node:fs').readFileSync(process.argv[2],'utf8'))
 const result=requests.map(({kind,data})=>{
   if(!Object.hasOwn(module.exports,kind))throw Error('Unknown staging check')
   return module.exports[kind](data)
 })
 console.log(JSON.stringify(result,null,2))
}
