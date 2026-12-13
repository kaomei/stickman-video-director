// Official B1 Minimal Hand-Drawn UI & Motion Kit
// Generates borderless Chalkboard step icons, top-accent comparison cards, fingertip callouts,
// pastel sticky-note tiles, and springPop overshoot keyframes for autopilot.mjs B1 projects.
import fs from 'node:fs';
import path from 'node:path';
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { defaultHandFont } from './autopilot-core.mjs';
export { wordAt, relWordAt } from './b-code-motion-kit.mjs';

export function registerB1ChalkFont(skillRoot, family = 'Chalk') {
  const fontPath = defaultHandFont(skillRoot);
  if (!GlobalFonts.registerFromPath(fontPath, family)) {
    throw new Error(`Failed to register B1 chalkboard font: ${fontPath}`);
  }
  return fontPath;
}

export function springPop(t0, dur = 0.42, finalAngle = 0, startAngle = -0.08, startScale = 0.58) {
  const tMid = +(t0 + dur * 0.68).toFixed(3);
  const tEnd = +(t0 + dur).toFixed(3);
  return [
    { t: t0, alpha: 0, scaleX: startScale, scaleY: startScale, angle: startAngle },
    { t: tMid, alpha: 1, scaleX: 1.07, scaleY: 1.07, angle: +(finalAngle + (finalAngle >= 0 ? 0.02 : -0.02)).toFixed(3) },
    { t: tEnd, alpha: 1, scaleX: 1, scaleY: 1, angle: finalAngle },
  ];
}

export function fitBottom(dims, centerX, bottomY = 566, maxH = 402, maxW = 350) {
  const scale = Math.min(maxH / dims.h, maxW / dims.w);
  const w = Math.round(dims.w * scale);
  const h = Math.round(dims.h * scale);
  return { x: Math.round(centerX - w / 2), y: Math.round(bottomY - h), w, h };
}

function saveCanvas(canvas, outPath) {
  fs.mkdirSync(path.dirname(path.resolve(outPath)), { recursive: true });
  fs.writeFileSync(outPath, canvas.toBuffer('image/png'));
  return outPath;
}

export function renderB1MiniArrow({ color = '#9AA0A6', outPath }) {
  const c = createCanvas(64, 40), ctx = c.getContext('2d');
  ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(8, 20); ctx.quadraticCurveTo(30, 16, 52, 20); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(43, 12); ctx.lineTo(54, 20); ctx.lineTo(43, 28); ctx.stroke();
  return saveCanvas(c, outPath);
}

