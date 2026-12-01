// One-off: split c3d/kola.js (v2, standalone) into c3d/kit.js (shared engine) + c3d/kola.js (scene only).
const fs = require('fs'), path = require('path');
const C3D = path.join(__dirname, '..', 'c3d');
const SRC = fs.existsSync(path.join(C3D, 'kola.v2.js')) ? path.join(C3D, 'kola.v2.js') : path.join(C3D, 'kola.js');
if (!SRC.endsWith('kola.v2.js')) fs.copyFileSync(SRC, path.join(C3D, 'kola.v2.js'));
const L = fs.readFileSync(path.join(C3D, 'kola.v2.js'), 'utf8').split('\n');
const at = s => { const i = L.findIndex(l => l.startsWith(s)); if (i < 0) throw new Error('marker ' + s); return i; };
const seg = (a, b) => L.slice(a, b).join('\n');
const iFaces = at('// ---------- faces'), iCast = at('// ---------- cast'), iPose = at('// ---------- pose helpers'), iMat = at('// ---------- materials'), iSky = at('// ---------- sky'),
  iSite = at('// ---------- SITE'), iCam = at('// ---------- camera'), iOv = at('// ---------- overlay'), iShots = at('// ---------- shots'), iFrame = at('// ---------- frame'), iThumb = at('// ---------- thumbnail');

let head = seg(0, iCast);
head = head.replace(/^\/\/ Raazdan — Kola.*$/m, '// Raazdan 3D kit (grown out of the Kola Short). Rig + post chain: thuann-vn/claude-3d-animated-shorts (MIT, LICENSE-claude-3d-animated-shorts.txt).')
  .replace(/^\/\/ bloom, DOF, AO\).*$/m, '// Scene files: import * as K from "./kit.js"; build sets; K.run({ shots, groups, reset, thumb }).')
  .replace(/^\/\/ window\.setup.*$/m, '// window.setup({PB, words}); window.frame(t) → base64 jpeg; window.luma(); window.FACEWARN.');
head = head.replace(/const LOOK = \{[\s\S]*?\n\};/, `const LOOK = {   // reference channels: mean luma ~100–130 / 255 (Kola v2 snow shots measured 186–202 = too light)
  day: { exp: 0.8, sat: 1.18, warm: 0.07, teal: 0.06, con: 1.2, sun: '#ffe9cc', si: 2.6, hemi: 0.95, fog: '#a9bccf', rim: '#ffd9a8', vig: 0.55 },
  cold: { exp: 0.76, sat: 1.12, warm: 0.0, teal: 0.2, con: 1.2, sun: '#e3ecff', si: 2.3, hemi: 0.95, fog: '#98abc2', rim: '#cfe4ff', vig: 0.55 },
  under: { exp: 0.95, sat: 1.18, warm: 0.12, teal: 0.0, con: 1.15, sun: '#ffd9b0', si: 2.2, hemi: 0.9, fog: '#2a1d1a', rim: '#ffb070', vig: 0.6 },
  hot: { exp: 1.0, sat: 1.2, warm: 0.25, teal: 0.0, con: 1.15, sun: '#ffb27a', si: 2.0, hemi: 0.8, fog: '#3a1508', rim: '#ff7a3a', vig: 0.6 },
  warm: { exp: 0.85, sat: 1.18, warm: 0.14, teal: 0.0, con: 1.18, sun: '#ffd29a', si: 2.6, hemi: 0.95, fog: '#b89a78', rim: '#ffc27e', vig: 0.55 },
  dusk: { exp: 0.85, sat: 1.15, warm: 0.12, teal: 0.2, con: 1.15, sun: '#ffaf80', si: 2.4, hemi: 0.95, fog: '#8f7f96', rim: '#ff9a6a', vig: 0.55 },
  rain: { exp: 0.78, sat: 1.0, warm: 0.0, teal: 0.25, con: 1.15, sun: '#c9d6e6', si: 1.2, hemi: 1.1, fog: '#7d8b99', rim: '#bcd4ff', vig: 0.5 },
  space: { exp: 1.0, sat: 1.15, warm: 0.0, teal: 0.1, con: 1.1, sun: '#ffffff', si: 3.2, hemi: 0.6, fog: '#05060f', rim: '#9fd0ff', vig: 0.65 },
};`);
// faces: deadpan "calm" keeps visible eyes; add a blink face
head = head.replace(/  calm: g => \{ lidEyes\(g\); g\.lineWidth = 0; mFrownS\(g\); \},.*$/m,
  "  calm: g => { dots(g, 0, 0.1, 0.95); brows(g, 0.15, -100, 34); mFrownS(g); },   // deadpan with visible eyes (lid-only eyes read as a blank face, Kola review 2026-12-01)\n  blink: g => { g.strokeStyle = IK; g.lineWidth = 22; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 34, 4); g.quadraticCurveTo(sd * EX, 16, sd * EX + 34, 4); g.stroke(); } brows(g, 0.15, -100, 34); mFrownS(g); },");
