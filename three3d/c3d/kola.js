// Raazdan — Kola Superdeep Borehole (3D, v3 on kit.js). Sets + shots only; engine, faces, overlay and frame loop live in kit.js.
import * as K from './kit.js';
const { THREE, SR, post, U, scene, camera, renderer, sun, hemi, SUNDIR, setLook, face, og, out2, canvas, WW, HH, clamp, ease, eio, lerp, V, vl, sm, backOut,
  person, makeHero, ALL, UP, Lw, dirW, arm, leg, headC, place, yawTo, idle, hips, LEFT, headTurn, laughPose, pointAt, chin, cheer, handsUp, crouch,
  noiseTex, std, mk, G, sky, setSky, look, dof, shake, lab, bangAt, cardAt } = K;
// cast
const hero = makeHero();
const sci = person({ jacket: '#f7f7f4', jacket2: '#d9d9d4', style: 'tunic', details: ['buttons', 'collar', 'tie'], btn: '#9aa4ad', collarCol: '#e6e6e0', tieCol: '#2f63c9' });
const sci2 = person({ jacket: '#f2f4f6', jacket2: '#d0d6dc', style: 'tunic', details: ['buttons'], btn: '#7c8a96', hat: 'beret', hatCol: '#3b4a5c' });
const doubt = person({ jacket: '#8a5634', jacket2: '#5e3a22', style: 'tunic', details: ['buttons', 'belt'], btn: '#f1e3c4', beltCol: '#3a2416', pattern: ['plaid', '#a86a44'], hat: 'cap', hatCol: '#3a3f48', moust: true });
// ---------- SITE: Kola drilling station in the snow ----------
const SITE = G();
const snowMat = std('#b9c4d1', 0.92, 0, { map: noiseTex('#bcc7d4', '#94a3b5', 2500, 4) }); snowMat.map.repeat.set(30, 30);
{ const g = new THREE.PlaneGeometry(500, 500, 160, 160); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); const k = clamp((r - 14) / 30); p.setY(i, k * (Math.sin(x * 0.07) * 2.2 + Math.cos(z * 0.05 + 1) * 2.8 + Math.sin((x + z) * 0.13) * 0.8)); }
  g.computeVertexNormals(); const m = mk(g, snowMat, 0, 0, 0, SITE); m.castShadow = false; }
// hole + collar at the origin
mk(new THREE.CylinderGeometry(0.9, 1.0, 0.25, 40), std('#8d9399', 0.6, 0.4), 0, 0.12, 0, SITE);
mk(new THREE.CylinderGeometry(0.28, 0.28, 0.27, 24), std('#0b0807', 1), 0, 0.13, 0, SITE);
// tower: 4 tapered legs, braces, deck, crown; red/white steel
const TOWER = new THREE.Group(); SITE.add(TOWER);
{ const red = std('#c8402c', 0.55, 0.35), wht = std('#eeeae2', 0.55, 0.3), HT = 22;
  const legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const [sx, sz] of legs) { const a = V(sx * 3.2, 0, sz * 3.2), b = V(sx * 0.9, HT, sz * 0.9), d = b.clone().sub(a), L = d.length(); const m = mk(new THREE.BoxGeometry(0.28, L, 0.28), red, 0, 0, 0, TOWER); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, d.normalize()); }
  for (let i = 0; i < 9; i++) { const y = 1.2 + i * 2.4, w = lerp(3.2, 0.9, y / HT) * 2; for (const [rx, rz, ry] of [[0, 1, 0], [0, -1, 0], [1, 0, Math.PI / 2], [-1, 0, Math.PI / 2]]) { const m = mk(new THREE.BoxGeometry(w, 0.16, 0.16), i % 2 ? red : wht, rx * w / 2, y, rz * w / 2, TOWER); m.rotation.y = ry; } }
  mk(new THREE.BoxGeometry(8, 0.35, 8), std('#5c636b', 0.7, 0.4), 0, 2.4, 0, TOWER);
  mk(new THREE.BoxGeometry(2.6, 1.2, 2.6), red, 0, HT + 0.6, 0, TOWER);
  for (const [sx, sz] of legs) mk(new THREE.BoxGeometry(0.08, 2.4, 0.08), std('#3a3d42', 0.5, 0.6), sx * 3.8, 3.6, sz * 3.8, TOWER); // deck rails
}
const PIPE = mk(new THREE.CylinderGeometry(0.16, 0.16, 26, 16), std('#9aa1a8', 0.35, 0.8), 0, 13, 0, SITE);
const PIPEBAND = mk(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 6), std('#d7a12a', 0.4, 0.6), 0, 3.4, 0, SITE);
// buildings: control hut with lit windows + long hall
function hut(x, z, w, h, d, col, ry = 0) { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; SITE.add(g);
  mk(new THREE.BoxGeometry(w, h, d), std(col, 0.8), 0, h / 2, 0, g); mk(new THREE.BoxGeometry(w + 0.4, 0.35, d + 0.4), std('#f6f8fb', 0.9), 0, h + 0.17, 0, g);
  const win = std('#ffd58a', 0.4, 0, { emissive: new THREE.Color('#ffb84a'), emissiveIntensity: 1.6 });
  for (let i = 0; i < Math.floor(w / 2.2); i++) mk(new THREE.BoxGeometry(1.0, 0.8, 0.05), win, -w / 2 + 1.4 + i * 2.2, h * 0.6, d / 2 + 0.03, g); return g; }
