// Raazdan — Delhi Iron Pillar (3D, kit v3). Sets + shots only. 10 paragraphs → SHOTS[0..9].
import * as K from './kit.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
const { THREE, SR, camera, sun, setLook, face, clamp, ease, eio, lerp, V, vl, sm, backOut,
  person, makeHero, ALL, UP, Lw, dirW, arm, headC, place, yawTo, idle, hips, LEFT, headTurn, laughPose, pointAt, chin, cheer, handsUp, crouch,
  noiseTex, std, mk, G, setSky, look, dof, shake, lab, bangAt, cardAt, yawCam } = K;

// ---------- cast ----------
const hero = makeHero();
const heroRain = makeHero({ jacket: '#f2c230', jacket2: '#c99a14', btn: '#8a6a10', hat: 'boonie', hatCol: '#f2c230' });
const guide = person({ jacket: '#3f6fb0', jacket2: '#2a4f86', style: 'tunic', details: ['buttons', 'collar'], btn: '#f1e3c4', collarCol: '#e8eef6', hat: 'cap', hatCol: '#c8402c', moust: true });
const tourist = person({ jacket: '#e9732e', jacket2: '#b5531a', style: 'tunic', details: ['buttons'], btn: '#fff', pattern: ['hstripes', '#f6a05a'], hat: 'boonie', hatCol: '#d9c38f' });
const sci = person({ jacket: '#f7f7f4', jacket2: '#d9d9d4', style: 'tunic', details: ['buttons', 'collar', 'tie'], btn: '#9aa4ad', collarCol: '#e6e6e0', tieCol: '#2f63c9' });
const crowd = [person({ jacket: '#8a4fb0', jacket2: '#5e3386', style: 'tunic', details: ['buttons'], btn: '#fff' }), person({ jacket: '#2f8a6e', jacket2: '#1f5e4a', style: 'tunic', details: ['collar'], collarCol: '#f39ac2', hat: 'nonla' }),
  person({ jacket: '#c43a3a', jacket2: '#8a2222', style: 'tunic', details: ['buttons'], btn: '#ffd', pattern: ['dots', '#f08a8a'] })];

// ---------- props loader (Kenney / KayKit, CC0) ----------
const loader = new GLTFLoader(); const cache = {};
const load = u => cache[u] || (cache[u] = new Promise((res, rej) => loader.load(u, res, undefined, rej)));
let kenK = null;
async function put(parent, name, x, z, ry = 0, o = {}) { if (!kenK) { const g = await load('./assets/props/kenney/desk.glb'); const b = new THREE.Box3().setFromObject(g.scene); kenK = 0.76 / (b.max.y - b.min.y); }
  const g = (await load(`./assets/props/kenney/${name}.glb`)).scene.clone(true); g.scale.setScalar(kenK * (o.k || 1)); g.position.set(x, o.y || 0, z); g.rotation.y = ry;
  g.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } }); parent.add(g); return g; }

// ---------- QUTUB courtyard ----------
const QUTUB = G();
const sand = std('#b5774f', 0.9, 0, { map: noiseTex('#b5774f', '#7d4a2e', 2200, 4) }); sand.map.repeat.set(3, 3);
const buff = std('#c9a77c', 0.9, 0, { map: noiseTex('#c9a77c', '#8f7350', 2000, 3) });
const tiles = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#9c7356'; g.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = 0.85 + ((x * 7 + y * 13) % 5) * 0.04; g.fillStyle = `rgb(${156 * v | 0},${115 * v | 0},${86 * v | 0})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 40); return t; })();
{ const fl = mk(new THREE.PlaneGeometry(240, 240), std('#ffffff', 0.85, 0, { map: tiles }), 0, 0, 0, QUTUB); fl.rotation.x = -Math.PI / 2; fl.castShadow = false; }
// the iron pillar: 7.2 m, tapered, bell capital, low fence
const IRON = new THREE.Group(); QUTUB.add(IRON);
const ironMat = std('#4b4038', 0.55, 0.75, { map: noiseTex('#4b4038', '#2c241f', 1800, 2) }); ironMat.map.repeat.set(1, 4);
{ mk(new THREE.CylinderGeometry(0.2, 0.24, 6.6, 32), ironMat, 0, 3.3, 0, IRON);
  const prof = []; for (let i = 0; i <= 12; i++) { const y = i / 12; prof.push(new THREE.Vector2(0.2 + 0.22 * Math.sin(y * Math.PI) * (1 - y * 0.3), y * 0.6)); }
  mk(new THREE.LatheGeometry(prof, 32), ironMat, 0, 6.55, 0, IRON); mk(new THREE.BoxGeometry(0.5, 0.18, 0.5), ironMat, 0, 7.25, 0, IRON);
  mk(new THREE.CylinderGeometry(0.42, 0.5, 0.25, 24), std('#7a6a58', 0.9), 0, 0.12, 0, IRON);
  const rail = std('#2f2f33', 0.5, 0.6); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; mk(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 8), rail, Math.cos(a) * 1.6, 0.5, Math.sin(a) * 1.6, IRON); }
  const ring = mk(new THREE.TorusGeometry(1.6, 0.03, 8, 64), rail, 0, 1.0, 0, IRON); ring.rotation.x = Math.PI / 2; }
