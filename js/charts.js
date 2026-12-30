// Kleine grafieken als SVG. Eén reeks per grafiek, met de laatste waarde erbij en aanwijzen met je vinger.
const W = 340, H = 170, L = 6, R = 44, T = 18, B = 24;
const d2 = (t) => new Date(t).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' });
function nice(min, max) {
  if (min === max) { const p = Math.abs(min) * 0.1 || 1; min -= p; max += p; }
  const raw = (max - min) / 3, mag = 10 ** Math.floor(Math.log10(raw)), n = raw / mag;
  const st = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  const a = Math.floor(min / st) * st, out = [];
  for (let v = a; v < max + st * 0.999; v += st) out.push(+v.toFixed(6));
  return out;
}
export function line(points, fmt, label) {
  if (points.length < 2) return `<p class="leeg-klein">Na twee sessies zie je hier een lijn.</p>`;
  const ys = points.map((p) => p.y), tk = nice(Math.min(...ys), Math.max(...ys));
  const x0 = points[0].x, x1 = points[points.length - 1].x || 1, y0 = tk[0], y1 = tk[tk.length - 1];
  const X = (x) => L + 4 + ((x - x0) / (x1 - x0 || 1)) * (W - L - R - 8), Y = (y) => H - B - ((y - y0) / (y1 - y0)) * (H - T - B);
  const P = points.map((p) => [X(p.x), Y(p.y)]);
  const end = P[P.length - 1];
  const data = points.map((p, i) => [+P[i][0].toFixed(1), +P[i][1].toFixed(1), fmt(p.y), d2(p.x)]);
  return `<svg class="grafiek" viewBox="0 0 ${W} ${H}" role="img" aria-label="${label}, van ${fmt(ys[0])} naar ${fmt(ys[ys.length - 1])}" data-pts='${JSON.stringify(data).replace(/'/g, '&#39;')}'>
  ${tk.map((v) => `<line class="raster" x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}"/><text class="as" x="${W - R + 6}" y="${Y(v) + 4}">${fmt(v)}</text>`).join('')}
  <text class="as" x="${L}" y="${H - 6}">${d2(x0)}</text><text class="as" x="${W - R}" y="${H - 6}" text-anchor="end">${d2(x1)}</text>
  <polyline class="lijn" points="${P.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')}"/>
  ${P.length <= 24 ? P.map((p) => `<circle class="punt" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3"/>`).join('') : ''}
  <circle class="punt eind" cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="4.5"/>
  <g class="wijzer" visibility="hidden"><line y1="${T - 6}" y2="${H - B}"/><circle r="5.5"/></g></svg>`;
}
export function bars(ws, goal) {
  const max = Math.max(goal, ...ws.map((w) => w.count), 1), n = ws.length, bw = (W - L - R) / n;
  const Y = (v) => H - B - (v / max) * (H - T - B);
  return `<svg class="grafiek" viewBox="0 0 ${W} ${H}" role="img" aria-label="Trainingen per week, laatste ${n} weken">
  <line class="raster" x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}"/>
  ${ws.map((w, i) => { const x = L + i * bw + 2, y = Y(w.count), h = H - B - y; return w.count ? `<path class="staaf${w.count >= goal ? ' vol' : ''}" d="M${x} ${H - B}V${y + Math.min(4, h)}q0-4 4-4h${bw - 12}q4 0 4 4V${H - B}z"><title>Week van ${d2(w.start)}: ${w.count}</title></path>${i === n - 1 ? `<text class="as sterk" x="${x + (bw - 4) / 2}" y="${y - 5}" text-anchor="middle">${w.count}</text>` : ''}` : ''; }).join('')}
  <line class="doellijn" x1="${L}" x2="${W - R}" y1="${Y(goal)}" y2="${Y(goal)}"/><text class="as" x="${W - R + 6}" y="${Y(goal) + 4}">doel ${goal}</text>
  <text class="as" x="${L}" y="${H - 6}">${d2(ws[0].start)}</text><text class="as" x="${W - R}" y="${H - 6}" text-anchor="end">deze week</text></svg>`;
}
// Aanwijzen: dichtstbijzijnde punt tonen
export function bindCharts(root) {
  root.querySelectorAll('svg[data-pts]').forEach((svg) => {
    const pts = JSON.parse(svg.dataset.pts), g = svg.querySelector('.wijzer');
    const read = svg.closest('.grafiekvak')?.querySelector('.aflezen'); const def = read?.innerHTML;
    const move = (e) => {
      const b = svg.getBoundingClientRect(), x = ((e.clientX - b.left) / b.width) * W;
      const p = pts.reduce((a, c) => (Math.abs(c[0] - x) < Math.abs(a[0] - x) ? c : a));
      g.setAttribute('visibility', 'visible'); g.firstElementChild.setAttribute('x1', p[0]); g.firstElementChild.setAttribute('x2', p[0]);
      g.lastElementChild.setAttribute('cx', p[0]); g.lastElementChild.setAttribute('cy', p[1]);
      if (read) read.innerHTML = `<b>${p[2]}</b> <span>${p[3]}</span>`;
    };
    const out = () => { g.setAttribute('visibility', 'hidden'); if (read) read.innerHTML = def; };
    svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', out); svg.addEventListener('pointercancel', out);
  });
}