hut(11, -4, 9, 4, 6, '#4f7fae', -0.3); hut(-14, -10, 16, 6, 8, '#a3a8ad', 0.2); hut(-6, 14, 6, 3.2, 5, '#c26b3e', 0.6);
// pipe rack (grows during the time-lapse)
const RACK = []; for (let i = 0; i < 18; i++) { const m = mk(new THREE.CylinderGeometry(0.16, 0.16, 7, 12), std('#8e969e', 0.35, 0.8), -9, 0.2 + Math.floor(i / 6) * 0.33, 2 + (i % 6) * 0.34 + (Math.floor(i / 6) % 2) * 0.17, SITE); m.rotation.z = Math.PI / 2; RACK.push(m); }
// pines with snow
function pine(x, z, h = 6) { const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(h / 6); SITE.add(g); mk(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 8), std('#4a3324'), 0, 0.7, 0, g);
  for (let i = 0; i < 4; i++) { mk(new THREE.ConeGeometry(1.9 - i * 0.38, 2.0, 10), std(i % 2 ? '#2c5a43' : '#27503c', 0.9), 0, 1.6 + i * 1.05, 0, g); mk(new THREE.ConeGeometry(0.95 - i * 0.2, 0.55, 10), std('#ffffff', 0.9), 0, 2.45 + i * 1.05, 0, g); } }
{ let s = 3; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { const a = r() * Math.PI * 2, d = 24 + r() * 90; pine(Math.cos(a) * d, Math.sin(a) * d, 5 + r() * 5); } }
// falling snow
const SNOWN = 900, snowP = new Float32Array(SNOWN * 3), snow0 = []; { let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < SNOWN; i++) snow0.push([r() * 60 - 30, r() * 30, r() * 60 - 30, r() * 6]); }
const snowG = new THREE.BufferGeometry(); snowG.setAttribute('position', new THREE.BufferAttribute(snowP, 3));
const SNOW = new THREE.Points(snowG, new THREE.PointsMaterial({ color: '#ffffff', size: 0.07, transparent: true, opacity: 0.9 })); SITE.add(SNOW);
function snowAt(t, c) { for (let i = 0; i < SNOWN; i++) { const [x, y, z, ph] = snow0[i]; snowP[i * 3] = c.x + x + Math.sin(t * 0.7 + ph) * 0.6; snowP[i * 3 + 1] = ((y - t * 1.2) % 30 + 30) % 30; snowP[i * 3 + 2] = c.z + z; } snowG.attributes.position.needsUpdate = true; }

