// Offline preparation. Only outer paper and enclosed, high-confidence gaps are keyed.
// No drawing of body parts. Ambiguous artwork stays available for inspection.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import sharp from 'sharp';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
export function savePreparation(file, original, png, details) {
  const info={schema:'b-prep-v1',...details,source_sha256:hash(original),sha256:hash(png)};
  fs.writeFileSync(file+'.prep.json',JSON.stringify(info,null,2)+'\n',{flag:'wx'});
}
function bounds(mask,w,h) {
  let left=w,top=h,right=-1,bottom=-1;
  for(let i=0;i<w*h;i++)if(!mask[i]){
    const x=i%w,y=Math.floor(i/w);
    left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
  if(right<left)throw Error('Empty cutout: no foreground. Inspect the original.');
  return {left,top,width:right-left+1,height:bottom-top+1};
}

// Four-connected paper cannot cross a diagonal one-pixel stroke.
function paperComponents(d,w,h,b1=false,strands=false) {
  const n=w*h,kind=new Uint8Array(n),queue=new Uint32Array(n);
  const corner=[0,w-1,n-w,n-1].find(i=>d[i*4+3]>180&&d[i*4]>220&&d[i*4+1]>216&&d[i*4+2]>206);
  const [sr,sg,sb]=corner===undefined?[255,255,255]:d.subarray(corner*4,corner*4+3);
  for(let i=0;i<n;i++){
    const o=i*4,r=d[o],g=d[o+1],b=d[o+2];
    if(d[o+3]<16 || (r>236&&g>236&&b>234&&Math.max(r,g,b)-Math.min(r,g,b)<18)
      || (r>220&&Math.abs(r-sr)<=14&&Math.abs(g-sg)<=14&&Math.abs(b-sb)<=16))kind[i]=1;
  }
  let end=0;
  function push(i,label){if(kind[i]===1){kind[i]=label;queue[end++]=i;}}
  function flood(label){
    for(let t=0;t<end;t++){
      const i=queue[t],x=i%w;
      if(x)push(i-1,label);if(x+1<w)push(i+1,label);
      if(i>=w)push(i-w,label);if(i<n-w)push(i+w,label);
    }
  }
  for(let x=0;x<w;x++){push(x,2);push(n-w+x,2);}
  for(let i=0;i<n;i+=w){push(i,2);push(i+w-1,2);}
  flood(2);
  for(let t=0;t<end;t++)d[queue[t]*4+3]=0;
  const box=bounds(kind,w,h),parts=[];
  // B1 only. Reconnect faint interior antialiasing on thin enclosed material.
  // Keep the original crop, exterior alpha and ink. An opening to the outside
  // must stay outside even when this second pass finds a faint channel.
  if(b1){
    end=0;
    for(let i=0;i<n;i++)if(kind[i]===0&&d[4*i+3]<64){
      kind[i]=1;
      if(i<w||i>=n-w||i%w===0||i%w===w-1||kind[i-1]===2||kind[i+1]===2||
        kind[i-w]===2||kind[i+w]===2)push(i,2);
    }
    flood(2);
  }
  for(let i=0;i<n;i++)if(kind[i]===1){
    end=0;push(i,3);flood(3);
    // Four-way fill can strand one or two paper pixels diagonally at a
    // curve. Tag those specks separately from enclosed painted whites.
    if(strands&&end<=2)for(let j=0;j<end;j++)kind[queue[j]]=4;
    if(end<(strands?8:Math.max(8,box.height*box.width*(b1 ? .00005 : .0004))))continue;
    let x0=w,x1=0,y0=h,y1=0,clear=0,same=0;
    for(let j=0;j<end;j++){
      const p=queue[j],x=p%w,y=Math.floor(p/w),o=4*p;
      x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);
      if(d[o+3]<(b1?64:16))clear++;
      if(Math.max(Math.abs(d[o]-sr),Math.abs(d[o+1]-sg),Math.abs(d[o+2]-sb))<=10)same++;
    }
    const width=x1+1-x0,height=y1+1-y0;
    parts.push({x0,x1,y0,y1,width,height,clear:clear/end,match:same/end,
      cx:((x1+x0)/2-box.left)/box.width,cy:((y1+y0)/2-box.top)/box.height,
      fill:end/(width*height),area:end/(box.width*box.height),pixels:queue.slice(0,end)});
  }
  return {box,parts,kind};
}

