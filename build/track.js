// smp web client — the track and the systems (design 19 §8). The track follows one input: domain X's text → its
// transition system → the domain-independent system as read → completed → domain Y's system → Y's output, with the
// operation on each arrow (matching, lowering, auto-completion, raising, decoding) shown in full when clicked.
import { el } from './api.js';
import { code } from './views.js';
import { detail, drawTs, systemPanel } from './tsgraph.js';
import { compressFlow, requirementFlow } from './reqtrack.js';

const NAMES = { algorithm: 'Algorithm', program: 'C++', logic: 'logic', video: 'video' };
let target = 'program';

function list(items, empty) {
  return items.length ? el('ul', { class: 'notes' }, items.map((x) => el('li', {}, x))) : el('div', { class: 'muted' }, empty);
}

function matching(b) {
  const rows = b.lines.map((l) => el('tr', {},
    el('td', { class: 'how' }, l.how, l.how === 'grammar' ? '' : ` ${Math.round(l.confidence * 100)}%`),
    el('td', {}, l.typed, el('br'), el('span', { class: 'muted' }, '→ ' + l.read),
      ...l.notes.map((n) => el('div', { class: 'note' }, n)),
      l.alternatives?.length ? el('div', { class: 'muted' }, 'nearest rules: ', l.alternatives.map((a) => `${a.rule} ${Math.round(a.p * 100)}%`).join(' · ')) : '')));
  return el('div', {}, el('table', { class: 'reading' }, rows));
}

export function showTrack(box, b) {
  const ex = b.explore, src = ex.source, sys = ex.systems;
  const out = el('div', { class: 'detail' });
  const pick = (title, body) => out.replaceChildren(el('h3', {}, title), body);
  const card = (title, ts, onClick) => {
    const c = el('div', { class: 'card', onclick: onClick }, el('div', {}, title));
    if (ts) { const g = el('div', {}); c.append(g); drawTs(g, ts, { small: true }); }
    return c;
  };
  const op = (name, what, onClick) => el('div', { class: 'op', onclick: onClick }, '↓ ', el('b', {}, name), ' ', el('span', { class: 'muted' }, what));
  const tgt = target === 'video' ? 'program' : target;
  const req = requirementFlow(b, out, pick, card, op);
  const flow = [
    card(`${req.length ? 'requirement' : NAMES[src] + ' input'} · ${b.lines.length} ${req.length ? 'sentence' : 'line'}${b.lines.length === 1 ? '' : 's'}`, null, () => pick(`${NAMES[src]} input`, code(b.lines.map((l) => l.typed).join('\n')))),
    ...(req.length ? req : [op('matching', `${b.lines.filter((l) => l.how !== 'grammar').length} line(s) corrected by the neural encoder`, () => pick('Matching: what was typed → the nearest sentence of the grammar', matching(b)))]),
    card(`TS of ${NAMES[src]}`, sys[src], () => systemPanel(out, sys[src], el('b', {}, `${NAMES[src]}'s transition system`))),
    op('lowering', `level ${ex.ops.lower.level}; names and forms set aside`, () => pick('Lowering to the domain-independent system', list(ex.ops.lower.gaps, 'nothing outside the fragment: every step has a meaning'))),
    card('domain-independent TS, as read', sys.ind_read, () => systemPanel(out, sys.ind_read, el('b', {}, 'DM_IND_TS as read'))),
    op('auto-complete', `${ex.ops.complete.length} thing(s) filled in; ${sys.ind.edges.filter((e) => e.op).length} edge(s) added`, () => pick('Auto-completion: expand, refine, complete', list(ex.ops.complete, 'nothing was missing'))),
    card('domain-independent TS, completed', sys.ind, () => systemPanel(out, sys.ind, el('b', {}, 'DM_IND_TS completed (added edges marked)'))),
    op('raising', `to ${NAMES[tgt]}: ${ex.ops.raise[tgt].length} hole(s) filled`, () => pick(`Raising to ${NAMES[tgt]}`, list(ex.ops.raise[tgt], 'no hole: every name is legal and every type known'))),
    card(`TS of ${NAMES[tgt]}`, sys[tgt], () => systemPanel(out, sys[tgt], el('b', {}, `${NAMES[tgt]}'s transition system`))),
    op('decoding', `by ${target === 'video' ? 'the video grammar' : `the ${NAMES[tgt]} grammar`}`, () => pick('Decoding', el('div', { class: 'muted' }, 'Every line is written by a rule of the target grammar (grammars/*.grammar).'))),
    card(`${NAMES[target]} output`, null, () => pick(`${NAMES[target]} output`, target === 'video'
      ? el('div', {}, `${b.video.frames.length} pictures, one a state of the run from ${b.input || 'no input'}; play them in Simulation.`)
      : code(b[target].output))),
    ...compressFlow(b, pick, card, op),
  ];
  const chips = el('div', { class: 'chips' }, el('span', { class: 'muted' }, 'to: '), ...['algorithm', 'program', 'logic', 'video'].filter((d) => d !== src).map((d) =>
    el('button', { class: 'chip', 'aria-pressed': d === target ? 'true' : 'false', onclick: () => { target = d; showTrack(box, b); } }, NAMES[d])));
  box.replaceChildren(chips, el('div', { class: 'track' }, flow), out);
  flow[1].click();
  if (req.length) flow[2].click();
}

export function showSystems(box, b) {
  const sys = b.explore.systems;
  const order = [['algorithm', 'Algorithm'], ['program', 'C++'], ['logic', 'logic'], ['ind_read', 'independent, as read'], ['ind', 'independent, completed']];
  const panel = el('div', {});
  const chips = el('div', { class: 'chips' }, ...order.filter(([k]) => sys[k]).map(([k, t]) => el('button', {
    class: 'chip', onclick: (ev) => {
      for (const c of chips.children) c.setAttribute('aria-pressed', 'false');
      ev.target.setAttribute('aria-pressed', 'true');
      systemPanel(panel, sys[k], el('b', {}, `${t} transition system`));
    },
  }, t)));
  box.replaceChildren(el('div', { class: 'muted' }, 'The domain-specific systems (states are contexts written in the domain) and the domain-independent one.'), chips, panel);
  chips.children[0]?.click();
}

export { detail };
