// Official B5 Avatar Slapstick Explainer Rendering & Word-Flash Caption Kit
// Portable implementation of assets/b5/example/renderer.cjs word-flash captions,
// 16kHz RMS 3-state mouth sync (0.0px head drift), real paper.png backdrop (zero box/watermark),
// and black stickman presenter spine + red-mitten gesturing arms.
import acting from './b-acting.cjs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { clamp, lerp } from './b-code-motion-kit.mjs';

const INK = '#1E1C1A';
const PAPER_BG = '#EBE7E1';
const MUTED_WORD = '#B5AFA7';
const HIGHLIGHT_RED = '#D7372C';

const easeOutCubic = u => 1 - (1 - clamp(u)) ** 3;

function mixHex(c1, c2, u) {
  const p = (h, i) => parseInt(h.slice(i, i + 2), 16);
  const t = clamp(u);
  return `rgb(${Math.round(lerp(p(c1, 1), p(c2, 1), t))},${Math.round(lerp(p(c1, 3), p(c2, 3), t))},${Math.round(lerp(p(c1, 5), p(c2, 5), t))})`;
}

// Supply the actual leading silence in the mix if the voice stem starts at zero.
export function computeSpeechLevels(audioPath, duration, fps = 30, leadSeconds = 0) {
  if (![duration,fps,leadSeconds].every(Number.isFinite) || duration<=0 || fps<=0 || leadSeconds<0)
    throw Error('Invalid B5 voice timing');
  const raw = execFileSync('ffmpeg', [
    '-v', 'error', '-i', audioPath, '-f', 's16le', '-ac', '1', '-ar', '16000', 'pipe:1',
  ]);
  const totalFrames = Math.ceil(duration * fps);
  const offset = Math.round(16000 * leadSeconds);
  const levels = new Float32Array(totalFrames);
  for (let f = 0; f < totalFrames; f++) {
    let sum = 0;
    let count = 0;
    const start = Math.round(f * 16000 / fps) - offset;
    const end = Math.round((f + 1) * 16000 / fps) - offset;
    for (let i = Math.max(0,start); i < end && i * 2 + 1 < raw.length; i++) {
      const v = raw.readInt16LE(i * 2) / 32768;
      sum += v * v;
      count++;
    }
    levels[f] = count ? Math.min(1, Math.sqrt(sum / count) * 4.5) : 0;
  }
  return levels;
}

