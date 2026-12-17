// Universal Multi-Layer Code-Animation & Articulated Puppet Kit for B-Mode (B2–B6, B8).
// Provides 2-bone IK limbs, multi-expression head/torso rigs, multi-plane parallax camera,
// fingertip material-transformation wipes, particle emitters, and safe FFmpeg encoding + BGM/SFX muxing.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { mixSoundtrack, muxVideoAndAudio } from './b-audio-mixer.mjs';

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;

export const EASE = {
  linear: t => t,
  inCubic: t => t * t * t,
  outCubic: t => 1 - (1 - t) ** 3,
  inOutCubic: t => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  outBack: t => 1 + 2.5 * (t - 1) ** 3 + 1.5 * (t - 1) ** 2,
  outElastic: t => (t === 0 || t === 1 ? t : 2 ** (-10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
  smooth: t => t * t * (3 - 2 * t),
};

export function seg(t, t0, t1, easeName = 'outCubic') {
  if (t <= t0) return 0;
  if (t >= t1) return 1;
  return (EASE[easeName] || EASE.outCubic)((t - t0) / Math.max(1e-6, t1 - t0));
}

export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1, easeName = 'inOutCubic'] = keys[i];
      return lerp(v0, v1, seg(t, t0, t1, easeName));
    }
  }
  return keys[keys.length - 1][1];
}

// Exact 2-bone analytical Inverse Kinematics (clamps target smoothly inside reach envelope so limbs never detach or stretch!)
export function twoBoneIK(rootX, rootY, targetX, targetY, len1, len2, bendDir = 1) {
  let dx = targetX - rootX;
  let dy = targetY - rootY;
  let dist = Math.hypot(dx, dy);
  const minR = Math.abs(len1 - len2) + 2;
  const maxR = len1 + len2 - 2;
  if (dist < 1e-4) { dx = 1; dy = 0; dist = minR; }
  if (dist > maxR) {
    dx = (dx / dist) * maxR;
    dy = (dy / dist) * maxR;
    dist = maxR;
  } else if (dist < minR) {
    dx = (dx / dist) * minR;
    dy = (dy / dist) * minR;
    dist = minR;
  }
  const ux = dx / dist, uy = dy / dist;
  const along = (len1 * len1 - len2 * len2 + dist * dist) / (2 * dist);
  const h = Math.sqrt(Math.max(0, len1 * len1 - along * along));
  const midX = rootX + along * ux - bendDir * h * uy;
  const midY = rootY + along * uy + bendDir * h * ux;
  const endX = rootX + dx;
  const endY = rootY + dy;
  const foreAngle = Math.atan2(endY - midY, endX - midX);
  return { rootX, rootY, midX, midY, endX, endY, foreAngle };
}

// Multi-plane 2.5D parallax transform
export function withParallax(ctx, W, H, cam, depth, fn) {
  const z = 1 + ((cam.zoom ?? 1) - 1) * depth;
  const px = (cam.panX ?? 0) * depth + (cam.shakeX ?? 0);
  const py = (cam.panY ?? 0) * depth + (cam.shakeY ?? 0);
  ctx.save();
  ctx.translate(W / 2 - px, H / 2 - py);
  ctx.scale(z, z);
  ctx.translate(-W / 2, -H / 2);
  fn();
  ctx.restore();
}

// Draw image centered on anchor (ax, ay in 0..1) with scale & rotation
export function drawAnchored(ctx, img, x, y, { w, h, ax = 0.5, ay = 0.5, angle = 0, scaleX = 1, scaleY = 1, alpha = 1 } = {}) {
  if (!img || alpha <= 0.001) return;
  const rw = w ?? (h ? (h * img.width) / img.height : img.width);
  const rh = h ?? (rw * img.height) / img.width;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scaleX, scaleY);
  ctx.drawImage(img, -rw * ax, -rh * ay, rw, rh);
  ctx.restore();
}