// Qutub Minar (background, -z): fluted tiers with balconies, red + buff bands
const MINAR = new THREE.Group(); MINAR.position.set(-26, 0, -85); QUTUB.add(MINAR);
{ let y = 0, r = 4.4; const tiers = [[24, '#a8543a'], [14, '#a8543a'], [11, '#b4603f'], [7, '#d8c7a6'], [6, '#c9b08a']];
  for (const [h, c] of tiers) { const m = std(c, 0.85, 0, { map: noiseTex(c, '#5e2c1c', 1500, 3) }); m.map.repeat.set(4, 2);
    const g = new THREE.CylinderGeometry(r * 0.82, r, h, 24, 1); mk(g, m, 0, y + h / 2, 0, MINAR);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const f = mk(new THREE.CylinderGeometry(0.45, 0.55, h, 8), m, Math.cos(a) * r * 0.86, y + h / 2, Math.sin(a) * r * 0.86, MINAR); f.scale.set(1, 1, 0.6); f.lookAt(MINAR.position.x, f.position.y, MINAR.position.z); }
    y += h; r *= 0.8; const bal = mk(new THREE.CylinderGeometry(r * 1.35, r * 1.2, 0.7, 24), buff, 0, y, 0, MINAR); }
  mk(new THREE.CylinderGeometry(0.8, 1.2, 2.2, 12), buff, 0, y + 1.1, 0, MINAR); }
// colonnade ruins + arched screen
const COL = new THREE.Group(); QUTUB.add(COL);
{ for (let row = 0; row < 2; row++) for (let i = 0; i < 9; i++) { const x = -12 + i * 3, z = -14 - row * 3; const p = mk(new THREE.CylinderGeometry(0.32, 0.36, 4.2, 10), buff, x, 2.1, z, COL);
    for (let k = 0; k < 3; k++) mk(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 10), sand, x, 0.9 + k * 1.3, z, COL); if (i < 8) mk(new THREE.BoxGeometry(3.2, 0.5, 0.7), buff, x + 1.5, 4.4, z, COL); }
  const sw = new THREE.Shape(); sw.moveTo(-7, 0); sw.lineTo(7, 0); sw.lineTo(7, 11); sw.lineTo(-7, 11); sw.lineTo(-7, 0);
  const hole = new THREE.Path(); hole.moveTo(-2.6, 0); hole.lineTo(-2.6, 5.5); hole.quadraticCurveTo(-2.4, 8.4, 0, 9.4); hole.quadraticCurveTo(2.4, 8.4, 2.6, 5.5); hole.lineTo(2.6, 0); sw.holes.push(hole);
  const scr = mk(new THREE.ExtrudeGeometry(sw, { depth: 1.4, bevelEnabled: false }), sand, 10, 0, -18, COL); scr.rotation.y = -0.35; }
// neem trees
function tree(x, z, s = 1) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); QUTUB.add(g); mk(new THREE.CylinderGeometry(0.22, 0.32, 3, 8), std('#5a3d28'), 0, 1.5, 0, g);
  for (const [a, b, c, r] of [[0, 3.6, 0, 1.7], [1.1, 3.2, 0.4, 1.3], [-1, 3.3, -0.3, 1.4], [0.2, 4.4, -0.5, 1.2]]) mk(new THREE.IcosahedronGeometry(r, 1), std('#4f7a3a', 0.9), a, b, c, g); }
