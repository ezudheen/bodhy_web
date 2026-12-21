// smp web client — the vectors (design 19 §8): every line typed, what the encoder read it as, and the other rules or
// request sentences it weighed, as points of the encoder's sentence space projected to two dimensions (PCA). The
// reading is the nearest grammar sentence: a line from each typed point to it, with the cosines.
import { el } from './api.js';

function pca2(vs) {
  const n = vs.length, d = vs[0].length, mean = new Array(d).fill(0);
  for (const v of vs) v.forEach((x, k) => (mean[k] += x / n));
  const X = vs.map((v) => v.map((x, k) => x - mean[k]));
  const comps = [];
  for (let c = 0; c < 2; c++) {
    let w = Array.from({ length: d }, (_, k) => Math.sin(k + 1 + c));
    for (let it = 0; it < 60; it++) {
      const s = X.map((x) => x.reduce((a, xk, k) => a + xk * w[k], 0));
      const nw = new Array(d).fill(0);
      X.forEach((x, i) => x.forEach((xk, k) => (nw[k] += xk * s[i])));
      for (const p of comps) { const dot = nw.reduce((a, x, k) => a + x * p[k], 0); nw.forEach((_, k) => (nw[k] -= dot * p[k])); }
      const norm = Math.hypot(...nw) || 1;
      w = nw.map((x) => x / norm);
    }
    comps.push(w);
  }
  return X.map((x) => comps.map((w) => x.reduce((a, xk, k) => a + xk * w[k], 0)));
}

export function showVectors(box, b) {
  const pts = b.explore.vectors || [];
  if (pts.length < 2) { box.replaceChildren(el('div', { class: 'muted' }, 'Nothing was matched by vectors: every line was read exactly by its grammar.')); return; }
  const xy = pca2(pts.map((p) => p.vec));
  const W = Math.max(520, box.clientWidth || 640), H = 440, pad = 40;
  const xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const sx = (x) => pad + ((x - x0) / (x1 - x0 || 1)) * (W - 2 * pad - 200), sy = (y) => pad + ((y - y0) / (y1 - y0 || 1)) * (H - 2 * pad);
  let g = '';
  pts.forEach((p, i) => {
    if (p.kind === 'typed') return;
    const t = pts.findIndex((q) => q.kind === 'typed' && q.group === p.group);
    if (t >= 0) g += `<line x1="${sx(xy[t][0])}" y1="${sy(xy[t][1])}" x2="${sx(xy[i][0])}" y2="${sy(xy[i][1])}" class="vlink ${p.kind}"/>`;
  });
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  pts.forEach((p, i) => {
    const label = p.label.length > 34 ? p.label.slice(0, 32) + '…' : p.label;
    g += `<g class="vpt ${p.kind}"><title>${esc(p.kind)} · cosine to the typed line ${p.cos.toFixed(3)}\n${esc(p.label)}</title>` +
      `<circle cx="${sx(xy[i][0])}" cy="${sy(xy[i][1])}" r="${p.kind === 'typed' ? 6 : 4.5}"/><text x="${sx(xy[i][0]) + 8}" y="${sy(xy[i][1]) + 4}">${esc(label)}</text></g>`;
  });
  const rows = pts.filter((p) => p.kind !== 'typed').map((p) => el('tr', {}, el('td', { class: 'how' }, p.kind), el('td', {}, p.cos.toFixed(3)), el('td', {}, p.label)));
  box.replaceChildren(
    el('div', { class: 'muted' }, 'The encoder\'s sentence vectors, projected (PCA). ● typed · ● read (the nearest grammar sentence) · ● other candidates. Hover a point for its cosine.'),
    Object.assign(el('div', { class: 'vplot' }), { innerHTML: `<svg viewBox="0 0 ${W} ${H}">${g}</svg>` }),
    el('table', { class: 'reading' }, el('tr', {}, el('td', { class: 'how' }, 'kind'), el('td', { class: 'how' }, 'cosine'), el('td', { class: 'how' }, 'sentence')), rows));
}
