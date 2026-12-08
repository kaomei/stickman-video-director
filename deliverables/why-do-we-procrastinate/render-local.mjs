import { spawn, spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import canvasModule from '../../skills/directing-stickman-videos/node_modules/@napi-rs/canvas/index.js';

const { createCanvas, GlobalFonts } = canvasModule;
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');
const project = path.join(here);
const audioDir = path.join(project, 'audio');
const outputDir = path.join(project, 'output');
const ffmpegName = process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg';
const ffprobeName = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';
const ffmpeg = process.env.FFMPEG_PATH || (
  process.env.FFMPEG_DIR ? path.join(process.env.FFMPEG_DIR, ffmpegName) : ffmpegName
);
const ffprobe = process.env.FFPROBE_PATH || (
  process.env.FFMPEG_DIR ? path.join(process.env.FFMPEG_DIR, ffprobeName) : ffprobeName
);
const musicSource = path.join(
  root,
  'skills',
  'directing-stickman-videos',
  'assets',
  'b-audio-library',
  'audio',
  'music',
  'bgm-getting-it-done.mp3',
);
const libraryRoot = path.join(root, 'skills', 'directing-stickman-videos', 'assets', 'b-audio-library');
const W = 1280;
const H = 720;
const FPS = 30;
const CAPTION_Y = 660;
const CAPTION_MAX_WIDTH = 1160;
const INK = '#1c1c1b';
const PAPER = '#fdfdfc';
const MUTED = '#657067';
const YELLOW = '#f2c84b';
const RED = '#e86d5f';
const GREEN = '#719575';
const BLUE = '#526d83';

mkdirSync(outputDir, { recursive: true });
mkdirSync(path.join(audioDir, 'music'), { recursive: true });
GlobalFonts.registerFromPath(
  path.join(root, 'skills', 'directing-stickman-videos', 'assets', 'fonts', 'NotoSans.ttf'),
  'Noto Sans',
);
GlobalFonts.registerFromPath(
  path.join(root, 'skills', 'directing-stickman-videos', 'assets', 'fonts', 'Caveat.ttf'),
  'Caveat',
);

function run(file, args) {
  const result = spawnSync(file, args, { cwd: project, encoding: 'utf8', windowsHide: true });
  if (result.status !== 0) {
    throw new Error(`${path.basename(file)} failed (${result.status}): ${result.stderr || result.stdout}`);
  }
  return result.stdout.trim();
}

function durationOf(file) {
  const info = JSON.parse(run(ffprobe, [
    '-v', 'error', '-show_entries', 'format=duration', '-of', 'json', file,
  ]));
  return Number(info.format.duration);
}

const scripts = readFileSync(path.join(project, 'narration.txt'), 'utf8')
  .split(/\r?\n\s*\r?\n/)
  .map((text) => text.trim())
  .filter(Boolean);
const sceneAudio = scripts.map((_, index) => path.join(audioDir, `scene-${String(index + 1).padStart(2, '0')}.wav`));
const durations = sceneAudio.map(durationOf);
if (scripts.length !== 6 || sceneAudio.some((file) => !readFileSync(file).length)) {
  throw new Error('Expected six non-empty local SAPI narration clips.');
}

const scenePads = [0.28, 0.28, 0.28, 0.28, 0.28, 0.45];
const sceneDurations = durations.map((duration, index) => duration + scenePads[index]);
const sceneOffsets = [];
let totalDuration = 0;
for (const duration of sceneDurations) {
  sceneOffsets.push(totalDuration);
  totalDuration += duration;
}

const captions = [
  [
    { start: 0.05, end: 2.8, text: 'You have important work due in two days.' },
    { start: 4.1, end: durations[0] - 0.08, text: "Suddenly, you're cleaning your desk." },
  ],
  [
    { start: 0.05, end: 2.65, text: '"Just five minutes to check notifications."' },
    { start: 4.25, end: durations[1] - 0.08, text: "Two hours later, you're watching a video about how paper is made." },
  ],
  [
    { start: 0.05, end: 1.45, text: "Here's the secret:" },
    { start: 1.78, end: 4.75, text: 'your brain runs away from what stresses you' },
    { start: 4.85, end: durations[2] - 0.08, text: 'and runs toward whatever feels good right now.' },
  ],
  [
    { start: 0.05, end: 0.95, text: 'The fix?' },
    { start: 1.75, end: 4.2, text: 'Start with just five minutes.' },
    { start: 4.55, end: durations[3] - 0.08, text: "Don't think about the rest." },
  ],
  [
    { start: 0.05, end: 2.7, text: 'The hardest part is starting.' },
    { start: 3.05, end: durations[4] - 0.08, text: 'After that, the work carries itself.' },
  ],
  [
    { start: 0.05, end: 1.15, text: 'Try it today.' },
    { start: 1.85, end: durations[5] - 0.08, text: 'Just five minutes.' },
  ],
];

const canvas = createCanvas(W, H);
const ctx = canvas.getContext('2d');
ctx.lineJoin = 'round';
ctx.lineCap = 'round';
const contact = createCanvas(1280, 480);
const contactCtx = contact.getContext('2d');
contactCtx.fillStyle = PAPER;
contactCtx.fillRect(0, 0, contact.width, contact.height);

function line(points, color = INK, width = 3) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function curve(start, controls, end, color = INK, width = 3) {
  ctx.beginPath();
  ctx.moveTo(start[0], start[1]);
  ctx.bezierCurveTo(controls[0][0], controls[0][1], controls[1][0], controls[1][1], end[0], end[1]);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function text(value, x, y, font, color = INK, align = 'center') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function roughRect(x, y, w, h, fill = PAPER, stroke = INK, width = 3, radius = 4) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x + 1.5, y - 1, w - 2, h + 1, radius);
  ctx.strokeStyle = `${stroke}55`;
  ctx.lineWidth = Math.max(1, width * 0.42);
  ctx.stroke();
}