// Builds clean skin-matched mid & open mouth head variants from one closed-mouth Mei head sprite (0.0px drift).
export function buildB5MouthVariants(presClosed) {
  const w = presClosed.width;
  const h = presClosed.height;
  const make = (mode) => {
    const c = createCanvas(w, h);
    const ctx = c.getContext('2d');
    ctx.drawImage(presClosed, 0, 0);
    const px = ctx.getImageData(Math.round(w * 0.505), Math.round(h * 0.705), 1, 1).data;
    const skinColor = px[3] > 200 ? `rgb(${px[0]}, ${px[1]}, ${px[2]})` : '#F7DAC5';
    const mx = w * 0.505;
    const my = h * 0.749;

    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.ellipse(mx, my, w * 0.095, h * 0.032, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(mx, my);
    ctx.strokeStyle = '#1B1917';
    ctx.lineWidth = Math.max(4, w * 0.011);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    const sc = w / 680;
    ctx.scale(sc, sc);

    if (mode === 'mid') {
      ctx.fillStyle = '#3A1818';
      ctx.beginPath(); ctx.ellipse(0, 3, 28, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#DF5B52';
      ctx.beginPath(); ctx.ellipse(0, 10, 17, 7, 0, 0, Math.PI, false); ctx.fill();
    } else {
      ctx.fillStyle = '#2E1414';
      ctx.beginPath();
      ctx.moveTo(-36, -8); ctx.quadraticCurveTo(0, -12, 36, -8);
      ctx.bezierCurveTo(38, 28, -38, 28, -36, -8);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = '#FAF8F4';
      ctx.beginPath(); ctx.roundRect(-28, -8, 56, 10, [2, 2, 4, 4]); ctx.fill();

      ctx.fillStyle = '#E35E54';
      ctx.beginPath(); ctx.ellipse(0, 14, 21, 9, 0, 0, Math.PI, false); ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-36, -8); ctx.quadraticCurveTo(0, -12, 36, -8);
      ctx.bezierCurveTo(38, 28, -38, 28, -36, -8);
      ctx.closePath(); ctx.stroke();
    }
    ctx.restore();
    return c;
  };
  return { closed: presClosed, mid: make('mid'), open: make('open') };
}

export function drawB5PaperBackground(ctx, paperTex = null, width = 1920, height = 1080) {
  ctx.fillStyle = PAPER_BG;
  ctx.fillRect(0, 0, width, height);
  if (paperTex) {
    ctx.save();
    ctx.globalAlpha = 0.48;
    ctx.drawImage(paperTex, 0, 0, width, height);
    ctx.restore();
  }
}

// Official B5 2-line semantic word-flash caption cards aligned to exact words.json timestamps.
// captionGroups: [{ lines: [[wordIdx, ...], [wordIdx, ...]], key: keywordWordIdx }, ...]
let b5CaptionFace;
export function drawOfficialB5Captions(ctx, t, words, captionGroups, duration, width = 1920) {
  const s = width / 1920;
  const gi = captionGroups.findIndex((g, i) => {
    const gStart = words[g.lines[0][0]]?.start ?? 0;
    const nextIdx = captionGroups[i + 1]?.lines?.[0]?.[0];
    const gEnd = i === captionGroups.length - 1 ? duration : (words[nextIdx]?.start ?? duration) - 0.015;
    return t >= gStart && t < gEnd;
  });
  if (gi < 0) return;
  const grp = captionGroups[gi];
  const cardStart = words[grp.lines[0][0]]?.start ?? 0;
  b5CaptionFace ||= GlobalFonts.registerFromPath(fileURLToPath(new URL('../assets/b5/example/assets/fonts/Instrument-Sans-1.ttf',import.meta.url)),'B5Instrument');
  if(!b5CaptionFace)throw Error('B5 Instrument Sans is missing');
  const fontSize = Math.round(62 * s);
  const lineH = 80 * s;
  const baseY = (grp.lines.length===3?205:230)*s;
  const left = 1212 * s;

  ctx.save();
  ctx.letterSpacing = (-1.8*s)+'px';
  ctx.textAlign = 'left';
  ctx.font = `700 ${fontSize}px "B5Instrument"`;
  ctx.textBaseline = 'middle';

  grp.lines.forEach((lineIndices, li) => {
    const cy = baseY + li * lineH;
    const widths = lineIndices.map(wi => ctx.measureText(words[wi]?.word || '').width);
    const spaceW = 14 * s;
    const totalW = widths.reduce((a, b) => a + b, 0) + Math.max(0, widths.length - 1) * spaceW;
    if (left+totalW+10*s > width-64*s) {
      ctx.restore();
      throw Error('B5 caption exceeds card. Regroup at a spoken phrase boundary');
    }
    let cx = left;

    lineIndices.forEach((wi, pos) => {
      const wObj = words[wi];
      if (!wObj) throw Error('B5 missing word in caption card');
      const wW = widths[pos];
      if(t < wObj.start) { cx+=wW+spaceW; return; }
      const u = clamp((t - wObj.start) / 0.2);
      const isKey = wi === grp.key;
      const yOff = (1 - easeOutCubic(clamp((t - cardStart) / 0.12))) * 6 * s + (1 - easeOutCubic(u)) * 4 * s;

      if (isKey && u > 0.02) {
        ctx.save();
        ctx.globalAlpha = clamp(u * 1.4);
        ctx.fillStyle = HIGHLIGHT_RED;
        ctx.beginPath();
        ctx.roundRect(cx - 10 * s, cy + yOff - 32 * s, wW + 20 * s, 64 * s, 4 * s);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = isKey && u > 0.35 ? '#FFFFFF' : mixHex(MUTED_WORD, INK, easeOutCubic(u));
      ctx.fillText(wObj.word, cx, cy + yOff);
      cx += wW + spaceW;
    });
  });

  ctx.restore();
}

// Draw authentic B5 cartoon red vector glove (point / palm / fist) matching assets/b5/example/renderer.cjs.
export function drawB5CartoonGlove(ctx, x, y, rotDeg = 0, scale = 1, style = 'palm', color = '#DE4438') {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((rotDeg * Math.PI) / 180);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  ctx.beginPath();
  if (style === 'point') {
    ctx.moveTo(-29, 21);
    ctx.lineTo(-36, 3);
    ctx.quadraticCurveTo(-40, -6, -33, -10);
    ctx.quadraticCurveTo(-27, -12, -22, -4);
    ctx.lineTo(-23, -56);
    ctx.quadraticCurveTo(-24, -68, -14, -68);
    ctx.quadraticCurveTo(-5, -67, -5, -55);
    ctx.lineTo(-3, -18);
    ctx.quadraticCurveTo(6, -27, 14, -16);
    ctx.quadraticCurveTo(22, -24, 29, -12);
    ctx.quadraticCurveTo(40, -15, 42, -2);
    ctx.lineTo(39, 13);
    ctx.quadraticCurveTo(32, 30, 11, 30);
    ctx.closePath();
  } else if (style === true || style === 'palm') {
    ctx.moveTo(-22, 20);
    ctx.quadraticCurveTo(-33, 5, -31, -12);
    ctx.lineTo(-29, -43);
    ctx.quadraticCurveTo(-28, -54, -20, -53);
    ctx.quadraticCurveTo(-12, -52, -12, -41);
    ctx.lineTo(-11, -23);
    ctx.lineTo(-9, -58);
    ctx.quadraticCurveTo(-8, -69, 1, -68);
    ctx.quadraticCurveTo(10, -66, 10, -56);
    ctx.lineTo(11, -25);
    ctx.lineTo(17, -52);
    ctx.quadraticCurveTo(20, -63, 28, -60);
    ctx.quadraticCurveTo(36, -57, 33, -47);
    ctx.lineTo(27, -17);
    ctx.lineTo(38, -36);
    ctx.quadraticCurveTo(44, -45, 51, -39);
    ctx.quadraticCurveTo(57, -33, 50, -23);
    ctx.lineTo(31, 13);
    ctx.quadraticCurveTo(25, 28, 7, 30);
    ctx.closePath();
  } else {
    ctx.moveTo(-26, 3);
    ctx.quadraticCurveTo(-26, -13, -13, -19);
    ctx.lineTo(9, -22);
    ctx.quadraticCurveTo(20, -23, 23, -14);
    ctx.lineTo(27, 4);
    ctx.quadraticCurveTo(26, 18, 12, 22);
    ctx.lineTo(-11, 24);
    ctx.quadraticCurveTo(-24, 21, -26, 3);
    ctx.closePath();
  }
  ctx.fill();
  ctx.stroke();

  // Inner knuckle & palm crease strokes
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-12, -15); ctx.lineTo(-10, 4);
  ctx.moveTo(0, -18); ctx.lineTo(2, 1);
  ctx.moveTo(12, -17); ctx.lineTo(14, -1);
  ctx.moveTo(-20, 8); ctx.quadraticCurveTo(-5, 13, 7, 11);
  ctx.stroke();
  ctx.restore();
}

// Neutral CrazyMei left-stage stickman proportions from examples/b5-mei-event-relay/mei-reference-rig.cjs.
export const B5_NORMAL_ACTOR = Object.freeze({
  headRadius: 60,
  headCenterY: -195,
  bodyTopY: -130,
  shoulderY: -115,
  hipY: 0,
  arm: [86, 84],
  leg: [80, 80],
  bodyStroke: 16,
  headStroke: 10.5,
  eyeRadius: 7,
  mouthStroke: 6,
});

// 2-bone IK solver with safe reach clamping so elbows/knees keep a natural bend and never snap flat.
export function solveB5LimbIK(origin, target, len1, len2, bendSide = 1) {
  const ox = origin[0];
  const oy = origin[1];
  let dx = target[0] - ox;
  let dy = target[1] - oy;
  let d = Math.hypot(dx, dy);
  if (d < 1e-4) {
    dx = bendSide;
    dy = 1;
    d = Math.hypot(dx, dy);
  }
  const minD = Math.abs(len1 - len2) + 4;
  const maxD = (len1 + len2) * 0.985;
  const clamped = Math.max(minD, Math.min(maxD, d));
  const ux = dx / d;
  const uy = dy / d;
  const q = (len1 * len1 - len2 * len2 + clamped * clamped) / (2 * clamped);
  const h = Math.sqrt(Math.max(0, len1 * len1 - q * q));
  const mx = ox + q * ux - h * uy * bendSide;
  const my = oy + q * uy + h * ux * bendSide;
  const ex = ox + ux * clamped;
  const ey = oy + uy * clamped;
  return [[ox, oy], [mx, my], [ex, ey]];
}

// Draw left-stage B5 stickman with authentic bent 2-segment elbows/knees (+90deg = straight down).
export function drawB5NormalStickman(ctx, {
  x,
  footY,
  scale = 1.15,
  look = 1,
  expr = 'smile',
  walkPhase = 0,
  walkAmp = 0,
  armL = [124, 82],
  armR = [56, 98],
  armLTarget = null,
  armRTarget = null,
  bendL = 1,
  bendR = -1,
  stain = false,
  spikyHair = false,
  sweat = false,
  lean = 0,
}) {
  const hipX = x;
  const hipY = footY - 156 * scale;
  const shoulderLocalY = B5_NORMAL_ACTOR.shoulderY * scale;
  const neckLocalY = B5_NORMAL_ACTOR.bodyTopY * scale;
  const headLocalY = B5_NORMAL_ACTOR.headCenterY * scale;
  const armLen1 = B5_NORMAL_ACTOR.arm[0] * scale;
  const armLen2 = B5_NORMAL_ACTOR.arm[1] * scale;
  const legLen1 = B5_NORMAL_ACTOR.leg[0] * scale;
  const legLen2 = B5_NORMAL_ACTOR.leg[1] * scale;

  const toLocal = (worldPt) => {
    const dx = worldPt[0] - hipX;
    const dy = worldPt[1] - hipY;
    const c = Math.cos(-lean);
    const s = Math.sin(-lean);
    return [dx * c - dy * s, dx * s + dy * c];
  };
  const toWorld = (localPt) => {
    const c = Math.cos(lean);
    const s = Math.sin(lean);
    return [hipX + localPt[0] * c - localPt[1] * s, hipY + localPt[0] * s + localPt[1] * c];
  };
  const fk = (ox, oy, l1, l2, a1Deg, a2Deg) => {
    const r1 = (a1Deg * Math.PI) / 180;
    const r2 = (a2Deg * Math.PI) / 180;
    const mx = ox + Math.cos(r1) * l1;
    const my = oy + Math.sin(r1) * l1;
    return [[ox, oy], [mx, my], [mx + Math.cos(r2) * l2, my + Math.sin(r2) * l2]];
  };

  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(lean);

  const strokeChain = (pts) => {
    ctx.lineWidth = B5_NORMAL_ACTOR.bodyStroke * scale;
    ctx.strokeStyle = INK;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    ctx.lineTo(pts[1][0], pts[1][1]);
    ctx.lineTo(pts[2][0], pts[2][1]);
    ctx.stroke();
    return pts;
  };

  // Grounded foot shadow
  ctx.fillStyle = 'rgba(30, 28, 26, 0.10)';
  ctx.beginPath();
  ctx.ellipse(0, 156 * scale + 5, 48 * scale, 10 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs with bent knees
  const sw = Math.sin(walkPhase) * 26 * walkAmp;
  strokeChain(fk(0, 0, legLen1, legLen2, 108 + sw, 88 + sw * 0.55));
  strokeChain(fk(0, 0, legLen1, legLen2, 72 - sw, 92 - sw * 0.55));

  // Spine
  ctx.lineWidth = B5_NORMAL_ACTOR.bodyStroke * scale;
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, neckLocalY);
  ctx.stroke();

  // Left & right bent-elbow arms
  const ptsL = armLTarget
    ? solveB5LimbIK([0, shoulderLocalY], toLocal(armLTarget), armLen1, armLen2, bendL)
    : fk(0, shoulderLocalY, armLen1, armLen2, armL[0], armL[1]);
  const ptsR = armRTarget
    ? solveB5LimbIK([0, shoulderLocalY], toLocal(armRTarget), armLen1, armLen2, bendR)
    : fk(0, shoulderLocalY, armLen1, armLen2, armR[0], armR[1]);
  strokeChain(ptsL);
  strokeChain(ptsR);

  if (stain) {
    ctx.fillStyle = '#6E3F22';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.arc(5 * scale, -72 * scale, 9.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Head
  ctx.fillStyle = '#FBFAF8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = B5_NORMAL_ACTOR.headStroke * scale;
  ctx.beginPath();
  ctx.arc(0, headLocalY, B5_NORMAL_ACTOR.headRadius * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (spikyHair) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7 * scale;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-30 * scale, headLocalY - 48 * scale);
    ctx.lineTo(-44 * scale, headLocalY - 88 * scale);
    ctx.lineTo(-14 * scale, headLocalY - 56 * scale);
    ctx.lineTo(3 * scale, headLocalY - 96 * scale);
    ctx.lineTo(18 * scale, headLocalY - 56 * scale);
    ctx.lineTo(44 * scale, headLocalY - 84 * scale);
    ctx.lineTo(29 * scale, headLocalY - 48 * scale);
    ctx.stroke();
  }

  if (sweat) {
    ctx.fillStyle = '#6AB8E8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(look * -46 * scale, headLocalY - 38 * scale);
    ctx.quadraticCurveTo(look * -62 * scale, headLocalY - 12 * scale, look * -46 * scale, headLocalY - 8 * scale);
    ctx.quadraticCurveTo(look * -30 * scale, headLocalY - 12 * scale, look * -46 * scale, headLocalY - 38 * scale);
    ctx.fill();
    ctx.stroke();
  }

  const ex = look * 11 * scale;
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.lineWidth = B5_NORMAL_ACTOR.mouthStroke * scale;
  if (expr === 'squint') {
    ctx.beginPath();
    ctx.moveTo(ex - 26 * scale, headLocalY - 12 * scale);
    ctx.lineTo(ex - 12 * scale, headLocalY - 5 * scale);
    ctx.lineTo(ex - 26 * scale, headLocalY + 2 * scale);
    ctx.moveTo(ex + 26 * scale, headLocalY - 12 * scale);
    ctx.lineTo(ex + 12 * scale, headLocalY - 5 * scale);
    ctx.lineTo(ex + 26 * scale, headLocalY + 2 * scale);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ex, headLocalY + 24 * scale, 13 * scale, Math.PI + 0.3, -0.3);
    ctx.stroke();
  } else if (expr === 'panic') {
    for (const dx of [-18 * scale, 18 * scale]) {
      ctx.fillStyle = '#FBFAF8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.5 * scale;
      ctx.beginPath();
      ctx.arc(ex + dx, headLocalY - 7 * scale, 13 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + dx, headLocalY - 7 * scale, 4.2 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5 * scale;
    ctx.beginPath();
    ctx.ellipse(ex, headLocalY + 21 * scale, 13 * scale, 16 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (expr === 'phone') {
    ctx.beginPath();
    ctx.arc(ex - 17 * scale, headLocalY + 1 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.arc(ex + 17 * scale, headLocalY + 1 * scale, 5.5 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ex - 10 * scale, headLocalY + 20 * scale);
    ctx.lineTo(ex + 10 * scale, headLocalY + 20 * scale);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(ex - 17 * scale, headLocalY - 6 * scale, B5_NORMAL_ACTOR.eyeRadius * scale, 0, Math.PI * 2);
    ctx.arc(ex + 17 * scale, headLocalY - 6 * scale, B5_NORMAL_ACTOR.eyeRadius * scale, 0, Math.PI * 2);
    ctx.fill();
    if (expr === 'shock') {
      ctx.beginPath();
      ctx.ellipse(ex, headLocalY + 20 * scale, 11 * scale, 14 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (expr === 'smile') {
      ctx.beginPath();
      ctx.arc(ex, headLocalY + 12 * scale, 16 * scale, 0.2, Math.PI - 0.2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(ex - 12 * scale, headLocalY + 18 * scale);
      ctx.lineTo(ex + 12 * scale, headLocalY + 18 * scale);
      ctx.stroke();
    }
  }
  ctx.restore();

  return {
    handL: toWorld(ptsL[2]),
    handR: toWorld(ptsR[2]),
    elbowL: toWorld(ptsL[1]),
    elbowR: toWorld(ptsR[1]),
    headCenter: toWorld([0, headLocalY]),
  };
}

// Renders fixed-origin right-corner Mei presenter (0.0px head drift, RMS 3-state mouth,
// official /|\ single-junction below-chin curved shoulders, off-screen rest hands, and foreground red gloves on gestures).
// A neutral source crop must stop above the first branch of the shoulder.
// Remove only border-connected paper, keeping the interior whites and all face art.
export function isolatePresenterHead(image,{cropHeight,firstBranch,backgroundTolerance=22}) {
  if(!Number.isInteger(cropHeight)||!Number.isInteger(firstBranch)||firstBranch<cropHeight||cropHeight<1||firstBranch>image.height)
    throw Error('Choose a neutral pose and crop above both arm branches');
  const w=image.width,h=cropHeight,c=createCanvas(w,h),ctx=c.getContext('2d');
  ctx.drawImage(image,0,0);
  const rgba=ctx.getImageData(0,0,w,h),d=rgba.data,bg=d.slice(0,4),stack=[],seen=new Uint8Array(w*h);
  function visit(i){
    if(seen[i])return;
    seen[i]=1;
    if(d[4*i+3]&&(!bg[3]||[0,1,2].some(k=>Math.abs(d[4*i+k]-bg[k])>backgroundTolerance)))return;
    d[4*i+3]=0;
    stack.push(i);
  }
  for(let x=0;x<w;x++){visit(x);visit(w*(h-1)+x)}
  for(let y=0;y<h;y++){visit(w*y);visit(w*y+w-1)}
  while(stack.length){
    const i=stack.pop();
    if(i%w)visit(i-1);
    if(i%w<w-1)visit(i+1);
    if(i>=w)visit(i-w);
    if(i<w*(h-1))visit(i+w);
  }
  ctx.putImageData(rgba,0,0);
  return c;
}

export function drawB5PresenterRig(ctx, t, frameIdx, {
  closed,
  mid,
  open,
  speechLevels,
  gestures = [],
  width = 1920,
  anchorX: customAnchorX,
  headH: customHeadH,
  headTop: customHeadTop,
  shoulderY: customShoulderY,
  embeddedArms = [], gloveColor, strokeWidth = 14, pose, blinkHeads, blinking = false,
}) {
  acting.armSlots(embeddedArms);
  const s = width / 1920;
  const anchorX = (customAnchorX ?? 1595) * s;
  const headH = (customHeadH ?? 425) * s;
  const headTop = (customHeadTop ?? 510) * s;
  const chinSpineTopY = headTop + headH * 0.90;
  const shoulderY = (customShoulderY ?? 957) * s;

  const lv = speechLevels ? (speechLevels[Math.min(frameIdx, speechLevels.length - 1)] || 0) : 0;
  const state = lv > 0.38 ? 'open' : lv > 0.14 ? 'mid' : 'closed';
  const head = {open,mid,closed}[state];
  const mouthImg = blinking ? blinkHeads?.[state] : head;
  if (blinking && (!mouthImg || mouthImg.width!==head.width || mouthImg.height!==head.height))
    throw Error('Match blinking head crops to the current mouth state');

  const restPose = {
    left: [anchorX - 98 * s, 1108 * s],
    right: [anchorX + 100 * s, 1112 * s],
    leftRot: -10,
    rightRot: 10,
    leftStyle: 'fist',
    rightStyle: 'fist',
  };

  const gActive = gestures.find(g => t >= g.start && t <= g.end);
  const handPose = (side) => {
    if(pose) return {x:pose[side][0]*s, y:pose[side][1]*s, rot:pose[side+'Rotation']??0, style:pose[side+'Style']??'palm'};
    const isLeft = side === 'left';
    let hx = restPose[side][0];
    let hy = restPose[side][1];
    let rot = isLeft ? restPose.leftRot : restPose.rightRot;
    let style = 'fist';
    let u = 0;
    if (gActive && gActive.side === side) {
      if (t < gActive.peak) u = easeOutCubic((t - gActive.start) / Math.max(0.05, gActive.peak - gActive.start));
      else if (t <= gActive.holdEnd) u = 1;
      else u = 1 - easeOutCubic((t - gActive.holdEnd) / Math.max(0.05, gActive.end - gActive.holdEnd));
      hx = lerp(hx, gActive.target[0] * s, u);
      hy = lerp(hy, gActive.target[1] * s, u);
      const targetRot = gActive.rotation ?? (isLeft ? -28 : 24);
      rot = lerp(rot, targetRot, u);
      style = u > 0.30 ? (gActive.style || 'palm') : 'fist';
    }
    return { x: hx, y: hy, rot, style, u };
  };

  const leftHand = handPose('left');
  const rightHand = handPose('right');

  // 1) Slightly curved vertical black spine behind chin & 2) /|\ curved shoulders below chin/hair (zero horizontal T-bar)
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = strokeWidth * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  ctx.moveTo(anchorX, chinSpineTopY);
  ctx.quadraticCurveTo(anchorX - 6 * s, lerp(chinSpineTopY, 1110 * s, 0.5), anchorX + 10 * s, 1110 * s);
  ctx.stroke();

  // Left arm curving outward & downward from single spine junction
  ctx.beginPath();
  ctx.moveTo(anchorX, shoulderY);
  ctx.quadraticCurveTo(
    lerp(anchorX, leftHand.x, 0.65) - 29 * s,
    lerp(shoulderY, leftHand.y, 0.60),
    leftHand.x,
    leftHand.y,
  );
  ctx.stroke();

  // Right arm curving outward & downward from single spine junction
  ctx.beginPath();
  ctx.moveTo(anchorX, shoulderY + 4 * s);
  ctx.quadraticCurveTo(
    lerp(anchorX, rightHand.x, 0.55) + 17 * s,
    lerp(shoulderY + 4 * s, rightHand.y, 0.50) + 25 * s,
    rightHand.x,
    rightHand.y,
  );
  ctx.stroke();

  // 3) 0.0px-drift Mei head locked directly over spine/shoulder junction
  const headW = headH * (mouthImg.width / Math.max(1, mouthImg.height));
  ctx.drawImage(mouthImg, anchorX - headW / 2, headTop, headW, headH);
  ctx.restore();

  // 4) Foreground cartoon red gloves ONLY when raised into frame (zero dangling red balls at rest!)
  if (leftHand.y < 1068 * s) {
    drawB5CartoonGlove(ctx, leftHand.x, leftHand.y, leftHand.rot, 0.84 * s, leftHand.style, gloveColor);
  }
  if (rightHand.y < 1068 * s) {
    drawB5CartoonGlove(ctx, rightHand.x, rightHand.y, rightHand.rot, 0.84 * s, rightHand.style, gloveColor);
  }
}
