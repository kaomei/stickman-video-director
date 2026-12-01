// Raazdan 3D kit (grown out of the Kola Short). Rig + post chain: thuann-vn/claude-3d-animated-shorts (MIT, LICENSE-claude-3d-animated-shorts.txt).
// Scene files: import * as K from "./kit.js"; build sets; K.run({ shots, groups, reset, thumb }).
// window.setup({PB, words}); window.frame(t) → base64 jpeg; window.luma(); window.FACEWARN.
import * as THREE from 'three';
import { makeStickRig } from './stickrig.js';
import { makePost } from './post.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const WW = 1080, HH = 1920;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const vl = (a, b, k) => a.clone().lerp(b, k);
const sm = (a, b, x) => ease((x - a) / (b - a));
for (const [fam, url] of [['Anton', './film/Anton.ttf'], ['InterB', './film/Inter-Black.otf']]) { const f = new FontFace(fam, `url(${url})`); await f.load(); document.fonts.add(f); }

const canvas = document.createElement('canvas'); canvas.width = WW; canvas.height = HH; document.body.appendChild(canvas);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setSize(WW, HH, false); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(40, WW / HH, 0.03, 3000);
scene.fog = new THREE.Fog('#c9d9ea', 40, 260);
const hemi = new THREE.HemisphereLight('#d6e6ff', '#9aa6b8', 1.3); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d8', 3.0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02; scene.add(sun, sun.target);
const SUNDIR = V(-0.5, 0.7, 0.5).normalize();
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.5; }
const SR = await makeStickRig(scene, './assets/rigs/Xbot.glb'); SR.setInkRes(WW, HH);
const post = makePost({ renderer, scene, camera, W: WW, H: HH });
const U = post.grade.uniforms;
const LOOK = {   // reference channels: mean luma ~100–130 / 255 (Kola v2 snow shots measured 186–202 = too light)
  day: { exp: 0.7, sat: 1.18, warm: 0.07, teal: 0.06, con: 1.2, sun: '#ffe9cc', si: 2.6, hemi: 0.95, fog: '#a9bccf', rim: '#ffd9a8', vig: 0.55 },
  cold: { exp: 0.68, sat: 1.12, warm: 0.0, teal: 0.2, con: 1.2, sun: '#e3ecff', si: 2.3, hemi: 0.95, fog: '#98abc2', rim: '#cfe4ff', vig: 0.55 },
  under: { exp: 0.95, sat: 1.18, warm: 0.12, teal: 0.0, con: 1.15, sun: '#ffd9b0', si: 2.2, hemi: 0.9, fog: '#2a1d1a', rim: '#ffb070', vig: 0.6 },
  hot: { exp: 1.0, sat: 1.2, warm: 0.25, teal: 0.0, con: 1.15, sun: '#ffb27a', si: 2.0, hemi: 0.8, fog: '#3a1508', rim: '#ff7a3a', vig: 0.6 },
  warm: { exp: 0.85, sat: 1.18, warm: 0.14, teal: 0.0, con: 1.18, sun: '#ffd29a', si: 2.6, hemi: 0.95, fog: '#b89a78', rim: '#ffc27e', vig: 0.55 },
  dusk: { exp: 0.85, sat: 1.15, warm: 0.12, teal: 0.2, con: 1.15, sun: '#ffaf80', si: 2.4, hemi: 0.95, fog: '#8f7f96', rim: '#ff9a6a', vig: 0.55 },
  rain: { exp: 0.78, sat: 1.0, warm: 0.0, teal: 0.25, con: 1.15, sun: '#c9d6e6', si: 1.2, hemi: 1.1, fog: '#7d8b99', rim: '#bcd4ff', vig: 0.5 },
  space: { exp: 1.0, sat: 1.15, warm: 0.0, teal: 0.1, con: 1.1, sun: '#ffffff', si: 3.2, hemi: 0.6, fog: '#05060f', rim: '#9fd0ff', vig: 0.65 },
};
function setLook(n) { const l = LOOK[n]; renderer.toneMappingExposure = l.exp; U.uSat.value = l.sat; U.uWarm.value = l.warm; U.uTeal.value = l.teal; U.uCon.value = l.con; U.uVig.value = l.vig; U.uMul.value.set(1, 1, 1);
  sun.color.set(l.sun); sun.intensity = l.si; hemi.intensity = l.hemi; scene.fog.color.set(l.fog); SR.RIM.col.value.set(l.rim); }
