// smp web client — the flow chart's layout (design 22 §5): each node sized by its words, put in layers by the longest
// path from Start once the ways back are cut, a loop's exits below its whole body, and each layer's nodes under the
// nodes they come from.
export const CH = 7.9, LH = 17, GAP_Y = 44, GAP_X = 36;

function size(n) {
  const w = Math.max(...n.lines.map((l) => l.length), 3) * CH;
  if (n.type === 'junction') return [8, 8];
  if (n.type === 'decision') return [Math.max(120, w * 1.5 + 30), n.lines.length * LH + 42];
  if (n.type === 'io') return [Math.max(110, w + 56), n.lines.length * LH + 18];
  return [Math.max(n.type === 'terminal' ? 80 : 110, w + 28), n.lines.length * LH + 18];
}

// layers by the longest path from Start, once the ways back (to a node still open in a depth-first walk) are cut
export function layout({ nodes, arrows, start }) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const outs = (id) => arrows.filter((a) => a.from === id).sort((a, b) => (a.label === 'no') - (b.label === 'no'));
  const state = new Map(), order = new Map();
  const walk = (id) => {
    state.set(id, 1);
    order.set(id, order.size);
    for (const a of outs(id)) {
      if (state.get(a.to) === 1) a.back = true;
      else if (!state.has(a.to)) walk(a.to);
    }
    state.set(id, 2);
  };
  walk(start);
  const fwd = arrows.filter((a) => !a.back && state.has(a.from));
  const layer = new Map([[start, 0]]);
  const settle = () => {
    for (let changed = true, n = 0; changed && n < 500; n++) {
      changed = false;
      for (const a of fwd) {
        const d = (layer.get(a.from) ?? -1) + 1;
        if (layer.has(a.from) && (layer.get(a.to) ?? -1) < d) { layer.set(a.to, d); changed = true; }
      }
    }
  };
  settle();
  // a loop's body is what lies between its head and a way back to it; whatever the loop leads to (its "no", an early
  // exit) goes below the whole body, so the chart reads down the loop and then on
  const heads = new Map();                             // a loop is its head: the body of all its ways back
  for (const a of arrows.filter((x) => x.back)) heads.set(a.to, [...(heads.get(a.to) ?? []), a]);
  const loops = [...heads.values()].map((backs) => {
    const reach = (from, step) => {
      const seen = new Set([from]), todo = [from];
      while (todo.length) for (const a of step(todo.pop())) if (!seen.has(a)) { seen.add(a); todo.push(a); }
      return seen;
    };
    const head = backs[0].to;
    const down = reach(head, (id) => fwd.filter((a) => a.from === id).map((a) => a.to));
    // up from each way back, through inner loops' ways back too, stopping at the head
    const body = new Set();
    for (const back of backs) {
      const up = reach(back.from, (id) => (id === head ? [] : arrows.filter((a) => a.to === id && state.has(a.from)).map((a) => a.from)));
      for (const id of down) if (up.has(id)) body.add(id);
    }
    return { head, body };
  });
  for (let round = 0; round < 20; round++) {
    let moved = false;
    for (const { body } of loops) {
      const deepest = Math.max(...[...body].map((id) => layer.get(id) ?? 0));
      for (const a of fwd) {
        if (!body.has(a.from) || body.has(a.to) || !layer.has(a.to) || layer.get(a.to) > deepest) continue;
        layer.set(a.to, deepest + 1);
        moved = true;
      }
    }
    if (!moved) break;
    settle();
  }
  const rows = [];
  for (const n of nodes) {
    if (!layer.has(n.id)) continue;
    [n.w, n.h] = size(n);
    n.layer = layer.get(n.id);
    (rows[n.layer] ||= []).push(n);
  }
  let y = 20;
  const bands = [];                                     // each layer's top and bottom: arrows run across in the gaps
  for (const row of rows) {
    if (!row) continue;
    const h = Math.max(...row.map((n) => n.h));
    bands[row[0].layer] = { top: y, bottom: y + h };
    // under the nodes it comes from, in the order of the walk; overlaps pushed right
    for (const n of row) {
      const ps = fwd.filter((a) => a.to === n.id && byId.get(a.from)?.cx !== undefined).map((a) => byId.get(a.from).cx);
      n.want = ps.length ? ps.reduce((s, x) => s + x, 0) / ps.length : 0;
    }
    row.sort((a, b) => a.want - b.want || order.get(a.id) - order.get(b.id));
    let right = -Infinity;
    for (const n of row) {
      n.cx = Math.max(n.want, right + GAP_X + n.w / 2);
      right = n.cx + n.w / 2;
      n.cy = y + h / 2;
    }
    y += h + GAP_Y;
  }
  return { nodes: nodes.filter((n) => n.cx !== undefined), arrows: arrows.filter((a) => byId.get(a.from)?.cx !== undefined && byId.get(a.to)?.cx !== undefined), byId, height: y, bands };
}

