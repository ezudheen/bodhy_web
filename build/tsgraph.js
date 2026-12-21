// smp web client — a transition system drawn as a graph (design 19 §8): states in layers from the start, steps as
// arrows labelled in the system's own domain, loops drawn back on the right. A state shows its context when clicked:
// the path condition, the inputs, the values of the run there; an edge shows its label, how often the run took it,
// and whether completion added it.
import { el } from './api.js';

const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};

function layers(ts) {
  const depth = new Map([[0, 0]]);
  const fwd = ts.edges.filter((e) => e.part !== 'next');
  for (let changed = true, n = 0; changed && n < 400; n++) {
    changed = false;
    for (const e of fwd) {
      if (!depth.has(e.from)) continue;
      const d = depth.get(e.from) + 1;
      if (!depth.has(e.to) || depth.get(e.to) < d) { depth.set(e.to, d); changed = true; }
    }
  }
  const rows = [];
  for (const s of ts.states) {
    const d = depth.get(s.id) ?? 0;
    (rows[d] ||= []).push(s.id);
  }
  return rows;
}

// draws ts into box; small: a thumbnail (no labels); onPick(kind, item) when a state or an edge is clicked
export function drawTs(box, ts, { small = false, onPick = null, title = '' } = {}) {
  const rows = layers(ts);
  const W = small ? 260 : Math.max(520, box.clientWidth || 640), dy = small ? 34 : 66, r = small ? 7 : 13;
  const H = rows.length * dy + 30;
  const pos = new Map();
  rows.forEach((row, d) => row.forEach((id, i) => pos.set(id, { x: ((i + 1) * W * (small ? 1 : 0.7)) / (row.length + 1) + (small ? 0 : 10), y: 20 + d * dy })));
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, class: 'tsg' + (small ? ' small' : ''), ...(small ? {} : { width: W }) });
  const defs = svgEl('defs');
  defs.innerHTML = '<marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker>';
  svg.append(defs);
  ts.edges.forEach((e, k) => {
    const a = pos.get(e.from), b = pos.get(e.to);
    if (!a || !b) return;
    const back = b.y <= a.y;
    const d = back ? `M${a.x + r} ${a.y} C${W * 0.86} ${a.y}, ${W * 0.86} ${b.y}, ${b.x + r} ${b.y}`
      : `M${a.x} ${a.y + r} L${b.x} ${b.y - r - 2}`;
    const cls = `edge ${e.kind} ${e.part}${e.taken ? ' taken' : ''}${e.op ? ' added' : ''}`;
    const g = svgEl('g', { class: cls, 'data-e': k });
    const path = svgEl('path', { d, 'marker-end': 'url(#ah)' });
    const t = svgEl('title');
    t.textContent = `${e.label || e.part}${e.taken ? ` · taken ${e.taken}×` : ''}${e.op ? ' · added by completion' : ''}`;
    g.append(path, t);
    if (!small && e.label && e.part !== 'join') {
      // a branch's leftmost arm is labelled on its left, the others on their right
      const arms = ts.edges.filter((o) => o.from === e.from && o.part !== 'next' && pos.get(o.to) && pos.get(o.to).y > a.y);
      const leftmost = arms.length > 1 && arms.every((o) => pos.get(o.to).x >= b.x);
      const left = !back && (b.x < a.x - 1 || leftmost), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + 4 };
      const tx = back ? svgEl('text', { x: W * 0.87, y: (a.y + b.y) / 2 })
        : svgEl('text', { x: left ? mid.x - 8 : mid.x + 8, y: mid.y, 'text-anchor': left ? 'end' : 'start' });
      tx.textContent = e.label.length > 38 ? e.label.slice(0, 36) + '…' : e.label;
      g.append(tx);
    }
    if (onPick) g.addEventListener('click', () => onPick('edge', e, k));
    svg.append(g);
  });
  for (const s of ts.states) {
    const p = pos.get(s.id);
    const g = svgEl('g', { class: `state${s.visits ? ' visited' : ''}${s.final ? ' final' : ''}${s.id === 0 ? ' start' : ''}`, 'data-s': s.id });
    const c = svgEl('circle', { cx: p.x, cy: p.y, r });
    const t = svgEl('title');
    t.textContent = `q${s.id}${s.values ? ': ' + s.values : ''}`;
    g.append(c, t);
    if (!small) { const n = svgEl('text', { x: p.x, y: p.y + 4, 'text-anchor': 'middle' }); n.textContent = s.id; g.append(n); }
    if (onPick) g.addEventListener('click', () => onPick('state', s));
    svg.append(g);
  }
  box.replaceChildren(...(title ? [el('div', { class: 'muted' }, title)] : []), svg);
  return svg;
}

