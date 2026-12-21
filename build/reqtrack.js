// smp web client — a requirement's stages in the track (design 20 §7): its sentences read one by one into contexts,
// the story's transition system of contexts, the expansion of its keywords into templates (each line with what wrote
// it) and the autofill; and, for any input, the compression of the system back to a short story.
import { el } from './api.js';
import { code } from './views.js';
import { systemPanel } from './tsgraph.js';

const pct = (x) => `${Math.round(x * 100)}%`;

function sentences(r) {
  return el('table', { class: 'reading' }, r.sentences.map((s, i) => el('tr', {},
    el('td', { class: 'how' }, `S${i + 1} `, s.ok ? pct(s.confidence) : 'refused'),
    el('td', {}, s.typed, el('br'), el('span', { class: 'muted' }, '→ ' + (s.read || '(says nothing new)')),
      el('div', {}, el('b', {}, 'adds '), s.delta), el('div', { class: 'muted' }, 'context after: ', s.context),
      ...s.notes.map((n) => el('div', { class: 'note' }, n)),
      s.candidates.length ? el('details', {}, el('summary', { class: 'muted' }, 'nearest requirement sentences'),
        el('table', { class: 'reading' }, s.candidates.map((c, k) => el('tr', {},
          el('td', { class: 'how' }, pct(c.score)),
          el('td', {}, k === 0 ? el('b', {}, c.sentence) : c.sentence,
            el('div', { class: 'muted' }, `words ${c.words.toFixed(2)} · class ${c.cls.toFixed(2)} · cosine ${c.cos.toFixed(2)} · `,
              c.parts.map((p) => `${p.kind} ${p.key}`).join(' + ')))))))
        : ''))));
}

function expansion(x) {
  return el('div', {},
    el('div', { class: 'muted' }, 'the context, with what autofill took: ', x.context),
    el('table', { class: 'reading' }, x.lines.map((l) => el('tr', {},
      el('td', { class: 'mono' }, l.line), el('td', { class: 'muted' }, '← ' + l.source)))),
    x.notes.length ? el('ul', { class: 'notes' }, x.notes.map((n) => el('li', {}, n))) : '',
    x.sim_input ? el('div', { class: 'muted' }, 'the run: ', x.sim_input.length > 160 ? x.sim_input.slice(0, 158) + '…' : x.sim_input) : '');
}

export function compression(c, checked) {
  return el('div', {},
    el('div', { class: 'muted' }, c.whole ? `one template makes the whole system: {${c.context}}`
      : `${c.segments.filter((s) => s.templ).length} part(s) made by templates, ${c.segments.filter((s) => !s.templ).length} step(s) of no template`),
    el('div', { class: 'label muted' }, 'the short story'), code(c.story),
    c.whole ? '' : el('table', { class: 'reading' }, c.segments.map((s) => el('tr', {},
      el('td', { class: 'how' }, s.templ ? 'template' : 'step', ` ${s.from + 1}–${s.to}`), el('td', {}, s.text)))),
    checked ? el('div', { class: 'note' }, `checked for lists of up to ${checked} items (the run takes the full length)`) : '');
}

// the stages before the domain's system, when the input was read as a requirement (else nothing)
export function requirementFlow(b, out, pick, card, op) {
  const r = b.explore.ops.requirement;
  if (!r || !r.read) return [];
  return [
    op('reading', `${r.sentences.length} sentence(s), each read as a change to the context`, () => pick('Reading: each sentence → the context it adds', sentences(r))),
    ...(r.raw_ts ? [card(`raw TS · ${r.raw_ts.edges.length} sentence edges`, r.raw_ts, () => systemPanel(out, r.raw_ts, el('b', {}, 'stage 1, the raw transition system: one edge a sentence, each read as a whole')))] : []),
    card(`extended TS · ${r.story_ts.states.length} contexts`, r.story_ts, () => systemPanel(out, r.story_ts, el('b', {}, 'stage 2, the extended transition system: the sentences, then the intent\'s edges'))),
    op('expansion', `keywords → templates; ${r.expansion.notes.length} autofill note(s)`, () => pick('Expansion: the keywords\' templates, the data autofilled', expansion(r.expansion))),
    card('expanded story', null, () => pick('The expanded story (the algorithm)', code(r.expansion.story))),
  ];
}

export function compressFlow(b, pick, card, op) {
  const r = b.explore.ops.requirement;
  if (!r || !r.compressed) return [];
  return [
    op('compression', r.compressed.whole ? 'the whole system is one template' : 'parts replaced by their keywords', () => pick('Compression: the system said by its templates\' keywords', compression(r.compressed, r.checked_up_to))),
    el('div', { class: 'card', onclick: () => pick('The short story', compression(r.compressed, r.checked_up_to)) },
      el('div', {}, 'short story'), el('pre', { class: 'mono' }, r.compressed.story)),
  ];
}
