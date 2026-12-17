// Authoring and saved results must require the same role-specific inputs.
export function requiredArt(style, asset, anchors, supplied = []) {
  // A role mismatch must fail before a model call, then again when its
  // receipt is checked. Keep story-specific project references available.
  if (style==='B6' && anchors.some(a=>supplied.includes(a.sha256) &&
      (a.role==='environment study') !== (asset==='plate'))) {
    throw Error('Missing required reference roles for B6. Keep the V44 paintings for plates separate from the V21b character board.');
  }
  if (['B6','B8'].includes(style) && asset === 'plate') {
    const rooms=anchors.filter(a=>a.role==='environment study');
    if (!rooms.length) throw Error('Missing environment study for '+style);
    return rooms;
  }
  if (style==='B8' && asset==='character') return anchors.filter(a=>a.role==='shared character drawing');
  if (['B1','B2','B6'].includes(style) || style==='B5' && asset==='character')
    return anchors.filter(a=>a.role!=='environment study');
  return [];
}
