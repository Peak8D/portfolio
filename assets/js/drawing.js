// Hero: an engineering-drawing style section of the Clementine nozzle, built from contour_data.json.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
};
const INK = '#17181a', INK2 = '#4d4c48', BLUE = '#2f5d9e';

async function draw() {
  const host = document.getElementById('nozzle-drawing');
  if (!host) return;
  const d = await fetch('./contour_data.json').then(r => r.json());
  const st = d.rpa.map(p => [p[0], p[1]]);
  const L = st[st.length - 1][0];                // 414.95
  const W = 780, H = 440, S = 1.38;              // px per mm
  const x0 = 78, cy = 214;
  const X = x => x0 + x * S, Yu = r => cy - r * S, Yl = r => cy + r * S;
  const WALL = 6.0, ENV = 76.2;
  const outer = st.map(([x, r]) => [x, Math.min(ENV, r + WALL)]);

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' }, host);
  const defs = el('defs', {}, svg);
  const hatch = el('pattern', { id: 'hatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
  el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: INK, 'stroke-width': 0.8 }, hatch);
  for (const [id, path] of [['arr', 'M0,0 L10,3.5 L0,7 z'], ['arrB', 'M0,0 L10,3.5 L0,7 z']]) {
    const m = el('marker', { id, viewBox: '0 0 10 7', refX: 10, refY: 3.5, markerWidth: 8, markerHeight: 6, orient: 'auto-start-reverse' }, defs);
    el('path', { d: path, fill: id === 'arrB' ? BLUE : INK }, m);
  }

  // sheet border + zone ticks
  el('rect', { x: 10, y: 10, width: W - 20, height: H - 20, fill: 'none', stroke: INK, 'stroke-width': 1.2 }, svg);
  for (let i = 1; i < 6; i++) {
    const x = 10 + (W - 20) * i / 6;
    el('line', { x1: x, x2: x, y1: 10, y2: 16, stroke: INK, 'stroke-width': 0.8 }, svg);
    el('line', { x1: x, x2: x, y1: H - 16, y2: H - 10, stroke: INK, 'stroke-width': 0.8 }, svg);
  }

  // envelope (phantom lines)
  for (const y of [Yu(ENV), Yl(ENV)]) {
    el('line', { x1: X(-8), x2: X(L + 8), y1: y, y2: y, stroke: BLUE, 'stroke-width': 0.9, 'stroke-dasharray': '14 3 3 3 3 3' }, svg);
  }
  el('text', { x: X(L + 10), y: Yu(ENV) - 4, fill: BLUE, 'font-size': 10.5 }, svg).textContent = 'Ø152.4 ENVELOPE';

  // hatched wall sections
  const sectionPath = (Y) => {
    const a = st.map(([x, r]) => `${X(x).toFixed(1)},${Y(r).toFixed(1)}`);
    const b = outer.slice().reverse().map(([x, r]) => `${X(x).toFixed(1)},${Y(r).toFixed(1)}`);
    return `M${a.join(' L')} L${b.join(' L')} Z`;
  };
  for (const Y of [Yu, Yl]) {
    el('path', { d: sectionPath(Y), fill: 'url(#hatch)', stroke: INK, 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, svg);
  }
  // injector face
  el('line', { x1: X(0), x2: X(0), y1: Yu(st[0][1]), y2: Yl(st[0][1]), stroke: INK, 'stroke-width': 1.5 }, svg);

  // centerline
  el('line', { x1: X(-14), x2: X(L + 14), y1: cy, y2: cy, stroke: INK2, 'stroke-width': 0.8, 'stroke-dasharray': '18 4 3 4' }, svg);
  el('text', { x: X(-14) - 4, y: cy + 4, 'text-anchor': 'end', fill: INK2, 'font-size': 11 }, svg).textContent = '℄';

  // ---- dimensions ----
  const T = (x, y, s, o = {}) => { const t = el('text', { x, y, fill: INK, 'font-size': 12, 'font-weight': 600, ...o }, svg); t.textContent = s; return t; };
  const dimH = (xa, xb, y, label, yExtFrom) => {
    for (const x of [xa, xb]) el('line', { x1: x, x2: x, y1: yExtFrom, y2: y + (y < yExtFrom ? -4 : 4), stroke: INK, 'stroke-width': 0.6 }, svg);
    el('line', { x1: xa, x2: xb, y1: y, y2: y, stroke: INK, 'stroke-width': 0.7, 'marker-start': 'url(#arr)', 'marker-end': 'url(#arr)' }, svg);
    const tw = label.length * 7 + 8;
    el('rect', { x: (xa + xb) / 2 - tw / 2, y: y - 8, width: tw, height: 15, fill: '#fffefb' }, svg);
    T((xa + xb) / 2, y + 4, label, { 'text-anchor': 'middle' });
  };
  const dimV = (x, ya, yb, label, side = 1) => {
    el('line', { x1: x, x2: x, y1: ya, y2: yb, stroke: INK, 'stroke-width': 0.7, 'marker-start': 'url(#arr)', 'marker-end': 'url(#arr)' }, svg);
    const t = T(x + side * 6, (ya + yb) / 2, label, { 'text-anchor': 'middle', transform: `rotate(-90 ${x + side * 6} ${(ya + yb) / 2})`, dy: side > 0 ? 9 : -3 });
    return t;
  };

  const throatX = d.throat_x, rT = Math.min(...st.map(p => p[1]));
  const exit = st[st.length - 1];
  // overall length (top)
  const yTop = Yu(ENV) - 30;
  dimH(X(0), X(L), yTop, '414.95', Yu(st[0][1] + WALL) - 2);
  // injector to throat (bottom)
  const yBot = Yl(ENV) + 30;
  dimH(X(0), X(throatX), yBot, '287.95', Yl(st[0][1] + WALL) + 2);
  // exit diameter (right)
  const xR = X(L) + 34;
  for (const r of [exit[1]]) {
    el('line', { x1: X(L) + 2, x2: xR + 4, y1: Yu(r), y2: Yu(r), stroke: INK, 'stroke-width': 0.6 }, svg);
    el('line', { x1: X(L) + 2, x2: xR + 4, y1: Yl(r), y2: Yl(r), stroke: INK, 'stroke-width': 0.6 }, svg);
  }
  dimV(xR, Yu(exit[1]), Yl(exit[1]), 'Ø152.16', 1);
  // throat diameter (inside)
  dimV(X(throatX), Yu(rT), Yl(rT), 'Ø68.00', 1);
  // chamber diameter (inside)
  dimV(X(70), Yu(st[0][1]), Yl(st[0][1]), 'Ø132.56', 1);

  // leader: peak wall temperature near the throat
  const hotX = X(throatX - 12), hotY = Yu(rT + 3);
  el('path', { d: `M${hotX},${hotY} L${hotX + 46},${hotY - 64} L${hotX + 120},${hotY - 64}`, fill: 'none', stroke: '#c0392b', 'stroke-width': 0.9 }, svg);
  el('circle', { cx: hotX, cy: hotY, r: 2.6, fill: '#c0392b' }, svg);
  T(hotX + 50, hotY - 69, 'PEAK WALL 662 K', { fill: '#c0392b', 'font-size': 11 });

  // title block
  const tb = { x: W - 10 - 250, y: H - 10 - 62, w: 250, h: 62 };
  el('rect', { x: tb.x, y: tb.y, width: tb.w, height: tb.h, fill: '#fffefb', stroke: INK, 'stroke-width': 1.2 }, svg);
  el('line', { x1: tb.x, x2: tb.x + tb.w, y1: tb.y + 26, y2: tb.y + 26, stroke: INK, 'stroke-width': 0.8 }, svg);
  el('line', { x1: tb.x, x2: tb.x + tb.w, y1: tb.y + 44, y2: tb.y + 44, stroke: INK, 'stroke-width': 0.8 }, svg);
  el('line', { x1: tb.x + 130, x2: tb.x + 130, y1: tb.y + 26, y2: tb.y + tb.h, stroke: INK, 'stroke-width': 0.8 }, svg);
  T(tb.x + 8, tb.y + 18, 'CLEMENTINE · REGEN NOZZLE', { 'font-size': 12.5, 'font-weight': 800 });
  const small = (x, y, s) => T(x, y, s, { 'font-size': 9.5, 'font-weight': 500, fill: INK2 });
  small(tb.x + 8, tb.y + 39, 'REV B · 450 PSI · LOX/EtOH');
  small(tb.x + 138, tb.y + 39, '6061-T6 · mm');
  small(tb.x + 8, tb.y + 57, 'A. RAMIREZ · HSP');
  small(tb.x + 138, tb.y + 57, '2026-10-14 · NTS');
}
draw();