// face(): automatic blinks every ~3–4 s (0.12 s), except on wide/shock faces
head = head.replace(/^function face\(c, mood\) \{.*$/m,
  "let _T = 0; export const setTime = t => { _T = t; };\nfunction face(c, mood) { const T = c.opts.moust ? FTC : FT; const ph = ((_T + (c.phase || 0) * 2.3) % 3.7); if (ph < 0.12 && !['wide', 'shout', 'pale', 'palet', 'laugh', 'happy'].includes(mood)) mood = 'blink'; c.faceMesh.material.map = T[mood] || T.calm; }");

const cast = `// ---------- cast: same head size for all; differences come from clothes/hats ----------
export const base = { headCol: '#ffffff', headR: 0.3, bodyW: 0.82, headInk: 0.004, headInkClean: true, capBack: true, inkPx: 4.5, headLift: 0.78, headFwd: 0.55, flatHead: true, bodyInk: 0.02, headShape: 'rround', roundBottom: true, limbK: 0.6, head: 'ball', face: () => {}, rick: true, shoe: '#111', sole: '#111', armCol: '#3a2418', legCol: '#2b2230', shoeCol: '#3a2b26', flatCloth: true, noodle: true, mitten: true };
export const ALL = [];
export function person(o, scale = 0.8) { const c = SR.build({ ...base, ...o }); c.baseScale = scale; c.root.scale.setScalar(scale); c.phase = ALL.length * 0.37; c.root.rotation.order = 'YXZ'; ALL.push(c); if (o.scarf) addScarf(c); return c; }
const scarfTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#f4f4ef' : '#1f9a4a'; g.fillRect(i * 32, 0, 32, 64); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; })();
function addScarf(hero) { SR.reset(hero); hero.root.position.set(0, 0, 0); hero.root.rotation.set(0, 0, 0); hero.root.updateMatrixWorld(true);
  const nb = hero.bone('Neck'), np = SR.wp(nb); const m = SR.toon('#ffffff', { rim: 0.2, kick: 0, flat2: true, map: scarfTex });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.055, 12, 28), m); ring.rotation.x = Math.PI / 2; ring.position.copy(np).add(V(0, -0.02, 0.01)); ring.castShadow = true;
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.34, 0.03), m); tail.position.copy(np).add(V(-0.07, -0.19, 0.12)); tail.rotation.z = 0.15; tail.castShadow = true;
  for (const o of [ring, tail]) { const ink = new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ color: '#2a1612', side: THREE.BackSide })); ink.scale.setScalar(1.08); o.add(ink); scene.add(o); nb.attach(o); } }
// The Raazdan hero: cream head, cream kurta, green-and-white scarf. o overrides clothes (e.g. a raincoat).
export const makeHero = (o = {}) => person({ headCol: '#f6eedb', jacket: '#efe9dc', jacket2: '#d6cfbe', style: 'tunic', details: ['buttons'], btn: '#b9ae96', scarf: true, ...o });
`;
const exp = s => s.replace(/^const /gm, 'export const ').replace(/^function /gm, 'export function ');
const helpers = exp(seg(iPose, iSite));
const camera = exp(seg(iCam, iOv)).replace('let focus = V(0, 1, 0), shadowR = 12, dofOn = null;', 'let focus = V(0, 1, 0), shadowR = 12, dofOn = null; export const setShadowR = r => { shadowR = r; };');
const overlay = seg(iOv, iShots).replace(/let DATA = \{[^\n]*\};/, 'let DATA = { PB: [0, 72], words: [] };')
  .replace('let LABS = [], BANG = null, CARDS = [];', "let LABS = [], BANG = null, CARDS = [];\nexport const lab = (s, P, c = '#fff', z = 58) => LABS.push([s, P, c, z]); export const bangAt = (P, ch = '!') => { BANG = [P, ch]; }; export const cardAt = (txt, a, b, y = 330, sz = 130, col = '#ffe36b') => CARDS.push([txt, a, b, y, sz, col]);");
const tail = `
// ---------- frame loop ----------
// face check: faces are front decals, so warn when an on-screen character's face turns > 80° away from the camera
const FACEWARN = []; window.FACEWARN = FACEWARN;
function faceCheck(t) { for (const c of ALL) { if (!c.root.visible || c.noFaceCheck) continue; const hc = headC(c), f = V(0, 0, 1).applyQuaternion(c.head.getWorldQuaternion(new THREE.Quaternion())); const toCam = camera.position.clone().sub(hc).normalize();
  const ang = Math.acos(clamp(f.dot(toCam), -1, 1)) * 180 / Math.PI; const p = hc.clone().project(camera); if (ang > 80 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1) FACEWARN.push([+t.toFixed(2), ALL.indexOf(c), Math.round(ang)]); } }
// yaw for a character at (x, z): turned toward the camera, blended by b toward a target (tx, tz). Call look() first.
export const yawCam = (x, z, tx, tz, b = 0.35) => { const cy = yawTo(x, z, camera.position.x, camera.position.z); if (tx == null) return cy; let d = yawTo(x, z, tx, tz) - cy; d = Math.atan2(Math.sin(d), Math.cos(d)); return cy + d * b; };
let SHOTS = [], GROUPS = [], RESET = () => {}, PRE = () => {};
function render(t) {
  const PB = DATA.PB; let i = 0; for (let k = 0; k < PB.length - 1; k++) if (t >= PB[k]) i = k; i = Math.min(i, SHOTS.length - 1); const u = t - PB[i], d = PB[i + 1] - PB[i];
  setTime(t); GROUPS.forEach(g => g.visible = false); ALL.forEach(c => { c.root.visible = false; c.root.rotation.set(0, 0, 0); c.root.scale.setScalar(c.baseScale); });
  dofOn = null; shadowR = 12; LABS = []; BANG = null; CARDS = []; RESET();
  SHOTS[i](u, d, t); ALL.forEach(c => SR.updateLimbs(c)); PRE(t);
  sky.position.copy(camera.position);
  const f = focus.clone(); sun.target.position.copy(f); sun.position.copy(f).addScaledVector(SUNDIR, 60); const sc = sun.shadow.camera; sc.left = sc.bottom = -shadowR; sc.right = sc.top = shadowR; sc.near = 1; sc.far = 160; sc.updateProjectionMatrix();
  post.bokeh.enabled = !!dofOn; if (dofOn) { post.bokeh.uniforms.focus.value = dofOn[0]; post.bokeh.uniforms.aperture.value = dofOn[1]; }
  U.uTime.value = t; U.uFade.value = 0; post.render(); faceCheck(t);
  og.clearRect(0, 0, WW, HH); og.drawImage(canvas, 0, 0);
  for (const [s, P, c, z] of LABS) label(s, P, c, z); if (BANG) bang(BANG[0], t, BANG[1]);
  for (const [txt, a, b, y, sz, col] of CARDS) card(txt, a, u, b, y, sz, col);
  caption(t);
  const dURL = out2.toDataURL('image/jpeg', 0.92); return dURL.slice(dURL.indexOf(',') + 1);
}
// QA: mean luma of the last frame (aim ~100–130)
window.luma = () => { const c = document.createElement('canvas'); c.width = 54; c.height = 96; const g = c.getContext('2d'); g.drawImage(out2, 0, 0, 54, 96); const d = g.getImageData(0, 0, 54, 96).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; return Math.round(s / (d.length / 4)); };
export function run({ shots, groups = [], reset = () => {}, pre = () => {}, thumb = null }) { SHOTS = shots; GROUPS = groups; RESET = reset; PRE = pre;
  window.setup = d => { DATA = d; return true; }; window.frame = render; if (thumb) window.thumb = thumb; window.READY = true; }
export const getFocus = () => focus, getDof = () => dofOn;
export { THREE, SR, post, U, scene, camera, renderer, sun, hemi, SUNDIR, setLook, LOOK, face, FACES, og, out2, canvas, WW, HH, clamp, ease, eio, lerp, V, vl, sm, backOut, caption, card, label, bang };
`;
fs.writeFileSync(path.join(C3D, 'kit.js'), [head, cast, helpers, camera, overlay, tail].join('\n'));
console.log('kit.js written');
