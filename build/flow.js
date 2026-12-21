// smp web client — the flow chart of a transition system (design 22 §5). Each step of the system (an edge that
// tests nothing) is a box, an answer given a parallelogram; a state whose edges test is a decision diamond with its
// arrows "yes" and "no"; the start and the end are terminals. States that only pass control on are dropped. Laid
// out in layers from Start; a loop's way back runs up on the left, a jump down past several layers on the right.
// Every box and branch keeps the system's edge index (data-e), every decision its state (data-s), so a run can be
// marked on it as on the graph (tsgraph.highlight).
import { GAP_Y, LH, layout } from './flow_layout.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
const WRAP = 30, LANE = 16;
const yes = (e) => e.part === 'then' || e.part === 'enter';

function wrap(text) {
  const words = String(text).split(' '), lines = [];
  let line = '';
  for (const w of words) {
    if (line && (line + ' ' + w).length > WRAP) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w;
  }
  if (line) lines.push(line);
  return lines.slice(0, 4).map((l, i, a) => (i === 3 && a.length < lines.length ? l + ' …' : l));
}

// the chart's nodes and arrows from the system
function chart(ts) {
  const nodes = [], arrows = [];
  const add = (n) => { const lines = n.text ? wrap(n.text) : []; nodes.push({ ...n, lines, id: nodes.length }); return nodes.length - 1; };
  const start = add({ type: 'terminal', text: 'Start' });
  const entry = new Map();
  let end = null;
  for (const s of ts.states) {
    const outs = ts.edges.filter((e) => e.from === s.id);
    const tests = outs.filter((e) => e.kind === 'test');
    if (tests.length) entry.set(s.id, add({ type: 'decision', text: (tests.find(yes) ?? tests[0]).label, s: s.id }));
    else if (!outs.length) { end ??= add({ type: 'terminal', text: 'End', s: s.id }); entry.set(s.id, end); }
    else entry.set(s.id, add({ type: 'junction', s: s.id }));
  }
  arrows.push({ from: start, to: entry.get(0) });
  ts.edges.forEach((e, k) => {
    const from = entry.get(e.from), to = entry.get(e.to);
    if (e.kind === 'test') arrows.push({ from, to, e: k, label: yes(e) ? 'yes' : 'no' });
    else if (e.label && e.label !== 'skip') {
      const box = add({ type: e.kind === 'output' ? 'io' : 'process', text: e.label, e: k });
      arrows.push({ from, to: box, e: k }, { from: box, to, e: k });
    } else arrows.push({ from, to, e: k });
  });
  // a junction with one way out is dropped: what came into it goes where it goes
  for (let changed = true; changed;) {
    changed = false;
    for (const n of nodes) {
      if (n.type !== 'junction' || n.gone) continue;
      const outs = arrows.filter((a) => a.from === n.id);
      if (outs.length !== 1 || outs[0].to === n.id) continue;
      for (const a of arrows) if (a.to === n.id) { a.to = outs[0].to; a.e ??= outs[0].e; }
      arrows.splice(arrows.indexOf(outs[0]), 1);
      n.gone = true;
      changed = true;
    }
  }
  return { nodes: nodes.filter((n) => !n.gone), arrows, start };
}

function shape(n) {
  const { cx, cy, w, h } = n, x = cx - w / 2, y = cy - h / 2;
  if (n.type === 'decision') return svgEl('polygon', { points: `${cx},${y} ${x + w},${cy} ${cx},${y + h} ${x},${cy}` });
  if (n.type === 'io') return svgEl('polygon', { points: `${x + 14},${y} ${x + w},${y} ${x + w - 14},${y + h} ${x},${y + h}` });
  if (n.type === 'junction') return svgEl('circle', { cx, cy, r: 4 });
  return svgEl('rect', { x, y, width: w, height: h, rx: n.type === 'terminal' ? h / 2 : 5 });
}