post.bloomPass.threshold = 0.95; post.bloomPass.strength = 0.35;
await post.addAO();

// ---------- faces (canvas decals, drawn in ink on the white head) ----------
const IK = '#17141a', WH = '#fbf7ef', PU = '#17141a';   // white heads like RicksClips (user 2026-11-10, after a black-head try)
const EX = 82, LW = 26;   // eyes close together like the RicksClips reference (2026-11-10 compare)   // eyes closer like RicksClips (was 200)
const dotsRing = (g, px = 0, py = 0, r = 1) => { for (const sd of [-1, 1]) { g.fillStyle = WH; g.strokeStyle = IK; g.lineWidth = 18; g.beginPath(); g.ellipse(sd * 150, -6, 72 * r, 80 * r, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = PU; g.beginPath(); g.arc(sd * 150 + px * 22, 4 + py * 22, 30 * r, 0, 7); g.fill(); } }; const dots = (g, px = 0, py = 0, r = 1) => { g.fillStyle = IK; for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * EX + px * 20, py * 20, 24 * r, 30 * r, 0, 0, 7); g.fill(); g.fillStyle = WH; g.beginPath(); g.arc(sd * EX + px * 20 + 7, py * 20 - 10, 0.1 * r, 0, 7); g.fill(); g.fillStyle = IK; } };
const ringEyes = (g, pr = 22) => { for (const sd of [-1, 1]) { g.fillStyle = WH; g.strokeStyle = IK; g.lineWidth = 20; g.beginPath(); g.ellipse(sd * EX, -6, 68, 82, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = PU; g.beginPath(); g.arc(sd * EX, 0, pr, 0, 7); g.fill(); } };
const brows = (g, tilt = 0, y = -112, lw = 40) => { lw *= 0.85; g.strokeStyle = IK; g.lineWidth = lw; g.lineCap = 'round'; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * 125, y + tilt * 34); g.quadraticCurveTo(sd * 200, y - 16 - tilt * 2, sd * 275, y - tilt * 34); g.stroke(); } };
const mSmile = (g, w = 70, y = 205, d = 0.5) => { g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y + w * d * 2, w, y); g.stroke(); };
const mFlat = (g, w = 55, y = 215) => { g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 8, w, y); g.stroke(); };
const mFrownS = g => { g.strokeStyle = IK; g.lineWidth = 15; g.beginPath(); g.moveTo(-22, 100); g.quadraticCurveTo(2, 84, 26, 102); g.stroke(); };   // small deadpan frown (ref image 1)
const mFrown = (g, w = 60, y = 225) => { g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(0, y - 45, w, y); g.stroke(); };
const mOpen = (g, w = 80, h = 95, y = 185, tongue = true) => { w *= 0.75; h *= 0.8; g.fillStyle = '#5c1212'; g.strokeStyle = IK; g.lineWidth = 14; g.beginPath(); g.moveTo(-w, y - 10); g.quadraticCurveTo(0, y - 24, w, y - 10); g.quadraticCurveTo(w * 0.8, y + h, 0, y + h); g.quadraticCurveTo(-w * 0.8, y + h, -w, y - 10); g.fill(); g.stroke(); tongue = true;
  if (tongue) { g.save(); g.clip(); g.fillStyle = '#ef3b3b'; g.beginPath(); g.ellipse(0, y + h, w * 0.55, h * 0.45, 0, 0, 7); g.fill(); g.restore(); } };
