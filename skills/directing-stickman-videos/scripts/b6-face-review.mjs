// Local evidence only. A reviewer must inspect these images and complete the report.
import fs from 'node:fs';
import path from 'node:path';
import {parseArgs} from 'node:util';
import {pathToFileURL} from 'node:url';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {ROOT,hashFile} from './autopilot-core.mjs';
import {verifyArt} from './b-art-result.mjs';

const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
function requireThat(ok,msg){ if(!ok)throw Error('B6 face review: '+msg); }
function box(s,img){
  const b=String(s).split(',').map(Number);
  const [x,y,w,h]=b;
  requireThat(b.length===4 && b.every(Number.isInteger) && Math.min(x,y)>=0 && Math.min(w,h)>=16 &&
    x+w<=img.width && y+h<=img.height,'use x,y,width,height inside the original image');
  return b;
}
export async function faceReview({project,receipt,face,identity,identityFace,partOnly=false}){
  const base=fs.realpathSync(project);
  requireThat(receipt && !path.isAbsolute(receipt) && !receipt.split(/[\\/]/).includes('..') && receipt.endsWith('.json'),
    'supply a project-relative receipt.json');
  const file=path.resolve(base,receipt);
  requireThat(file.startsWith(base+path.sep) && fs.realpathSync(file)===file,'unsafe receipt');
  const data=read(file),active=data.prepared??data.output;
  const image=path.join(base,active.path);
  verifyArt({project:base,receipt,style:'B6',asset:'character',image});
  const sheet=file+'.face.png', report=file+'.face.json';
  requireThat(!fs.existsSync(sheet) && !fs.existsSync(report),'archive the previous review before replacing it');
  const ref=path.join(ROOT,'assets/b6/reference/approved-character-v21b.png');
  const original=await loadImage(path.join(base,data.output.path));
  const layer=data.prepared?await loadImage(image):original;
  const detail=partOnly?null:box(face,original);
  const columns=[];
  const r={schema:'b6-face-review-v1',mode:partOnly?'part':identity?'repeat':'design',face:detail,
    receipt_sha256:hashFile(file),v21b_sha256:hashFile(ref),source_sha256:data.output.sha256,layer_sha256:active.sha256};
  if(partOnly){
    requireThat(!face && !identity && !identityFace && data.prompt.split('\n\n').at(-1).startsWith('FACELESS PART: '),
      'part-only requires a declared FACELESS PART: brief without a face');
  }else{
    columns.push(['V21b',await loadImage(ref),[285,166,494,454]]);
    const refs=data.references.filter(a=>a.scope==='project');
    if(identity || identityFace || refs.length){
      requireThat(identity && identityFace && refs.some(a=>a.path===identity),
        'choose an attached project design with --identity PATH --identity-face x,y,width,height');
      const f=path.join(base,identity),actor=await loadImage(f);
      Object.assign(r,{identity_path:identity,identity_face:box(identityFace,actor),identity_sha256:hashFile(f)});
      columns.push(['Approved actor',actor,r.identity_face]);
    }
  }
  columns.push(['Original',original,detail]);
  if(data.prepared){
    const {left,top}=read(path.join(base,data.prepared.evidence));
    const crop=detail && [detail[0]-left,detail[1]-top,...detail.slice(2)];
    if(crop)requireThat(crop.every(Number.isFinite),'missing preparation offset');
    columns.push(['Cutout',layer,crop,true]);
  }
  if(!partOnly)columns.push(['Full layer',layer,null,true]);
  const W=336,H=394,canvas=createCanvas(W*columns.length,H),ctx=canvas.getContext('2d');
  for(const [i,[label,img,area,dark]] of columns.entries()){
    const x=W*i;
    ctx.save();
    ctx.beginPath();ctx.rect(x,0,W,H);ctx.clip();
    ctx.fillStyle=dark?'#243847':'#eee7df';ctx.fillRect(x,0,W,H);
    ctx.fillStyle='#f6f5ef';ctx.fillRect(x,0,W,38);ctx.fillStyle='#183849';
    ctx.font='bold 18px sans-serif';ctx.fillText(label,x+14,26);
    ctx.beginPath();ctx.rect(x,38,W,H-38);ctx.clip();
    const [l,t,w,h]=area??[0,0,img.width,img.height];
    const scale=area?234/w:Math.min((W-24)/w,(H-60)/h);
    if(area)requireThat(scale*h<H-42,'use the cheek span and just the head, without the hat or torso');
    ctx.drawImage(img,x+W/2-(l+w/2)*scale,(H+38)/2-(t+h/2)*scale,img.width*scale,img.height*scale);
    ctx.restore();
  }
  fs.writeFileSync(sheet,canvas.toBuffer('image/png'),{flag:'wx'});
  r.sheet_sha256=hashFile(sheet);
  const fields=partOnly?['part_scope','identity','pose']:['cheeks','jaw','neck','eyes','identity','pose'];
  if(data.prepared)fields.push('cutout');
  r.checks=Object.fromEntries(fields.map(k=>[k,{result:'pending',observed:''}]));
  Object.assign(r,{reviewer:'',decision:'pending'});
  fs.writeFileSync(report,JSON.stringify(r,null,2)+'\n',{flag:'wx'});
  return {sheet,report,decision:r.decision};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const str={type:'string'};
  const {values:v}=parseArgs({options:{project:str,receipt:str,face:str,identity:str,'identity-face':str,'part-only':{type:'boolean'}}});
  console.log(JSON.stringify(await faceReview({...v,identityFace:v['identity-face'],partOnly:v['part-only']})));
}