function ellipse(x, y, rx, ry, fill = PAPER, stroke = INK, width = 3) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

function background() {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(76,90,105,0.036)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 64) {
    line([[x, 0], [x, 610]], 'rgba(76,90,105,0.036)', 1);
  }
  for (let y = 0; y <= 610; y += 64) {
    line([[0, y], [W, y]], 'rgba(76,90,105,0.036)', 1);
  }
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 610, W, 110);
  line([[0, 610], [W, 610]], 'rgba(76,90,105,0.12)', 1);
}

function title(label, x = 640, y = 72, size = 54, align = 'center', color = INK) {
  text(label, x, y, `600 ${size}px Caveat`, color, align);
}

function captionFor(scene, t) {
  return captions[scene].find((item) => t >= item.start && t <= item.end)?.text || '';
}

function drawCaption(label) {
  if (!label) return;
  ctx.font = '600 34px Noto Sans';
  const width = ctx.measureText(label).width;
  if (width > CAPTION_MAX_WIDTH) {
    throw new Error(`Caption exceeds the B1 landscape line width (${width.toFixed(1)}px): ${label}`);
  }
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, W / 2, CAPTION_Y);
}

function head(x, y, mood = 'worried', tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ellipse(0, 0, 46, 48, PAPER, INK, 3.2);
  curve([-20, -40], [[-24, -61], [-4, -59]], [4, -48], INK, 3);
  curve([1, -47], [[13, -65], [30, -60]], [33, -43], INK, 3);
  ellipse(-12, -2, 4.2, 7, INK, INK, 1);
  ellipse(11, -2, 4.2, 7, INK, INK, 1);
  if (mood === 'worried') {
    curve([-24, -16], [[-16, -24], [-8, -20]], [-4, -17], INK, 2.6);
    curve([5, -17], [[13, -22], [20, -23]], [25, -16], INK, 2.6);
    curve([-12, 21], [[0, 12], [12, 13]], [19, 24], INK, 2.8);
  } else if (mood === 'surprised') {
    curve([-24, -19], [[-16, -31], [-9, -28]], [-4, -22], INK, 2.7);
    curve([5, -22], [[14, -29], [22, -28]], [26, -18], INK, 2.7);
    ellipse(2, 20, 8, 10, PAPER, INK, 2.6);
  } else if (mood === 'focused') {
    curve([-23, -15], [[-16, -18], [-10, -17]], [-4, -14], INK, 2.7);
    curve([5, -14], [[12, -17], [20, -17]], [25, -13], INK, 2.7);
    curve([-12, 21], [[-1, 25], [10, 25]], [18, 19], INK, 2.5);
  } else {
    curve([-23, -17], [[-15, -29], [-8, -27]], [-3, -18], INK, 2.7);
    curve([5, -18], [[14, -27], [21, -25]], [26, -15], INK, 2.7);
    curve([-16, 16], [[-7, 30], [8, 30]], [20, 14], INK, 3);
  }
  ctx.restore();
}

function stickFigure({ x, y, mood = 'worried', tilt = 0, bodyLean = 0, leftHand, rightHand, seated = false, raised = false, typing = false, t = 0 }) {
  const headX = x + bodyLean * 0.25;
  head(headX, y, mood, tilt);
  const shoulderY = y + 52;
  const hipX = x + bodyLean;
  const hipY = y + (seated ? 144 : 164);
  line([[headX, y + 46], [hipX, hipY]], INK, 3.4);
  const leftShoulder = [headX - 18, shoulderY];
  const rightShoulder = [headX + 18, shoulderY];
  const leftElbow = leftHand ? [(leftShoulder[0] + leftHand[0]) / 2 - 5, (leftShoulder[1] + leftHand[1]) / 2] : [hipX - 65, shoulderY + 36];
  const rightElbow = rightHand ? [(rightShoulder[0] + rightHand[0]) / 2 + 5, (rightShoulder[1] + rightHand[1]) / 2] : [hipX + 65, shoulderY + 36];
  if (raised) {
    line([rightShoulder, [headX + 54, y + 7], [headX + 83, y - 36], [headX + 91, y - 75]], INK, 3.4);
    ellipse(headX + 91, y - 77, 7, 10, PAPER, INK, 2);
    for (let i = 0; i < 3; i += 1) {
      line([[headX + 80 + i * 11, y - 89], [headX + 83 + i * 11, y - 100]], YELLOW, 2.5);
    }
  } else {
    line([rightShoulder, rightElbow, rightHand || [hipX + 84, shoulderY + 72]], INK, 3.4);
    if (rightHand) ellipse(rightHand[0], rightHand[1], 8, 6, PAPER, INK, 2.4);
  }
  line([leftShoulder, leftElbow, leftHand || [hipX - 84, shoulderY + 72]], INK, 3.4);
  if (leftHand) ellipse(leftHand[0], leftHand[1], 8, 6, PAPER, INK, 2.4);
  if (seated) {
    line([[hipX, hipY], [hipX - 65, hipY + 45], [hipX - 49, hipY + 151]], INK, 3.4);
    line([[hipX, hipY], [hipX + 42, hipY + 44], [hipX + 82, hipY + 151]], INK, 3.4);
    ellipse(hipX - 43, hipY + 155, 18, 5, PAPER, INK, 2.5);
    ellipse(hipX + 88, hipY + 155, 18, 5, PAPER, INK, 2.5);
  } else {
    const bounce = typing ? Math.sin(t * 11) * 2 : 0;
    line([[hipX, hipY], [hipX - 34, hipY + 72 + bounce], [hipX - 77, hipY + 117]], INK, 3.5);
    line([[hipX, hipY], [hipX + 39, hipY + 73 - bounce], [hipX + 85, hipY + 116]], INK, 3.5);
    ellipse(hipX - 84, hipY + 119, 18, 5, PAPER, INK, 2.6);
    ellipse(hipX + 92, hipY + 118, 18, 5, PAPER, INK, 2.6);
  }
}