const mO = (g, r = 30, y = 225) => { g.strokeStyle = IK; g.lineWidth = 24; g.beginPath(); g.ellipse(0, y, r, r * 1.2, 0, 0, 7); g.stroke(); };
const mWavy = (g, y = 225) => { g.strokeStyle = IK; g.lineWidth = 24; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(-72 + i * 24, y + (i % 2 ? -13 : 13)); g.stroke(); };
const happyEyes = g => { g.strokeStyle = IK; g.lineWidth = 30; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 55, 12); g.quadraticCurveTo(sd * EX, -58, sd * EX + 55, 12); g.stroke(); } };
const lidEyes = g => { for (const sd of [-1, 1]) { g.fillStyle = IK; g.beginPath(); g.ellipse(sd * EX, 4, 25, 30, 0, 0, 7); g.fill(); g.strokeStyle = IK; g.lineWidth = 14; g.beginPath(); g.moveTo(sd * EX - 40, -30); g.quadraticCurveTo(sd * EX, -36, sd * EX + 40, -28); g.stroke(); } };   // half-lidded but always visible (v4: the old high eyes vanished behind glasses)
const nose = g => {}; const noseOld = g => { g.strokeStyle = IK; g.lineWidth = 18; g.beginPath(); g.moveTo(-14, 95); g.quadraticCurveTo(10, 130, -18, 140); g.stroke(); };
const cheeks = (g, a = 0.32) => {}; const cheeksOld = (g, a = 0.32) => { a *= 0.8; const gr = (x) => { const rg = g.createRadialGradient(x, 115, 5, x, 115, 75); rg.addColorStop(0, `rgba(150,110,120,${a})`); rg.addColorStop(1, 'rgba(150,110,120,0)'); return rg; }; for (const sd of [-1, 1]) { g.fillStyle = gr(sd * 265); g.beginPath(); g.ellipse(sd * 265, 115, 80, 50, 0, 0, 7); g.fill(); } };
const sweat = g => { g.fillStyle = '#6cc3ff'; g.strokeStyle = IK; g.lineWidth = 8; g.beginPath(); g.moveTo(330, -200); g.quadraticCurveTo(372, -110, 330, -95); g.quadraticCurveTo(288, -110, 330, -200); g.fill(); g.stroke(); };
const FACES = {
  calm: g => { dots(g, 0, 0.1, 0.95); brows(g, 0.15, -100, 34); mFrownS(g); },   // deadpan with visible eyes (lid-only eyes read as a blank face, Kola review 2026-12-01)
  blink: g => { g.strokeStyle = IK; g.lineWidth = 22; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 34, 4); g.quadraticCurveTo(sd * EX, 16, sd * EX + 34, 4); g.stroke(); } brows(g, 0.15, -100, 34); mFrownS(g); },
  talk: g => { cheeks(g, 0.22); dots(g); brows(g, 0.05); nose(g); mOpen(g, 52, 62, 195, false); },
  wide: g => { cheeks(g, 0.15); ringEyes(g, 20); brows(g, -0.5, -150, 34); mO(g, 26, 235); },
  shout: g => { cheeks(g, 0.35); dots(g, 0, 0, 0.85); brows(g, 0.7, -108); mOpen(g, 95, 115, 175); },
  listen: g => { cheeks(g, 0.2); lidEyes(g); brows(g, 0.5, -84); nose(g); mFlat(g, 34); },
  serious: g => { cheeks(g, 0.18); lidEyes(g); brows(g, 0.45, -88); nose(g); mFlat(g, 50); },
  serioust: g => { cheeks(g, 0.18); lidEyes(g); brows(g, 0.45, -88); nose(g); mOpen(g, 45, 48, 200, false); },
  laugh: g => { cheeks(g, 0.45); happyEyes(g); brows(g, -0.25, -120, 34); mOpen(g, 90, 105, 165); },
  smug: g => { cheeks(g, 0.3); lidEyes(g); brows(g, 0.2, -86); g.strokeStyle = IK; g.lineWidth = LW; g.beginPath(); g.moveTo(-55, 205); g.quadraticCurveTo(10, 240, 75, 180); g.stroke(); },
  smugt: g => { cheeks(g, 0.3); lidEyes(g); brows(g, 0.2, -86); mOpen(g, 60, 70, 190, true); },
  flat: g => { cheeks(g, 0.15); dots(g, 0, 0.2, 0.9); brows(g, -0.15); mFlat(g, 40); },
  pale: g => { ringEyes(g, 18); brows(g, -0.55, -152, 32); mWavy(g); sweat(g); },
  palet: g => { ringEyes(g, 18); brows(g, -0.55, -152, 32); mOpen(g, 55, 80, 190, false); sweat(g); },
  squint: g => { cheeks(g, 0.2); g.strokeStyle = IK; g.lineWidth = 30; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * EX - 55, 6); g.lineTo(sd * EX + 55, 0); g.stroke(); } brows(g, 0.4, -70); nose(g); mFrown(g); },
  grin: g => { cheeks(g, 0.4); dots(g); brows(g, -0.2, -125); nose(g); mSmile(g, 85, 190, 0.6); },
};
const moust = g => { g.fillStyle = IK; g.beginPath(); g.moveTo(-10, 150); g.quadraticCurveTo(-90, 140, -130, 215); g.quadraticCurveTo(-80, 175, -10, 182); g.closePath(); g.fill(); g.beginPath(); g.moveTo(10, 150); g.quadraticCurveTo(90, 140, 130, 215); g.quadraticCurveTo(80, 175, 10, 182); g.closePath(); g.fill();
  g.strokeStyle = '#d8d0c4'; g.lineWidth = 26; g.beginPath(); g.moveTo(-40, 300); g.quadraticCurveTo(0, 360, 40, 300); g.stroke(); g.strokeStyle = IK; g.lineWidth = 10; g.beginPath(); g.moveTo(-58, 296); g.quadraticCurveTo(0, 385, 58, 296); g.stroke(); };
