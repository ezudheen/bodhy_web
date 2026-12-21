// The debugging view (design 15 §10): each turn's trace, newest first — the sentence read into a raw edge (its slot
// vector), the switch (the input vector's non-zero entries, the ranked targets), every request system exchanged as a
// sequence of states (the context in each) and steps, the open request, the conversation's transition system and the
// learner's state; and the header node's services and calls (design 18). Text is set with textContent only.
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};
const num = (x) => (Math.round(x * 1000) / 1000).toString();

function section(title, open = false) {
  const d = el('details', 'dsec');
  d.open = open;
  d.append(el('summary', '', title));
  return d;
}

// named numbers as bars: [name, value] in [0, 1] (larger values are drawn full)
function bars(pairs) {
  const box = el('div', 'bars');
  for (const [name, v] of pairs) {
    const row = el('div', 'bar');
    const fill = el('span', 'fill');
    fill.style.width = Math.max(1, Math.min(100, Math.abs(v) * 100)) + '%';
    const track = el('span', 'track');
    track.append(fill);
    row.append(el('span', 'name', name), track, el('span', 'val', num(v)));
    box.append(row);
  }
  return box;
}

function edgeView(e) {
  const d = section('Sentence → raw edge', true);
  d.append(el('div', 'kv', `reading: ${e.kind || 'none'}${e.key ? ' · ' + e.key : ''} · score ${num(e.score)}${e.said ? ' · said "' + e.said + '"' : ''}`));
  const slots = Object.entries(e.slots || {});
  if (slots.length) { d.append(el('div', 'label', 'slots (the edge vector)')); d.append(bars(slots)); }
  const subj = Object.entries(e.subject || {}).filter(([, v]) => v);
  if (subj.length) { d.append(el('div', 'label', 'subject score per domain')); d.append(bars(subj)); }
  const sniff = Object.entries(e.sniff || {});
  if (sniff.length) { d.append(el('div', 'label', 'sniff per domain')); d.append(bars(sniff)); }
  return d;
}

function switchView(sw, vector, size) {
  const d = section(`Switch → ${sw.verdict} ${sw.edge || sw.target || ''}`, true);
  d.append(el('div', 'label', 'targets (softmax, disabled edges at 0)'));
  d.append(bars((sw.ranked || []).map((x) => [x.target, x.p])));
  const v = section(`input vector: ${vector.length} non-zero of ${size}`);
  v.append(bars(vector.map((x) => [x.name, x.value])));
  d.append(v);
  return d;
}

// a request system as its states: the context after each step, replayed from the steps
function requestView(r, title) {
  const d = section(`${title} ${r.id} → ${r.target} (${r.goal}): ${r.status}${r.why ? ' — ' + r.why : ''}`, true);
  const ctx = new Map();
  const show = () => [...ctx.entries()].map(([k, v]) => k + ' = ' + v).join(', ') || '∅';
  const seq = el('ol', 'states');
  const state = (i) => { const li = el('li', 'state'); li.append(el('span', 's', 'S' + i), el('span', 'ctx', show())); seq.append(li); };
  // the sender's own variables (known before any step)
  for (const v of r.vars || []) if (v.by === 'learner' && v.value && !(r.steps || []).some((s) => s.var === v.name && s.kind === 'declare')) ctx.set(v.name, v.label || v.value);
  state(0);
  (r.steps || []).forEach((s, i) => {
    const edge = el('li', 'step ' + s.kind);
    edge.textContent = `── ${s.actor} ${s.kind}${s.var ? ' ' + s.var : ''}${s.from ? ' ' + s.from + ' →' : ''}${s.to ? ' ' + s.to : ''}${s.note ? ' (' + s.note + ')' : ''} ──▶`;
    seq.append(edge);
    if (s.kind === 'declare') ctx.set(s.var, '?');
    if (s.kind === 'fill' || s.kind === 'answer' || (s.kind === 'edit' && s.var !== '@target' && isNaN(Number(s.to)))) ctx.set(s.var, s.to);
    if (s.kind === 'narrow' || (s.kind === 'edit' && !isNaN(Number(s.to)))) ctx.set(s.var, '? of ' + s.to);
    if (s.var === '@target') ctx.set('target', s.to);
    state(i + 1);
  });
  d.append(seq);
  const t = el('table', 'vars');
  const head = el('tr');
  for (const h of ['variable', 'sort', 'value', 'candidates', 'by']) head.append(el('th', '', h));
  t.append(head);
  for (const v of r.vars || []) {
    const tr = el('tr');
    const cands = (v.candidates || []).map((c) => c.label || c.value).join(' | ');
    for (const c of [v.name + (v.required ? '' : ' (optional)'), v.sort, v.value ? (v.label || v.value) : '?', cands, v.by]) tr.append(el('td', '', c));
    t.append(tr);
  }
  d.append(el('div', 'label', 'the current context'), t);
  return d;
}

function conversationView(c) {
  const d = section(`Conversation TS: ${(c.edges || []).length} edges`);
  const seq = el('ol', 'states');
  (c.states || []).forEach((st, i) => {
    const li = el('li', 'state');
    li.append(el('span', 's', 'C' + i), el('span', 'ctx', `phase ${st.phase || 'empty'} · open ${st.open || '–'} ${st.open_verb || ''} · asked ${st.asked || '–'}`));
    seq.append(li);
    const e = (c.edges || [])[i];
    if (e) seq.append(el('li', 'step', `── "${e.text.slice(0, 60)}" ${e.kind || ''} ${e.key || ''} → ${(c.targets || [])[i] || ''} ──▶`));
  });
  d.append(seq);
  return d;
}

// the header node (design 18 §5): the services this conversation has needed, by host, and this turn's calls through
// the switch, each with its status history and the results it made
function headerView(h) {
  const d = section(`Header node H0: ${(h.calls || []).length} calls this turn · ${h.nodes} nodes · ${h.dialogue} dialogue edges`);
  const sv = el('ul', 'states');
  for (const [host, list] of Object.entries(h.services || {})) sv.append(el('li', 'state', `${host}: ${list.join(', ')}`));
  d.append(el('div', 'label', 'services needed'), sv);
  const calls = el('ol', 'states');
  for (const c of h.calls || []) {
    const res = (c.results || []).length ? ` → ${c.results.join(', ')}` : '';
    const times = c.count > 1 ? ` ×${c.count}` : '';
    calls.append(el('li', 'step', `${c.id}. ${c.src} → ${c.dst}${times}: ${(c.history || []).join(' → ')}${res}${c.note ? ' (' + c.note + ')' : ''}`));
  }
  d.append(el('div', 'label', 'calls'), calls);
  return d;
}

export function traceTurn(box, t, said) {
  const turn = section(`Turn ${t.turn} · ${said.slice(0, 70)}`, true);
  turn.classList.add('turn');
  if (t.edge) turn.append(edgeView(t.edge));
  if (t.switch) turn.append(switchView(t.switch, t.vector || [], t.vector_size || 0));
  for (const r of t.requests || []) turn.append(requestView(r, 'Request'));
  if (t.open) turn.append(requestView(t.open, 'Open request'));
  if (t.header) turn.append(headerView(t.header));
  if (t.conversation) turn.append(conversationView(t.conversation));
  if (t.learner) {
    const l = section('Learner state');
    l.append(el('pre', 'json', JSON.stringify(t.learner, null, 2)));
    turn.append(l);
  }
  for (const old of box.querySelectorAll(':scope > details.turn')) old.open = false;
  box.prepend(turn);
}