function desk(x1, x2, y) {
  line([[x1, y], [x2, y]], INK, 4);
  line([[x1 + 8, y + 4], [x2 - 9, y + 4]], YELLOW, 4);
  line([[x1 + 18, y + 6], [x1 + 18, y + 103]], INK, 4);
  line([[x2 - 18, y + 6], [x2 - 18, y + 103]], INK, 4);
  line([[x1 + 11, y + 103], [x1 + 29, y + 103]], INK, 3);
  line([[x2 - 27, y + 103], [x2 - 9, y + 103]], INK, 3);
}

function chair(x, y) {
  curve([x + 38, y - 70], [[x + 93, y - 88], [x + 109, y - 37]], [x + 99, y + 2], '#666d66', 3);
  curve([x + 46, y - 65], [[x + 83, y - 74], [x + 92, y - 27]], [x + 87, y + 1], '#a0a59e', 2);
  line([[x + 2, y + 3], [x + 103, y + 3], [x + 92, y + 18], [x + 13, y + 18], [x + 2, y + 3]], INK, 3);
  line([[x + 54, y + 18], [x + 54, y + 62]], INK, 3);
  line([[x + 54, y + 62], [x + 17, y + 78]], INK, 2.6);
  line([[x + 54, y + 62], [x + 92, y + 78]], INK, 2.6);
  line([[x + 54, y + 62], [x + 54, y + 84]], INK, 2.6);
  ellipse(x + 13, y + 80, 6, 4, '#fff', INK, 1.8);
  ellipse(x + 96, y + 80, 6, 4, '#fff', INK, 1.8);
  ellipse(x + 54, y + 88, 6, 4, '#fff', INK, 1.8);
}

function laptop(x, y, w = 210, h = 132) {
  roughRect(x, y, w, h, '#fffefa', INK, 3, 5);
  roughRect(x + 11, y + 10, w - 22, h - 24, '#f3f5f3', '#777f78', 1.5, 2);
  line([[x - 10, y + h + 3], [x + w + 11, y + h + 3], [x + w - 3, y + h + 17], [x + 5, y + h + 17], [x - 10, y + h + 3]], INK, 3);
  for (let row = 0; row < 2; row += 1) {
    for (let key = 0; key < 9; key += 1) {
      line([[x + 38 + key * 15, y + h + 7 + row * 4], [x + 47 + key * 15, y + h + 7 + row * 4]], '#767d76', 1);
    }
  }
  for (let row = 0; row < 3; row += 1) {
    line([[x + 34, y + 42 + row * 17], [x + 96 + row * 8, y + 42 + row * 17]], row === 0 ? RED : '#818a83', 2);
  }
  roughRect(x + 132, y + 31, 48, 47, '#fff', '#a7aea8', 1.5, 2);
  line([[x + 140, y + 67], [x + 152, y + 55], [x + 161, y + 62], [x + 175, y + 44]], GREEN, 2.3);
}

function note(x, y, w, h, top, bottom, tilt = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(tilt);
  roughRect(-w / 2, -h / 2, w, h, '#fff7d7', '#8e8258', 2, 2);
  text(top, 0, -h * 0.15, '600 19px Caveat', INK);
  text(bottom, 0, h * 0.19, '700 23px Noto Sans', RED);
  ctx.restore();
}

function phone(x, y, w = 90, h = 156, paperVideo = false, pulse = 0) {
  roughRect(x, y, w, h, '#f8faf9', INK, 3, 14);
  line([[x + 31, y + 12], [x + w - 31, y + 12]], '#717a73', 2);
  ellipse(x + w / 2, y + h - 10, 3, 3, '#818a83', '#818a83', 1);
  if (!paperVideo) {
    text('NOTIFICATIONS', x + w / 2, y + 34, '700 9px Noto Sans', BLUE);
    for (let i = 0; i < 3; i += 1) {
      roughRect(x + 10, y + 47 + i * 28, w - 20, 21, i === 0 ? '#fff1cf' : '#fff', '#adb3ad', 1, 3);
      ellipse(x + 20, y + 57 + i * 28, 4, 4, i === 0 ? RED : GREEN, i === 0 ? RED : GREEN, 1);
      line([[x + 29, y + 54 + i * 28], [x + w - 15, y + 54 + i * 28]], '#7b837c', 1.4);
    }
    if (pulse > 0) {
      ellipse(x + w - 7, y + 19, 6 + pulse * 3, 6 + pulse * 3, 'rgba(232,109,95,.12)', RED, 1.5);
    }
  } else {
    text('HOW PAPER IS MADE', x + w / 2, y + 35, '700 9px Noto Sans', BLUE);
    roughRect(x + 12, y + 47, w - 24, 39, '#f6edce', '#a8a08c', 1, 2);
    for (let i = 0; i < 4; i += 1) ellipse(x + 25 + i * 9, y + 69 + (i % 2) * 3, 3, 4, '#a98b56', '#a98b56', 1);
    line([[x + 20, y + 94], [x + w - 18, y + 94]], GREEN, 2);
    roughRect(x + 25, y + 101, w - 50, 27, '#fff', '#9caa9c', 1.2, 2);
    line([[x + 31, y + 121], [x + w - 31, y + 121]], YELLOW, 3);
  }
}