[[-8, -3, 1.1], [7, -6, 1.3], [-20, -14, 1.5], [16, -12, 1.4], [22, 4, 1.2], [-22, 6, 1.3]].forEach(q => tree(...q));
// rain (seek-safe streaks around the camera)
const RN = 1400, rainP = new Float32Array(RN * 6), rain0 = []; { let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < RN; i++) rain0.push([r() * 24 - 12, r() * 16, r() * 24 - 12]); }
const rainG = new THREE.BufferGeometry(); rainG.setAttribute('position', new THREE.BufferAttribute(rainP, 3));
const RAIN = new THREE.LineSegments(rainG, new THREE.LineBasicMaterial({ color: '#cfe0f2', transparent: true, opacity: 0.55 })); RAIN.frustumCulled = false; QUTUB.add(RAIN);
function rainAt(t, c) { for (let i = 0; i < RN; i++) { const [x, y, z] = rain0[i]; const yy = ((y - t * 14) % 16 + 16) % 16; const X = c.x + x, Z = c.z + z; rainP.set([X, yy, Z, X + 0.03, yy + 0.45, Z], i * 6); } rainG.attributes.position.needsUpdate = true; }

// ---------- CYCLE: a bicycle in the rain; the chain rusts ----------
const CYC = G(); CYC.position.set(60, 0, 0);
{ const fl = mk(new THREE.PlaneGeometry(40, 40), std('#6f6a64', 0.6, 0.1, { map: noiseTex('#6f6a64', '#3f3c38', 1800, 3) }), 0, 0, 0, CYC); fl.rotation.x = -Math.PI / 2;
  const wall = mk(new THREE.BoxGeometry(20, 6, 0.3), std('#a86a4a', 0.9, 0, { map: noiseTex('#a86a4a', '#6a3a24', 2000, 4) }), 0, 3, -2.2, CYC); }
const BIKE = new THREE.Group(); CYC.add(BIKE); const frameM = std('#2c6fb5', 0.4, 0.5), tyre = std('#1b1b1d', 0.8);
for (const x of [-0.55, 0.55]) { const w = mk(new THREE.TorusGeometry(0.34, 0.035, 10, 40), tyre, x, 0.37, 0, BIKE); for (let i = 0; i < 8; i++) { const s = mk(new THREE.CylinderGeometry(0.006, 0.006, 0.66, 4), std('#bbb', 0.3, 0.9), x, 0.37, 0, BIKE); s.rotation.z = i * Math.PI / 8; } }
const bar = (a, b) => { const d = b.clone().sub(a), m = mk(new THREE.CylinderGeometry(0.025, 0.025, d.length(), 8), frameM, 0, 0, 0, BIKE); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); };
{ const R0 = V(-0.55, 0.37, 0), F0 = V(0.55, 0.37, 0), C = V(-0.05, 0.37, 0), S = V(-0.2, 0.85, 0), Hd = V(0.42, 0.9, 0); bar(R0, C); bar(C, S); bar(S, R0); bar(C, Hd); bar(S, Hd); bar(Hd, F0); mk(new THREE.BoxGeometry(0.22, 0.05, 0.1), tyre, -0.2, 0.9, 0, BIKE); mk(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), frameM, 0.42, 0.95, 0, BIKE).rotation.x = Math.PI / 2; }
const chainM = std('#b8bcc2', 0.3, 0.9); const CHAIN = [];
for (let i = 0; i < 40; i++) { const k = i / 40, a = k * Math.PI * 2; let x, y; if (k < 0.5) { x = lerp(-0.05, -0.55, k * 2); y = 0.37 + (k < 0.25 ? 0.07 : 0.05); } else { x = lerp(-0.55, -0.05, (k - 0.5) * 2); y = 0.37 - 0.06; }
  CHAIN.push(mk(new THREE.BoxGeometry(0.03, 0.018, 0.02), chainM, x, y, 0.04, BIKE)); }
mk(new THREE.CylinderGeometry(0.1, 0.1, 0.02, 24), chainM, -0.05, 0.37, 0.04, BIKE).rotation.x = Math.PI / 2;

