// smp web client — a counterexample as a path (design 22 §4): a refuted claim, the input it fails for, and that run
// followed edge by edge through the algorithm's transition system — on its graph or on its flow chart — with the
// state's context at each step; the input can be simulated.
import { el } from './api.js';
import { detail, drawTs, highlight } from './tsgraph.js';
import { refutedBox } from './views.js';

// the steps of a path, a slider over them, and the drawings (svgs) of ts that are marked as it moves
// atEnd: show the whole path at once, ending at its last step (a counterexample: where the claim fails); otherwise
// nothing is marked until the student steps
export function walker(ts, svgs, what, atEnd = true) {
  const path = ts.path ?? [];
  const list = el('ol', { class: 'steps' });
  const ctx = el('div', {});
  const slider = el('input', { type: 'range', min: 0, max: Math.max(0, path.length - 1), value: 0 });
  const where = el('span', {});
  path.forEach((e, i) => {
    const x = ts.edges[e];
    list.append(el('li', { onclick: () => go(i) }, el('span', { class: 'k' }, `${i + 1}.`),
      `q${x.from} → q${x.to}  `, x.label || '(on)'));
  });
  let k = -1;
  function go(i) {
    k = Math.max(0, Math.min(path.length - 1, i));
    slider.value = k;
    for (const svg of svgs) highlight(svg, ts, path, k);
    [...list.children].forEach((li, j) => { li.classList.toggle('walked', j < k); li.classList.toggle('current', j === k); });
    const cur = list.children[k];
    if (cur) list.scrollTop = Math.max(0, cur.offsetTop - list.offsetTop - list.clientHeight / 3);
    where.textContent = `step ${k + 1} of ${path.length}`;
    const e = ts.edges[path[k]];
    if (e) ctx.replaceChildren(detail(ts, 'state', ts.states[e.to]));
  }
  slider.addEventListener('input', () => go(Number(slider.value)));
  if (!path.length) return el('div', { class: 'muted' }, 'The run takes no step.');
  const box = el('div', {},
    el('div', {}, `The path of ${what}: ${path.length} step${path.length === 1 ? '' : 's'}${ts.cut ? ' (cut: the run is longer)' : ''}.`),
    el('div', { class: 'controls' },
      el('button', { class: 'ctl', 'aria-label': 'First step', onclick: () => go(0) }, '⏮'), el('button', { class: 'ctl', 'aria-label': 'Previous step', onclick: () => go(k - 1) }, '◀'),
      el('button', { class: 'ctl', 'aria-label': 'Next step', onclick: () => go(k + 1) }, '▶'), el('button', { class: 'ctl', 'aria-label': 'Last step', onclick: () => go(path.length - 1) }, '⏭'),
      slider, where),
    el('details', {}, el('summary', {}, 'The steps and the context'), list, ctx));
  if (atEnd) requestAnimationFrame(() => go(path.length - 1));
  else where.textContent = 'press ▶ to follow it';
  return box;
}

// each refuted claim: the run that fails it, as a path on the algorithm's transition system, step by step
export function showCounterexample(box, b) {
  const cex = b.explore.counterexamples ?? [];
  const parts = cex.map((c) => {
    if (!c.ts) return el('div', {}, `"${c.claim}" fails (${c.detail}).`);
    const drawing = el('div', { class: 'graph' });
    const svg = drawTs(drawing, c.ts);
    return el('div', { class: 'cycle' },
      el('div', {}, el('b', {}, `"${c.claim}"`), ` fails for ${c.input}: the run below ends in a state where it is false.`),
      walker(c.ts, [svg], `the input ${c.input}`), drawing);
  });
  box.replaceChildren(refutedBox(b) ?? '', ...parts);
}