function clockFace(x, y, r, angle, label) {
  ellipse(x, y, r, r, '#fffdfa', INK, 3);
  ellipse(x, y, r - 10, r - 10, 'rgba(255,255,255,0)', '#d3d5d0', 1.2);
  for (let i = 0; i < 12; i += 1) {
    const a = i * Math.PI / 6 - Math.PI / 2;
    const p1 = [x + Math.cos(a) * (r - 19), y + Math.sin(a) * (r - 19)];
    const p2 = [x + Math.cos(a) * (r - 10), y + Math.sin(a) * (r - 10)];
    line([p1, p2], INK, i % 3 === 0 ? 2.5 : 1.5);
  }
  line([[x, y], [x + Math.cos(angle) * r * 0.56, y + Math.sin(angle) * r * 0.56]], RED, 4);
  line([[x, y], [x + Math.cos(angle + 1.2) * r * 0.38, y + Math.sin(angle + 1.2) * r * 0.38]], BLUE, 3);
  ellipse(x, y, 5, 5, YELLOW, INK, 1.2);
  text(label, x, y + r + 29, '600 24px Caveat', label.includes('2') ? RED : INK);
}

function brain(x, y, scale = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const lobes = [
    [-39, -2, 31, 32], [-10, -24, 34, 30], [20, -20, 31, 29], [43, 4, 28, 30],
    [15, 23, 33, 25], [-19, 24, 32, 27], [-50, 17, 18, 23],
  ];
  for (const [dx, dy, rx, ry] of lobes) ellipse(dx, dy, rx, ry, '#fff8e4', INK, 2.7);
  curve([-4, -43], [[-13, -22], [2, -13]], [-4, 3], RED, 2.4);
  curve([13, -39], [[3, -17], [25, -9]], [13, 12], BLUE, 2.3);
  curve([-36, 7], [[-19, -4], [-18, 16]], [-7, 17], GREEN, 2.2);
  ctx.restore();
}

function monster(x, y, scale = 1, recoil = 0) {
  ctx.save();
  ctx.translate(x - recoil * 24, y);
  ctx.scale(scale, scale);
  ellipse(0, 0, 30, 27, '#f1d7ce', INK, 2.7);
  line([[-17, -17], [-25, -34], [-4, -24]], INK, 2.2);
  line([[16, -17], [24, -32], [25, -12]], INK, 2.2);
  ellipse(-9, -3, 3, 5, INK, INK, 1);
  ellipse(9, -3, 3, 5, INK, INK, 1);
  curve([-10, 12], [[-2, 4], [2, 4]], [11, 12], INK, 2);
  for (let i = 0; i < 3; i += 1) {
    line([[-15 + i * 12, 22], [-19 + i * 12, 31]], INK, 2);
  }
  ctx.restore();
}

function bird(x, y, hop = 0) {
  ctx.save();
  ctx.translate(x, y - hop);
  ellipse(0, 0, 27, 21, '#fff2ca', INK, 2.6);
  ellipse(11, -8, 3, 4, INK, INK, 1);
  line([[24, -1], [39, 3], [24, 7]], RED, 2.5);
  curve([-18, 1], [[-7, -15], [2, -12]], [10, 1], GREEN, 2.5);
  line([[-5, 20], [-8, 30]], INK, 2);
  line([[8, 20], [7, 30]], INK, 2);
  ctx.restore();
}

function timer(x, y, t) {
  ellipse(x, y, 78, 82, '#fff8e7', INK, 3.2);
  ellipse(x, y, 59, 61, '#fffdfa', '#888a81', 2);
  for (let i = 0; i < 12; i += 1) {
    const a = i * Math.PI / 6 - Math.PI / 2;
    const inner = [x + Math.cos(a) * 47, y + Math.sin(a) * 47];
    const outer = [x + Math.cos(a) * 53, y + Math.sin(a) * 53];
    line([inner, outer], INK, 1.5);
  }
  text('5', x, y - 33, '700 18px Noto Sans', GREEN);
  text('10', x + 36, y + 2, '600 10px Noto Sans', MUTED);
  text('30', x, y + 40, '600 10px Noto Sans', MUTED);
  const angle = -Math.PI / 2 + Math.min(1, t / 3.2) * 0.55;
  line([[x, y], [x + Math.cos(angle) * 38, y + Math.sin(angle) * 38]], RED, 3.5);
  ellipse(x, y, 5, 5, YELLOW, INK, 1);
  roughRect(x - 25, y - 99, 50, 17, '#fff8e7', INK, 2, 5);
  line([[x - 12, y - 82], [x - 17, y - 70]], INK, 3);
  line([[x + 12, y - 82], [x + 17, y - 70]], INK, 3);
}