// the context of a state, or an edge, in words of the system's domain
export function detail(ts, kind, item) {
  if (kind === 'edge') {
    return el('div', { class: 'ctx' },
      el('div', {}, el('b', {}, `q${item.from} → q${item.to}`), ` · ${item.kind} · ${item.part}`),
      el('pre', { class: 'mono' }, item.label || '(join)'),
      el('div', { class: 'muted' }, `taken ${item.taken} time${item.taken === 1 ? '' : 's'} in the run`),
      item.op ? el('div', { class: 'note' }, 'added by completion (not in the system as read)') : '');
  }
  return el('div', { class: 'ctx' },
    el('div', {}, el('b', {}, `state q${item.id}`), item.final ? ' · final' : '', item.id === 0 ? ' · start' : '', ` · reached ${item.visits} time${item.visits === 1 ? '' : 's'} in the run`),
    el('div', { class: 'label muted' }, 'inputs'), el('pre', { class: 'mono' }, ts.inputs.join('\n') || '(none)'),
    el('div', { class: 'label muted' }, 'path condition (the tests on the way here)'), el('pre', { class: 'mono' }, item.path.join('\n') || 'true'),
    el('div', { class: 'label muted' }, 'values the last time the run was here'), el('pre', { class: 'mono' }, item.values || '(not reached)'));
}

// a whole system: the graph, its claims, and the context of what is clicked
export function systemPanel(box, ts, heading) {
  const graph = el('div', { class: 'graph' });
  const info = el('div', {}, el('div', { class: 'muted' }, 'Click a state for its context, an edge for its step.'));
  box.replaceChildren(el('div', {}, heading, el('span', { class: 'muted' }, ` · ${ts.states.length} states, ${ts.edges.length} edges`)), graph,
    ts.claims.length ? el('div', { class: 'muted' }, 'claims: ', ts.claims.join(' · ')) : '', info);
  drawTs(graph, ts, { onPick: (k, x) => info.replaceChildren(detail(ts, k, x)) });
}

// a run as a path through a drawing of ts (its graph or its flow chart: elements carry data-e, an edge's index, and
// data-s, a state's): the edges and states walked up to step k are marked, step k itself as the current one, and the
// edges the path never takes are dimmed
export function highlight(svg, ts, path, k) {
  const walked = new Set(path.slice(0, k + 1));
  const onPath = new Set(path);
  const seen = new Set([0, ...path.slice(0, k + 1).map((e) => ts.edges[e].to)]);
  const now = path[k], here = now === undefined ? 0 : ts.edges[now].to;
  for (const x of svg.querySelectorAll('[data-e]')) {
    const e = Number(x.dataset.e);
    x.classList.toggle('walked', walked.has(e) && e !== now);
    x.classList.toggle('current', e === now);
    x.classList.toggle('offpath', !onPath.has(e));
  }
  for (const x of svg.querySelectorAll('[data-s]')) {
    const s = Number(x.dataset.s);
    x.classList.toggle('walked', seen.has(s) && s !== here);
    x.classList.toggle('current', s === here);
  }
}