// ---------- RUIN: today's welded cap among broken walls (x = 80) ----------
const RUIN = new THREE.Group(); RUIN.position.set(80, 0, 0); SITE.add(RUIN);
{ mk(new THREE.CylinderGeometry(2.6, 2.8, 0.3, 40), std('#8f8d88', 0.9, 0, { map: noiseTex('#8f8d88', '#7a7873', 500, 2) }), 0, 0.15, 0, RUIN);
  const rust = std('#9a5a34', 0.65, 0.45, { map: noiseTex('#9a5a34', '#6a3a20', 700, 2) });
  mk(new THREE.CylinderGeometry(0.55, 0.6, 0.5, 32), rust, 0, 0.55, 0, RUIN); mk(new THREE.CylinderGeometry(0.75, 0.75, 0.12, 32), rust, 0, 0.82, 0, RUIN);
  for (let i = 0; i < 8; i++) mk(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8), std('#3a2a20', 0.6, 0.7), Math.cos(i * 0.785) * 0.62, 0.92, Math.sin(i * 0.785) * 0.62, RUIN);
  const conc = std('#7f8790', 0.9, 0, { map: noiseTex('#7f8790', '#6c737b', 400, 2) }), win = std('#1c2229', 0.6);
  const bld = new THREE.Group(); bld.position.set(-3, 0, -12); RUIN.add(bld); mk(new THREE.BoxGeometry(16, 7, 6), conc, 0, 3.5, 0, bld); mk(new THREE.BoxGeometry(16.4, 0.4, 6.4), std('#c9d2dc', 0.9), 0, 7.2, 0, bld);
  for (let r2 = 0; r2 < 2; r2++) for (let c2 = 0; c2 < 6; c2++) mk(new THREE.BoxGeometry(1.4, 1.5, 0.1), win, -6 + c2 * 2.4, 2.2 + r2 * 2.7, 3.02, bld);
  for (const [x, z, h] of [[8, -6, 7], [11, -9, 8], [-12, -4, 6], [-14, -8, 8], [14, -2, 6]]) pine(80 + x, z, h);
  for (let i = 0; i < 26; i++) { const m = mk(new THREE.DodecahedronGeometry(0.2 + (i % 5) * 0.08), std('#8a857c', 1), Math.sin(i * 7.1) * 5, 0.1, Math.cos(i * 3.3) * 4 - 1, RUIN); m.rotation.set(i, i * 2, 0); } }

// ---------- XSEC: cross-section of the crust, 1 unit = 1 km ----------
const XSEC = G();
const LAYERS = ['#8d6c4c', '#7f5e44', '#946b48', '#6f5240', '#80553a', '#764632', '#7d3f2a', '#874026', '#923d20', '#9c3a1a', '#a83a16', '#b63c12', '#c44a12'];
const layerMats = LAYERS.map((c, i) => std(c, 0.95, 0, { map: noiseTex(c, '#2a1810', 1400, 3 + (i % 3)), emissive: new THREE.Color('#ff3a00'), emissiveIntensity: 0 }));
LAYERS.forEach((c, i) => { const m = mk(new THREE.BoxGeometry(60, 1, 6), layerMats[i], 0, -i - 0.5, 0, XSEC); m.castShadow = false; });
mk(new THREE.BoxGeometry(60, 0.25, 6), snowMat, 0, 0.12, 0, XSEC);
const XHOLE = mk(new THREE.BoxGeometry(0.22, 1, 6.05), new THREE.MeshBasicMaterial({ color: '#070404' }), 0, 0, 0, XSEC);
const XRIG = new THREE.Group(); XSEC.add(XRIG); mk(new THREE.ConeGeometry(0.5, 1.6, 4), std('#c8402c', 0.6, 0.3), 0, 0.9, 0, XRIG);
const EVER = new THREE.Group(); XSEC.add(EVER); EVER.position.set(-9, 0, 0);
{ const rock = std('#7d8592', 0.9, 0, { map: noiseTex('#7d8592', '#3f4550', 1500, 4) }); mk(new THREE.ConeGeometry(5, 8.85, 9), rock, 0, 4.42, 0, EVER); mk(new THREE.ConeGeometry(2.1, 3.6, 9), std('#ffffff', 0.8), 0, 7.07, 0, EVER); }
const FOSS = new THREE.Group(); XSEC.add(FOSS);
for (let i = 0; i < 16; i++) { const g = i % 3 === 0 ? new THREE.TorusGeometry(0.11, 0.045, 8, 18, 5.2) : i % 3 === 1 ? new THREE.ConeGeometry(0.07, 0.26, 7) : new THREE.IcosahedronGeometry(0.09, 0);
  const m = mk(g, std('#fff0c2', 0.4, 0, { emissive: new THREE.Color('#ffc65a'), emissiveIntensity: 1.4 }), Math.sin(i * 2.3) * 1.6, -6 + Math.cos(i * 1.7) * 0.45, 3.1, FOSS); m.userData.ph = i; }