function drawScene(index, t, duration) {
  background();
  const p = Math.max(0, Math.min(1, t / Math.max(duration, 0.01)));
  if (index === 0) {
    title('WHY DO WE PROCRASTINATE?', 640, 67, 55);
    desk(250, 1030, 432);
    note(308, 243, 145, 128, 'DUE IN', '2 DAYS', -0.035);
    laptop(510, 288, 220, 137);
    roughRect(812, 377, 92, 48, '#fffdfa', '#969d95', 1.6, 2);
    line([[826, 391], [885, 391]], '#9a9f98', 1.5);
    line([[826, 402], [870, 402]], '#9a9f98', 1.5);
    const wipe = Math.max(0, Math.min(1, (t - 2.35) / 2.2));
    const handX = 790 + wipe * 116 + Math.sin(t * 8) * (wipe > 0 && wipe < 1 ? 12 : 0);
    line([[295, 568], [990, 568]], 'rgba(80,85,80,0.22)', 1);
    chair(700, 391);
    stickFigure({
      x: 760,
      y: 242,
      mood: wipe > 0.6 ? 'surprised' : 'worried',
      tilt: wipe * 0.09,
      seated: true,
      leftHand: [608, 430],
      rightHand: [handX, 427],
      bodyLean: wipe * 20,
      t,
    });
    ellipse(862, 422, 28, 5, '#fff', INK, 2);
    line([[839, 421], [882, 417], [891, 422]], YELLOW, 4);
    if (wipe > 0.2) {
      curve([820, 452], [[856, 465], [902, 461]], [937, 447], '#a6ada5', 1.8);
      line([[911, 389], [923, 376]], RED, 2);
      line([[930, 396], [946, 391]], RED, 2);
    }
    text('WORK', 614, 315, '600 16px Caveat', BLUE);
  } else if (index === 1) {
    title('JUST FIVE MINUTES...', 390, 91, 56);
    line([[120, 520], [1160, 520]], '#a7aca6', 2);
    stickFigure({
      x: 350,
      y: 272,
      mood: p < 0.45 ? 'worried' : 'surprised',
      tilt: 0.04,
      bodyLean: 10,
      rightHand: [494, 381],
      leftHand: [282, 388],
      t,
    });
    phone(460, 315, 88, 158, p > 0.49, Math.sin(t * 9) * 0.5 + 0.5);
    const timeLabel = p < 0.48 ? '5 MINUTES' : '2 HOURS LATER';
    clockFace(865, 313, 106, -Math.PI / 2 + Math.min(1, p * 1.25) * Math.PI * 1.45, timeLabel);
    line([[582, 395], [682, 395]], '#9ba29a', 2);
    line([[670, 387], [683, 395], [670, 403]], '#9ba29a', 2);
    if (p > 0.48) {
      roughRect(689, 355, 117, 78, '#f4f1e7', '#858d84', 2, 4);
      text('PULP', 720, 374, '600 16px Caveat', BLUE);
      for (let i = 0; i < 4; i += 1) ellipse(712 + i * 13, 399 + (i % 2) * 4, 4, 4, '#a88d5b', '#a88d5b', 1);
      roughRect(724, 409, 51, 18, '#fff', '#9aa599', 1.4, 2);
      line([[736, 422], [766, 422]], YELLOW, 3);
    }
    text('A VIDEO ABOUT PAPER', 865, 466, '600 20px Caveat', MUTED);
  } else if (index === 2) {
    title('YOUR BRAIN HAS TWO PULLS', 640, 72, 53);
    const reveal = Math.min(1, t / 1.2);
    brain(640, 170, 0.8 + reveal * 0.35);
    text('STRESS', 280, 301, '700 17px Noto Sans', RED);
    text('RIGHT NOW', 1002, 301, '700 17px Noto Sans', GREEN);
    roughRect(183, 350, 164, 64, '#fff7d7', '#8e8258', 2, 3);
    text('DUE TOMORROW', 265, 370, '600 18px Caveat', INK);
    text('OPEN THE DOC', 265, 395, '600 15px Caveat', MUTED);
    monster(401, 396, 1.02, Math.sin(t * 3) * 0.25 + 0.4);
    bird(930 + Math.sin(t * 4) * 7, 396, Math.max(0, Math.sin(t * 3.2)) * 11);
    curve([450, 354], [[504, 326], [552, 304]], [585, 307], RED, 3);
    line([[574, 297], [588, 307], [574, 315]], RED, 3);
    curve([696, 307], [[760, 304], [821, 326]], [883, 354], GREEN, 3);
    line([[868, 344], [885, 355], [868, 362]], GREEN, 3);
    stickFigure({
      x: 640,
      y: 320,
      mood: t < duration * 0.55 ? 'worried' : 'focused',
      tilt: Math.sin(t * 1.3) * 0.08,
      bodyLean: Math.sin(t * 1.1) * 14,
      leftHand: [586, 520],
      rightHand: [703, 520],
      t,
    });
  } else if (index === 3) {
    title('MAKE THE FIRST STEP SMALL', 475, 92, 56, 'center', BLUE);
    desk(270, 1010, 448);
    roughRect(337, 356, 168, 70, '#fff7d7', '#8e8258', 2, 4);
    text('FIRST STEP', 421, 380, '600 25px Caveat', INK);
    text('OPEN THE FILE', 421, 405, '600 16px Caveat', MUTED);
    const reach = Math.min(1, Math.max(0, (t - 2.2) / 2.5));
    stickFigure({
      x: 588,
      y: 253,
      mood: reach > 0.4 ? 'focused' : 'worried',
      bodyLean: reach * 43,
      rightHand: [730 + reach * 74, 424 - reach * 22],
      leftHand: [520, 425],
      t,
    });
    timer(889, 356, t);
    title('5 MIN', 889, 488, 30, 'center', RED);
    line([[749, 394], [801, 394]], YELLOW, 3);
    if (reach > 0.55) {
      line([[743, 421], [754, 414], [770, 418]], GREEN, 3);
    }
  } else if (index === 4) {
    title('STARTING IS THE TURNING POINT', 640, 82, 52);
    desk(225, 1055, 447);
    laptop(391, 299, 248, 142);
    text('DRAFT', 516, 340, '600 20px Caveat', BLUE);
    for (let i = 0; i < 4; i += 1) {
      line([[422, 372 + i * 13], [534 + (i % 2) * 36, 372 + i * 13]], '#899188', 1.5);
    }
    const pageCount = Math.min(5, Math.floor(Math.max(0, (t - 0.15) / 0.55)));
    for (let i = 0; i < pageCount; i += 1) {
      const x = 845 + (i % 2) * 5;
      const y = 405 - i * 15;
      roughRect(x, y, 142, 70, i % 2 ? '#fffef9' : '#fff', '#8e948c', 1.7, 2);
      line([[x + 19, y + 18], [x + 119, y + 18]], i === pageCount - 1 ? YELLOW : '#9da39c', 1.6);
      line([[x + 19, y + 33], [x + 104, y + 33]], '#a8ada7', 1.4);
      if (i === pageCount - 1) text('DONE', x + 70, y + 52, '600 16px Caveat', GREEN);
    }
    const typing = Math.sin(t * 12) * 5;
    line([[275, 568], [1010, 568]], 'rgba(80,85,80,0.22)', 1);
    chair(670, 391);
    stickFigure({
      x: 728,
      y: 248,
      mood: t > duration * 0.35 ? 'focused' : 'worried',
      bodyLean: -18,
      typing: true,
      seated: true,
      rightHand: [675, 441 + typing],
      leftHand: [618, 440 - typing],
      t,
    });
    for (let i = 0; i < 3; i += 1) {
      const bx = 655 + i * 26 + Math.sin(t * 14 + i) * 3;
      line([[bx, 460], [bx + 10, 460]], '#7c837d', 1.5);
    }
  } else {
    const underline = Math.max(0, Math.min(1, (t - 1.1) / 1.4));
    title('JUST FIVE MINUTES', 889, 174, 76, 'center', INK);
    line([[685, 214], [685 + underline * 407, 214]], YELLOW, 5);
    stickFigure({
      x: 455,
      y: 264,
      mood: t > 1.5 ? 'happy' : 'focused',
      tilt: -0.08,
      bodyLean: -10,
      raised: true,
      leftHand: [527, 430],
      t,
    });
    timer(875, 367, 3.2);
    title('TODAY', 875, 492, 31, 'center', GREEN);
    for (let i = 0; i < 3; i += 1) {
      const a = -Math.PI / 2 + i * 0.55;
      line([[875 + Math.cos(a) * 101, 367 + Math.sin(a) * 101], [875 + Math.cos(a) * 112, 367 + Math.sin(a) * 112]], i === 1 ? YELLOW : '#a9aea8', 2);
    }
  }
  drawCaption(captionFor(index, t));
}