// ---------- MICRO: the pillar's skin under a magnifier ----------
const MIC = G(); MIC.position.set(0, 0, 140);
const metal = mk(new THREE.BoxGeometry(6, 3, 3), std('#8a7b6e', 0.5, 0.35, { map: noiseTex('#8a7b6e', '#4a3f36', 1400, 3) }), 0, -1.5, 0, MIC);
const FILM = mk(new THREE.BoxGeometry(6.02, 0.06, 3.02), std('#5fb3c9', 0.2, 0.2, { transparent: true, opacity: 0.75, emissive: new THREE.Color('#2a8aa8'), emissiveIntensity: 0.9 }), 0, 0.03, 0, MIC);
const PH = []; for (let i = 0; i < 26; i++) PH.push(mk(new THREE.SphereGeometry(0.07, 12, 8), std('#ff9a3a', 0.4, 0, { emissive: new THREE.Color('#ff7a1a'), emissiveIntensity: 1.2 }), Math.sin(i * 2.7) * 2.6, -0.3 - ((i * 7) % 11) * 0.24, 1.53, MIC));
const MICL = new THREE.PointLight('#fff1dc', 30, 14, 1.4); MICL.position.set(1.5, 2.5, 5); MIC.add(MICL);
const HAIR = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-3, 1.2, 1.2), V(-1, 1.5, 1.3), V(1, 1.1, 1.2), V(3, 1.4, 1.1)]), 40, 0.22, 10, false), std('#3a2414', 0.5)); MIC.add(HAIR);
const DROPS = []; for (let i = 0; i < 10; i++) DROPS.push(mk(new THREE.SphereGeometry(0.16, 16, 12), std('#bfe4ff', 0.05, 0, { transparent: true, opacity: 0.7 }), 0, 0, 0, MIC));
const MICSKY = mk(new THREE.BoxGeometry(30, 20, 0.2), std('#1f2a36', 1), 0, 4, -6, MIC);

// ---------- LAB ----------
const LAB = G(); LAB.position.set(0, 0, -140);
{ mk(new THREE.BoxGeometry(14, 0.1, 10), std('#8a8f96', 0.8, 0, { map: noiseTex('#8a8f96', '#5f646b', 1200, 3) }), 0, 0, 0, LAB); mk(new THREE.BoxGeometry(14, 5, 0.2), std('#9fb2c4', 0.95), 0, 2.5, -3, LAB);
  mk(new THREE.BoxGeometry(3, 1.6, 0.05), std('#ffe9c2', 0.4, 0, { emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 1.0 }), -3.2, 2.8, -2.88, LAB);
  const scr = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const g = c.getContext('2d'); g.fillStyle = '#0d1a26'; g.fillRect(0, 0, 512, 320); g.fillStyle = '#5b5048'; g.fillRect(40, 170, 432, 110); g.fillStyle = '#5fd0e8'; g.fillRect(40, 156, 432, 14);
    g.fillStyle = '#ffffff'; g.font = 'bold 34px Arial'; g.fillText('Fe + P  →  protective layer', 60, 90); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  LAB.userData.screen = mk(new THREE.PlaneGeometry(1.7, 1.06), new THREE.MeshBasicMaterial({ map: scr }), 0.6, 1.75, -2.85, LAB); }
const MICRO = new THREE.Group(); LAB.add(MICRO); MICRO.position.set(-0.55, 0.78, 0.1);
{ const k = std('#e8e8ea', 0.4, 0.3), d = std('#2a2a2e', 0.4, 0.6); mk(new THREE.BoxGeometry(0.3, 0.04, 0.22), d, 0, 0.02, 0, MICRO); mk(new THREE.BoxGeometry(0.05, 0.32, 0.05), k, -0.08, 0.18, 0, MICRO);
  const tube = mk(new THREE.CylinderGeometry(0.035, 0.03, 0.28, 12), d, -0.02, 0.33, 0, MICRO); tube.rotation.z = -0.5; mk(new THREE.BoxGeometry(0.16, 0.015, 0.14), k, 0.02, 0.14, 0, MICRO); }
