// Observe bright-to-dark edges in decoded pictures at their actual resolution.
// Scene geometry, compression and light sources all affect this signal. It cannot certify a look.
import {spawnSync} from 'node:child_process';
import {FFMPEG} from './autopilot-core.mjs';

const median=values=>values.length?values.sort((a,b)=>a-b)[Math.floor(values.length/2)]:null;
export function edgeProfile(gray,width,height) {
  if(gray.length!==width*height) throw Error('Expected one native gray frame');
  const scale=Math.min(width,height)/720, px=n=>Math.max(1,Math.round(n*scale));
  const guard=px(40), inner=[], outer=[];
  // Sample both directions. Omit the usual caption band and edges with another nearby object.
  for(let y=0;y<height*.78;y+=px(2)){
    for(let x=guard;x<width-guard;x++){
      const i=y*width+x;
      if(gray[i]<150)continue;
      for(const d of [-1,1]){
        if(gray[i+d]>=150 || gray[i-d*px(3)]<200 || gray[i+d*guard]>48)continue;
        let isolated=true;
        for(let j=px(3);j<guard;j+=px(2))if(gray[i+d*j]>100){isolated=false;break;}
        if(!isolated)continue;
        inner.push(gray[i+d*px(4)]-gray[i+d*guard]);
        outer.push(gray[i+d*px(12)]-gray[i+d*guard]);
      }
    }
  }
  return {edges:inner.length,near_luma_delta:median(inner),outer_luma_delta:median(outer)};
}
export function inspectEdges(image,width,height) {
  const raw=spawnSync(FFMPEG,['-v','error','-i',image,'-frames:v','1','-pix_fmt','gray','-f','rawvideo','pipe:1'],
    {maxBuffer:width*height+65536,timeout:30000});
  if(raw.status!==0) throw Error('Could not read native B3 detail: '+image);
  return edgeProfile(raw.stdout,width,height);
}
export function lightingReview(rows) {
  const studies=rows.map(row=>{
    const frames=row.full_resolution.map(f=>f.light).filter(p=>p.edges);
    return {source:row.source,role:row.role,ratio:row.ratio,valid_frames:frames.length,
      near_luma_delta:median(frames.map(p=>p.near_luma_delta)),outer_luma_delta:median(frames.map(p=>p.outer_luma_delta))};
  });
  const refs=studies.filter(r=>r.role==='reference'&&r.ratio==='16:9'&&r.valid_frames>0);
  const candidate=studies.at(-1);
  const indicators=[];
  for(const k of ['near_luma_delta','outer_luma_delta']){
    if(!candidate.valid_frames||refs.length<2) indicators.push(k+' insufficient comparable edges');
    else if(candidate[k]<Math.min(...refs.map(r=>r[k]))) indicators.push(k+' below both public lighting studies');
    else if(candidate[k]>Math.max(...refs.map(r=>r[k]))) indicators.push(k+' above both public lighting studies');
  }
  // Derived observations only. Original video identified by assets/b3/reference-manifest.json.
  // A brighter spill than the public implementations can still resemble the original.
  const source_study={source_sha256:'4bdb5d828dac75bc1e4b3dc50bf099d732ac10f86c92b585f488f434e6db355d',
    times_seconds:[9,25,85,146,199,207],near_luma_delta:23,outer_luma_delta:10,
    method:'Same edgeProfile at source resolution. 4 and 12 vs 40 px on the dark side, normalized to a short side of 720. Upper median of six frame medians.',
    use:'Original study has stronger light than the two public encodes. Inspect core, grays, contours and captions before adjusting. No automated threshold.'};
  return {studies,source_study,indicators,limits:'Three frame samples. Median bright edge falloff only. Compare the actual full-size edge, dark detail, white core and captions in playback.'};
}