const HEAT = new THREE.PointLight('#ff5a1e', 0, 14, 1.5); XSEC.add(HEAT);
const THERMO = new THREE.Group(); XSEC.add(THERMO);
{ mk(new THREE.CylinderGeometry(0.18, 0.18, 3.6, 16), std('#ffffff', 0.15, 0, { transparent: true, opacity: 0.55 }), 0, 1.8, 0, THERMO); mk(new THREE.SphereGeometry(0.36, 20, 14), std('#e0392f', 0.3, 0, { emissive: new THREE.Color('#e0392f'), emissiveIntensity: 0.8 }), 0, 0, 0, THERMO);
  const f = mk(new THREE.CylinderGeometry(0.1, 0.1, 1, 12), std('#e0392f', 0.3, 0, { emissive: new THREE.Color('#e0392f'), emissiveIntensity: 0.8 }), 0, 0.5, 0, THERMO); f.name = 'fill'; }

// ---------- KITCHEN: halwa analogy ----------
const KIT = G(); KIT.position.set(0, 0, 200);
{ const wood = std('#9a6a3e', 0.7, 0, { map: noiseTex('#9a6a3e', '#5e3b1e', 900, 2) }); mk(new THREE.BoxGeometry(4, 0.12, 2.4), wood, 0, 1.0, 0, KIT);
  for (const [x, z] of [[-1.8, -1], [1.8, -1], [-1.8, 1], [1.8, 1]]) mk(new THREE.BoxGeometry(0.12, 1.0, 0.12), wood, x, 0.5, z, KIT);
  mk(new THREE.BoxGeometry(14, 0.1, 10), std('#c9a27a', 0.8, 0, { map: noiseTex('#c9a27a', '#8a6a48', 1200, 3) }), 0, 0, 0, KIT);
  mk(new THREE.BoxGeometry(14, 6, 0.2), std('#b89f84', 0.95), 0, 3, -3, KIT);
  const kw = std('#ffe2a8', 0.3, 0, { emissive: new THREE.Color('#ffcf80'), emissiveIntensity: 1.2 }); mk(new THREE.BoxGeometry(2, 1.6, 0.05), kw, -2.6, 3.2, -2.88, KIT); }
const POT = new THREE.Group(); KIT.add(POT); POT.position.set(0.3, 1.06, 0.1);
{ const steel = std('#b9bec4', 0.25, 0.9); const pts = []; for (let i = 0; i <= 10; i++) { const y = i / 10 * 0.42; pts.push(new THREE.Vector2(0.38 + 0.06 * Math.sin(i / 10 * Math.PI * 0.5), y)); } pts.unshift(new THREE.Vector2(0, 0));
  const pot = mk(new THREE.LatheGeometry(pts, 40), new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.25, metalness: 0.9, side: THREE.DoubleSide }), 0, 0, 0, POT); }
const HALWA = mk(new THREE.CylinderGeometry(0.42, 0.4, 0.06, 40), std('#e2902e', 0.55, 0, { map: noiseTex('#e2902e', '#a85a14', 600, 2), emissive: new THREE.Color('#5a2a00'), emissiveIntensity: 0.15 }), 0, 0.33, 0, POT);
const DENT = mk(new THREE.CylinderGeometry(0.07, 0.05, 0.02, 24), std('#7a3e0c', 0.6), 0.02, 0.365, 0, POT);
const SPOON = new THREE.Group(); KIT.add(SPOON); { const s = std('#d6d9dd', 0.2, 1); const h = mk(new THREE.CylinderGeometry(0.018, 0.022, 0.6, 10), s, 0, 0.3, 0, SPOON); mk(new THREE.SphereGeometry(0.06, 16, 10), s, 0, 0, 0, SPOON).scale.set(1, 0.4, 1.4); }
const STEAM = []; for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, depthWrite: false })); KIT.add(m); STEAM.push(m); }