export function renderB1StepIcon({ iconKind = 'task', label = 'STEP', accentColor = '#EC4338', labelColor = '#535353', outPath }) {
  const c = createCanvas(160, 175), ctx = c.getContext('2d');
  if (iconKind === 'task' || iconKind === 'metric') {
    ctx.strokeStyle = '#333638'; ctx.lineWidth = 3.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.roundRect(42, 20, 76, 88, 9); ctx.stroke();
    ctx.strokeStyle = accentColor; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.rect(54, 42, 14, 14); ctx.stroke();
    ctx.strokeStyle = '#9AA0A6'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(76, 49); ctx.lineTo(104, 49); ctx.moveTo(54, 72); ctx.lineTo(104, 72); ctx.moveTo(54, 90); ctx.lineTo(88, 90); ctx.stroke();
  } else if (iconKind === 'clock' || iconKind === 'tabs') {
    ctx.strokeStyle = '#333638'; ctx.lineWidth = 3.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(80, 62, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(80, 62); ctx.lineTo(80, 40); ctx.moveTo(80, 62); ctx.lineTo(96, 62); ctx.stroke();
    if (iconKind === 'tabs') {
      ctx.fillStyle = accentColor;
      ctx.beginPath(); ctx.arc(107, 36, 9, 0, Math.PI * 2); ctx.fill();
    }
  } else if (iconKind === 'replay' || iconKind === 'stall') {
    ctx.fillStyle = 'rgba(236, 67, 56, 0.13)';
    ctx.beginPath(); ctx.arc(80, 60, 35, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = accentColor; ctx.lineWidth = 3.3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(80, 60, 24, 0.3, Math.PI * 1.75); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(94, 36); ctx.lineTo(104, 43); ctx.lineTo(93, 50); ctx.stroke();
  } else if (iconKind === 'check') {
    ctx.fillStyle = 'rgba(63, 163, 108, 0.14)';
    ctx.beginPath(); ctx.arc(80, 60, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#3FA36C'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(64, 61); ctx.lineTo(76, 73); ctx.lineTo(98, 46); ctx.stroke();
  }
  ctx.fillStyle = labelColor; ctx.font = '700 20px Chalk'; ctx.textAlign = 'center';
  ctx.fillText(label, 80, 148);
  return saveCanvas(c, outPath);
}

export function renderB1TopBarCard({
  width = 520,
  height = 280,
  topColor = '#EC4338',
  eyebrow = '',
  eyebrowAlign = 'left',
  eyebrowSize = 20,
  bigTitle = '',
  titleColor = '#EC4338',
  titleSize = 58,
  footer = '',
  footerColor = '#535353',
  footerSize = 22,
  checkmarks = [],
  outPath,
}) {
  const c = createCanvas(width, height), ctx = c.getContext('2d');
  const cw = width - 12, ch = height - 20;
  ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = '#E2E4E8'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.roundRect(6, 10, cw, ch, 16); ctx.fill(); ctx.stroke();
  ctx.fillStyle = topColor;
  ctx.beginPath(); ctx.roundRect(6, 10, cw, 8, [16, 16, 0, 0]); ctx.fill();
  if (eyebrow) {
    ctx.fillStyle = eyebrowAlign === 'center' ? '#20231F' : '#6E7781';
    ctx.font = `${eyebrowAlign === 'center' ? '700' : '400'} ${eyebrowSize}px Chalk`;
    ctx.textAlign = eyebrowAlign;
    ctx.fillText(eyebrow, eyebrowAlign === 'center' ? width / 2 : 34, 56);
  }
  if (bigTitle) {
    ctx.fillStyle = titleColor; ctx.font = `700 ${titleSize}px Chalk`; ctx.textAlign = 'center';
    ctx.fillText(bigTitle, width / 2, Math.round(height * 0.55));
  }
  if (footer) {
    ctx.fillStyle = footerColor; ctx.font = `400 ${footerSize}px Chalk`; ctx.textAlign = 'center';
    ctx.fillText(footer, width / 2, height - 42);
  }
  if (checkmarks.length) {
    ctx.font = '700 21px Chalk'; ctx.fillStyle = topColor; ctx.textAlign = 'left';
    for (const [txt, lx] of checkmarks) {
      ctx.fillText(txt, lx, height - 13);
      const tw = ctx.measureText(txt).width;
      ctx.strokeStyle = topColor; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.moveTo(lx + tw + 10, height - 20); ctx.lineTo(lx + tw + 16, height - 13); ctx.lineTo(lx + tw + 26, height - 29); ctx.stroke();
    }
  }
  return saveCanvas(c, outPath);
}

export function renderB1CalloutPill({
  leftWord = 'LOOP',
  rightWord = 'ALARM',
  borderColor = '#3FA36C',
  bgTint = 'rgba(63, 163, 108, 0.11)',
  textColor = '#2D8A56',
  outPath,
}) {
  const c = createCanvas(276, 110), ctx = c.getContext('2d');
  ctx.fillStyle = bgTint; ctx.strokeStyle = borderColor; ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(8, 16, 258, 62, 18); ctx.fill(); ctx.stroke();
  ctx.fillStyle = textColor; ctx.font = '700 21px Chalk'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText(leftWord, 22, 48);
  const wL = ctx.measureText(leftWord).width;
  const ax0 = Math.max(88, 22 + wL + 10), ax1 = ax0 + 30;
  ctx.strokeStyle = textColor; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(ax0, 48); ctx.lineTo(ax1, 48); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ax1 - 8, 42); ctx.lineTo(ax1 + 1, 48); ctx.lineTo(ax1 - 8, 54); ctx.stroke();
  ctx.fillText(rightWord, ax1 + 10, 48);
  ctx.strokeStyle = borderColor; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(86, 92); ctx.quadraticCurveTo(164, 100, 244, 90); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(234, 83); ctx.lineTo(246, 90); ctx.lineTo(235, 98); ctx.stroke();
  return saveCanvas(c, outPath);
}

export function renderB1StickyTile({
  number = '',
  title = 'TILE',
  subtitle = '',
  bg = '#FFF3B0',
  stroke = '#333638',
  width = 170,
  height = 180,
  tape = true,
  outPath,
}) {
  const c = createCanvas(width, height), ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  ctx.beginPath(); ctx.roundRect(14, 16, width - 22, height - 26, 10); ctx.fill();
  ctx.fillStyle = bg; ctx.strokeStyle = stroke; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.roundRect(10, 10, width - 22, height - 26, 10); ctx.fill(); ctx.stroke();
  if (tape) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(Math.round((width - 48) / 2), 4, 48, 14);
  }
  ctx.textAlign = 'center';
  if (number) {
    ctx.fillStyle = '#6E7781'; ctx.font = '700 22px Chalk';
    ctx.fillText(number, Math.round(width / 2), 46);
  }
  ctx.fillStyle = '#20231F'; ctx.font = `700 ${subtitle ? 29 : 26}px Chalk`;
  if (subtitle) {
    ctx.fillText(title, Math.round(width / 2), Math.round(height * 0.54));
    ctx.fillStyle = '#535353'; ctx.font = '400 20px Chalk';
    ctx.fillText(subtitle, Math.round(width / 2), Math.round(height * 0.75));
  } else {
    ctx.textBaseline = 'middle';
    ctx.fillText(title, Math.round(width / 2), Math.round(height / 2));
  }
  return saveCanvas(c, outPath);
}