// Draw an articulated stick-limb + cutout head/body puppet (supports B2, B4, B5, B6, B8!)
export function drawPuppet(ctx, opts) {
  const {
    x, footY,
    bodyImg = null, bodyW = 90, bodyOffsetY = -140,
    headImg = null, headW = 105, headOffsetY = -215, headTilt = 0,
    headCircleRadius = 0, // if > 0 and no headImg, draws crisp hand-drawn circle head!
    dotEyes = false, blink = false, mouthState = 'calm', facing = 1,
    limbColor = '#1B1918', limbWidth = 6,
    handStyle = 'round', // 'round' | 'white_glove' | 'tan_hand' | 'none'
    handRadius = 9,
    hipSpread = 16, legUpper = 46, legLower = 46, walkPhase = null,
    shoulderY = -168, shoulderSpread = 24, armUpper = 48, armLower = 46,
    leftHand = null, rightHand = null, // world { x, y, bend?, propDrawer? }
  } = opts;

  const bob = walkPhase !== null ? Math.abs(Math.sin(walkPhase)) * 5 : 0;
  const baseHipY = footY - (legUpper + legLower) + 4 - bob;

  // 1. Legs (2-bone IK)
  for (const side of [-1, 1]) {
    const hx = x + side * hipSpread;
    let fx = x + side * (hipSpread + 3);
    let fy = footY;
    if (walkPhase !== null) {
      const ph = walkPhase + (side === 1 ? 0 : Math.PI);
      fx = x + Math.sin(ph) * 26;
      fy = footY - Math.max(0, -Math.cos(ph)) * 14;
    }
    const leg = twoBoneIK(hx, baseHipY, fx, fy, legUpper, legLower, -facing);
    ctx.save();
    ctx.strokeStyle = limbColor; ctx.lineWidth = limbWidth; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(leg.rootX, leg.rootY); ctx.lineTo(leg.midX, leg.midY); ctx.lineTo(leg.endX, leg.endY); ctx.stroke();
    // Small oval shoe/foot
    ctx.fillStyle = handStyle === 'white_glove' ? '#1B1918' : limbColor;
    ctx.beginPath(); ctx.ellipse(leg.endX + facing * 5, leg.endY, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  const shY = footY + shoulderY - bob;
  const backSide = facing >= 0 ? 'left' : 'right';
  const frontSide = facing >= 0 ? 'right' : 'left';

  function renderArm(which) {
    const isLeft = which === 'left';
    const sx = x + (isLeft ? -shoulderSpread : shoulderSpread);
    const spec = (isLeft ? leftHand : rightHand) || {
      x: sx + (isLeft ? -16 : 16),
      y: shY + armUpper + armLower - 14,
    };
    const bend = spec.bend ?? (isLeft ? 1 : -1);
    const ik = twoBoneIK(sx, shY, spec.x, spec.y, armUpper, armLower, bend);

    ctx.save();
    ctx.strokeStyle = limbColor; ctx.lineWidth = limbWidth; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(ik.rootX, ik.rootY); ctx.lineTo(ik.midX, ik.midY); ctx.lineTo(ik.endX, ik.endY); ctx.stroke();

    // Optional prop attached BEFORE or AT hand
    if (spec.propUnder) spec.propUnder(ctx, ik.endX, ik.endY, ik.foreAngle);

    if (handStyle === 'white_glove') {
      ctx.fillStyle = '#FAF9F6'; ctx.strokeStyle = limbColor; ctx.lineWidth = Math.max(2.5, limbWidth * 0.55);
      ctx.beginPath(); ctx.ellipse(ik.endX, ik.endY, handRadius * 1.15, handRadius * 0.95, ik.foreAngle, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (handStyle === 'tan_hand') {
      ctx.fillStyle = '#F2C9A5'; ctx.strokeStyle = limbColor; ctx.lineWidth = Math.max(2.5, limbWidth * 0.55);
      ctx.beginPath(); ctx.ellipse(ik.endX, ik.endY, handRadius * 1.15, handRadius * 0.92, ik.foreAngle, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (handStyle === 'round') {
      ctx.fillStyle = '#FAF8F4'; ctx.strokeStyle = limbColor; ctx.lineWidth = Math.max(2.2, limbWidth * 0.5);
      ctx.beginPath(); ctx.arc(ik.endX, ik.endY, handRadius * 0.78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    if (spec.propOver) spec.propOver(ctx, ik.endX, ik.endY, ik.foreAngle);
    ctx.restore();
    return ik;
  }

  // 2. Back arm (behind torso)
  const backIK = renderArm(backSide);

  // 3. Torso (cutout image, custom bodyDrawer, OR clean ink spine)
  if (opts.bodyDrawer) {
    opts.bodyDrawer(ctx, x, baseHipY, shY, bob);
  } else if (bodyImg) {
    drawAnchored(ctx, bodyImg, x, footY + bodyOffsetY - bob, { w: bodyW, ax: 0.5, ay: 0.5 });
  } else if (!opts.hideSpine) {
    ctx.save();
    ctx.strokeStyle = limbColor; ctx.lineWidth = limbWidth; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, baseHipY); ctx.lineTo(x, shY - 12); ctx.stroke();
    ctx.restore();
  }

  // 4. Head (cutout image OR procedural circle head with expressions!)
  const hx = x, hy = footY + headOffsetY - bob;
  if (headImg) {
    drawAnchored(ctx, headImg, hx, hy, { w: headW, ax: 0.5, ay: 0.82, angle: headTilt, scaleX: opts.flipHead ? -1 : 1 });
  } else if (headCircleRadius > 0) {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(headTilt);
    ctx.fillStyle = '#FDFBF7'; ctx.strokeStyle = limbColor; ctx.lineWidth = Math.max(2.6, limbWidth * 0.65);
    ctx.beginPath(); ctx.arc(0, 0, headCircleRadius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    const ex = facing * 6;
    ctx.fillStyle = limbColor;
    if (blink) {
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(ex - 10, -3); ctx.lineTo(ex - 3, -3); ctx.moveTo(ex + 4, -3); ctx.lineTo(ex + 11, -3); ctx.stroke();
    } else if (dotEyes) {
      ctx.beginPath(); ctx.arc(ex - 7, -4, 2.5, 0, Math.PI * 2); ctx.arc(ex + 7, -4, 2.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(ex - 7, -4, 2.8, 4.8, 0, 0, Math.PI * 2); ctx.ellipse(ex + 7, -4, 2.8, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    if (mouthState === 'smile') {
      ctx.beginPath(); ctx.arc(ex, 6, 8, 0.2, Math.PI - 0.2); ctx.stroke();
    } else if (mouthState === 'surprised' || mouthState === 'talk') {
      ctx.beginPath(); ctx.ellipse(ex + 1, 9, 5, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    } else if (mouthState === 'frown') {
      ctx.beginPath(); ctx.arc(ex, 14, 7, Math.PI + 0.3, -0.3); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(ex - 5, 9); ctx.lineTo(ex + 6, 9); ctx.stroke();
    }
    ctx.restore();
  }

  // 5. Front arm (in front of torso/head!)
  const frontIK = renderArm(frontSide);
  return { left: backSide === 'left' ? backIK : frontIK, right: backSide === 'right' ? backIK : frontIK };
}

// Fingertip / radial material-transformation wipe (e.g., B8 Midas golden touch!)
export function drawRadialWipe(ctx, baseImg, goldImg, x, y, w, h, originX, originY, progress, glowColor = 'rgba(255, 214, 92, 0.85)') {
  ctx.drawImage(baseImg, x, y, w, h);
  if (progress <= 0.001) return;
  const maxR = Math.hypot(w, h) * 1.05;
  const r = maxR * clamp(progress);
  ctx.save();
  ctx.beginPath();
  ctx.arc(originX, originY, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.drawImage(goldImg, x, y, w, h);
  ctx.restore();

  if (progress > 0.02 && progress < 0.98) {
    ctx.save();
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 6 * (1 - progress * 0.5);
    ctx.shadowColor = glowColor; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(originX, originY, r, 0, Math.PI * 2); ctx.stroke();
    // Sparkling particles along transformation ring
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + progress * 5;
      const px = originX + Math.cos(a) * r, py = originY + Math.sin(a) * r;
      if (px >= x && px <= x + w && py >= y && py <= y + h) {
        ctx.fillStyle = '#FFF9D6';
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
}

// Procedural Particle & Comic FX Helpers
export function drawSteamWisps(ctx, x, y, t, count = 3, color = 'rgba(255,255,255,0.55)') {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const ph = (t * 0.75 + i * 0.33) % 1;
    const ox = x + (i - (count - 1) / 2) * 16;
    const oy = y - ph * 46;
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.75;
    ctx.beginPath();
    ctx.moveTo(ox, oy + 16);
    ctx.bezierCurveTo(ox - 8, oy + 6, ox + 8, oy - 6, ox - 3, oy - 16);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRainStreaks(ctx, x, y, w, h, t, count = 42, color = 'rgba(180, 212, 238, 0.32)') {
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const seed = (i * 9301 + 49297) % 233280;
    const rx = x + ((seed / 233280) * (w + 80) - ((t * 140) % 80));
    const ry = y + ((((seed * 7) % 233280) / 233280 + t * 2.1) % 1) * (h + 40) - 20;
    ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 9, ry + 26); ctx.stroke();
  }
  ctx.restore();
}

export function drawComicImpact(ctx, cx, cy, progress, radius = 95, color = '#FFD54F') {
  if (progress <= 0 || progress >= 1) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = 1 - progress * 0.85;
  ctx.strokeStyle = color; ctx.lineWidth = 5 * (1 - progress * 0.5); ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.15;
    const r0 = radius * (0.35 + progress * 0.45);
    const r1 = radius * (0.65 + progress * 0.65 + (i % 2) * 0.18);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSpeedLines(ctx, W, H, t, intensity = 0.35, color = 'rgba(255, 248, 225, 0.45)') {
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 2.5;
  const cx = W / 2, cy = H / 2;
  const frameSeed = Math.floor(t * 24);
  for (let i = 0; i < 28; i++) {
    const a = ((i * 13 + frameSeed * 7) % 360) * (Math.PI / 180);
    const r0 = 310 + ((i * 29 + frameSeed * 19) % 140);
    const r1 = 760;
    ctx.globalAlpha = intensity * (0.4 + ((i * 17) % 6) * 0.1);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.65);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.65);
    ctx.stroke();
  }
  ctx.restore();
}

export function createWarmPaperGrain(width = 1280, height = 720, seed = 2026) {
  const grainCanvas = createCanvas(width, height);
  const gctx = grainCanvas.getContext('2d');
  const img = gctx.createImageData(width, height);
  let s = seed >>> 0;
  for (let i = 0; i < img.data.length; i += 4) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const v = (s & 15) - 8;
    img.data[i] = 182 + v;
    img.data[i + 1] = 174 + v;
    img.data[i + 2] = 156 + v;
    img.data[i + 3] = 8;
  }
  gctx.putImageData(img, 0, 0);
  return grainCanvas;
}

export function drawB2Plate(ctx, img, zoom = 1.0, panX = 0, panY = 0, width = 1280, height = 720) {
  const dw = width * zoom;
  const dh = height * zoom;
  ctx.drawImage(img, (width - dw) / 2 + panX, (height - dh) / 2 + panY, dw, dh);
}

export function withPlateCamera(ctx, img, zoom, panX, panY, fn, width = 1280, height = 720) {
  ctx.save();
  ctx.translate(width / 2 + panX, height / 2 + panY);
  ctx.scale(zoom, zoom);
  ctx.translate(-width / 2, -height / 2);
  ctx.drawImage(img, 0, 0, width, height);
  fn();
  ctx.restore();
}

export function drawB2Heading(ctx, text, x, y, { size = 44, color = '#2B2622', alpha = 1, align = 'left' } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.font = `700 ${size}px "Chalk", "ComicNeueBold", "Caveat", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(250, 247, 238, 0.88)';
  ctx.lineWidth = 7;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

export function drawB2SubLabel(ctx, text, x, y, { size = 24, color = '#5D554C', alpha = 1, align = 'left' } = {}) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha *= clamp(alpha);
  ctx.font = `600 ${size}px "NotoSans", sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
  ctx.restore();
}

let b2Font;
export function drawB2CaptionPill(ctx, text, { cx = 640, cy = 652, fontSize = 39 } = {}) {
  if (!text) return;
  ctx.save();
  b2Font ||= GlobalFonts.registerFromPath(fileURLToPath(new URL('../assets/fonts/Poppins-Bold.ttf',import.meta.url)),'B2Pill');
  if(!b2Font)throw Error('Missing B2 Poppins Bold');
  ctx.font = `700 ${fontSize}px B2Pill`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const width = ctx.measureText(text).width;
  const paddingX = 22, boxHeight = Math.round(fontSize * 1.69);
  ctx.fillStyle = 'rgba(249, 246, 236, 0.95)';
  ctx.strokeStyle = 'rgba(182, 173, 155, 0.68)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(cx - width / 2 - paddingX, cy - boxHeight / 2, width + paddingX * 2, boxHeight, 10);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38382f';
  ctx.fillText(text, cx, cy);
  ctx.restore();
}

export {wordAt,relWordAt} from './b-word-cues.mjs';

// Camera motion and local action share the same space. Compose captions after this call.
export function withB2Action(ctx,img,t,{duration,zoom=1.055,panX=0,panY=0,width=1280,height=720},drawAction) {
  if (![duration,zoom,panX,panY,width,height,t].every(Number.isFinite) || duration<=0 || zoom<1 ||
      Math.abs(panX)>width*(zoom-1)/2 || Math.abs(panY)>height*(zoom-1)/2) throw Error('B2 camera would expose a plate edge');
  const p=clamp(t/duration), u=p*p*(3-2*p);
  withPlateCamera(ctx,img,1+(zoom-1)*u,panX*u,panY*u,()=>drawAction(t),width,height);
}

export function handArrow(ctx, x1, y1, cx, cy, x2, y2, p = 1, color = '#2B2622', lw = 2.6) {
  if (p <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const steps = Math.max(2, Math.floor(28 * clamp(p)));
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / 28;
    const px = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2;
    const py = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * cy + u * u * y2;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  if (p > 0.9) {
    const ang = Math.atan2(y2 - cy, x2 - cx);
    ctx.beginPath();
    ctx.moveTo(x2 - Math.cos(ang - 0.52) * 11, y2 - Math.sin(ang - 0.52) * 11);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x2 - Math.cos(ang + 0.52) * 11, y2 - Math.sin(ang + 0.52) * 11);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCheckmark(ctx, x, y, size = 24, p = 1, color = '#6E8F6A') {
  if (p <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = color; ctx.lineWidth = 3.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  const p1 = clamp(p * 2.2);
  ctx.moveTo(x, y);
  ctx.lineTo(lerp(x, x + size * 0.36, p1), lerp(y, y + size * 0.38, p1));
  if (p > 0.45) {
    const p2 = clamp((p - 0.45) / 0.55);
    ctx.lineTo(lerp(x + size * 0.36, x + size, p2), lerp(y + size * 0.38, y - size * 0.48, p2));
  }
  ctx.stroke();
  ctx.restore();
}

export function drawStar(ctx, cx, cy, rOuter = 11, rInner = 5, color = '#D8A24A') {
  ctx.save();
  ctx.fillStyle = color; ctx.strokeStyle = '#2B2622'; ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? rOuter : rInner;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// Authentic B2 minimalist round-white-head dot-eye single-line stickman (walking, pointing, or resting)
export function drawB2Stickman(ctx, {
  x, footY, scale = 1, gaze = 1, smile = false, frown = false, blink = false, tiltHead = 0,
  walkPhase = 0, walkAmp = 0,
  leftElbow = [-20, -110], leftHand = [-30, -82],
  rightElbow = [22, -112], rightHand = [36, -92],
  ink = '#2B2622', white = '#FAF8F2',
}) {
  ctx.save();
  ctx.translate(x, footY);
  ctx.scale(scale, scale);

  const hipY = -82, shY = -156, neckY = -168, headY = -198;
  ctx.fillStyle = 'rgba(40, 32, 24, 0.10)';
  ctx.beginPath(); ctx.ellipse(0, 3, 28, 6, 0, 0, Math.PI * 2); ctx.fill();

  ctx.strokeStyle = ink; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const side of [-1, 1]) {
    const ph = walkPhase + (side === 1 ? 0 : Math.PI);
    const stride = Math.sin(ph) * 18 * walkAmp;
    const lift = Math.max(0, -Math.cos(ph)) * 9 * walkAmp;
    const fx = side * (17 * (1 - walkAmp * 0.35)) + stride;
    const fy = -lift;
    const kx = fx * 0.52 + gaze * 3 * walkAmp;
    const ky = (hipY + fy) * 0.5 - lift * 0.35;
    ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(0, hipY); ctx.lineTo(0, neckY); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, shY); ctx.lineTo(leftElbow[0], leftElbow[1]); ctx.lineTo(leftHand[0], leftHand[1]);
  ctx.moveTo(0, shY); ctx.lineTo(rightElbow[0], rightElbow[1]); ctx.lineTo(rightHand[0], rightHand[1]);
  ctx.stroke();

  ctx.save();
  ctx.translate(0, headY);
  ctx.rotate(tiltHead);
  ctx.fillStyle = white;
  ctx.beginPath(); ctx.arc(0, 0, 29, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  const gx = gaze * 6;
  ctx.fillStyle = ink;
  if (blink) {
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(gx - 9, -4); ctx.lineTo(gx - 3, -4);
    ctx.moveTo(gx + 3, -4); ctx.lineTo(gx + 9, -4);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(gx - 6, -4, 1.9, 2.8, 0, 0, Math.PI * 2);
    ctx.moveTo(gx + 7.9, -4);
    ctx.ellipse(gx + 6, -4, 1.9, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  if (smile) ctx.arc(gx + 1, 5, 6.5, 0.2, Math.PI - 0.2);
  else if (frown) ctx.arc(gx + 1, 13, 6.0, Math.PI + 0.25, -0.25);
  else { ctx.moveTo(gx - 4.5, 8); ctx.lineTo(gx + 5.5, 8); }
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

// Register bundled OFL fonts cleanly (preferring native Chalkboard.ttc on macOS for B1/B2, falling back to ComicNeue-Bold on Windows/Linux)
export function registerBundledFonts(skillRoot) {
  const fontDir = path.join(skillRoot, 'assets/fonts');
  const map = [
    ['ArchivoBlack.ttf', 'ArchivoBlack'],
    ['Anton.ttf', 'Anton'],
    ['AmaticSC-Regular.ttf', 'AmaticSC'],
    ['AmaticSC-Bold.ttf', 'AmaticSCBold'],
    ['ComicNeue-Regular.ttf', 'ComicNeue'],
    ['ComicNeue-Bold.ttf', 'ComicNeueBold'],
    ['Poppins-SemiBold.ttf', 'PoppinsSemiBold'],
    ['Poppins-Bold.ttf', 'PoppinsBold'],
    ['Poppins-ExtraBold.ttf', 'PoppinsExtraBold'],
    ['Caveat.ttf', 'Caveat'],
    ['Nunito.ttf', 'Nunito'],
    ['NotoSans.ttf', 'NotoSans'],
  ];
  for (const [f, name] of map) {
    const p = path.join(fontDir, f);
    if (fs.existsSync(p)) GlobalFonts.registerFromPath(p, name);
  }
  const inst = path.join(skillRoot, 'assets/b5/example/assets/fonts/Instrument-Sans-1.ttf');
  if (fs.existsSync(inst)) GlobalFonts.registerFromPath(inst, 'InstrumentSans');
  let chalkPath = path.join(fontDir, 'ComicNeue-Bold.ttf');
  if (process.env.AUTOPILOT_NO_SYSTEM_CHALKBOARD !== '1') {
    for (const sys of ['/System/Library/Fonts/Supplemental/Chalkboard.ttc', '/System/Library/Fonts/Supplemental/ChalkboardSE.ttc']) {
      if (fs.existsSync(sys)) { chalkPath = sys; break; }
    }
  }
  if (fs.existsSync(chalkPath)) {
    GlobalFonts.registerFromPath(chalkPath, 'Chalk');
    GlobalFonts.registerFromPath(chalkPath, 'Chalkboard');
  }
}

// Encode frame-by-frame Canvas animation + mix full BGM/SFX soundtrack!
export async function renderCodeAnimation({
  width = 1280,
  height = 720,
  fps = 30,
  duration,
  drawFrame,
  audioSpec,
  outputMp4Path,
}) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const outDir = path.dirname(path.resolve(outputMp4Path));
  fs.mkdirSync(outDir, { recursive: true });
  const silentMp4 = path.join(outDir, '_silent_video.mp4');
  const mixedAudio = path.join(outDir, '_mixed_audio.m4a');

  const child = spawn('ffmpeg', [
    '-y', '-v', 'error',
    '-f', 'rawvideo', '-pixel_format', 'rgba', '-video_size', `${width}x${height}`, '-framerate', String(fps), '-i', 'pipe:0',
    '-an', '-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p', silentMp4,
  ]);

  const totalFrames = Math.ceil(duration * fps);
  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    ctx.save();
    await drawFrame(ctx, t, f, width, height);
    ctx.restore();
    const ok = child.stdin.write(Buffer.from(canvas.data()));
    if (!ok) await new Promise(r => child.stdin.once('drain', r));
  }
  child.stdin.end();
  await new Promise((res, rej) => child.on('close', c => (c === 0 ? res() : rej(new Error(`ffmpeg video encode exited ${c}`)))));

  mixSoundtrack({ ...audioSpec, duration, outputAudioPath: mixedAudio });
  muxVideoAndAudio(silentMp4, mixedAudio, outputMp4Path);
  fs.unlinkSync(silentMp4);
  return path.resolve(outputMp4Path);
}

// B3 people convey intent with pose and staging. Animals have their own anatomy.
export function drawB3Silhouette(ctx, {head, neck, hip, arms, legs, radius = 38, width = 19, ink = '#F2F2EF'}) {
  ctx.save();
  ctx.fillStyle = ctx.strokeStyle = ink;
  ctx.lineJoin = ctx.lineCap = 'round';
  for (const [from, joints, weight] of [[neck, [hip], width * 1.6],
    ...arms.map(chain => [neck, chain, width]), ...legs.map(chain => [hip, chain, width * 1.1])]) {
    ctx.beginPath(); ctx.moveTo(...from); ctx.lineWidth = weight;
    for (const pt of joints) ctx.lineTo(...pt);
    ctx.stroke();
  }
  ctx.beginPath(); ctx.arc(...head, radius, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
