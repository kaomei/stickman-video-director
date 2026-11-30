// Raazdan YouTube banner 2560x1440 — key content locked inside the all-devices safe strip (1546x423 centred).
import fs from 'fs';
import * as K from '../../.claude/skills/desi-stickman-shorts/lib/stickfx.mjs';
import { createRequire } from 'module';
const require = createRequire(new URL('../../skills/directing-stickman-videos/package.json', import.meta.url));
const { GlobalFonts } = require('@napi-rs/canvas');
GlobalFonts.registerFromPath('fonts/NotoNastaliqUrdu.ttf', 'Nastaliq');
K.setStage(2560, 1440, 1, 30);
const W = 2560, H = 1440, { glow, hash, hero, flamingo, ridge, fog } = K;
const SAFE = { x: (W - 1546) / 2, y: (H - 423) / 2, w: 1546, h: 423 };
const cv = K.createCanvas(W, H), c = cv.getContext('2d');
const INK = '#16110e';

// sky
let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070a1f'); g.addColorStop(.55, '#1c2150'); g.addColorStop(1, '#2a1838');
c.fillStyle = g; c.fillRect(0, 0, W, H);
for (let i = 0; i < 700; i++) { c.globalAlpha = .25 + hash(i) * .75; c.fillStyle = '#fff'; c.beginPath(); c.arc(hash(i + 1) * W, hash(i + 2) * H * .7, hash(i + 3) > .93 ? 2.6 : 1.2, 0, 7); c.fill(); }
c.globalAlpha = 1;
// moon (right, desktop zone)
glow(c, 2230, 560, 260, '220,230,255', .25); c.fillStyle = '#f4f1e2'; c.beginPath(); c.arc(2230, 560, 70, 0, 7); c.fill();
// far ridges
ridge(c, 930, 40, '#262a52', 1.3, 0, null); fog(c, 930, 90, '120,90,160', .25);

