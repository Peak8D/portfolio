// Inline SVG charts: nozzle contour comparison and wall-temperature history.
const NS = 'http://www.w3.org/2000/svg';
const C = { rpa: '#2f5d9e', fix: '#1f8a5c', org: '#c0392b', ink: '#1b1b1a', ink2: '#4f4e4a', ink3: '#85837d', rule: '#dedbd3' };

function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const fmt = (v, d = 1) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

const tip = document.createElement('div');
tip.className = 'chart-tip';
document.body.appendChild(tip);
function showTip(html, cx, cy) {
  tip.innerHTML = html;
  tip.style.opacity = '1';
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let left = cx + 14, top = cy + 14;
  if (left + w > innerWidth - 8) left = cx - w - 14;
  if (top + h > innerHeight - 8) top = cy - h - 14;
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}
const hideTip = () => { tip.style.opacity = '0'; };

function svgPoint(svg, evt) {
  const pt = svg.createSVGPoint();
  pt.x = evt.clientX; pt.y = evt.clientY;
  return pt.matrixTransform(svg.getScreenCTM().inverse());
}

/* ------------------------------------------------------------------ */
/* Fig. 2: wall radius vs. distance from throat                        */
/* ------------------------------------------------------------------ */
async function contourChart() {
  const host = document.getElementById('chart-contour');
  if (!host) return;
  const d = await fetch('./contour_data.json').then(r => r.json());
  const tx = d.throat_x;
  const rThroat = Math.min(...d.rpa.map(p => p[1]));
  const rpa = [[0, rThroat], ...d.rpa.filter(p => p[0] > tx + 0.01).map(p => [p[0] - tx, p[1]])];
  const series = [
    { name: 'RPA, 80% bell', short: 'RPA', color: C.rpa, pts: rpa },
    { name: 'MOC.m, fixed', short: 'MOC fixed', color: C.fix, pts: d.moc_fixed },
    { name: 'MOC.m, original', short: 'MOC original', color: C.org, pts: d.moc_original, dash: '6 4' },
  ];

  const W = 560, H = 330, m = { l: 46, r: 92, t: 14, b: 44 };
  const X0 = 0, X1 = 180, Y0 = 30, Y1 = 80;
  const x = v => m.l + (v - X0) / (X1 - X0) * (W - m.l - m.r);
  const y = v => H - m.b - (v - Y0) / (Y1 - Y0) * (H - m.t - m.b);

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' }, host);
  const grid = el('g', { class: 'grid' }, svg);
  const axis = el('g', { class: 'axis' }, svg);
  for (let v = 0; v <= X1; v += 30) {
    el('line', { x1: x(v), x2: x(v), y1: m.t, y2: H - m.b }, grid);
    el('text', { x: x(v), y: H - m.b + 18, 'text-anchor': 'middle' }, axis).textContent = v;
  }
  for (let v = Y0; v <= Y1; v += 10) {
    el('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v) }, grid);
    el('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, axis).textContent = v;
  }
  el('text', { x: m.l + (W - m.l - m.r) / 2, y: H - 6, 'text-anchor': 'middle' }, axis).textContent = 'Distance from throat (mm)';
  el('text', { x: 12, y: m.t + (H - m.t - m.b) / 2, 'text-anchor': 'middle', transform: `rotate(-90 12 ${m.t + (H - m.t - m.b) / 2})` }, axis).textContent = 'Radius (mm)';

  // 6 in envelope (r = 76.2 mm)
  el('line', { x1: m.l, x2: W - m.r, y1: y(76.2), y2: y(76.2), stroke: C.ink3, 'stroke-width': 1.25, 'stroke-dasharray': '1.5 3' }, svg);
  el('text', { x: m.l + 6, y: y(76.2) - 6, fill: C.ink2 }, svg).textContent = '6 in limit, r = 76.2';

  for (const s of series) {
    const dAttr = s.pts.map((p, i) => `${i ? 'L' : 'M'}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join('');
    // surface ring so overlapping lines stay legible
    el('path', { d: dAttr, fill: 'none', stroke: '#fcfbf8', 'stroke-width': 5, 'stroke-linejoin': 'round' }, svg);
    el('path', { d: dAttr, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...(s.dash ? { 'stroke-dasharray': s.dash } : {}) }, svg);
    const end = s.pts[s.pts.length - 1];
    el('circle', { cx: x(end[0]), cy: y(end[1]), r: 3.5, fill: s.color, stroke: '#fcfbf8', 'stroke-width': 2 }, svg);
  }
  // direct labels at each exit
  const lab = (s, dx, dy, text) => {
    const end = s.pts[s.pts.length - 1];
    el('text', { x: x(end[0]) + dx, y: y(end[1]) + dy, fill: C.ink }, svg).textContent = text;
  };
  lab(series[0], 8, 16, 'RPA  152.2');
  lab(series[1], 8, 4, 'fixed  138.7');
  lab(series[2], 8, 4, 'original  123.0');
  el('text', { x: W - m.r + 8, y: m.t + 4, fill: C.ink3, 'font-size': 11 }, svg).textContent = 'exit dia. (mm)';

  // hover crosshair
  const cross = el('line', { y1: m.t, y2: H - m.b, stroke: C.ink3, 'stroke-width': 1, opacity: 0 }, svg);
  const dots = series.map(s => el('circle', { r: 4, fill: s.color, stroke: '#fff', 'stroke-width': 1.5, opacity: 0 }, svg));
  const hit = el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b, fill: 'transparent' }, svg);
  const interp = (pts, xv) => {
    if (xv < pts[0][0] || xv > pts[pts.length - 1][0]) return null;
    for (let i = 1; i < pts.length; i++) {
      if (pts[i][0] >= xv) {
        const [xa, ya] = pts[i - 1], [xb, yb] = pts[i];
        return ya + (yb - ya) * ((xv - xa) / ((xb - xa) || 1));
      }
    }
    return null;
  };
  hit.addEventListener('pointermove', e => {
    const p = svgPoint(svg, e);
    const xv = Math.max(X0, Math.min(X1, X0 + (p.x - m.l) / (W - m.l - m.r) * (X1 - X0)));
    cross.setAttribute('x1', x(xv)); cross.setAttribute('x2', x(xv)); cross.setAttribute('opacity', 1);
    let rows = '';
    series.forEach((s, i) => {
      const r = interp(s.pts, xv);
      if (r == null) { dots[i].setAttribute('opacity', 0); rows += `<div><span class="k">${s.short}</span> <span class="v">ended</span></div>`; return; }
      dots[i].setAttribute('cx', x(xv)); dots[i].setAttribute('cy', y(r)); dots[i].setAttribute('opacity', 1);
      rows += `<div><span class="k">${s.short}</span> <span class="v">r = ${fmt(r)} mm</span></div>`;
    });
    showTip(`<div><b>${fmt(xv, 0)} mm</b> past the throat</div>${rows}`, e.clientX, e.clientY);
  });
  hit.addEventListener('pointerleave', () => { cross.setAttribute('opacity', 0); dots.forEach(c => c.setAttribute('opacity', 0)); hideTip(); });
}

/* ------------------------------------------------------------------ */
/* Fig. 3: peak wall temperature per configuration                     */
/* ------------------------------------------------------------------ */
const RUNS = [
  { label: '85 ch, 1.25 × 1.5 mm', t: 1557, note: 'High local convection, insufficient total channel area around throat.' },
  { label: '60 ch, 2 × 2 mm', t: 1030, note: '6.1 MPa inlet. 580 K wall-to-coolant drop vs. 98 K across wall (convection limited).' },
  { label: '6.5 MPa baseline', t: 868, note: 'Over solidus only within the last 10 mm upstream of the throat.' },
  { label: 'Throat-sized full length', t: 809, note: 'Under solidus, but 3.5 MPa jacket drop caused chamber-section boiling.' },
  { label: '228 ch, 6 in envelope', t: 764, note: 'Throat-optimized channel count with radiation; ~10 K boiling margin.' },
  { label: '+ 2% film cooling', t: 740, note: 'Coolant outlet temperature reduced to 484 K.' },
  { label: '+ 5% film cooling', t: 592, note: '428 K coolant outlet at 3.3 MPa inlet (263 K margin below solidus).' },
  { label: '400 psi trade', t: 647.5, note: '69.85 mm throat, 14.60 kN thrust, 232.2 s sea-level Isp.' },
  { label: '500 psi trade', t: 666, note: '162.24 mm exit exceeded 6 in envelope; coolant outlet below chamber pressure.' },
  { label: '450 psi (final)', t: 662, note: 'Final design: 15.78 kN, 235.8 s Isp, 152.16 mm exit, 193 K thermal margin.', final: true },
];

function wallTempChart() {
  const host = document.getElementById('chart-walltemp');
  if (!host) return;
  const rowH = 26, m = { l: 162, r: 18, t: 22, b: 40 };
  const W = 540, H = m.t + RUNS.length * rowH + m.b;
  const X0 = 400, X1 = 1650, LIMIT = 855;
  const x = v => m.l + (Math.min(v, X1) - X0) / (X1 - X0) * (W - m.l - m.r);
  const yc = i => m.t + i * rowH + rowH / 2;

  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img' }, host);
  const grid = el('g', { class: 'grid' }, svg);
  const axis = el('g', { class: 'axis' }, svg);
  for (let v = 400; v <= X1; v += 200) {
    el('line', { x1: x(v), x2: x(v), y1: m.t - 6, y2: H - m.b }, grid);
    el('text', { x: x(v), y: H - m.b + 18, 'text-anchor': 'middle' }, axis).textContent = v.toLocaleString('en-US');
  }
  el('text', { x: m.l + (W - m.l - m.r) / 2, y: H - 6, 'text-anchor': 'middle' }, axis).textContent = 'Peak wall temperature (K)';

  el('line', { x1: x(LIMIT), x2: x(LIMIT), y1: m.t - 14, y2: H - m.b, stroke: C.ink, 'stroke-width': 1.25, 'stroke-dasharray': '4 3' }, svg);
  el('text', { x: x(LIMIT) + 6, y: m.t - 6, fill: C.ink }, svg).textContent = '855 K limit';

  RUNS.forEach((r, i) => {
    const g = el('g', {}, svg);
    const cy = yc(i);
    el('text', { x: m.l - 10, y: cy + 4, 'text-anchor': 'end', fill: r.final ? C.ink : C.ink2, 'font-weight': r.final ? 700 : 400 }, g).textContent = r.label;
    const over = r.t > LIMIT;
    const color = over ? C.org : C.rpa;
    el('line', { x1: x(X0), x2: x(r.t), y1: cy, y2: cy, stroke: over ? '#e3c4bf' : '#c9d3e3', 'stroke-width': 2 }, g);
    if (r.t > X1) {
      el('path', { d: `M${x(X1) - 7},${cy - 5} L${x(X1)},${cy} L${x(X1) - 7},${cy + 5}`, fill: 'none', stroke: color, 'stroke-width': 2 }, g);
      el('text', { x: x(X1) - 12, y: cy - 6, 'text-anchor': 'end', fill: C.org }, g).textContent = `${r.t.toLocaleString('en-US')} K (off scale)`;
    } else {
      el('circle', { cx: x(r.t), cy, r: r.final ? 6 : 5, fill: color, stroke: '#fcfbf8', 'stroke-width': 2 }, g);
      if (r.final) el('text', { x: x(r.t) + 12, y: cy + 4, fill: C.ink, 'font-weight': 700 }, g).textContent = `${r.t} K`;
    }
    const hit = el('rect', { x: 0, y: cy - rowH / 2, width: W, height: rowH, fill: 'transparent' }, g);
    hit.addEventListener('pointermove', e => {
      showTip(`<div><b>${r.label}</b></div><div class="v">${r.t.toLocaleString('en-US')} K${r.t > LIMIT ? ' (over)' : ''}</div><div class="k">${r.note}</div>`, e.clientX, e.clientY);
    });
    hit.addEventListener('pointerleave', hideTip);
  });

  // table view
  const det = document.getElementById('walltemp-table');
  if (det) {
    const rows = RUNS.map(r => `<tr><td>${r.label}</td><td class="num">${r.t.toLocaleString('en-US')} K</td><td>${r.note}</td></tr>`).join('');
    det.insertAdjacentHTML('beforeend', `<table class="data"><thead><tr><th>Configuration</th><th class="num">Peak wall</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table>`);
  }
}

contourChart();
wallTempChart();
