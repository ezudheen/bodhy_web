// The learner's page (design 08 §4): the text box is always there; the pad sits beside it while a question is open;
// chips end every reply, so the product works without typing. Settings: the theme (Ubuntu terminal dark by default)
// and the debugging mode (design 15 §10), which shows each turn's transition systems, contexts and vectors beside the
// chat; off, the page is the clean single column.
import { post, get, del } from './api.js';
import { RELEASE } from './config.js';
import { apply as applyDisplay, drawDisplay } from './settings.js';
import { learnerLine, tutorReply, chips, codePad } from './render.js';
import { traceTurn } from './debug.js';

const $ = (id) => document.getElementById(id);
const log = $('log'), chipBox = $('chips'), text = $('text'), pad = $('pad');
const debugging = () => !RELEASE && document.body.dataset.debug === 'on';
if (RELEASE) { $('debug-on').closest('label').remove(); $('debug').remove(); }   // a release has no debugging mode
// the form of an answer, by its pad's kind: the same words in every subject (design 23 §4.3)
const PAD_FORM = { list: 'a list, e.g. [4, 7, 1]', many: 'a set, e.g. {1, 2}', tuple: 'a pair, e.g. (3, 4)',
  yesno: 'true or false', number: 'a number', fraction: 'a fraction, e.g. 3/4', one: 'one of the choices', formula: 'a formula' };

async function send(body, shown) {
  if (shown) learnerLine(log, shown);
  const reply = await post('/api/turn', debugging() ? { ...body, debug: true } : body);
  if (reply.error) { tutorReply(log, { messages: [{ text: reply.error }] }); return; }
  tutorReply(log, reply, { send: (t) => send({ text: t }, t), debug: debugging(), trace: $('trace') });
  if (reply.debug) traceTurn($('trace'), reply.debug, shown || body.text || body.chip || '');
  chips(chipBox, reply.chips, (c) => send({ chip: c.id }, c.label));
  if (reply.compose) { text.value = reply.compose; grow(); text.focus(); }   // Edit it: the text in the box, to change and send
  const code = reply.pad && reply.pad.kind === 'program';
  pad.hidden = !(reply.pad && reply.pad.kind) || code;
  if (!pad.hidden) { pad.placeholder = PAD_FORM[reply.pad.kind] || 'your answer'; pad.focus(); }
  if (code) codePad(log, reply.pad, (t) => send({ answer: t }, t));
  if (reply.phase) {
    const g = reply.goal || {};
    const has = reply.phase === 'goal';
    $('goal-text').textContent = has ? 'Goal: ' + (g.title || (g.program ? g.program + (g.term ? ' · ' + g.term : '') : g.feature || 'a topic')) : 'No goal';
    $('goal-remove').hidden = !has;
  }
  progressDots(reply.phase === 'goal' ? reply.progress : null);
  if ('now' in reply) cards(reply.now, reply.next);
  if ('plan' in reply) chapters(reply.phase === 'goal' ? reply.plan : []);
}

// the Now and Next cards (www.bodhy.io): what is open (a lesson or a question) and the plan's next topic
function card(id, c, none) {
  const has = !!(c && c.title);
  $(id).classList.toggle('empty', !has);
  $(id + '-text').textContent = has ? c.title : none;
  $(id + '-kind').textContent = has ? c.kind || '' : '';
}
function cards(now, next) {
  card('now', now, 'nothing yet');
  card('next', next, 'nothing yet');
}

// the chapters at the left: the goal's plan, the mastered with a filled round, the open one bold; a click asks to
// learn it. Achievements lists the mastered. On a phone one line shows the current chapter and opens the list.
function chapters(plan) {
  const ol = $('chapters'), line = $('chapters-line');
  ol.replaceChildren();
  let cur = -1;
  const done = [];
  plan.forEach((c, i) => {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'chapter' + (c.done ? ' done' : '') + (c.current ? ' current' : '') });
    b.append(Object.assign(document.createElement('span'), { className: 'dot' }), document.createTextNode(c.title));
    if (c.current) { cur = i; b.setAttribute('aria-current', 'step'); }
    b.onclick = () => { ol.classList.remove('open'); send({ text: 'teach me ' + c.title }, c.title); };
    const li = document.createElement('li');
    li.append(b);
    ol.append(li);
    if (c.done) done.push(c.title);
  });
  if (cur < 0) cur = plan.findIndex((c) => !c.done);
  line.hidden = plan.length === 0;
  line.textContent = plan.length ? `Chapter ${cur + 1} / ${plan.length}: ${plan[cur] ? plan[cur].title : ''} ▾` : '';
  $('achieved').textContent = plan.length ? `Mastered ${done.length} of ${plan.length} in your goal.` : (done.length ? '' : 'Nothing mastered yet.');
  $('achieved-list').replaceChildren(...done.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
}
$('chapters-line').onclick = () => {
  const open = $('chapters').classList.toggle('open');
  $('chapters-line').setAttribute('aria-expanded', open ? 'true' : 'false');
};