// LEFT: blue-fire volcano
c.fillStyle = '#2e2440'; c.beginPath(); c.moveTo(80, 960); c.lineTo(330, 640); c.lineTo(420, 640); c.lineTo(700, 960); c.closePath(); c.fill();
glow(c, 375, 640, 160, '60,150,255', .5);
for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(${80 + i * 15},${170 + i * 8},255,.8)`; c.beginPath(); const x = 335 + i * 10; c.moveTo(x - 10, 645); c.quadraticCurveTo(x, 600 - hash(i) * 50, x + 10, 645); c.fill(); }
c.strokeStyle = 'rgba(90,180,255,.7)'; c.lineWidth = 6; c.beginPath(); c.moveTo(375, 645); c.quadraticCurveTo(420, 760, 470, 900); c.stroke();
// LEFT: burning crater
glow(c, 640, 975, 260, '255,120,30', .45);
c.fillStyle = '#3a2418'; c.beginPath(); c.ellipse(640, 975, 190, 40, 0, 0, 7); c.fill();
g = c.createRadialGradient(640, 980, 0, 640, 975, 170); g.addColorStop(0, '#ffe08a'); g.addColorStop(.5, '#ff7a1a'); g.addColorStop(1, '#6a1a08');
c.fillStyle = g; c.beginPath(); c.ellipse(640, 975, 170, 32, 0, 0, 7); c.fill();
for (let i = 0; i < 16; i++) { const x = 500 + i * 18, h = 30 + hash(i) * 55; c.fillStyle = ['#c8281a', '#ff7a1a', '#ffd25a'][i % 3]; c.beginPath(); c.moveTo(x - 9, 980); c.quadraticCurveTo(x, 980 - h, x + 9, 980); c.fill(); }
// ground
g = c.createLinearGradient(0, 940, 0, H); g.addColorStop(0, '#3a2a3a'); g.addColorStop(1, '#140c16');
c.fillStyle = g; c.beginPath(); c.moveTo(0, H); c.lineTo(0, 960); for (let x = 0; x <= W; x += 20) c.lineTo(x, 945 + Math.sin(x * .004) * 12 + Math.sin(x * .011) * 6); c.lineTo(W, H); c.closePath(); c.fill();
// LEFT-CENTRE: red lake with stone flamingos
c.fillStyle = '#b8282f'; c.beginPath(); c.ellipse(260, 1040, 300, 55, 0, 0, 7); c.fill();
c.fillStyle = 'rgba(255,190,170,.35)'; for (let i = 0; i < 6; i++) c.fillRect(60 + i * 70, 1030 + (i % 2) * 18, 40, 3);
flamingo(c, 200, 1040, .8, 0, { stone: 1, oneLeg: true }); flamingo(c, 320, 1045, .7, 0, { stone: 1, face: -1, oneLeg: true });

// RIGHT: Mohenjo-daro style brick ruins + stupa
function bricks(x, y, w, h) { c.fillStyle = '#9c5a34'; c.fillRect(x, y, w, h); c.strokeStyle = 'rgba(40,15,5,.5)'; c.lineWidth = 2; for (let r = 0; r < h; r += 14) { c.beginPath(); c.moveTo(x, y + r); c.lineTo(x + w, y + r); c.stroke(); for (let k = (r / 14) % 2 * 14; k < w; k += 28) { c.beginPath(); c.moveTo(x + k, y + r); c.lineTo(x + k, y + r + 14); c.stroke(); } } c.strokeStyle = INK; c.lineWidth = 3; c.strokeRect(x, y, w, h); }
c.fillStyle = '#8a4e2e'; c.beginPath(); c.arc(2230, 880, 110, Math.PI, 0); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke();
bricks(2060, 880, 340, 70); bricks(2120, 830, 60, 50); bricks(1960, 900, 90, 50); bricks(2420, 905, 120, 45);
c.fillStyle = 'rgba(255,200,150,.12)'; c.fillRect(1960, 820, 600, 140);

// CENTRE: hero with lantern (inside safe strip)
const hx = SAFE.x + 380, feet = SAFE.y + SAFE.h - 22;
c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(hx, feet, 90, 16, 0, 0, 7); c.fill();
const r = hero(c, hx, feet, 1.55, { t: 1.3, face: 1, mood: 'happy', arms: { f: [2.55, .25], b: [.15, .35] }, light: 1, rim: '255,210,140', id: 'banner', wind: 60, blush: true });
// lantern at the raised hand
const [lx, ly] = [r.hand[0] + 6, r.hand[1] + 8];
glow(c, lx, ly + 40, 520, '255,200,110', .35); glow(c, lx, ly + 40, 160, '255,230,160', .6);
c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.moveTo(lx, ly); c.lineTo(lx, ly + 14); c.stroke();
c.fillStyle = '#b8862e'; c.beginPath(); c.roundRect(lx - 24, ly + 14, 48, 12, 4); c.fill(); c.stroke();
c.fillStyle = 'rgba(255,240,190,.95)'; c.beginPath(); c.roundRect(lx - 20, ly + 26, 40, 50, 8); c.fill(); c.stroke();
c.fillStyle = '#ff9a2a'; c.beginPath(); c.ellipse(lx, ly + 54, 7, 13, 0, 0, 7); c.fill();
c.fillStyle = '#b8862e'; c.beginPath(); c.roundRect(lx - 26, ly + 76, 52, 12, 4); c.fill(); c.stroke();

// LOGO: Urdu calligraphy + Latin + tagline (inside safe strip, right of hero)
const tx = SAFE.x + 1020;
c.textAlign = 'center'; c.direction = 'rtl'; c.font = '700 210px Nastaliq'; c.lineJoin = 'round';
c.shadowColor = 'rgba(255,190,60,.75)'; c.shadowBlur = 40; c.fillStyle = '#ffcf4a'; c.fillText('رازدان', tx, SAFE.y + 232); c.shadowBlur = 0;
c.lineWidth = 12; c.strokeStyle = '#2a1606'; c.strokeText('رازدان', tx, SAFE.y + 232);
g = c.createLinearGradient(0, SAFE.y + 40, 0, SAFE.y + 290); g.addColorStop(0, '#fff3b0'); g.addColorStop(.5, '#ffc93c'); g.addColorStop(1, '#d98a12');
c.fillStyle = g; c.fillText('رازدان', tx, SAFE.y + 232);
c.direction = 'ltr'; c.font = '900 54px "Segoe UI Black"'; c.lineWidth = 9; c.strokeText('R A A Z D A N', tx, SAFE.y + 352); c.fillStyle = '#fff6dc'; c.fillText('R A A Z D A N', tx, SAFE.y + 352);
c.font = 'italic 600 34px "Segoe UI"'; c.fillStyle = '#d9c9ff'; c.fillText('Duniya ke woh raaz jo koi nahi batata', tx, SAFE.y + 404);

K.paper(c);
fs.writeFileSync('raazdan_banner.png', cv.toBuffer('image/png'));
// guide preview with safe-area box (not for upload)
c.strokeStyle = '#00ff88'; c.lineWidth = 4; c.setLineDash([20, 14]); c.strokeRect(SAFE.x, SAFE.y, SAFE.w, SAFE.h);
fs.writeFileSync('banner_guide.jpg', cv.toBuffer('image/jpeg', 80));
console.log('ok');
