// smp web client — the algorithm, program, proof and reading views (designs 18 §8, 22 §2), drawn as messages; the
// proof shows each refuted claim with the input it fails for.
import { el } from './api.js';

export function status(m) {
  return el('span', { class: `status ${m.status}` }, m.status);
}

// a text as numbered lines; the lines of a proof block greyed
export function code(text, opts = {}) {
  const pre = el('pre', { class: 'code' });
  let inProof = false;
  text.replace(/\n$/, '').split('\n').forEach((line, i) => {
    if (line.trim() === 'proof {') inProof = true;
    const span = el('span', { class: 'ln' + (inProof && opts.proof ? ' proof' : ''), 'data-n': i + 1 }, line || ' ');
    pre.append(span);
    if (inProof && line.trim() === '}') inProof = false;
  });
  return pre;
}

// marks line n (1-based) of a listing, else the first line whose text is the given code line; scrolls the listing
// (not the page) to it
export function mark(pre, line, n = 0) {
  const lines = [...pre.querySelectorAll('.ln')];
  const same = (a, b) => a.trim().replace(/\s*\{$/, '') === b.trim().replace(/\s*\{$/, '');
  const found = n > 0 && lines[n - 1] ? lines[n - 1] : line ? lines.find((ln) => same(ln.textContent, line)) ?? null : null;
  for (const ln of lines) ln.classList.toggle('on', ln === found);
  if (found && pre.scrollHeight > pre.clientHeight) {
    const top = found.offsetTop;                       // pre.code is positioned: offsets are from it
    if (top < pre.scrollTop || top > pre.scrollTop + pre.clientHeight - 30) pre.scrollTop = Math.max(0, top - pre.clientHeight / 3);
  }
  return found;
}

function report(m) {
  return el('details', {}, el('summary', {}, 'The check'), el('div', { class: 'report' }, m.report));
}

// a listing, as a lesson shows code: its status, then its numbered lines (editing it is the Edit it tile: the text
// goes to the learner's box)
export function showAlgorithm(box, b) {
  box.replaceChildren(el('div', {}, status(b.algorithm)), code(b.algorithm.output));
}

export function showProgram(box, b) {
  box.replaceChildren(el('div', {}, status(b.program)), code(b.program.output), report(b.program));
}

// the refuted claims, each with the input it fails for (its run is the "See where it fails" tile)
export function refutedBox(b) {
  const cex = b.explore.counterexamples ?? [];
  if (!cex.length) return null;
  return el('div', { class: 'refuted-box' }, ...cex.map((c) => el('div', {},
    el('span', { class: 'why' }, 'Refuted: '), `"${c.claim}" fails`, c.input ? ` for the input ${c.input}` : ` (${c.detail})`, '.')));
}

export function showProof(box, b) {
  const counts = {};
  for (const c of b.logic.claims) counts[c.verdict] = (counts[c.verdict] || 0) + 1;
  const summary = Object.entries(counts).map(([v, n]) => `${n} ${v}`).join(', ') || 'no claims';
  box.replaceChildren(
    el('div', {}, status(b.logic), `${b.logic.claims.length} claim${b.logic.claims.length === 1 ? '' : 's'}: ${summary}`),
    refutedBox(b) ?? '', code(b.logic.output, { proof: true }), report(b.logic));
}

export function showReading(box, b) {
  const route = { grammar: 'read exactly by the grammar', neural: 'read by the neural reader, line by line',
    example: `a request: the example ${b.example}` }[b.route] || '';
  const rows = b.lines.map((l) => el('tr', {},
    el('td', { class: 'how' }, l.how + (l.how === 'grammar' ? '' : ` ${Math.round(l.confidence * 100)}%`)),
    el('td', {}, l.typed, el('br'), el('span', { class: 'muted' }, '→ ' + l.read),
      ...l.notes.map((n) => el('div', { class: 'note' }, n)))));
  const domain = b.domain ?? '';
  box.replaceChildren(
    el('div', {}, `${domain} — ${route}`),
    el('table', { class: 'reading' }, rows),
    el('div', { class: 'label muted' }, 'Completed'),
    b.notes.length ? el('ul', { class: 'notes' }, b.notes.map((n) => el('li', {}, n))) : el('div', { class: 'muted' }, 'nothing was missing'));
}