// A side opening must follow a thin outer limb over a substantial part of its
// height. An insulated white patch on a coat cannot meet this condition.
function besideLimb(p,kind,w,box) {
  const side=p.cx<.5?-1:1,reach=Math.ceil(box.height*.026);
  const edges=new Int32Array(p.height).fill(side<0?w:-1);
  for(const i of p.pixels){
    const y=Math.floor(i/w)-p.y0;
    edges[y]=side<0?Math.min(edges[y],i%w):Math.max(edges[y],i%w);
  }
  let rows=0;
  for(let y=0;y<p.height;y++){
    for(let t=1;t<=reach;t++){
      const x=edges[y]+side*t;
      if(x<0||x>=w)break;
      if(kind[(p.y0+y)*w+x]===2){rows++;break;}
    }
  }
  return rows/p.height>.55;
}

// B1 uses paper for BOTH opaque material and negative space. Derive support
// from other parts of this pose, never from the prop name or canvas coordinates.
function b1Regions(parts,box,kind,w,d) {
  const H=box.height,regions=[],issues=[];
  const head=parts.filter(p=>p.y0-box.top<H*.20&&p.cy<.42&&p.width/p.height>.7&&p.width/p.height<1.38&&
    p.height>H*.13&&p.fill>.48&&p.area>.018).sort((a,b)=>b.area-a.area)[0];
  const add=(part,role,opaque=true)=>{
    // Exclude original antialiased edge pixels on a clear gap or clear face.
    // A narrow tubular part, on the other hand, may have no fully clear core.
    const pixels=part.clear>.98&&(!opaque||role==='face')
      ?part.pixels.filter(i=>d[i*4+3]<16):part.pixels;
    if(pixels.length)regions.push({part,pixels,role,opaque});
  };
  const flag=s=>{if(!issues.includes(s))issues.push(s);};
  if(!head)flag('B1_OPEN_FACE_CHECK');
  const inside=p=>head&&p.x0>=head.x0&&p.x1<=head.x1&&p.y0>=head.y0&&p.y1<=head.y1;
  const body=parts.filter(p=>!inside(p));
  if(head)for(const p of parts)if(inside(p))add(p,'face');
  const gaps=body.filter(p=>p.cy>.19&&p.cy<.68&&p.width>H*.12&&p.height>H*.042&&
    p.y0>=(head?.y1??box.top)-H*.036&&p.width>1.25*p.height&&p.fill>.19&&p.fill<.59&&p.area>.003);
  if(gaps.some(a=>gaps.some(b=>a.cy<b.cy&&b.cy-a.cy<.18&&
      Math.min(a.x1,b.x1)-Math.max(a.x0,b.x0)>.5*Math.min(a.width,b.width))))
    flag('B1_EXTRA_STROKE_CHECK');
  if(issues.length)return {regions,issues};
  const mid=p=>(p.x0+p.x1)/2;
  const similar=(a,b)=>Math.min(a,b)>.54*Math.max(a,b);
  const pairs=(set,accept)=>set.flatMap(a=>set.filter(b=>a.x1<b.x0&&similar(a.height,b.height)&&
    similar(a.width,b.width)&&accept(a,b)).map(b=>[a,b]));
  const feet=body.filter(p=>p.cy>.84&&p.width>H*.028&&p.width<H*.145&&p.height<H*.07&&
    p.width>1.55*p.height&&p.width<5.6*p.height&&p.fill>.53);
  const shoes=pairs(feet,(a,b)=>Math.abs(a.cy-b.cy)<.076&&b.x0-a.x1>H*.022);
  if(shoes.length===1)for(const p of shoes[0])add(p,'foot');
  else if(feet.some(p=>p.clear>.12))flag('B1_FOOT_ALPHA_CHECK');

  // Both closed fists must terminate on the same inked grip. Follow the slope
  // across the intervening pixels. Two nearby dots alone are not contacts.
  function joined(a,b) {
    const span=b.x0-a.x1;
    if(span<H*.025||span>H*.47||Math.abs(a.cy-b.cy)>.085)return false;
    const reach=Math.floor(.40*Math.min(a.height,b.height));
    for(let offset=-reach;offset<=reach;offset++){
      let ink=0;
      for(let x=1;x<span;x++){
        const y=Math.round(box.top+H*(a.cy+(b.cy-a.cy)*x/span)+offset);
        if(kind[y*w+a.x1+x]===0)ink++;
      }
      if(ink>=.90*(span-1))return true;
    }
    return false;
  }
  const hands=body.filter(p=>p.cy>.22&&p.cy<.78&&p.y0>head.y1-H*.035&&p.fill>.46&&
    p.width>H*.022&&p.width<H*.112&&p.height>H*.019&&p.height<H*.108&&
    p.width/p.height>.53&&p.width/p.height<1.95);
  const grips=pairs(hands,joined);
  const grip=grips.length===1?grips[0]:null;
  if(grips.length>1||hands.some(p=>p.clear>.12&&!grip?.includes(p)))flag('B1_HAND_ALPHA_CHECK');
  if(grip){
    const [a,b]=grip;
    for(const p of grip)add(p,'hand');
    // A narrow shaft must meet the handle between the grips. Only support
    // enclosed rims on its axis, not arbitrary white slits or finger gaps.
    const low=Math.max(a.y1,b.y1),high=Math.min(a.y0,b.y0);
    const shafts=body.filter(p=>p.height>H*.07&&p.height>6*p.width&&p.width<H*.04&&p.fill>.65&&
      p.x0>a.x1&&p.x1<b.x0&&p.y0>=high&&p.y0<low+H*.04);
    if(shafts.length===1){
      const shaft=shafts[0];
      add(shaft,'shaft');
      // Thin, closed handle in the band defined by the two fists.
      const bars=body.filter(p=>p.x0>a.x1&&p.x1<b.x0&&p.x0<shaft.x0&&p.x1>shaft.x1&&
        p.width>(b.x0-a.x1)*.65&&p.height<.4*Math.min(a.height,b.height)&&(p.height<=3||p.fill>.68)&&
        p.y0>=high&&p.y1<=low&&p.y1<shaft.y0);
      if(bars.length===1){
        const bar=bars[0];
        add(bar,'handle');
        for(const p of body)if(p!==bar&&p.width<H*.026&&p.fill>.6&&
          Math.abs(p.cy-bar.cy)<.006&&similar(p.height,bar.height)&&
          Math.min(Math.abs(p.x1-a.x0),Math.abs(p.x0-b.x1))<H*.012)add(p,'handle');
      }else if(bars.length)flag('B1_TOOL_ALPHA_CHECK');
      const rims=body.filter(p=>p!==shaft&&p.y0>=shaft.y1&&p.height<H*.03&&p.fill>.64&&
        p.width>3*p.height&&p.width<H*.21&&Math.abs(mid(shaft)-mid(p))<H*.022&&
        (p.y0-shaft.y1<H*.03||p.cy>.94));
      for(const p of rims)add(p,'rim');
      // A pair of aligned, enclosed fittings on the same side between the
      // shaft collar and the base. Do not fill one isolated opening.
      const base=rims.find(p=>p.cy>.94),collar=rims.find(p=>p.y0-shaft.y1<H*.03);
      if(base&&collar&&base!==collar){
        const ends=body.filter(p=>p.y0>collar.y1&&p.y1<base.y0&&p.fill>.64&&
          p.width<H*.045&&p.height<H*.03&&p.x0>=base.x0-H*.01&&p.x1<=base.x1+H*.01&&
          (p.x0>collar.x1||p.x1<collar.x0));
        if(ends.length===2&&Math.abs(ends[0].cy-ends[1].cy)<.006&&similar(ends[0].height,ends[1].height)&&
          (mid(ends[0])-mid(shaft))*(mid(ends[1])-mid(shaft))>0&&
          Math.abs(mid(ends[0])-mid(ends[1]))<H*.04)
          for(const p of ends)add(p,'fitting');
      }
    }else if(shafts.some(p=>p.clear>.12))flag('B1_TOOL_ALPHA_CHECK');
  }
  function narrows(p){
    const band=Math.max(1,Math.floor(.15*p.height));
    let upper=0,lower=0;
    for(const i of p.pixels){
      const y=Math.floor(i/w);
      if(y<p.y0+band)upper++;
      if(y>p.y1-band)lower++;
    }
    return upper<.48*p.width*band&&lower<.80*p.width*band;
  }
  for(const p of body){
    if(regions.some(z=>z.part===p))continue;
    // A bent arm may enclose a tall or square patch. Test the bottom contact,
    // narrowing silhouette and adjacent thin limb instead of assuming a wedge.
    const chest=p.y0>=head.y1-H*.06&&p.cy>.19&&p.cy<.68&&p.area>.012&&
      p.width>H*.10&&p.height>H*.09&&p.height<H*.49;
    if(chest&&grip){
      const [a,b]=grip;
      const spans=p.x0<=a.x1&&p.x1>=b.x0-H*.03;
      const touches=Math.abs(p.y1-Math.min(a.y1,b.y1))<H*.07;
      if(spans&&touches){
        if(p.fill>.18&&p.fill<.74&&narrows(p)&&besideLimb(p,kind,w,box)&&(p.match>.9||p.clear>.98)){
          add(p,'arm_gap',false);
        }else flag('B1_ARM_GAP_CHECK');
        continue;
      }
    }
    if(chest&&p.clear>.98&&p.fill<.5&&besideLimb(p,kind,w,box))add(p,'arm_gap',false);
    else if(gaps.includes(p)&&p.match>.90&&p.clear<.03&&p.fill<.5)add(p,'arm_gap',false);
    else if(chest&&p.match>.88&&p.clear<.12&&p.fill<.79&&besideLimb(p,kind,w,box))
      flag('B1_ARM_GAP_CHECK');
    else if(p.clear>.12&&p.height>H*.09&&p.height>7*p.width&&p.fill>.64&&p.cy>.40)
      flag('B1_TOOL_ALPHA_CHECK');
  }
  return {regions,issues};
}