function sfxSample(kind, localTime) {
  const attack = kind === 'paper' ? 0.04 : 0.003;
  const duration = kind === 'paper' ? 0.28 : kind === 'ping' ? 0.24 : 0.11;
  const n = Math.floor(duration * 44100);
  const samples = new Float32Array(n);
  let state = 0x5a17 + Math.floor(localTime * 1000);
  for (let i = 0; i < n; i += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const noise = ((state / 0xffffffff) * 2 - 1);
    const t = i / 44100;
    const env = t < attack ? t / attack : Math.exp(-(t - attack) * (kind === 'paper' ? 12 : 28));
    let value;
    if (kind === 'ping') {
      value = Math.sin(2 * Math.PI * 880 * t) * 0.55 + Math.sin(2 * Math.PI * 1320 * t) * 0.3;
    } else if (kind === 'paper') {
      value = noise * 0.22 + Math.sin(2 * Math.PI * (360 + 500 * t) * t) * 0.12;
    } else {
      value = noise * 0.35 + Math.sin(2 * Math.PI * 1320 * t) * 0.18;
    }
    samples[i] = value * env;
  }
  return samples;
}

function createSfxFile(events, duration, destination) {
  const rate = 44100;
  const mix = new Float32Array(Math.ceil(duration * rate));
  for (const event of events) {
    const sample = sfxSample(event.kind, event.start);
    const offset = Math.floor(event.start * rate);
    for (let i = 0; i < sample.length && offset + i < mix.length; i += 1) {
      mix[offset + i] += sample[i] * event.gain;
    }
  }
  const buffer = Buffer.alloc(44 + mix.length * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(rate, 24);
  buffer.writeUInt32LE(rate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(mix.length * 2, 40);
  for (let i = 0; i < mix.length; i += 1) {
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i])) * 32767), 44 + i * 2);
  }
  writeFileSync(destination, buffer);
}

const fx = [
  { start: sceneOffsets[0] + 3.15, kind: 'paper', gain: 0.32 },
  { start: sceneOffsets[1] + 0.72, kind: 'ping', gain: 0.26 },
  { start: sceneOffsets[1] + 4.45, kind: 'paper', gain: 0.18 },
  { start: sceneOffsets[2] + 0.82, kind: 'ping', gain: 0.12 },
  { start: sceneOffsets[3] + 2.55, kind: 'click', gain: 0.22 },
  { start: sceneOffsets[4] + 1.2, kind: 'click', gain: 0.16 },
  { start: sceneOffsets[4] + 2.2, kind: 'click', gain: 0.16 },
  { start: sceneOffsets[4] + 3.2, kind: 'click', gain: 0.16 },
  { start: sceneOffsets[4] + 4.05, kind: 'paper', gain: 0.19 },
  { start: sceneOffsets[5] + 2.2, kind: 'ping', gain: 0.12 },
];
const sfxPath = path.join(outputDir, 'original-sfx.wav');
createSfxFile(fx, totalDuration, sfxPath);
const musicPath = path.join(audioDir, 'music', 'bgm-getting-it-done.mp3');
copyFileSync(musicSource, musicPath);

