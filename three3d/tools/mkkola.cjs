// One-off: build c3d/kola.js (scene only, on kit.js) from c3d/kola.v2.js, with the character/face/brightness fixes.
const fs = require('fs'), path = require('path');
const C3D = path.join(__dirname, '..', 'c3d');
const L = fs.readFileSync(path.join(C3D, 'kola.v2.js'), 'utf8').split('\n');
const at = s => { const i = L.findIndex(l => l.startsWith(s)); if (i < 0) throw new Error('marker ' + s); return i; };
const seg = (a, b) => L.slice(a, b).join('\n');
const iSite = at('// ---------- SITE'), iCam = at('// ---------- camera'), iShots = at('// ---------- shots'), iFrame = at('// ---------- frame');
let sets = seg(iSite, iCam), shots = seg(iShots, iFrame);
const R = (s, a, b) => { if (!s.includes(a)) throw new Error('MISS ' + a.slice(0, 70)); return s.split(a).join(b); };
// darker snow (white heads must stay the brightest thing in frame)
sets = R(sets, "const snowMat = std('#f1f5fa', 0.92, 0, { map: noiseTex('#f4f7fb', '#cfdbe8', 2500, 4) });", "const snowMat = std('#d9e1ea', 0.92, 0, { map: noiseTex('#dbe3ec', '#aebccc', 2500, 4) });");
// overlay accumulators → kit functions
shots = shots.replace(/LABS\.push\(\[([^\]]*?)\]\)/g, 'lab($1)').replace(/CARDS\.push\(\[([^\]]*?)\]\)/g, 'cardAt($1)').replace(/BANG = \[([^;]*?)\];/g, 'bangAt($1);');
// cast faces the camera: siteCast takes the camera spot (cp) and turns everyone toward it (blend 0.25 toward the rig)
shots = R(shots, "function siteCast(t, moods = {}) { place(hero, HERO_AT.x, HERO_AT.z, yawTo(HERO_AT.x, HERO_AT.z, 4, 14)); idle(hero, t); face(hero, moods.hero || 'calm');",
  "const tc = (P, cp, b = 0.25) => { const a = yawTo(P.x, P.z, cp.x, cp.z); let d = yawTo(P.x, P.z, 0, 0) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * b; };\nfunction siteCast(t, moods = {}, cp = V(4, 0, 14)) { place(hero, HERO_AT.x, HERO_AT.z, tc(HERO_AT, cp)); idle(hero, t); face(hero, moods.hero || 'calm');");