// Verify the actual cropped pixels, including regions already correct on input.
// This also runs when older prepared artwork is used as a new production layer.
function auditB1(plan,rgba,crop,w) {
  const issues=[...plan.issues],checks=[];
  for(const {part:p,pixels,role,opaque} of plan.regions){
    let bad=0;
    for(const i of pixels){
      const x=i%w-crop.left,y=Math.floor(i/w)-crop.top;
      const alpha=rgba[4*(y*crop.width+x)+3];
      if(x<0||x>=crop.width||y<0||y>=crop.height||!(opaque?alpha>=240:alpha<=15))bad++;
    }
    checks.push({role,rect:[p.x0,p.y0,p.width,p.height],opaque,pixels:pixels.length,bad});
    if(bad>pixels.length*.01)issues.push('B1_'+role.toUpperCase()+'_ALPHA_CHECK');
  }
  return {issues:[...new Set(issues)],checks};
}

function prepareB1(plan,d,kind) {
  const holes=[],matte=[];
  for(const {part:p,pixels,opaque} of plan.regions){
    if(opaque?p.clear<.7:p.clear>.98)continue;
    (opaque?matte:holes).push([p.x0,p.y0,p.width,p.height]);
    for(const i of pixels){
      const o=i*4;
      if(!opaque){d[o+3]=0;kind[i]=2;continue;}
      const a=d[o+3]/255;
      for(let c=o;c<o+3;c++)d[c]=Math.round(d[c]*a+255*(1-a));
      d[o+3]=255;
    }
  }
  return {holes,matte,issues:plan.issues};
}

