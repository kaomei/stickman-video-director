'use strict';
// Motion for the stock presenter rig. Word times already include any opening silence.
const rest={left:[535,760],right:[780,765],leftStyle:'fist',rightStyle:'fist',leftRotation:-8,rightRotation:8};
const ease=t=>t*t*(3-2*t);
const mix=(a,b,u)=>a+(b-a)*u;
const sides=['left','right'];
const clean=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
function build(words,cues) {
  if (!Array.isArray(words)||!Array.isArray(cues)) throw Error('Expected word-timings.json words and presenter-cues.json array');
  const events=cues.map(cue=>{
    const w=words[cue.word_index], word=w?.text??w?.word;
    if (!Number.isInteger(cue.word_index)||!Number.isFinite(w?.start)||!clean(word)||clean(word)!==clean(cue.word))
      throw Error('B5 gesture does not match this recording at word '+cue.word_index);
    if (!cue.meaning?.trim()||!sides.some(s=>cue[s])) throw Error('B5 gesture requires meaning and a glove target');
    const {anticipation=.1,attack=.12,hold=.24,release=.26}=cue;
    if (![anticipation,attack,hold,release].every(x=>Number.isFinite(x)&&x>=0)||attack===0||release===0)
      throw Error('Invalid B5 gesture timing');
    for(const s of sides) if(cue[s]) {
      if(!Array.isArray(cue[s])||cue[s].length!==2||!cue[s].every(Number.isFinite)||
         !['palm','point','fist'].includes(cue[s+'Style']??'fist')||!Number.isFinite(cue[s+'Rotation']??0))
        throw Error('Invalid B5 glove target');
    }
    const peak=w.start+attack;
    return {...cue,word,anchor:w.start,start:w.start-anticipation,peak,hold_end:peak+hold,end:peak+hold+release};
  }).sort((a,b)=>a.start-b.start);
  if(events.some((e,i)=>i&&e.start<events[i-1].end-1e-6)) throw Error('Overlapping B5 gestures. Shorten holds or choose fewer accents.');
  let samples,lowered,active,returned,seen;
  function resetTrace(){samples=lowered=active=returned=0;seen=new Set();}
  resetTrace();
  function pose(t) {
    const e=events.find(event=>t>=event.start&&t<event.end);
    const u=!e?0:t<e.peak?ease((t-e.start)/(e.peak-e.start)):
      t<=e.hold_end?1:1-ease((t-e.hold_end)/(e.end-e.hold_end));
    const p={...rest,left:[...rest.left],right:[...rest.right],activity:u,event:e?.word_index??null};
    if(e) for(const side of sides) if(e[side]) {
      p[side]=rest[side].map((v,i)=>mix(v,e[side][i],u));
      p[side+'Rotation']=mix(rest[side+'Rotation'],e[side+'Rotation']??rest[side+'Rotation'],u);
      if(u>.30)p[side+'Style']=e[side+'Style']??'fist';
    }
    samples++;
    const away=sides.some(s=>Math.hypot(p[s][0]-rest[s][0],p[s][1]-rest[s][1])>2);
    if(away){active++; seen.add(e.word_index);}else{lowered++; if(active)returned++;}
    return p;
  }
  function trace(){
    const missing=events.filter(e=>!seen.has(e.word_index)).map(e=>e.word_index);
    return {samples,lowered,active,rest_samples_after_action:returned,unseen_word_indices:missing,
      cue_count:events.length,rest_fraction:samples?lowered/samples:null,review_frequency:!!samples && active/samples>.15,
      status:!samples?'track_unused':!active?'no_gesture':!returned?'no_return':missing.length?'missed_cues':'motion_sampled',
      limits:'Rig inputs only. Check the visible presenter and return in the actual encoded preview.'};
  }
  return {rest,events,pose,resetTrace,trace};
}
module.exports={build};