const labReady = (async () => { await put(LAB, 'desk', 0, 0.1, 0, { k: 1.25 }); await put(LAB, 'computerScreen', 0.6, -0.15, 0, { y: 0.95 }); await put(LAB, 'laptop', 0.15, 0.25, -0.3, { y: 0.95 });
  await put(LAB, 'bookcaseOpen', -4.6, -2.4, 0, { k: 1.6 }); await put(LAB, 'books', -4.6, -2.3, 0, { y: 1.3 }); await put(LAB, 'pottedPlant', 3.6, -2.2, 0, { k: 1.6 }); await put(LAB, 'lampSquareTable', 1.4, -0.1, 0, { y: 0.95 }); await put(LAB, 'chairDesk', -0.4, 0.9, Math.PI, { k: 1.2 }); })();
await labReady;

// ---------- shots ----------
const P0 = V(0, 0, 0);
const castAt = (c, x, z, cp, tx = 0, tz = 0, b = 0.3) => { const a = yawTo(x, z, cp.x, cp.z); let d = yawTo(x, z, tx, tz) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); place(c, x, z, a + d * b); };
const SHOTS = [
  (u, d, t) => { QUTUB.visible = true; RAIN.visible = true; setLook('rain'); setSky('grey'); const k = eio(u / d);
    const cp = vl(V(3.6, 1.35, 5.4), V(4.8, 3.4, 8.2), k); castAt(hero, 1.15, 1.75, cp, 0, 0, 0.25); idle(hero, t); headTurn(hero, 0, -0.35); face(hero, 'wide');
    look(cp, vl(V(0.9, 1.6, 1.0), V(0.5, 3.6, 0.4), k), lerp(36, 40, k)); dof(cp.distanceTo(V(0.9, 1.5, 1.4)), 0.006);
    cardAt('1600 SAAL', 0.3, d * 0.55); if (u > d * 0.6) cardAt('ZANG? NAHI!', d * 0.6, d - 0.05, 330, 120, '#ff8a6b'); },
  (u, d, t) => { QUTUB.visible = true; RAIN.visible = false; setLook('warm'); setSky('warm'); const k = eio(u / d);
    const cp = vl(V(14, 3, 22), V(9, 2.2, 14), k); castAt(hero, 2.2, 2.4, cp, 0, 0, 0.35); idle(hero, t); pointAt(hero, V(-26, 30, -85)); face(hero, 'grin');
    look(cp, vl(V(-10, 16, -40), V(-4, 7, -14), k), 40); lab('QUTUB MINAR', V(-26, 66, -85), '#ffe36b', 72); lab('DILLI', V(0, 8.6, 0), '#ffffff', 64); },
  (u, d, t) => { QUTUB.visible = true; RAIN.visible = false; setLook('warm'); setSky('warm'); const G0 = V(-1.2, 0, 2.6), T0 = V(0.6, 0, 3.4);
    if (u < d * 0.62) { const k = u / (d * 0.62); const cp = V(2.4 - k * 0.4, 1.5, 7.6 - k * 0.6); castAt(tourist, T0.x, T0.z, cp, G0.x, G0.z, 0.4); idle(tourist, t); laughPose(tourist, t); face(tourist, 'laugh');
      castAt(guide, G0.x, G0.z, cp, T0.x, T0.z, 0.4); idle(guide, t); face(guide, 'calm'); look(cp, V(-0.3, 1.25, 3.0), 38); dof(cp.distanceTo(V(-0.3, 1.2, 3)), 0.008); }
    else { const k = (u - d * 0.62) / (d * 0.38); castAt(guide, G0.x, G0.z, V(-0.6, 0, 6), T0.x, T0.z, 0.2); idle(guide, t); face(guide, 'serious'); castAt(tourist, T0.x, T0.z, V(-0.6, 0, 6), G0.x, G0.z, 0.5); idle(tourist, t); face(tourist, 'flat');
      const hc = headC(guide); look(hc.clone().add(V(0.35, 0.02, 1.45 - 0.25 * k)), hc.clone().add(V(0, -0.05, 0)), 30); dof(1.4, 0.03); } },
  (u, d, t) => { QUTUB.visible = true; const k = u / d, tl = k > 0.45; RAIN.visible = tl && Math.floor(k * 10) % 2 === 0; setLook(RAIN.visible ? 'rain' : k > 0.8 ? 'dusk' : 'warm'); setSky(RAIN.visible ? 'grey' : 'warm');
    if (tl) { const a = (k - 0.45) * 12; SUN_SPIN(a); }
    const cp = tl ? V(7 * Math.cos(0.8 + k), 3.0, 7 * Math.sin(0.8 + k)) : V(3.4, 1.8, 6.2); castAt(hero, 0.9, 0.9, cp, 0, 0, 0.5); idle(hero, t); face(hero, tl ? 'flat' : 'wide'); if (!tl) headTurn(hero, 0, -0.3);
    look(cp, V(0, tl ? 3.2 : 2.6, 0), 40); lab('7 M', V(-0.9, 3.6, 0), '#ffe36b', 84); if (!tl) cardAt('6+ TONNE', d * 0.2, d * 0.45, 330, 140); else cardAt('SADIYAN...', d * 0.47, d - 0.05, 330, 120, '#ffffff'); },
  (u, d, t) => { if (u < d * 0.6) { CYC.visible = true; setLook('rain'); setSky('grey'); const k = sm(0.3, d * 0.55, u); const rust = new THREE.Color('#b8bcc2').lerp(new THREE.Color('#b4501e'), k); chainM.color.copy(rust); chainM.metalness = lerp(0.9, 0.2, k); chainM.roughness = lerp(0.3, 0.95, k);
      castAt(hero, 60.9, 0.8, V(60.2, 0, 2.6), 60, 0, 0.5); idle(hero, t); face(hero, k > 0.7 ? 'pale' : 'serious'); const cp = V(59.4 + u * 0.03, 0.95, 1.9 - u * 0.06); look(cp, V(59.85, 0.45, 0), 36); dof(1.9, 0.02);
      lab(k > 0.6 ? 'ZANG!' : 'EK BAARISH...', V(59.8, 0.72, 0.1), k > 0.6 ? '#ff8a5a' : '#ffffff', 70); rainAt(t, V(60, 0, 1)); }
    else { QUTUB.visible = true; RAIN.visible = true; setLook('rain'); setSky('grey'); const cp = V(1.6, 1.9, 3.4); castAt(hero, 1.0, 1.4, cp, 0, 0, 0.5); idle(hero, t); pointAt(hero, V(0, 3, 0), 'Left'); face(hero, 'smug'); look(cp, V(0, 2.6, 0), 38); dof(3.6, 0.01); lab('AB BHI WAISA HI', V(0, 4.6, 0), '#ffe36b', 64); } },
  (u, d, t) => { MIC.visible = true; setLook('under'); setSky('dark'); HAIR.visible = false; DROPS.forEach(x => x.visible = false); FILM.visible = false; const k = eio(u / d);
    PH.forEach((p, i) => { p.scale.setScalar(backOut(clamp((u - 0.5 - i * 0.04) / 0.3)) + 0.001); });
    const M = MIC.position; look(M.clone().add(V(lerp(0.3, 0.8, k), lerp(-0.6, -1.0, k), lerp(7.5, 5.2, k))), M.clone().add(V(0, -1.3, 1.5)), 40); cardAt('PHOSPHORUS', 0.6, d - 0.05, 330, 130, '#ffb35a'); lab('Fe + P', M.clone().add(V(-1.6, 0.4, 1.6)), '#ffffff', 72); },
  (u, d, t) => { MIC.visible = true; setLook('under'); setSky('dark'); FILM.visible = true; DROPS.forEach(x => x.visible = false); PH.forEach(p => p.scale.setScalar(1)); const g = sm(0.2, d * 0.45, u); FILM.scale.set(1, Math.max(0.02, g), 1); FILM.position.y = 0.03 * g;
    HAIR.visible = u > d * 0.5; const k = eio(u / d), M = MIC.position; look(M.clone().add(V(lerp(0.8, 0.4, k), lerp(0.9, 1.4, k), lerp(4.8, 6.4, k))), M.clone().add(V(0, -0.2, 1.2)), 40);
    lab('PATLI PARAT', M.clone().add(V(1.5, 0.35, 1.6)), '#7fe6ff', 70); if (HAIR.visible) lab('INSAAN KA BAAL', M.clone().add(V(-1.4, 2.0, 1.3)), '#ffffff', 60); },
  (u, d, t) => { if (u < d * 0.5) { QUTUB.visible = true; RAIN.visible = true; setLook('rain'); setSky('grey'); const cp = V(2.6, 1.55, 4.2 - u * 0.1); castAt(heroRain, 1.0, 1.6, cp, 0, 0, 0.2); idle(heroRain, t); face(heroRain, 'grin'); cheer(heroRain, t);
      look(cp, V(1.0, 1.25, 1.6), 36); dof(cp.distanceTo(V(1, 1.3, 1.6)), 0.012); lab('RAINCOAT', V(1.0, 2.25, 1.6), '#ffe36b', 70); }
    else { MIC.visible = true; setLook('under'); setSky('dark'); FILM.visible = true; FILM.scale.set(1, 1, 1); HAIR.visible = false; const v = u - d * 0.5;
      DROPS.forEach((x, i) => { x.visible = true; const ph = ((v * 0.9 + i * 0.13) % 1); const y = ph < 0.6 ? lerp(3, 0.18, ph / 0.6) : 0.18 + Math.sin((ph - 0.6) / 0.4 * Math.PI) * 0.6; x.position.set(-2.4 + i * 0.52, y, 1.2 + Math.sin(i) * 0.4); x.scale.set(1, ph > 0.58 && ph < 0.64 ? 0.6 : 1, 1); });
      const M = MIC.position; look(M.clone().add(V(0.4, 1.2, 6.2)), M.clone().add(V(0, 0.6, 0.6)), 40); lab('ANDAR NAHI!', M.clone().add(V(0, 2.6, 1.2)), '#7fe6ff', 80); } },
  (u, d, t) => { LAB.visible = true; setLook('warm'); setSky('warm'); const L0 = LAB.position; const k = eio(u / d);
    place(sci, L0.x - 0.45, L0.z - 0.75, 0.25); idle(sci, t); SR.rotWorld(sci.bone('Spine1'), LEFT(sci), u < d * 0.5 ? 0.3 : 0.0); face(sci, u < d * 0.5 ? 'serious' : 'grin');
    if (u >= d * 0.5) pointAt(sci, L0.clone().add(V(0.6, 1.75, -2.85)), 'Left');
    const cp = L0.clone().add(V(lerp(0.9, 0.4, k), 1.55, lerp(3.4, 2.7, k))); look(cp, L0.clone().add(V(-0.1, 1.2, -0.5)), 40); dof(cp.distanceTo(L0.clone().add(V(-0.45, 1.2, -0.75))), 0.01);
    cardAt('2002 · IIT KANPUR', 0.3, d * 0.55, 300, 100); if (u > d * 0.55) cardAt('1600 SAAL PEHLE!', d * 0.58, d - 0.05, 300, 110, '#ff8a6b'); },
  (u, d, t) => { QUTUB.visible = true; RAIN.visible = false; setLook('warm'); setSky('warm'); const k1 = eio(clamp(u / (d * 0.65))), k2 = eio(clamp((u - d * 0.65) / (d * 0.35)));
    const cp = vl(vl(V(0.4, 1.6, 9.4), V(0.3, 1.8, 8.2), k1), V(0.5, 6.4, 2.6), k2);
    const spots = [[-0.72, 2.45], [0.78, 2.35], [-1.35, 0.55], [1.4, 0.45]]; [hero, tourist, crowd[0], crowd[1]].forEach((c, i) => { const [x, z] = spots[i]; castAt(c, x, z, V(0.4, 0, 9.4), 0, 0, 0.15); idle(c, t + i); face(c, i === 0 ? 'wide' : i === 1 ? 'pale' : 'serious'); headTurn(c, 0, -0.25); });
    look(cp, vl(V(0, 1.9, 0.8), V(0, 6.8, 0), k2), lerp(40, 36, k2)); dof(cp.distanceTo(V(0, 1.6, 1.4)), 0.006); },
];
// time-lapse sun (shot 3)
const SUN_SPIN = a => { K.SUNDIR.set(Math.cos(a), 0.35 + 0.45 * Math.abs(Math.sin(a * 0.5)), Math.sin(a)).normalize(); };
const SUNDIR0 = K.SUNDIR.clone();
K.run({ shots: SHOTS, groups: [QUTUB, CYC, MIC, LAB],
  reset: () => { K.SUNDIR.copy(SUNDIR0); ALL.forEach(c => c.noFaceCheck = false); chainM.color.set('#b8bcc2'); },
  pre: t => { if (QUTUB.visible && RAIN.visible) rainAt(t, camera.position); } });