// Remove the white matte from a JPEG ink edge only where the other side
// contains solid neutral dark ink. Never sample across a colored area.
function unmatteB1Edges(d,kind,w,h) {
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x,o=i*4;
    if(kind[i]!==0||d[o+3]!==255||d[o]<36||d[o]>238||
      Math.max(d[o],d[o+1],d[o+2])-Math.min(d[o],d[o+1],d[o+2])>12)continue;
    for(const step of [-1,1,-w,w]){
      if(kind[i+step]!==2)continue;
      const ink=o-4*step;
      if(d[ink+3]!==255||Math.max(d[ink],d[ink+1],d[ink+2])>34)continue;
      const a=(765-d[o]-d[o+1]-d[o+2])/(765-d[ink]-d[ink+1]-d[ink+2]);
      for(let c=0;c<3;c++)d[o+c]=d[ink+c];
      d[o+3]=Math.round(255*a);
      break;
    }
  }
}

// B6 white-paper art has dark, often plum-colored ink. JPEG compression
// leaves a pale transition outside it. Do not erode the silhouette or key
// all light pixels: the face, gloves and paper props are intentional white.
function b6Paper(d,w,h){
  const corners=[0,w-1,(h-1)*w,w*h-1];
  if(!corners.every(i=>Math.min(d[4*i],d[4*i+1],d[4*i+2])>242))return false;
  for(let i=3;i<d.length;i+=4)if(d[i]!==255)return false;
  return true;
}