// every face stroke ×1.5 (owner 2026-11-10: "đường nét vẽ mặt nó to đậm hơn")
const thick = (g, k) => new Proxy(g, { set(t, p, v) { t[p] = p === 'lineWidth' ? v * k : v; return true; }, get(t, p) { const v = t[p]; return typeof v === 'function' ? v.bind(t) : v; } });
const FACE_K = 1.0;   // owner meant the head outline, not the features
const big = f => g => { g.translate(0, -24); g.scale(1.42, 1.22); f(thick(g, FACE_K)); };
const FT = {}, FTC = {}; for (const k in FACES) { FT[k] = SR.faceTex(big(FACES[k]), false, true); FTC[k] = SR.faceTex(big(g => { FACES[k](g); moust(g); }), false, true); }
let _T = 0; export const setTime = t => { _T = t; };
function face(c, mood) { const T = c.opts.moust ? FTC : FT; const ph = ((_T + (c.phase || 0) * 2.3) % 3.7); if (ph < 0.12 && !['wide', 'shout', 'pale', 'palet', 'laugh', 'happy'].includes(mood)) mood = 'blink'; c.faceMesh.material.map = T[mood] || T.calm; }

// ---------- cast: same head size for all; differences come from clothes/hats ----------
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

// ---------- pose helpers (after the engine's main.js) ----------
export const UP = V(0, 1, 0);
export const Lw = (c, x, y, z) => { c.root.updateMatrixWorld(true); return c.root.localToWorld(V(x, y, z)); };
export const dirW = (c, x, y, z) => V(x, y, z).applyQuaternion(c.root.quaternion).normalize();
export const arm = (c, s, target, hint) => SR.limb(c, s + 'Arm', s + 'ForeArm', s + 'Hand', target, hint || dirW(c, (s === 'Left' ? 1 : -1) * 0.7, -0.6, -0.3));
export const leg = (c, s, target, hint) => SR.limb(c, s + 'UpLeg', s + 'Leg', s + 'Foot', target, hint || dirW(c, 0, 0.25, 1));
export const headC = c => c.head.getWorldPosition(new THREE.Vector3());
export function place(c, x, z, ry = 0, y = 0) { c.root.visible = true; c.root.rotation.set(0, ry, 0); c.root.position.set(x, y, z); c.root.updateMatrixWorld(true); }
export const yawTo = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
export function idle(c, t, clip = 'idle') { SR.clipAt(c, clip, t + c.phase * 3); if (clip === 'idle') { const f = dirW(c, 0, 0, 1); SR.rotWorld(c.bone('LeftArm'), f, 0.5); SR.rotWorld(c.bone('RightArm'), f, -0.5); SR.rotWorld(c.bone('LeftForeArm'), f, -0.3); SR.rotWorld(c.bone('RightForeArm'), f, 0.3); } }
export function hips(c, dy = 0, fwd = 0) { const h = c.bone('Hips'); const p = SR.wp(h).add(V(0, dy, 0)).add(dirW(c, 0, 0, 1).multiplyScalar(fwd)); h.position.copy(h.parent.worldToLocal(p)); h.updateMatrixWorld(true); }
export const LEFT = c => dirW(c, 1, 0, 0);
export function headTurn(c, yaw = 0, pitch = 0) { const hb = c.bone('Head'); if (yaw) SR.rotWorld(hb, UP, yaw); if (pitch) SR.rotWorld(hb, LEFT(c), pitch); }
export function laughPose(c, t) { const s = Math.abs(Math.sin((t + c.phase) * 11)); hips(c, -0.02 * s); SR.rotWorld(c.bone('Spine1'), LEFT(c), -0.12 - 0.1 * s); SR.rotWorld(c.bone('Head'), LEFT(c), -0.18 - 0.1 * s);
  arm(c, 'Left', Lw(c, 0.1, 1.02, 0.2), dirW(c, 1, 0, -0.2)); arm(c, 'Right', Lw(c, -0.08, 1.0 + 0.03 * s, 0.22), dirW(c, -1, 0, -0.2)); }