// ---------- EARTH: cutaway with a quarter removed ----------
const EARTH = G(); EARTH.position.set(0, 0, -600);
const ESPH = new THREE.Group(); EARTH.add(ESPH);
const earthTex = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'); g.fillStyle = '#2f6fb8'; g.fillRect(0, 0, 1024, 512);
  let sd = 21; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const blob = (x, y, rx, ry, col) => { g.fillStyle = col; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * rx * 1.4, y + (r() - 0.5) * ry * 1.2, rx * (0.3 + r() * 0.5), ry * (0.3 + r() * 0.5), r() * 3, 0, 7); g.fill(); } };
  for (const [x, y, rx, ry] of [[200, 170, 110, 80], [250, 330, 60, 90], [520, 160, 140, 70], [560, 300, 70, 90], [690, 180, 150, 80], [820, 340, 70, 40], [300, 470, 300, 30]]) { blob(x, y, rx, ry, '#4f9a4a'); blob(x + 10, y + 5, rx * 0.5, ry * 0.5, '#9a8a55'); }
  g.fillStyle = '#eef4fa'; g.fillRect(0, 0, 1024, 26); g.fillRect(0, 490, 1024, 22);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const PHI0 = 0, PHIL = Math.PI * 1.5;   // the missing quarter faces the camera side (+x, +z)
const LAYERS_E = [[6.4, '#ffffff', earthTex], [6.1, '#8a5a3a'], [5.2, '#e0572a'], [3.5, '#f28a1e'], [1.25, '#ffd84a']];
LAYERS_E.forEach(([r, col, map], i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 72, 48, PHI0 + Math.PI, PHIL), std(col, 0.75, 0, { map: map || null, side: THREE.DoubleSide, emissive: new THREE.Color(i > 1 ? col : '#000000'), emissiveIntensity: i > 1 ? 0.35 : 0 })); m.castShadow = m.receiveShadow = true; ESPH.add(m); });
// cut faces: two half-discs per layer, each on one edge plane of the missing quarter, painted from outside in
for (const ph of [PHI0 + Math.PI, PHI0 + Math.PI + PHIL]) { const face = new THREE.Group(); face.rotation.y = ph + Math.PI; ESPH.add(face);
  LAYERS_E.slice(1).concat([[6.4, '#7a5236']]).sort((p, q) => q[0] - p[0]).forEach(([r, col], i) => { const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 64, -Math.PI / 2, Math.PI), std(col, 0.8, 0, { side: THREE.DoubleSide, emissive: new THREE.Color(col), emissiveIntensity: 0.3, polygonOffset: true, polygonOffsetFactor: -i, polygonOffsetUnits: -i * 4 })); face.add(disc); }); }