const voiceInputs = sceneAudio.flatMap((file) => ['-i', file]);
const filter = [];
for (let i = 0; i < sceneAudio.length; i += 1) {
  filter.push(`[${i}:a]aresample=44100,apad=pad_dur=${scenePads[i].toFixed(3)},asetpts=PTS-STARTPTS[v${i}]`);
}
filter.push(`${sceneAudio.map((_, i) => `[v${i}]`).join('')}concat=n=6:v=0:a=1[voice]`);
filter.push(`[6:a]aresample=44100,volume=0.08,atrim=duration=${totalDuration.toFixed(3)},afade=t=out:st=${Math.max(0, totalDuration - 1.25).toFixed(3)}:d=1.25[music]`);
filter.push('[7:a]aresample=44100,volume=0.7[sfx]');
filter.push('[voice][music][sfx]amix=inputs=3:duration=longest:dropout_transition=0:normalize=0,alimiter=limit=0.92[audio]');
const masterWav = path.join(outputDir, 'narration-and-sound.wav');
run(ffmpeg, [
  '-y', ...voiceInputs,
  '-stream_loop', '-1', '-i', musicPath,
  '-i', sfxPath,
  '-filter_complex', filter.join(';'),
  '-map', '[audio]', '-ar', '44100', '-ac', '2', '-c:a', 'pcm_s16le',
  masterWav,
]);

const videoOnly = path.join(outputDir, 'picture-only.mp4');
const encoder = spawn(ffmpeg, [
  '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', 'pipe:0',
  '-an', '-c:v', 'libopenh264', '-b:v', '4M', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', videoOnly,
], { cwd: project, windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] });
let encoderError = '';
encoder.stderr.setEncoding('utf8');
encoder.stderr.on('data', (chunk) => { encoderError += chunk; });
encoder.stdin.on('error', (error) => {
  if (error.code !== 'EPIPE') encoderError += `\n${error.message}`;
});
const encoderClosed = new Promise((resolve) => encoder.once('close', resolve));
let frameCount = 0;
for (let scene = 0; scene < scripts.length; scene += 1) {
  const count = Math.round(sceneDurations[scene] * FPS);
  let contactAdded = false;
  for (let frame = 0; frame < count; frame += 1) {
    const t = frame / FPS;
    drawScene(scene, t, durations[scene]);
    if (!contactAdded && frame >= Math.floor(count * 0.52)) {
      const col = scene % 3;
      const row = Math.floor(scene / 3);
      contactCtx.drawImage(canvas, col * 426, row * 240, 426, 240);
      contactCtx.fillStyle = 'rgba(253,253,252,.86)';
      contactCtx.fillRect(col * 426 + 10, row * 240 + 8, 32, 26);
      contactCtx.fillStyle = INK;
      contactCtx.font = '700 16px Noto Sans';
      contactCtx.textAlign = 'center';
      contactCtx.textBaseline = 'middle';
      contactCtx.fillText(String(scene + 1), col * 426 + 26, row * 240 + 21);
      contactAdded = true;
    }
    const pixels = ctx.getImageData(0, 0, W, H).data;
    const buffer = Buffer.from(pixels.buffer, pixels.byteOffset, pixels.byteLength);
    if (!encoder.stdin.write(buffer)) {
      await new Promise((resolve, reject) => {
        const onDrain = () => {
          encoder.removeListener('close', onClose);
          resolve();
        };
        const onClose = (exitCode) => {
          encoder.stdin.removeListener('drain', onDrain);
          reject(new Error(`FFmpeg video encoder exited early (${exitCode}): ${encoderError}`));
        };
        encoder.stdin.once('drain', onDrain);
        encoder.once('close', onClose);
      });
    }
    frameCount += 1;
  }
}
encoder.stdin.end();
const code = await encoderClosed;
if (code !== 0) throw new Error(`FFmpeg video encode failed (${code}): ${encoderError}`);

const finalVideo = path.join(outputDir, 'Why-Do-We-Procrastinate.mp4');
run(ffmpeg, [
  '-y', '-i', videoOnly, '-i', masterWav,
  '-map', '0:v:0', '-map', '1:a:0',
  '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart',
  finalVideo,
]);
const preview = path.join(outputDir, 'preview-20s.mp4');
run(ffmpeg, [
  '-y', '-i', finalVideo, '-t', '20',
  '-c:v', 'libopenh264', '-b:v', '4M', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', preview,
]);

function srtTime(seconds) {
  const millis = Math.round(seconds * 1000);
  const hours = Math.floor(millis / 3600000);
  const minutes = Math.floor((millis % 3600000) / 60000);
  const secs = Math.floor((millis % 60000) / 1000);
  const ms = millis % 1000;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}