shots = R(shots, "place(sci, SCI_AT.x, SCI_AT.z, yawTo(SCI_AT.x, SCI_AT.z, 3, 14)); idle(sci, t); face(sci, moods.sci || 'calm');", "place(sci, SCI_AT.x, SCI_AT.z, tc(SCI_AT, cp)); idle(sci, t); face(sci, moods.sci || 'calm');");
shots = R(shots, "place(sci2, SCI2_AT.x, SCI2_AT.z, yawTo(SCI2_AT.x, SCI2_AT.z, 2, 14)); idle(sci2, t); face(sci2, moods.sci2 || 'calm'); }", "place(sci2, SCI2_AT.x, SCI2_AT.z, tc(SCI2_AT, cp)); idle(sci2, t); face(sci2, moods.sci2 || 'calm'); }");
// shot 0: close half → cast faces the low camera at the hole
shots = R(shots, "siteCast(t, { hero: u > d * 0.55 ? 'wide' : 'calm', sci: 'serious' }); pipeSpin(t);", "siteCast(t, { hero: u > d * 0.55 ? 'wide' : 'calm', sci: 'serious' }, u > d * 0.55 ? V(1, 0, 2) : V(4, 0, 12)); pipeSpin(t);");
// shot 3 time-lapse: orbit camera → face it
shots = R(shots, "siteCast(tt, { hero: 'flat', sci: 'listen', sci2: 'flat' }); pipeSpin(tt);", "const oc = V(9 * Math.cos(1.0 + k * 0.6) + 3, 0, 9 * Math.sin(1.0 + k * 0.6) + 3); siteCast(tt, { hero: 'flat', sci: 'listen', sci2: 'flat' }, oc); pipeSpin(tt);");
// shot 2: the doubter laughs toward the camera (3/4 view), scientist answers him
shots = R(shots, "place(doubt, D0.x, D0.z, yawTo(D0.x, D0.z, SCI_AT.x, SCI_AT.z));", "place(doubt, D0.x, D0.z, (() => { const a = yawTo(D0.x, D0.z, 6, 13.5); let d2 = yawTo(D0.x, D0.z, SCI_AT.x, SCI_AT.z) - a; d2 = Math.atan2(Math.sin(d2), Math.cos(d2)); return a + d2 * 0.4; })());");
shots = R(shots, "place(sci, SCI_AT.x, SCI_AT.z, yawTo(SCI_AT.x, SCI_AT.z, D0.x, D0.z)); idle(sci, t);", "place(sci, SCI_AT.x, SCI_AT.z, (() => { const a = yawTo(SCI_AT.x, SCI_AT.z, 6, 13.5); let d2 = yawTo(SCI_AT.x, SCI_AT.z, D0.x, D0.z) - a; d2 = Math.atan2(Math.sin(d2), Math.cos(d2)); return a + d2 * 0.45; })()); idle(sci, t);");
// shot 5 reaction and the ending: hero toward camera
shots = R(shots, "else { SITE.visible = true; setLook('day'); setSky('day'); siteCast(t, { hero: 'wide' });", "else { SITE.visible = true; setLook('day'); setSky('day'); siteCast(t, { hero: 'wide' }, V(2.4, 0, 9));");
shots = R(shots, "place(hero, C0.x + 1.15, C0.z + 0.9, yawTo(1.15, 0.9, 0, 0));", "place(hero, C0.x + 1.15, C0.z + 0.9, yawTo(1.15, 0.9, 0, 0) - 0.75);");
// shots array uses kit groups; drop the old frame code
const head = `// Raazdan — Kola Superdeep Borehole (3D, v3 on kit.js). Sets + shots only; engine, faces, overlay and frame loop live in kit.js.
import * as K from './kit.js';
const { THREE, SR, post, U, scene, camera, renderer, sun, hemi, SUNDIR, setLook, face, og, out2, canvas, WW, HH, clamp, ease, eio, lerp, V, vl, sm, backOut,
  person, makeHero, ALL, UP, Lw, dirW, arm, leg, headC, place, yawTo, idle, hips, LEFT, headTurn, laughPose, pointAt, chin, cheer, handsUp, crouch,
  noiseTex, std, mk, G, sky, setSky, look, dof, shake, lab, bangAt, cardAt } = K;
// cast
const hero = makeHero();
const sci = person({ jacket: '#f7f7f4', jacket2: '#d9d9d4', style: 'tunic', details: ['buttons', 'collar'], btn: '#9aa4ad', collarCol: '#e6e6e0', glasses: true });
const sci2 = person({ jacket: '#f2f4f6', jacket2: '#d0d6dc', style: 'tunic', details: ['buttons'], btn: '#7c8a96', hat: 'beret', hatCol: '#3b4a5c' });
const doubt = person({ jacket: '#8a5634', jacket2: '#5e3a22', style: 'tunic', details: ['buttons', 'belt'], btn: '#f1e3c4', beltCol: '#3a2416', pattern: ['plaid', '#a86a44'], hat: 'cap', hatCol: '#3a3f48', moust: true });
`;
const foot = `
const GROUPS = [SITE, XSEC, KIT, EARTH];
K.run({ shots: SHOTS, groups: GROUPS, reset: () => { TOWER.visible = PIPE.visible = PIPEBAND.visible = true; RACK.forEach(r => r.visible = true); EVER.visible = true; layerMats.forEach(m => m.emissiveIntensity = 0); XHOLE.scale.set(1, 1, 1); },
  pre: t => { if (SITE.visible) snowAt(t, camera.position); } });
`;
fs.writeFileSync(path.join(C3D, 'kola.js'), head + sets + '\n' + shots + foot);
console.log('kola.js written');
