// Resolve spoken word onset timestamp from words.json for strict voice-led element triggering.
export function wordAt(words, match, {fromTime=0, occurrence, lead=0, shotEnd=Infinity}={}) {
  if (!Array.isArray(words) || !words.length) throw Error('wordAt: non-empty words array required');
  const clean = x=>String(x??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu,'');
  const key = clean(match);
  if (!key || !Number.isFinite(lead) || !Number.isFinite(fromTime) || !(shotEnd>fromTime))
    throw Error('wordAt: expected a spoken word and valid timeline');
  // Word timestamps are recording-relative. Limits and output are film-relative.
  const hits = [];
  for (const w of words) {
    if (clean(w.word || w.text || w.clean)!==key && (!w.clean || clean(w.clean)!==key)) continue;
    if (w.start==null || w.start==='' || !Number.isFinite(Number(w.start))) throw Error('wordAt: invalid timestamp');
    const onset = Number(w.start)+lead;
    if (onset>=fromTime-.0005 && onset<shotEnd) hits.push(onset);
  }
  if (occurrence===undefined && hits.length>1) throw Error('wordAt: repeated word, specify occurrence or narrow the shot');
  const i=occurrence??0;
  if (!Number.isInteger(i) || hits[i]===undefined) throw Error('wordAt: word "'+match+'" not found in the selected interval');
  return +hits[i].toFixed(3);
}

export function relWordAt(words, shotStart, match, opts={}) {
  const abs=wordAt(words,match,{...opts,fromTime:opts.fromTime??shotStart});
  const t=+(abs-shotStart+(opts.offset??0)).toFixed(3);
  if (!Number.isFinite(t) || t<0 || t+shotStart>=(opts.shotEnd??Infinity)) throw Error('Cue outside shot');
  return t;
}

// Compare a declared spoken trigger with the actual layer entry, never just the closest word.
export function checkWordCues(p,source) {
  const plan=p.word_cues;
  if(!plan) return {status:'not_measured',note:'Inspect timed labels, arrows and props. Add word_cues for spoken layer reveals.'};
  const words=Array.isArray(source)?source:source?.words;
  if(!Array.isArray(plan.items)||!plan.items.length||!Number.isFinite(plan.lead))
    throw Error('word_cues requires actual timing lead and nonempty items');
  const seen=new Set(),checked=[];
  for(const cue of plan.items) {
    if(!Number.isInteger(cue.shot)||cue.shot<0||!cue.layer) throw Error('Expected zero-based shot and layer ID');
    const shot=p.shots[cue.shot];
    if(!shot&&p.rangeEnd<p.duration&&cue.shot>=p.shots.length)continue;
    const layers=shot?.layers?.filter(l=>l.id===cue.layer);
    const id=cue.shot+'/'+cue.layer;
    if(layers?.length!==1||seen.has(id)) throw Error('Missing, duplicate or ambiguous word cue '+id);
    seen.add(id);
    const expected=wordAt(words,cue.word,{lead:plan.lead,fromTime:shot.start,shotEnd:shot.end,occurrence:cue.occurrence});
    const actual=shot.start+(layers[0].from??0);
    if(Math.abs(expected-actual)>1/p.fps+.0005)
      throw Error('Word cue '+id+' starts at '+actual.toFixed(3)+'s. Align to "'+cue.word+'" at '+expected.toFixed(3)+'s.');
    checked.push({id,word:cue.word,expected,actual});
  }
  return {status:checked.length?'declared_entries_checked':'outside_scope',checked,
    note:'Declared layer starts only. Verify actual ink visibility, lettering and unlisted reveals in playback.'};
}