export function pointAt(c, P, s = 'Right') { const sh = SR.wp(c.bone(s + 'Arm')); arm(c, s, sh.clone().add(P.clone().sub(sh).normalize().multiplyScalar(0.62)), dirW(c, s === 'Left' ? 1 : -1, -0.3, 0)); }
export function chin(c) { const hc = headC(c); arm(c, 'Right', hc.clone().add(dirW(c, 0, 0, 1).multiplyScalar(0.2)).add(V(0, -0.24, 0)), dirW(c, -1, -0.4, 0)); }
export function cheer(c, t) { const s = Math.sin(t * 9) * 0.05; arm(c, 'Left', Lw(c, 0.55, 2.35 + s, 0.1), dirW(c, 1, 0.2, -0.4)); arm(c, 'Right', Lw(c, -0.55, 2.35 - s, 0.1), dirW(c, -1, 0.2, -0.4)); }
export function handsUp(c, t) { const s = Math.sin(t * 14) * 0.03; arm(c, 'Left', Lw(c, 0.42, 1.95 + s, 0.25), dirW(c, 1, 0, -0.3)); arm(c, 'Right', Lw(c, -0.42, 1.95 - s, 0.25), dirW(c, -1, 0, -0.3)); }
export function crouch(c, k = 1) { hips(c, -0.45 * k, 0.05 * k); SR.rotWorld(c.bone('Spine1'), LEFT(c), 0.35 * k); SR.rotWorld(c.bone('Head'), LEFT(c), 0.35 * k);
  const gy0 = 0.06 / c.root.scale.x; leg(c, 'Left', Lw(c, 0.14, gy0, 0.25), dirW(c, 0, 0.5, 1)); leg(c, 'Right', Lw(c, -0.14, gy0, -0.05), dirW(c, 0, 0.5, 1)); }

// ---------- materials ----------
export function noiseTex(c1, c2, n = 1800, sz = 3, w = 512) { const c = document.createElement('canvas'); c.width = c.height = w; const g = c.getContext('2d'); g.fillStyle = c1; g.fillRect(0, 0, w, w);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { g.fillStyle = c2; g.globalAlpha = 0.15 + r() * 0.35; g.beginPath(); g.ellipse(r() * w, r() * w, sz * (0.5 + r()), sz * (0.4 + r() * 0.8), r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }
export const std = (color, rough = 0.85, metal = 0, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...o });
export const mk = (geo, mat, x = 0, y = 0, z = 0, parent) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; (parent || scene).add(m); return m; };
export const G = () => { const g = new THREE.Group(); scene.add(g); return g; };

// ---------- sky ----------
export const skyU = { top: { value: new THREE.Color('#7fb2e6') }, bot: { value: new THREE.Color('#e9f1f8') } };
export const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top, bot; varying vec3 vp; void main(){ float h = clamp(vp.y * 1.6 + 0.1, 0.0, 1.0); gl_FragColor = vec4(mix(bot, top, h), 1.0); }' }));
scene.add(sky);
export const SKIES = { day: ['#5f8ab8', '#b9cadb'], grey: ['#7b8ea4', '#b5c0cc'], dark: ['#140c0a', '#3a241c'], hot: ['#2a0a04', '#5a1a08'], warm: ['#e8c9a0', '#f6e6cf'], space: ['#04050c', '#0a0d22'] };
export const setSky = n => { skyU.top.value.set(SKIES[n][0]); skyU.bot.value.set(SKIES[n][1]); };

