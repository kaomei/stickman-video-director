// Declarative B3 artwork only: no source-code evaluation or SVG/URL loading.
// Shared interpolation keeps rendering and geometric motion checks in agreement.
export function keyState(l, t) {
  const out = {...l};
  for (const prop of ['x', 'y', 'w', 'angle', 'alpha', 'progress', 'scaleX', 'scaleY']) {
    const keys = (l.keys || []).filter(k => k[prop] !== undefined);
    if (!keys.length) continue;
    if (t <= keys[0].t) out[prop] = keys[0][prop];
    else if (t >= keys.at(-1).t) out[prop] = keys.at(-1)[prop];
    else {
      const i = keys.findIndex(k => k.t > t), a = keys[i - 1], b = keys[i];
      const x = Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t)));
      out[prop] = a[prop] + (b[prop] - a[prop]) * x * x * (3 - 2 * x);
    }
  }
  return out;
}
export function* walkLayers(layers) {
  for (const layer of layers) {
    yield layer;
    if (layer.type === 'group') yield* walkLayers(layer.children);
  }
}
const arity = {M: 2, L: 2, Q: 4, C: 6, Z: 0};
// Preview validation must not require media belonging only to an unfinished
// nested branch. Child visibility is still relative to the shot, not the group.
export function visibleLayers(layers, shotStart, end) {
  return layers.filter(l => shotStart + (l.from ?? 0) < end).map(l => l.type === 'group'
    ? {...l, children: visibleLayers(l.children, shotStart, end)} : l)
    .filter(l => l.type !== 'group' || l.children.length);
}
const finite = (v, label, min = -10000, max = 10000) => {
  if (!Number.isFinite(v) || v < min || v > max) throw new Error(`Invalid B3 ${label}`);
};
export function validateB3(layers, television) {
  let count = 0;
  function visit(list, depth) {
    if (!Array.isArray(list) || !list.length || depth > 8) throw new Error('B3 groups need children; maximum nesting is 8');
    for (const l of list) {
      if (++count > 2000 || !l || typeof l !== 'object') throw new Error('Invalid B3 layer tree');
      for (const k of ['pivotX', 'pivotY', 'radius']) if (l[k] !== undefined) finite(l[k], k, k === 'radius' ? 0 : -10000);
      for (const k of ['scaleX', 'scaleY']) if (l[k] !== undefined) finite(l[k], k, 0.001, 100);
      for (const k of ['fill', 'stroke', 'color']) if (l[k] !== undefined && (typeof l[k] !== 'string' || !/^(?:#(?:[a-f\d]{3}|[a-f\d]{4}|[a-f\d]{6}|[a-f\d]{8})|rgba?\([\d\s.,%]+\)|[a-z]{1,20})$/i.test(l[k]))) throw new Error('Invalid B3 color');
      for (const k of ['alpha', 'progress']) if (l[k] !== undefined) finite(l[k], k, 0, 1);
      if (l.lineWidth !== undefined) finite(l.lineWidth, 'line width', 0.001, 200);
      if (l.type === 'group') visit(l.children, depth + 1);
      else if (l.children !== undefined) throw new Error('Only B3 group layers have children');
      if (l.type === 'path') {
        if (!Array.isArray(l.commands) || !l.commands.length || l.commands.length > 1000 || l.commands[0]?.[0] !== 'M') throw new Error('B3 path needs numeric commands beginning with M');
        for (const c of l.commands) if (!Array.isArray(c) || !Object.hasOwn(arity, c[0]) || c.length !== arity[c[0]] + 1 || c.slice(1).some(n => !Number.isFinite(n) || Math.abs(n) > 10000)) throw new Error('Invalid B3 path command');
      }
      if (['rect', 'ellipse'].includes(l.type)) { finite(l.w, 'shape width', 0.001); finite(l.h, 'shape height', 0.001); }
    }
  }
  visit(layers, 0);
  if (television !== undefined) {
    if (!television || typeof television !== 'object' || Array.isArray(television) || Object.keys(television).some(k => !['enabled', 'intensity'].includes(k))) throw new Error('B3 television supports enabled/intensity only');
    if (television.enabled !== undefined && typeof television.enabled !== 'boolean') throw new Error('B3 television enabled must be boolean');
    if (television.intensity !== undefined) finite(television.intensity, 'television intensity', 0, 1);
  }
}
export function drawB3Shape(ctx, l) {
  ctx.beginPath();
  if (l.type === 'path') for (const [op, ...v] of l.commands) {
    if (op === 'M') ctx.moveTo(...v);
    if (op === 'L') ctx.lineTo(...v);
    if (op === 'Q') ctx.quadraticCurveTo(...v);
    if (op === 'C') ctx.bezierCurveTo(...v);
    if (op === 'Z') ctx.closePath();
  }
  else if (l.type === 'rect') ctx.roundRect(0, 0, l.w, l.h, Math.min(l.radius ?? 0, l.w / 2, l.h / 2));
  else ctx.ellipse(l.w / 2, l.h / 2, l.w / 2, l.h / 2, 0, 0, Math.PI * 2);
  if (l.fill !== 'none') { ctx.fillStyle = l.fill || '#dedfdf'; ctx.fill(); }
  if (l.stroke && l.stroke !== 'none') { ctx.strokeStyle = l.stroke; ctx.lineWidth = l.lineWidth ?? 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(); }
}
// One composition-level treatment shared by both orientations. The scratch
// canvas is reused. Keep this module importable without native canvas bindings.
export function televisionFinish(ctx, source, width, height, intensity = 0.45) {
  if (!intensity) return;
  const scale = Math.min(width, height) / 720;
  const amount = intensity <= .45 ? intensity / .45 : 1 + (intensity - .45) * .7;
  const {screen, reduced, diffusion} = source;
  const w = reduced.width, h = reduced.height;
  const work = screen.getContext('2d'), small = reduced.getContext('2d');
  const light = diffusion.getContext('2d');
  // Full-size beam. The diffuse light is deliberately low-frequency, so
  // collect both radii on a smaller surface while preserving edge detail.
  work.save(); work.resetTransform();
  work.globalCompositeOperation = 'copy';
  work.filter = 'blur(' + Math.max(.32, scale * .68) + 'px)';
  work.drawImage(ctx.canvas, 0, 0);
  const beam = work.getImageData(0, 0, width, height).data;
  const original = ctx.getImageData(0, 0, width, height);
  const out = original.data;
  small.imageSmoothingQuality = 'high';
  small.drawImage(ctx.canvas, 0, 0, w, h);
  light.clearRect(0, 0, w, h);
  light.globalCompositeOperation = 'lighter';
  for (const [radius, weight] of [[4.5, .50], [17, .50]]) {
    light.globalAlpha = weight;
    light.filter = 'blur(' + (scale * radius * w / width) + 'px)';
    light.drawImage(reduced, 0, 0);
  }
  work.filter = 'none';
  work.drawImage(diffusion, 0, 0, width, height);
  const spread = work.getImageData(0, 0, width, height).data;
  work.restore();
  // Left side cool, right side warm. Clamp at the ends of each scan line.
  const offset = Math.max(1, Math.ceil(scale * .99));
  const shift = Math.min(.97, amount * scale * .95 / offset);
  const soft = Math.min(1, amount), stride = width * 4;
  const period = Math.max(2, Math.round(scale * 2));
  for (let y = 0; y < height; ++y) {
    const v = 2 * (y + .5) / height - 1;
    const row = .095 * v * v + (y % period ? .034 : 0);
    for (let x = 0, i = y * stride; x < width; ++x, i += 4) {
      const u = 2 * (x + .5) / width - 1;
      const gain = 1 - amount * (row + .078 * u * u);
      const red = beam[i] + shift * (beam[i - Math.min(x, offset) * 4] - beam[i]);
      const blue = beam[i+2] + shift * (beam[i + Math.min(width - x - 1, offset) * 4 + 2] - beam[i+2]);
      for (let c = 0; c < 3; ++c) {
        const k = i + c, value = c === 0 ? red : c === 1 ? beam[k] : blue;
        const core = out[k] + soft * (value - out[k]);
        // Preserve black negative space and overlap grays. Let highlights
        // spill onto adjacent dark pixels without bleaching midtone props.
        const halo = .465 * Math.max(0, spread[k] - 8);
        out[k] = gain * (core + amount * (halo * (1 - .70 * core / 255) - Math.min(5, core * .75)));
      }
      out[i+3] = 255;
    }
  }
  ctx.save(); ctx.resetTransform(); ctx.putImageData(original, 0, 0); ctx.restore();
}