// Tiny pockets between loose strands are smaller than the normal elbow
// detector. Require a painted face, a narrow outer ink barrier and paper
// color. Keep interior highlights and parts without a clear face intact.
function b6StrandGaps(parts,kind,w,d){
  const face=parts.filter(p=>p.cy<.54&&p.area>.032&&p.width>p.height*.78&&
    p.width<p.height*2.2&&p.fill>.4&&p.match<.65).sort((a,b)=>b.area-a.area)[0];
  if(!face)return [];
  const span=face.width,reach=Math.ceil(.058*span);
  const gaps=[];
  for(const p of parts){
    const side=p.x1<=face.x0?-1:p.x0>=face.x1?1:0;
    if(!side||p.y0<face.y0||p.y1>face.y0+face.height*.64||
      Math.min(Math.abs(p.x1-face.x0),Math.abs(p.x0-face.x1))>span*.35||
      p.width>span*.055||p.height>span*.105||p.pixels.length<8||
      p.match<.81||p.fill>.72||p.fill<.16)continue;
    let near=0,paper=0,tint=0;
    for(const i of p.pixels){
      const o=i*4,r=d[o],g=d[o+1],b=d[o+2],low=Math.min(r,g,b);
      if(low>247)paper++;
      tint+=Math.max(r,g,b)-low;
      for(let j=1;j<=reach;j++){
        const x=i%w+j*side;
        if(x<0||x>=w)break;
        if(kind[i+j*side]===2){near++;break;}
      }
    }
    const n=p.pixels.length;
    if(near/n<.32||paper/n<.52||tint/n>5)continue;
    for(const i of p.pixels)d[i*4+3]=0;
    gaps.push([p.x0,p.y0,p.width,p.height]);
  }
  return gaps;
}

