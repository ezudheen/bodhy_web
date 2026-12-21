// Drawing a reply (design 08 §4, 17 §10): messages as the domain worded them, pictures as generated SVG (never echoed
// text), a program's every view (build/), the chips at the end of every reply. Text is set with textContent only.
import { pictureNode } from './pictures.js';
import { showReply } from './build/reply.js';
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

export function learnerLine(log, text) {
  log.append(el('div', 'msg learner' + (text.includes('\n') ? ' code' : ''), text));
}

// a program reply (design 17 §10): the one view of the build the server chose, drawn as a message; its other views
// and editing it are tiles in the chips' place
function builtReply(views, chat) {
  const box = el('div', 'msg tutor built');
  showReply(box, views.built, { debug: chat.debug, trace: chat.trace });
  return box;
}

// ctx: { send(text): a chat message, debug }
export function tutorReply(log, reply, ctx = { send: () => {}, debug: false }) {
  let n = 0;
  for (const m of reply.messages || []) {
    if (m.kind === 'workbench') continue;
    const d = el('div', 'msg tutor ' + (m.kind || ''), m.text);
    if (m.kind === 'step') d.dataset.n = String(++n);
    if (m.svg) { const s = pictureNode(m.svg); if (s) d.append(s); }
    log.append(d);
  }
  if (reply.views && reply.views.built) log.append(builtReply(reply.views, ctx));
  log.scrollTop = log.scrollHeight;
}

// the tiles: the steps toward the learner's goal, in the server's order, the likeliest first (design 17 §12)
export function chips(box, list, onChip) {
  box.replaceChildren();
  for (const c of list || []) {
    const b = el('button', '', c.label);
    b.type = 'button';
    b.onclick = () => onChip(c);
    box.append(b);
  }
}

// the program pad (design 16): the semi-complete program in a code box; the learner fills the ____ lines and sends
// the whole program. Tab indents two spaces; Ctrl+Enter sends.
export function codePad(log, pad, submit) {
  for (const old of log.querySelectorAll('.codepad')) old.remove();
  const box = el('div', 'msg tutor codepad');
  const area = document.createElement('textarea');
  area.spellcheck = false;
  area.value = pad.template || '';
  area.rows = Math.min(24, Math.max(6, area.value.split('\n').length + 2));
  area.setAttribute('aria-label', pad.language === 'program' ? 'Your C++ program' : 'Your algorithm');
  area.onkeydown = (e) => {
    if (e.key === 'Tab') { e.preventDefault(); area.setRangeText('  ', area.selectionStart, area.selectionEnd, 'end'); }
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send.click(); }
  };
  const send = el('button', 'chip strong', 'Check my program');
  send.type = 'button';
  send.onclick = () => { if (area.value.trim()) { box.remove(); submit(area.value); } };
  const first = area.value.indexOf('____');
  box.append(el('div', 'label', pad.language === 'program' ? 'C++ · fill every ____ · Ctrl+Enter sends' : 'Algorithm · fill every ____ · Ctrl+Enter sends'), area, send);
  log.append(box);
  area.focus();
  if (first >= 0) area.setSelectionRange(first, first + 4);
  box.scrollIntoView({ block: 'nearest' });
}