const allCues = captions.flatMap((sceneCues, scene) => sceneCues.map((cue) => ({
  start: sceneOffsets[scene] + cue.start,
  end: sceneOffsets[scene] + cue.end,
  text: cue.text,
})));
const normalizeText = (value) => value.replace(/\s+/g, '');
const captionsMatchScript = normalizeText(scripts.join('')) === normalizeText(allCues.map((cue) => cue.text).join(''));
if (!captionsMatchScript) throw new Error('Caption text does not exactly cover the supplied narration.');
writeFileSync(
  path.join(outputDir, 'captions.srt'),
  allCues.map((cue, i) => `${i + 1}\n${srtTime(cue.start)} --> ${srtTime(cue.end)}\n${cue.text}\n`).join('\n'),
  'utf8',
);
writeFileSync(
  path.join(outputDir, 'contact-sheet.png'),
  contact.toBuffer('image/png'),
);

const licensePath = path.join(libraryRoot, 'licenses', 'CC-BY-4.0.txt');
const musicEvidence = path.join(libraryRoot, 'evidence', 'bgm-getting-it-done');
mkdirSync(path.join(outputDir, 'music-rights'), { recursive: true });
copyFileSync(licensePath, path.join(outputDir, 'music-rights', 'CC-BY-4.0.txt'));
copyFileSync(path.join(musicEvidence, 'acquisition.json'), path.join(outputDir, 'music-rights', 'acquisition.json'));
copyFileSync(path.join(musicEvidence, 'official-record.json'), path.join(outputDir, 'music-rights', 'official-record.json'));
writeFileSync(path.join(outputDir, 'music-credits.md'), [
  '"Getting it Done" Kevin MacLeod (incompetech.com)',
  'Licensed under Creative Commons: By Attribution 4.0 License',
  'http://creativecommons.org/licenses/by/4.0/',
  'Source: https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1800004',
  '',
  'Edit notice: trimmed/looped to the film duration, synchronized beneath the narration, mixed at low level, and faded out at the ending. Pitch and tempo were not changed.',
  '',
].join('\n'), 'utf8');

const report = {
  title: 'Why Do We Procrastinate?',
  style: 'B1',
  ratio: '16:9',
  resolution: `${W}x${H}`,
  fps: FPS,
  voice: 'Microsoft Zira Desktop (Windows SAPI; local synthesis)',
  paidOrNetworkGeneration: false,
  sceneDurationsSeconds: durations.map((duration, index) => ({
    scene: index + 1,
    narrationSeconds: Number(duration.toFixed(3)),
    holdSeconds: scenePads[index],
    totalSeconds: Number(sceneDurations[index].toFixed(3)),
  })),
  outputDurationSeconds: Number(totalDuration.toFixed(3)),
  frameCount,
  captions: allCues,
  music: {
    title: 'Getting it Done',
    creator: 'Kevin MacLeod',
    license: 'CC BY 4.0',
    source: 'Bundled verified library asset; trimmed/looped, mixed beneath voice, and faded at ending.',
  },
  sfx: fx.map((event) => ({ ...event, source: 'Procedurally synthesized locally for this film.' })),
  visualMethod: 'Story-specific animated vector line art rendered locally with @napi-rs/canvas.',
  captionsMatchScript,
  captionTimingStatus: 'Semantic phrase cues use measured scene durations and SAPI progress events; timing remains provisional because some SAPI event positions exceed the corresponding WAV duration and the finished mix has not received independent listening review.',
  reviewStatus: 'Pending independent visual/audio review; technical export does not imply sample-equivalent acceptance.',
};
writeFileSync(path.join(outputDir, 'render-report.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');

const storyboard = JSON.parse(readFileSync(path.join(project, 'storyboard.json'), 'utf8'));
const productionManifest = {
  version: 1,
  title: 'Why Do We Procrastinate?',
  style: 'B1',
  ratio: '16:9',
  resolution: `${W}x${H}`,
  fps: FPS,
  renderer: 'render-local.mjs',
  voice: {
    engine: 'Windows System.Speech',
    voice: 'Microsoft Zira Desktop',
    sceneFiles: sceneAudio.map((file) => path.relative(project, file)),
    mixedMaster: 'output/narration-and-sound.wav',
  },
  scenes: scripts.map((narration, index) => ({
    id: `scene-${index + 1}`,
    start: Number(sceneOffsets[index].toFixed(3)),
    end: Number((sceneOffsets[index] + sceneDurations[index]).toFixed(3)),
    narration,
    narrationSeconds: Number(durations[index].toFixed(3)),
    holdSeconds: scenePads[index],
    visual: storyboard.scenes[index].visual,
    motionBeats: storyboard.scenes[index].motion_beats,
    captions: captions[index],
    soundEvents: fx.filter((event) => event.start >= sceneOffsets[index] && event.start < sceneOffsets[index] + sceneDurations[index])
      .map((event) => ({ ...event, sceneTime: Number((event.start - sceneOffsets[index]).toFixed(3)) })),
  })),
  soundPlan: storyboard.sound_notes,
  outputs: {
    final: 'output/Why-Do-We-Procrastinate.mp4',
    preview: 'output/preview-20s.mp4',
    captions: 'output/captions.srt',
    contactSheet: 'output/contact-sheet.png',
    renderReport: 'output/render-report.json',
  },
  review: {
    status: 'pending_independent_visual_audio_review',
    sampleEquivalent: false,
    limitation: 'Local vector rendering was used without an authorized image-generation provider; independent full-playback/listening review is unavailable in this run.',
  },
};
writeFileSync(path.join(outputDir, 'production-manifest.json'), JSON.stringify(productionManifest, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  finalVideo,
  preview,
  contactSheet: path.join(outputDir, 'contact-sheet.png'),
  durationSeconds: Number(durationOf(finalVideo).toFixed(3)),
  previewSeconds: Number(durationOf(preview).toFixed(3)),
  resolution: `${W}x${H}`,
  fps: FPS,
  captions: allCues.length,
}));