// Estimate coverage from C = alpha * ink + (1-alpha) * white.
// Follow only short, darkening gradients towards a nearby solid ink sample.
// Collect edits first so distant strokes and scan order cannot change the fit.
function b6InkEdges(d,kind,w,h){
  const edits=[];
  const steps=[-1,1,-w,w,-w-1,-w+1,w-1,w+1];
  const light=i=>(d[i*4]+2*d[i*4+1]+d[i*4+2])/4;
  // Tapered tips may have no solid core in their last few pixels. Stay
  // on the same thin ink trace, never search across clear space or a fill.
  function tipInk(i){
    const queue=[i],seen=new Set(queue);
    let ink=-1,level=100;
    for(let head=0,depth=0;depth<10&&head<queue.length;depth++){
      const end=queue.length;
      for(;head<end;head++)for(const step of steps){
        const j=queue[head]+step;
        if(j<0||j>=w*h||Math.abs(j%w-queue[head]%w)>1||seen.has(j)||kind[j]!==0)continue;
        seen.add(j);
        const o=4*j,hi=Math.max(d[o],d[o+1],d[o+2]),lo=Math.min(d[o],d[o+1],d[o+2]);
        if(hi-lo>48)continue;
        const v=light(j);
        if(v<level){ink=o;level=v;}
        if(v<225&&v>=70)queue.push(j);
      }
      if(level<70||seen.size>150)break;
    }
    return ink;
  }
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const i=y*w+x;
    if(d[i*4+3]!==255)continue;
    if(kind[i]!==0&&!(kind[i]===4&&steps.some(s=>!d[4*(i+s)+3])))continue;
    const value=light(i);
    if(value<56)continue;
    let rim=false;
    for(const step of steps){
      const j=i+step;
      if(!d[4*j+3]||(kind[j]===0&&light(j)>Math.min(160,value+14)&&
          j%w>0&&j%w<w-1&&j>=w&&j<w*(h-1)&&!d[4*(j+step)+3])){rim=true;break;}
    }
    if(!rim)continue;
    let ink=-1,level=111;
    for(const step of steps){
      let previous=value;
      for(let k=1;k<=3;k++){
        const p=i+step*k;
        if(p<0||p>=w*h||Math.abs(p%w-x)>k||kind[p]!==0)break;
        const v=light(p);
        if(v>previous+6)break;
        previous=v;
        if(v>=level||v>value-10)continue;
        const o=p*4,hi=Math.max(d[o],d[o+1],d[o+2]),lo=Math.min(d[o],d[o+1],d[o+2]);
        if(hi>142||hi-lo>68)continue;
        ink=o;level=v;
      }
    }
    if(ink<0&&value>112){
      ink=tipInk(i);
      if(ink>=0)level=light(ink/4);
    }
    if(ink<0)continue;
    const o=i*4,alpha=(255-value)/(255-level);
    let error=0;
    for(let c=0;c<3;c++)error=Math.max(error,Math.abs(d[o+c]-(255+(d[ink+c]-255)*alpha)));
    if(error>28)continue;
    edits.push([o,d[ink],d[ink+1],d[ink+2],Math.max(1,Math.round(alpha*255))]);
  }
  for(const [o,r,g,b,a] of edits){d[o]=r;d[o+1]=g;d[o+2]=b;d[o+3]=a;}
  return edits.length;
}

function inspectB6(parts,box,kind,w,d) {
  const H=box.height,issues=[],holes=[],matte=[];
  const rect=p=>[p.x0,p.y0,p.width,p.height];
  const clear=p=>{
    if(p.clear>.98)return;
    for(const i of p.pixels)d[i*4+3]=0;
    holes.push(rect(p));
  };
  for(const p of parts){
    const torso=p.cy>=.40&&p.cy<=.76&&p.height/H>.06&&p.height/H<.30;
    const side=Math.abs(p.cx-.5)>.122&&p.width<box.width*.36&&p.width>H*.035;
    if(!torso||!side||p.clear>.03||p.match<.91||p.fill<.28||p.fill>.67||p.area<.002||p.area>.064)continue;
    if(besideLimb(p,kind,w,box))clear(p);
  }
  return {holes,matte,issues};
}

