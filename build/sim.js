// smp web client — the simulation (designs 18 §4, 22 §3): the video's pictures played one a state, and beside them
// the code — the algorithm or the C++ — with the line now running marked and kept in view.
import { el } from './api.js';
import { code, mark } from './views.js';
import { pictureNode } from '../pictures.js';
import { autoStep } from '../settings.js';

let playing = null;   // { timer, done }: one simulation plays at a time

export function stop() {
  if (!playing) return;
  clearInterval(playing.timer);
  playing.done();
  playing = null;
}

// the picture of each state, played as a video (its own controls, as any video's), and the algorithm beside it
// with the line running marked; another input or the C++ are typed or chosen in the chat
export function showSimulation(box, b) {
  stop();
  const v = b.video;
  let k = 0;
  const frame = el('div', { class: 'frame' });
  const caption = el('div', {});
  const state = el('div', { class: 'state' });
  const slider = el('input', { type: 'range', min: 0, max: v.frames.length - 1, value: 0, 'aria-label': 'State' });
  const listing = code(b.algorithm.output);
  const running = el('div', { class: 'running muted' });
  function at() {
    const ln = mark(listing, '', v.algorithm_line?.[k] ?? 0);
    running.textContent = ln ? `running line ${ln.dataset.n}` : k === 0 ? 'before the first line' : 'the run is over';
  }
  const show = (i) => {
    k = Math.max(0, Math.min(v.frames.length - 1, i));
    const pic = pictureNode(v.frames[k]);                     // the theme's font, colours and size (pictures.js)
    frame.replaceChildren(...(pic ? [pic] : []));
    caption.textContent = `${k + 1} / ${v.frames.length} · ${v.captions[k]}`;
    state.textContent = v.states[k];
    slider.value = k;
    at();
  };
  const ctl = (t, label, f) => el('button', { class: 'ctl', title: label, 'aria-label': label, onclick: f }, t);
  const play = ctl('▶', 'Play', () => toggle());
  const toggle = () => {
    if (playing?.play === play) { stop(); return; }
    stop();
    if (k >= v.frames.length - 1) show(0);
    play.textContent = '⏸';
    playing = {
      play,
      done: () => { play.textContent = '▶'; },
      timer: setInterval(() => (k >= v.frames.length - 1 ? stop() : show(k + 1)), autoStep() || 800),
    };
  };
  slider.addEventListener('input', () => show(Number(slider.value)));
  const picture = el('div', {},
    el('div', {}, `Input: ${b.input || 'none'}`),
    el('div', { class: 'controls' },
      ctl('⏮', 'First state', () => show(0)), ctl('◀', 'Previous state', () => show(k - 1)), play,
      ctl('▶|', 'Next state', () => show(k + 1)), ctl('⏭', 'Last state', () => show(v.frames.length - 1)), slider),
    caption, frame, state);
  box.replaceChildren(el('div', { class: 'sim' }, picture, el('div', { class: 'side-code' }, running, listing)));
  show(0);
  if (autoStep() && v.frames.length > 1) toggle();   // Settings → Auto step: it plays by itself at that pace
}
