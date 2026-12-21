// A program reply in the chat (design 22 §1, 17 §10): one view of the build, drawn as the chat's other messages are
// (a lesson's code, a picture); the sentence above it is the server's. The other views, editing it and what comes
// next are tiles made by the back-question engine (t06 next.cpp), in the chips' place under the chat. In debugging
// mode the explorer's views (track, systems, vectors, how it was read) go to the debugging panel.
import { el } from './api.js';
import { showCounterexample } from './cex.js';
import { showFlow } from './flowview.js';
import { showSimulation, stop } from './sim.js';
import { showSystems, showTrack } from './track.js';
import { showVectors } from './vectors.js';
import { showAlgorithm, showProgram, showProof, showReading } from './views.js';

const DEBUG_VIEWS = [['reading', 'How it was read', showReading], ['track', 'Track', showTrack],
  ['systems', 'Systems', showSystems], ['vectors', 'Vectors', showVectors]];

// box: the message's element; b: the build; ctx: { debug, trace: the debugging panel's element }
export function showReply(box, b, ctx) {
  if (!b.ok) {                                   // what could not be read: how each line was read
    if (b.lines?.length) showReading(box, { ...b, notes: b.notes ?? [] });
    return;
  }
  stop();
  const draw = {
    algorithm: () => showAlgorithm(box, b),
    program: () => showProgram(box, b),
    simulation: () => showSimulation(box, b),
    proof: () => showProof(box, b),
    counterexample: () => showCounterexample(box, b),
    flow: () => showFlow(box, b),
  };
  (draw[b.view] ?? draw.algorithm)();
  if (ctx.debug && ctx.trace) {
    const d = el('details', { class: 'dsec built' }, el('summary', {}, 'The build'));
    for (const [, title, show] of DEBUG_VIEWS) {
      const part = el('div', {});
      const sec = el('details', { class: 'dsec' }, el('summary', {}, title), part);
      sec.addEventListener('toggle', () => { if (sec.open && !part.childElementCount) show(part, b); });
      d.append(sec);
    }
    ctx.trace.append(d);
  }
}