// A single prop may have legitimate detached detail. Flag nearby pairs of
// similarly sized, sparse strokes for inspection and leave the original intact.
function pairedMarks(d,w,h,box) {
  const seen=new Uint8Array(w*h),queue=new Uint32Array(w*h),parts=[];
  const span=Math.max(box.width,box.height);
  for(let i=0;i<w*h;i++){
    if(seen[i]||d[4*i+3]<=100)continue;
    let n=1,x0=w,y0=h,x1=0,y1=0;queue[0]=i;seen[i]=1;
    for(let k=0;k<n;k++){
      const x=queue[k]%w,y=Math.floor(queue[k]/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      for(let r=Math.max(y-1,0);r<=Math.min(y+1,h-1);r++){
        for(let c=Math.max(x-1,0);c<=Math.min(x+1,w-1);c++){
          const p=r*w+c;
          if(!seen[p]&&d[4*p+3]>100){seen[p]=1;queue[n++]=p;}
        }
      }
    }
    const size=Math.max(x1-x0+1,y1-y0+1);
    if(size<span*.018||size>span*.14||n<6||n>size*size*.24)continue;
    const cx=(x0+x1)/2,cy=(y0+y1)/2;
    if(parts.some(b=>Math.min(size,b.size)>.55*Math.max(size,b.size)&&
        Math.hypot(cx-b.cx,cy-b.cy)<1.3*Math.max(size,b.size)))return true;
    if(parts.length<512)parts.push({size,cx,cy});
  }
  return false;
}

function cropBox(box,w,h){
  const left=Math.max(0,box.left-4),top=Math.max(0,box.top-4);
  const width=Math.min(w,box.left+box.width+4)-left,height=Math.min(h,box.top+box.height+4)-top;
  return {left,top,width,height};
}

async function checkB1Alpha(input,prepared){
  const {data,info:{width:w,height:h}}=await sharp(input).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {kind,box,parts}=paperComponents(data,w,h,true),crop=cropBox(box,w,h);
  const ready=await sharp(prepared).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(ready.info.width!==crop.width||ready.info.height!==crop.height)throw Error('B1_CROP_CHECK');
  const {issues}=auditB1(b1Regions(parts,box,kind,w,data),ready.data,crop,w);
  if(issues.length)throw Error(issues.join(', '));
}

function preparePixels(d,w,h,style,asset,cleanHoles){
  const mode=asset==='character'&&['B1','B6'].includes(style)?style:(!style&&cleanHoles?'B6':null);
  const whitePaper=mode==='B1'&&[0,w-1,(h-1)*w,w*h-1].every(i=>d[i*4+3]===255&&Math.min(d[i*4],d[i*4+1],d[i*4+2])>238);
  const whiteB6=style==='B6'&&mode==='B6'&&b6Paper(d,w,h);
  const {kind,box,parts}=paperComponents(d,w,h,mode==='B1',whiteB6);
  const plan=mode==='B1'?b1Regions(parts,box,kind,w,d):null;
  const review=plan?prepareB1(plan,d,kind):mode?inspectB6(parts,box,kind,w,d):{holes:[],matte:[],issues:[]};
  if(style==='B1'&&asset==='prop'&&pairedMarks(d,w,h,box))review.issues.push('B1_DETACHED_MARKS_CHECK');
  if(whitePaper)unmatteB1Edges(d,kind,w,h);
  if(whiteB6){
    const strand_gaps=b6StrandGaps(parts,kind,w,d);
    review.edge_checks={strand_gaps,ink_pixels:b6InkEdges(d,kind,w,h)};
  }
  // Defringe along removed paper only. Never threshold the face.
  for(let i=0;i<w*h;i++){
    const o=4*i;
    if(d[o+3]&&d[o]>228&&d[o+1]>224&&d[o+2]>216&&
      ((i%w&&kind[i-1]===2)||(i%w!==w-1&&kind[i+1]===2)||kind[i-w]===2||kind[i+w]===2))d[o+3]=0;
  }
  return {review,plan,crop:cropBox(box,w,h)};
}

// Reconstruct only from the source. Old cutouts can have valid hashes and
// empty issues while still carrying the paper color. Do not compare hidden RGB.
async function checkB6Edges(input,prepared){
  const {data:d,info:{width:w,height:h}}=await sharp(input).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(!b6Paper(d,w,h))return;
  const {crop}=preparePixels(d,w,h,'B6','character',false);
  const {data:actual,info}=await sharp(prepared).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if(info.width!==crop.width||info.height!==crop.height)throw Error('B6_CROP_CHECK');
  let mismatch=0;
  for(let y=0;y<crop.height;y++)for(let x=0;x<crop.width;x++){
    const o=4*((y+crop.top)*w+x+crop.left),p=4*(y*crop.width+x);
    if(d[o+3]===255)continue;
    if(d[o+3]!==actual[p+3]||(d[o+3]&&d.readUInt32BE(o)!==actual.readUInt32BE(p)))mismatch++;
  }
  if(mismatch)throw Error('B6_EDGE_CHECK: '+mismatch+' edge or paper pixels differ');
}

export async function cutoutOuterBackground(input,outPath,{cleanHoles=false,style,asset='character',evidence=false}={}) {
  const {data:d,info:{width:w,height:h}}=await sharp(input).toColourspace('srgb').ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const {review,plan,crop:{left,top,width,height}}=preparePixels(d,w,h,style,asset,cleanHoles);
  const png=await sharp(d,{raw:{width:w,height:h,channels:4}}).extract({left,top,width,height}).png().toBuffer();
  if(plan){
    const pixels=await sharp(png).ensureAlpha().raw().toBuffer();
    const {issues,checks}=auditB1(plan,pixels,{left,top,width,height},w);
    review.issues=issues;
    review.alpha_checks=checks;
  }
  const dims={w:width,h:height,left,top,...review,visual_acceptance:'pending'};
  const file=review.issues.length?outPath+'.review.png':outPath;
  if(evidence&&fs.existsSync(file+'.prep.json'))throw Error('Preparation already exists');
  fs.mkdirSync(path.dirname(path.resolve(file)),{recursive:true});
  fs.writeFileSync(file,png,{flag:'wx'});
  if(evidence)savePreparation(file,input,png,{...dims,style,asset,operation:'cutout'});
  return {...dims,file};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  const get=k=>{const i=args.indexOf(k);return i>=0?args[i+1]:undefined;};
  const style=get('--b-style'),asset=get('--asset')||'character',output=get('--output');
  if(args.includes('--help')){
    console.log('node scripts/b-cutout.mjs --b-style B1|B6 --asset character|prop --input RAW --output NEW.png');
    console.log('node scripts/b-cutout.mjs --check-b1-alpha --input RAW --prepared CUTOUT.png');
    console.log('node scripts/b-cutout.mjs --check-b6-edges --input RAW --prepared CUTOUT.png');
  }else if((args.includes('--check-b1-alpha')||args.includes('--check-b6-edges'))&&get('--input')&&get('--prepared')){
    const check=args.includes('--check-b6-edges')?checkB6Edges:checkB1Alpha;
    try{await check(get('--input'),get('--prepared'));}
    catch(error){console.error(error.message);process.exitCode=2;}
  }else if(!get('--input')||!/\.png$/i.test(output)||!['B1','B6'].includes(style)||
      !(asset==='character'||style==='B1'&&asset==='prop')||fs.existsSync(output)||fs.existsSync(output+'.review.png')){
    throw Error('Supply B1 character/prop or B6 character, an input and a fresh PNG path. See --help.');
  }else{
    const r=await cutoutOuterBackground(fs.readFileSync(get('--input')),output,{style,asset,evidence:true});
    console.log(JSON.stringify(r));
    if(r.issues.length)process.exitCode=2;
  }
}