// draws the flow chart of ts into box; returns the svg (for highlight)
export function drawFlow(box, ts) {
  const { nodes, arrows, byId, height, bands } = layout(chart(ts));
  const svg = svgEl('svg', { class: 'flowchart' });
  const defs = svgEl('defs');
  defs.innerHTML = '<marker id="fah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker>';
  svg.append(defs);
  const span = (a, b) => nodes.filter((n) => n.layer >= Math.min(a, b) && n.layer <= Math.max(a, b));
  let lanesL = 0, lanesR = 0, minX = Infinity, maxX = -Infinity;
  for (const n of nodes) { minX = Math.min(minX, n.cx - n.w / 2); maxX = Math.max(maxX, n.cx + n.w / 2); }
  const below = (layer, k = 0) => bands[layer].bottom + GAP_Y / 3 + 5 * k;     // a gap under a layer
  const above = (layer, k = 0) => bands[layer].top - GAP_Y / 3 - 5 * k;        // … and over one
  const blocked = (x, from, to) => nodes.some((n) => n.layer > from && n.layer < to && Math.abs(n.cx - x) < n.w / 2 + 6);
  const lines = [];
  for (const a of [...arrows].sort((p, q) => Math.abs(byId.get(p.from).layer - byId.get(p.to).layer) - Math.abs(byId.get(q.from).layer - byId.get(q.to).layer))) {
    const s = byId.get(a.from), t = byId.get(a.to);
    const top = t.cy - t.h / 2, bottom = s.cy + s.h / 2, rightX = s.cx + s.w / 2;
    // where it leaves: a decision's "no" from its right corner (a step right, then down into the gap), the rest
    // from the bottom
    const out = a.label === 'no' ? `M${rightX} ${s.cy} H${rightX + 12} V${below(s.layer)}` : `M${s.cx} ${bottom} V${below(s.layer)}`;
    const outX = a.label === 'no' ? rightX + 12 : s.cx;
    let d, lx, ly;
    if (a.back || t.layer <= s.layer) {                 // a way back: down into the gap, left to a lane, up, in
      const lane = Math.min(...span(s.layer, t.layer).map((n) => n.cx - n.w / 2)) - 22 - LANE * lanesL++;
      d = `${out} H${lane} V${t.cy} H${t.cx - t.w / 2 - 2}`;
      minX = Math.min(minX, lane - 10);
    } else if (a.label === 'no' && t.layer === s.layer + 1 && t.cx > rightX + 10) {
      d = `M${rightX} ${s.cy} H${t.cx} V${top - 2}`;   // to the next layer, on the right: straight across and down
    } else if (t.layer === s.layer + 1 || !blocked(outX, s.layer, t.layer) && Math.abs(outX - t.cx) < 1) {
      d = `${out} H${t.cx} V${top - 2}`;                // the next layer, or nothing in between: down
    } else {                                            // past other layers: along a lane on the right, then in
      const lane = Math.max(...span(s.layer + 1, t.layer - 1).map((n) => n.cx + n.w / 2), outX) + 22 + LANE * lanesR++;
      d = `${out} H${lane} V${above(t.layer)} H${t.cx} V${top - 2}`;
      maxX = Math.max(maxX, lane + 10);
    }
    if (a.label === 'no') [lx, ly] = [rightX + 6, s.cy - 6];
    else [lx, ly] = [s.cx + 6, bottom + 14];
    const g = svgEl('g', { class: 'arrow', ...(a.e !== undefined ? { 'data-e': a.e } : {}) });
    g.append(svgEl('path', { d, 'marker-end': 'url(#fah)' }));
    if (a.label) { const tx = svgEl('text', { x: lx, y: ly }); tx.textContent = a.label; g.append(tx); }
    lines.push(g);
  }
  svg.append(...lines);
  for (const n of nodes) {
    const g = svgEl('g', { class: `node ${n.type}`, ...(n.e !== undefined ? { 'data-e': n.e } : {}), ...(n.s !== undefined ? { 'data-s': n.s } : {}) });
    g.append(shape(n));
    const y0 = n.cy - ((n.lines.length - 1) * LH) / 2 + 4;
    n.lines.forEach((l, i) => {
      const tx = svgEl('text', { x: n.cx, y: y0 + i * LH, 'text-anchor': 'middle' });
      tx.textContent = l;
      g.append(tx);
    });
    const tip = svgEl('title');
    tip.textContent = n.text ?? '';
    g.append(tip);
    svg.append(g);
  }
  const w = maxX - minX + 40;
  svg.setAttribute('viewBox', `${minX - 20} 0 ${w} ${height}`);
  svg.setAttribute('width', Math.round(w));
  svg.style.color = 'var(--line-2)';
  box.replaceChildren(svg);
  return svg;
}