// the goal's progress as dots: one a feature of the plan (at most 30, each then standing for several), filled when
// mastered; none without a goal
function progressDots(p) {
  const box = $('dots');
  box.replaceChildren();
  box.hidden = !(p && p.of > 0);
  if (box.hidden) return;
  const n = Math.min(p.of, 30), filled = Math.round((p.mastered / p.of) * n);
  for (let i = 0; i < n; i++) box.append(Object.assign(document.createElement('span'), { className: i < filled ? 'dot on' : 'dot' }));
  box.title = box.ariaLabel = `Mastered ${p.mastered} of ${p.of}`;
}

// the composer (design 17 §10): one box for a chat line and for code — an algorithm, C++ or logic, several lines —
// sent to the same chat. Enter sends, Shift+Enter starts a new line (on a touch screen Enter starts a new line and the
// button sends); text of several lines is shown as code (a
// monospace font, Tab indents), and keeps its indentation.
const multiline = () => text.value.includes('\n');
const touch = window.matchMedia('(pointer: coarse)').matches;
function grow() {
  text.classList.toggle('code', multiline());
  text.style.height = 'auto';
  text.style.height = Math.min(text.scrollHeight, window.innerHeight * 0.4) + 'px';
}
text.oninput = grow;
text.onkeydown = (e) => {
  if (e.key === 'Tab' && multiline()) { e.preventDefault(); text.setRangeText('  ', text.selectionStart, text.selectionEnd, 'end'); return; }
  // a phone's keyboard has no Shift+Enter: there Enter starts a new line, and the arrow button sends
  if (e.key === 'Enter' && !e.shiftKey && !touch) { e.preventDefault(); $('say').requestSubmit(); }
};

$('say').onsubmit = (e) => {
  e.preventDefault();
  if (!pad.hidden && pad.value.trim()) { const v = pad.value.trim(); pad.value = ''; send({ answer: v }, v); return; }
  const t = multiline() ? text.value.replace(/\s+$/, '') : text.value.trim();   // code keeps its indentation
  if (!t.trim()) return;
  text.value = '';
  grow();
  send({ text: t }, t);
};

function applySettings() {
  applyDisplay();                                 // theme, colours, size, font (settings.js, as www.bodhy.io's)
  drawDisplay($('display-settings'));
  document.body.dataset.debug = !RELEASE && localStorage.getItem('debug') === 'on' ? 'on' : 'off';
  if (!RELEASE) $('debug').hidden = !debugging();
  if (!RELEASE) $('debug-on').checked = debugging();
}
// the tabs (as www.bodhy.io): a tab opens its panel in column one, above the tabs; one at a time; a second click,
// Esc or a click outside column one folds it. No popups.
const tabs = [...document.querySelectorAll('.tabs [data-tab]')];
function openTab(name) {
  for (const t of tabs) {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-expanded', on ? 'true' : 'false');
    $('panel-' + t.dataset.tab).hidden = !on;
  }
}
for (const t of tabs) t.onclick = (e) => openTab(t.getAttribute('aria-expanded') === 'true' ? null : t.dataset.tab);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') openTab(null); });
document.addEventListener('click', (e) => { if (e.target.isConnected && !e.target.closest('.tabs')) openTab(null); });
if (!RELEASE) $('debug-on').onchange = () => { localStorage.setItem('debug', $('debug-on').checked ? 'on' : 'off'); applySettings(); };
if (!RELEASE) $('debug-clear').onclick = () => $('trace').replaceChildren();
// a panel's button that says something: sent as a chat line, and the panel folds
for (const b of document.querySelectorAll('.panel [data-say]')) b.onclick = () => { openTab(null); send({ text: b.dataset.say }, b.textContent); };
$('forget').onclick = async () => {               // asked in its panel: the button there is the confirmation
  await del('/api/me');                          // the session, its records and the cookie: gone, nothing exported
  localStorage.clear();                          // the settings kept in this browser too
  location.reload();                             // a fresh start
};

applySettings();
if (!localStorage.getItem('noticed')) { openTab('help'); localStorage.setItem('noticed', '1'); }   // the notice, once
send({ text: 'hello' });

// the site's name as wide as its tagline (v2 design 19 §14): its size measured from the two widths, again when the
// fonts arrive or the tagline's width changes
function fit() {
  const site = $('site'), tag = $('tagline');
  site.style.fontSize = '';
  for (let i = 0; i < 4; i++) {
    const w = site.getBoundingClientRect().width, want = tag.getBoundingClientRect().width;
    if (w <= 0 || Math.abs(w - want) < 0.5) break;
    site.style.fontSize = (parseFloat(getComputedStyle(site).fontSize) * want) / w + 'px';
  }
}
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => requestAnimationFrame(fit)).observe($('tagline'));
document.fonts?.ready.then(fit);