const CLOUDS = new THREE.Mesh(new THREE.SphereGeometry(6.55, 64, 40, PHI0 + Math.PI, PHIL), new THREE.MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.0, side: THREE.DoubleSide })); ESPH.add(CLOUDS);
const EPIN = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.7, 12), std('#e0392f', 0.4, 0, { emissive: new THREE.Color('#e0392f'), emissiveIntensity: 0.6 })); EPIN.rotation.x = Math.PI; EPIN.position.set(0, 6.75, 0); ESPH.add(EPIN);
{ const n = 1500, p = new Float32Array(n * 3); let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const a2 = r() * 6.28, b2 = Math.acos(2 * r() - 1), d = 300; p[i * 3] = d * Math.sin(b2) * Math.cos(a2); p[i * 3 + 1] = d * Math.cos(b2); p[i * 3 + 2] = d * Math.sin(b2) * Math.sin(a2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); EARTH.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#ffffff', size: 1.2, sizeAttenuation: true, fog: false }))); }
const ELIGHT = new THREE.DirectionalLight('#ffffff', 2.2); ELIGHT.position.set(10, 8, 14); EARTH.add(ELIGHT); ELIGHT.target = ESPH;
renderer.localClippingEnabled = true;

// ---------- shots (one function per paragraph; u = local time, d = paragraph length) ----------
const HERO_AT = V(2.2, 0, 5.2), SCI_AT = V(0.6, 0, 5.8), SCI2_AT = V(-1.4, 0, 5.4);
const tc = (P, cp, b = 0.25) => { const a = yawTo(P.x, P.z, cp.x, cp.z); let d = yawTo(P.x, P.z, 0, 0) - a; d = Math.atan2(Math.sin(d), Math.cos(d)); return a + d * b; };
function siteCast(t, moods = {}, cp = V(4, 0, 14)) { place(hero, HERO_AT.x, HERO_AT.z, tc(HERO_AT, cp)); idle(hero, t); face(hero, moods.hero || 'calm');
  place(sci, SCI_AT.x, SCI_AT.z, tc(SCI_AT, cp)); idle(sci, t); face(sci, moods.sci || 'calm');
  place(sci2, SCI2_AT.x, SCI2_AT.z, tc(SCI2_AT, cp)); idle(sci2, t); face(sci2, moods.sci2 || 'calm'); }
const pipeSpin = t => { PIPE.rotation.y = t * 5; PIPEBAND.rotation.y = t * 5; PIPEBAND.position.y = 3.4 - ((t * 0.6) % 2.6); };
const SHOTS = [
  (u, d, t) => { SITE.visible = true; setLook('day'); setSky('day'); siteCast(t, { hero: u > d * 0.55 ? 'wide' : 'calm', sci: 'serious' }, u > d * 0.55 ? V(1, 0, 2) : V(4, 0, 12)); pipeSpin(t);
    if (u < d * 0.55) { const k = eio(u / (d * 0.55)); look(vl(V(22, 18, 30), V(3.5, 2.2, 10.5), k), vl(V(0, 6, 0), V(1.2, 1.3, 5.4), k), lerp(32, 38, k)); dof(camera.position.distanceTo(V(1.5, 1.4, 5.5)), 0.004); }
    else { const k = (u - d * 0.55) / (d * 0.45); look(V(0.9 + k * 0.3, 0.55, 2.2 - k * 0.4), V(0, 0.9, 0), 34); dof(2.2, 0.02); }
    cardAt('1970', 0.4, d * 0.5); cardAt('20 SAAL', d * 0.6, d - 0.1, 330, 150); },
  (u, d, t) => { SITE.visible = true; setLook('cold'); setSky('grey'); siteCast(t, { hero: 'listen' }, V(-30, 0, 44)); pipeSpin(t);
    if (u < d * 0.45) { const k = eio(u / (d * 0.45)); look(vl(V(-40, 30, 60), V(-30, 22, 44), k), V(0, 6, 0), 40); }
    else { const k = (u - d * 0.45) / (d * 0.55); headTurn(hero, 0, 0.45); chin(hero); face(hero, 'serious'); const hc = headC(hero); look(hc.clone().add(V(-1.2 - 0.3 * k, 0.15, 2.1 - 0.4 * k)), hc.clone().add(V(0, -0.25, 0)), 34); dof(2.2, 0.02); bangAt(hc.clone().add(V(0.15, 0.55, 0)), '?'); }
    if (u < d * 0.45) lab('KOLA, RUSSIA', V(0, 26, 0), '#ffe36b', 72); },
  (u, d, t) => { SITE.visible = true; setLook('day'); setSky('day'); pipeSpin(t); const D0 = V(2.3, 0, 6.9);
    place(sci, SCI_AT.x, SCI_AT.z, (() => { const a = yawTo(SCI_AT.x, SCI_AT.z, 6, 13.5); let d2 = yawTo(SCI_AT.x, SCI_AT.z, D0.x, D0.z) - a; d2 = Math.atan2(Math.sin(d2), Math.cos(d2)); return a + d2 * 0.45; })()); idle(sci, t); place(doubt, D0.x, D0.z, (() => { const a = yawTo(D0.x, D0.z, 6, 13.5); let d2 = yawTo(D0.x, D0.z, SCI_AT.x, SCI_AT.z) - a; d2 = Math.atan2(Math.sin(d2), Math.cos(d2)); return a + d2 * 0.4; })()); place(hero, HERO_AT.x - 4, HERO_AT.z - 3, 0.6); idle(hero, t); face(hero, 'calm');
    if (u < d * 0.6) { idle(doubt, t); laughPose(doubt, t); face(doubt, 'laugh'); face(sci, 'listen'); const k = u / (d * 0.6); const m = vl(SCI_AT, D0, 0.5); look(m.clone().add(V(2.2 - k * 0.3, 1.5, 6.2 - k * 0.6)), m.clone().add(V(0, 1.0, 0)), 38); dof(6.2, 0.008); }
    else { idle(doubt, t); face(doubt, 'flat'); face(sci, 'serious'); const hc = headC(sci), k = (u - d * 0.6) / (d * 0.4); look(hc.clone().add(dirW(sci, 0, 0, 1).multiplyScalar(1.4 - 0.25 * k)).add(V(0.25, 0.05, 0)), hc.clone().add(V(0, -0.05, 0)), 30); dof(1.3, 0.03); } },
  (u, d, t) => { SITE.visible = true; const k = u / d, tt = t * 6; setLook(k > 0.5 ? 'cold' : 'day'); setSky(Math.floor(k * 6) % 2 ? 'grey' : 'day'); const oc = V(9 * Math.cos(1.0 + k * 0.6) + 3, 0, 9 * Math.sin(1.0 + k * 0.6) + 3); siteCast(tt, { hero: 'flat', sci: 'listen', sci2: 'flat' }, oc); pipeSpin(tt);
    RACK.forEach((r, i) => r.visible = i < 3 + Math.floor(k * 16)); sun.intensity *= 0.6 + 0.4 * Math.sin(k * 25);
    look(V(9 * Math.cos(1.0 + k * 0.6) + 3, 3.2, 9 * Math.sin(1.0 + k * 0.6) + 3), V(2, 1.4, 3.5), 40);
    cardAt(String(1971 + Math.min(18, Math.floor(k * 19))), 0.2, d - 0.1, 330, 170); },
  (u, d, t) => { XSEC.visible = true; setLook('under'); setSky('dark'); const k = sm(0.4, d * 0.85, u), dep = k * 12.262;
    XHOLE.scale.y = Math.max(0.01, dep); XHOLE.position.y = -dep / 2; EVER.visible = true; FOSS.visible = false; THERMO.visible = false; HEAT.intensity = 0;
    const y = lerp(2.5, -dep + 4, sm(d * 0.25, d, u)); look(V(-3, y + 1.5, lerp(34, 28, k)), V(-2.5, y, 0), 40);
    lab(Math.round(k * 12262).toLocaleString('en') + ' M', V(2.6, -dep, 3), '#ffe36b', 70); lab('EVEREST 8,849 M', V(-9, 9.6, 3), '#ffffff', 52);
    if (u > d * 0.7) cardAt('EVEREST SE GEHRA!', d * 0.7, d - 0.05, 300, 104, '#ff8a6b'); },
  (u, d, t) => { if (u < d * 0.62) { XSEC.visible = true; setLook('under'); setSky('dark'); XHOLE.scale.y = 12.262; XHOLE.position.y = -6.131; EVER.visible = false; FOSS.visible = true; THERMO.visible = false; HEAT.position.set(-0.5, -6, 4); HEAT.intensity = 25;
      FOSS.children.forEach(f => { f.rotation.set(t + f.userData.ph, t * 0.7, 0); f.scale.setScalar(backOut(clamp((u - 0.4 - f.userData.ph * 0.06) / 0.35)) + 0.001); });
      const k = eio(u / (d * 0.62)); look(V(lerp(-1, -0.4, k), lerp(-4.5, -5.9, k), lerp(12, 6.2, k)), V(-0.3, -6, 2.5), 36); lab('6 KM NEECHE', V(1.8, -4.9, 3), '#ffe36b', 62); }
    else { SITE.visible = true; setLook('day'); setSky('day'); siteCast(t, { hero: 'wide' }, V(2.4, 0, 9)); handsUp(hero, t); const hc = headC(hero), k = (u - d * 0.62) / (d * 0.38); look(hc.clone().add(dirW(hero, 0, 0, 1).multiplyScalar(1.9 - 0.5 * k)).add(V(0, -0.1, 0)), hc.clone().add(V(0, -0.3, 0)), 34); dof(1.6, 0.03); bangAt(hc.clone().add(V(0.25, 0.5, 0)), '!'); } },
  (u, d, t) => { XSEC.visible = true; setLook('hot'); setSky('hot'); EVER.visible = false; FOSS.visible = false; THERMO.visible = true; const k = sm(0.3, d * 0.6, u), close = sm(d * 0.55, d, u);
    layerMats.forEach((m, i) => m.emissiveIntensity = k * Math.max(0, (i - 4) / 8) * (0.55 + 0.15 * Math.sin(t * 5 + i)));
    XHOLE.scale.set(1 - 0.85 * close, 12.262, 1); XHOLE.position.y = -6.131; HEAT.position.set(0, -11.5, 3.5); HEAT.intensity = 30 + k * 90;
    THERMO.position.set(1.6, -12.2, 3.3); const f = THERMO.getObjectByName('fill'); f.scale.y = lerp(0.4, 3.4, k); f.position.y = f.scale.y / 2;
    const s = shake(t, 0.04 * k); look(V(0.4, -9.8, 9).add(s), V(0.4, -10.4, 0), 38); lab(Math.round(lerp(20, 180, k)) + '°C', V(-1.7, -8.6, 3.3), '#ff9a6b', 92); },
  (u, d, t) => { KIT.visible = true; setLook('warm'); setSky('warm'); const P = KIT.position; place(hero, P.x + 0.2, P.z - 1.05, 0); hero.root.scale.setScalar(1.0); idle(hero, t); face(hero, u > d * 0.65 ? 'wide' : 'serious');
    const dip = u < d * 0.25 ? eio(u / (d * 0.25)) : u < d * 0.5 ? 1 : 1 - eio((u - d * 0.5) / (d * 0.2)); const tip = POT.position.clone().add(P).add(V(0.02, 0.36 + (1 - dip) * 0.45 - dip * 0.05, 0));
    SPOON.position.copy(tip).sub(P); SPOON.rotation.set(0, 0, -0.65); const handle = tip.clone().add(V(0.34, 0.42, -0.1)); arm(hero, 'Left', handle, dirW(hero, 1, -0.5, 0));
    const fill = u < d * 0.5 ? 0 : clamp((u - d * 0.62) / (d * 0.3)); DENT.visible = u > d * 0.62; DENT.scale.setScalar(Math.max(0.01, 1 - fill)); DENT.material.opacity = 1;
    STEAM.forEach((s, i) => { const a = ((t * 0.5 + i / 6) % 1); s.position.copy(POT.position).add(V(0.38 + Math.sin(i * 2 + t) * 0.08 * a, 0.35 + a * 0.5, -0.25)); s.scale.setScalar(0.35 + a * 0.8); s.material.opacity = 0.22 * (1 - a); });
    const k = u / d; look(P.clone().add(V(0.5 - 0.2 * k, 2.7 - 0.15 * k, 3.2 - 0.7 * k)), P.clone().add(V(0.2, 1.45, -0.4)), 38); dof(camera.position.distanceTo(POT.position.clone().add(P)), 0.02);
    if (u > d * 0.66) lab('PHIR BHAR GAYA!', POT.position.clone().add(P).add(V(0, 0.75, 0)), '#ffe36b', 64); },
  (u, d, t) => { EARTH.visible = true; setLook('space'); setSky('space'); ESPH.rotation.y = 0; const k = eio(u / d), P = EARTH.position;
    look(P.clone().add(V(lerp(5, 8.5, k), lerp(11, 7, k), lerp(25, 24, k))), P.clone().add(V(0.6, 0.4, 0)), 40); sun.intensity = 3.2;
    lab('12 KM', ESPH.localToWorld(V(0, 7.6, 0)), '#ff6b5a', 64); lab('CENTER: 6,371 KM', P.clone().add(V(0.6, -1.6, 0.6)), '#ffffff', 56);
    cardAt('SIRF 1/500', d * 0.45, d - 0.05, 330, 150); },
  (u, d, t) => { SITE.visible = true; setLook('cold'); setSky('grey'); TOWER.visible = false; PIPE.visible = false; PIPEBAND.visible = false; RACK.forEach(r => r.visible = false);
    const C0 = RUIN.position; place(hero, C0.x - 1.3, C0.z - 1.0, yawTo(-1.3, -1.0, 2.5, 3.5)); idle(hero, t); const ck = sm(d * 0.2, d * 0.5, u); crouch(hero, 0.18 * ck); face(hero, u > d * 0.55 ? 'wide' : 'serious');
    const k = eio(u / d); look(C0.clone().add(V(lerp(3.4, 1.5, k), lerp(2.4, 1.6, k), lerp(4.8, 2.1, k))), C0.clone().add(V(-0.45, lerp(0.9, 0.95, k), -0.3)), lerp(38, 34, k)); dof(camera.position.distanceTo(C0.clone().add(V(-0.8, 1.0, -0.6))), 0.015);
    if (u < d * 0.5) lab('AAJ', C0.clone().add(V(0, 2.2, 0)), '#ffe36b', 80); },
];

const GROUPS = [SITE, XSEC, KIT, EARTH];
K.run({ shots: SHOTS, groups: GROUPS, reset: () => { TOWER.visible = PIPE.visible = PIPEBAND.visible = true; RACK.forEach(r => r.visible = true); EVER.visible = true; layerMats.forEach(m => m.emissiveIntensity = 0); XHOLE.scale.set(1, 1, 1); },
  pre: t => { if (SITE.visible) snowAt(t, camera.position); } });