// ---------- camera ----------
let focus = V(0, 1, 0), shadowR = 12, dofOn = null; export const setShadowR = r => { shadowR = r; };
export function look(p, tg, fov = 40, roll = 0) { camera.position.copy(p); camera.up.set(0, 1, 0); camera.lookAt(tg); if (roll) camera.rotateZ(roll); camera.fov = fov; camera.aspect = WW / HH; camera.updateProjectionMatrix(); focus = tg.clone(); }
export const dof = (dist, a = 0.01) => { dofOn = [dist, a]; };
export const shake = (t, a) => V(Math.sin(t * 37) * a, Math.cos(t * 41) * a, 0);

// ---------- overlay: small word captions (ref style), Anton cards, labels ----------
const out2 = document.createElement('canvas'); out2.width = WW; out2.height = HH; const og = out2.getContext('2d');
const backOut = x => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
let DATA = { PB: [0, 72], words: [] };
function caption(t) { const W = DATA.words; let i = -1; for (let k = 0; k < W.length; k++) if (t >= W[k][0] - 0.02) i = k; if (i < 0) return; const w = W[i]; const nx = W[i + 1]; const end = nx ? Math.min(nx[0], w[1] + 0.35) : w[1] + 0.35; if (t > end) return;
  const txt = w[2]; const p = backOut((t - w[0] + 0.02) / 0.12); og.save(); og.translate(WW / 2, HH * 0.7); og.scale(0.82 + 0.18 * p, 0.82 + 0.18 * p); og.font = '84px InterB'; og.textAlign = 'center'; og.textBaseline = 'middle'; og.lineJoin = 'round';
  const k = Math.min(1, 900 / og.measureText(txt).width); og.scale(k, k); og.lineWidth = 18; og.strokeStyle = '#000'; og.strokeText(txt, 0, 0); og.fillStyle = /\d/.test(txt) ? '#ffe36b' : '#fff'; og.fillText(txt, 0, 0); og.restore(); }
function card(text, t0, t, t1, y = 330, sz = 130, colr = '#ffe36b') { if (t < t0 || t > t1) return; const k = backOut((t - t0) / 0.3) * clamp((t1 - t) / 0.2); og.save(); og.translate(WW / 2, y); og.scale(k, k); og.rotate(-0.03);
  og.font = `${sz}px Anton`; og.textAlign = 'center'; og.textBaseline = 'middle'; og.lineJoin = 'round'; og.lineWidth = sz * 0.2; og.strokeStyle = '#000'; og.strokeText(text, 0, 0); og.fillStyle = colr; og.fillText(text, 0, 0); og.restore(); }
function label(text, P, colr = '#fff', sz = 58) { const p = P.clone().project(camera); if (p.z > 1) return; const x = (p.x + 1) / 2 * WW, y = (1 - p.y) / 2 * HH;
  og.save(); og.translate(x, y); og.font = `${sz}px Anton`; og.textAlign = 'center'; og.textBaseline = 'middle'; og.lineJoin = 'round'; og.lineWidth = sz * 0.22; og.strokeStyle = '#000'; og.strokeText(text, 0, 0); og.fillStyle = colr; og.fillText(text, 0, 0); og.restore(); }
function bang(P, t, ch = '!') { const p = P.clone().project(camera); if (p.z > 1) return; const x = (p.x + 1) / 2 * WW, y = (1 - p.y) / 2 * HH, s = 1 + 0.08 * Math.sin(t * 30);
  og.save(); og.translate(x, y); og.scale(s, s); og.font = '130px Anton'; og.textAlign = 'center'; og.textBaseline = 'middle'; og.lineWidth = 20; og.strokeStyle = '#000'; og.strokeText(ch, 0, 0); og.fillStyle = '#ffe14d'; og.fillText(ch, 0, 0); og.restore(); }
let LABS = [], BANG = null, CARDS = [];
export const lab = (s, P, c = '#fff', z = 58) => LABS.push([s, P, c, z]); export const bangAt = (P, ch = '!') => { BANG = [P, ch]; }; export const cardAt = (txt, a, b, y = 330, sz = 130, col = '#ffe36b') => CARDS.push([txt, a, b, y, sz, col]);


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
