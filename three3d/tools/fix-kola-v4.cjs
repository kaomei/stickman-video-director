// Kola v4 fixes after the user's review (2026-12-02): eyes hidden behind glasses, steam over the halwa face,
// a broken-looking Earth cutaway, an ugly ending background.
const fs = require('fs'), path = require('path'); const C = path.join(__dirname, '..', 'c3d');
let k = fs.readFileSync(path.join(C, 'kit.js'), 'utf8'), s = fs.readFileSync(path.join(C, 'kola.js'), 'utf8');
const R = (x, a, b) => { if (!x.includes(a)) throw new Error('MISS ' + a.slice(0, 80)); return x.split(a).join(b); };
const RL = (x, re, b) => { if (!re.test(x)) throw new Error('MISS ' + re); return x.replace(re, b); };

// 1) lid eyes: eyes sit at eye level (fully visible, also inside glasses), a flat lid line just above them
k = RL(k, /^const lidEyes = .*$/m, "const lidEyes = g => { for (const sd of [-1, 1]) { g.fillStyle = IK; g.beginPath(); g.ellipse(sd * EX, 4, 25, 30, 0, 0, 7); g.fill(); g.strokeStyle = IK; g.lineWidth = 14; g.beginPath(); g.moveTo(sd * EX - 40, -30); g.quadraticCurveTo(sd * EX, -36, sd * EX + 40, -28); g.stroke(); } };   // half-lidded but always visible (v4: the old high eyes vanished behind glasses)");

// 2) halwa: steam only behind/beside the pot, away from the face; the spoon arm reaches from the side, below the chin
s = R(s, "s.position.copy(POT.position).add(V(Math.sin(i * 2 + t) * 0.1 * a, 0.4 + a * 0.8, 0)); s.scale.setScalar(0.5 + a * 1.4); s.material.opacity = 0.3 * (1 - a);",
  "s.position.copy(POT.position).add(V(0.38 + Math.sin(i * 2 + t) * 0.08 * a, 0.35 + a * 0.5, -0.25)); s.scale.setScalar(0.35 + a * 0.8); s.material.opacity = 0.22 * (1 - a);");
s = R(s, "const handle = tip.clone().add(V(0.2, 0.55, 0)); arm(hero, 'Right', handle, dirW(hero, -1, -0.3, 0));",
  "const handle = tip.clone().add(V(0.34, 0.42, -0.1)); arm(hero, 'Left', handle, dirW(hero, 1, -0.5, 0));");
s = R(s, "SPOON.position.copy(tip).sub(P); SPOON.rotation.set(0, 0, -0.35);", "SPOON.position.copy(tip).sub(P); SPOON.rotation.set(0, 0, -0.65);");

// 3) Earth: a real cutaway (sphere shells with a quarter removed + painted half-disc cut faces), ocean + continents texture, clouds
const a = s.indexOf('// ---------- EARTH ----------'), b = s.indexOf('renderer.localClippingEnabled = true;');
if (a < 0 || b < 0) throw new Error('earth block');
s = s.slice(0, a) + `// ---------- EARTH: cutaway with a quarter removed ----------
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
` + s.slice(b);
// earth shot: camera in front of the missing quarter, labels on the cut face
s = RL(s, /look\(P\.clone\(\)\.add\(V\(lerp\(14, 18, k\), lerp\(10, 6, k\), lerp\(20, 16, k\)\)\), P\.clone\(\)\.add\(V\(0, 1\.0, 0\)\), 40\);/,
  "look(P.clone().add(V(lerp(13, 16, k), lerp(8, 5, k), lerp(13, 16, k))), P.clone().add(V(0, 0.6, 0)), 40);");
s = R(s, "lab('CENTER: 6,371 KM', P.clone().add(V(0, -0.5, 4.5)), '#ffffff', 56);", "lab('CENTER: 6,371 KM', P.clone().add(V(0.6, -1.6, 0.6)), '#ffffff', 56);");

// 4) ending: clean concrete pad, brighter rust cap, an abandoned grey building with dark windows + snowy pines instead of blotchy walls
s = R(s, "mk(new THREE.CylinderGeometry(2.6, 2.8, 0.3, 40), std('#9c9a94', 0.95, 0, { map: noiseTex('#9c9a94', '#5d5a55', 1500, 3) }), 0, 0.15, 0, RUIN);",
  "mk(new THREE.CylinderGeometry(2.6, 2.8, 0.3, 40), std('#8f8d88', 0.9, 0, { map: noiseTex('#8f8d88', '#7a7873', 500, 2) }), 0, 0.15, 0, RUIN);");
s = R(s, "const rust = std('#7a4628', 0.7, 0.55, { map: noiseTex('#7a4628', '#3d2214', 1600, 4) });", "const rust = std('#9a5a34', 0.65, 0.45, { map: noiseTex('#9a5a34', '#6a3a20', 700, 2) });");
s = RL(s, /  const wall = std\('#b7b1a6'[^\n]*\n  for \(const \[x, z, w, h, ry\] of[^\n]*\n/,
  `  const conc = std('#7f8790', 0.9, 0, { map: noiseTex('#7f8790', '#6c737b', 400, 2) }), win = std('#1c2229', 0.6);
  const bld = new THREE.Group(); bld.position.set(-3, 0, -12); RUIN.add(bld); mk(new THREE.BoxGeometry(16, 7, 6), conc, 0, 3.5, 0, bld); mk(new THREE.BoxGeometry(16.4, 0.4, 6.4), std('#c9d2dc', 0.9), 0, 7.2, 0, bld);
  for (let r2 = 0; r2 < 2; r2++) for (let c2 = 0; c2 < 6; c2++) mk(new THREE.BoxGeometry(1.4, 1.5, 0.1), win, -6 + c2 * 2.4, 2.2 + r2 * 2.7, 3.02, bld);
  for (const [x, z, h] of [[8, -6, 7], [11, -9, 8], [-12, -4, 6], [-14, -8, 8], [14, -2, 6]]) pine(80 + x, z, h);
`);
fs.writeFileSync(path.join(C, 'kit.js'), k); fs.writeFileSync(path.join(C, 'kola.js'), s); console.log('kola v4 fixes applied');
