// smp web client — the Flow chart view (design 22 §5): the flow chart of a transition system — the algorithm's, the
// C++'s, the logic's or the domain-independent one — with the simulated run marked step by step.
import { el } from './api.js';
import { drawFlow } from './flow.js';
import { walker } from './cex.js';

// the algorithm's flow chart (else the first system there is), the simulated run followed on it
export function showFlow(box, b) {
  const sys = b.explore.systems;
  const k = ['algorithm', 'program', 'logic', 'ind'].find((x) => sys[x]);
  if (!k) { box.replaceChildren(el('div', { class: 'muted' }, 'There is no flow chart for it.')); return; }
  const chart = el('div', {});
  const svg = drawFlow(chart, sys[k]);
  box.replaceChildren(walker(sys[k], [svg], `the simulated run (${b.input || 'no input'})`, false), chart);
}
