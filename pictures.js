// The pictures blend with the chat (design 17 §9): the drawer's SVGs carry a light palette of their own, so that
// they stand alone; here each of its colours becomes the theme's, and the text takes the theme's font, at the
// size of the chat's text on the screen whatever the picture's scale.

const mix = (v, p) => `color-mix(in srgb, var(${v}) ${p}%, var(--bg))`;
// the drawer's colours (t03 pictures.cpp, figure_draw_*.cpp) → the theme's
const PALETTE = {
  '#111827': 'var(--text)', '#1f2328': 'var(--text)', '#172554': 'var(--text)', '#500724': 'var(--text)',
  '#3b0764': 'var(--text)', '#7c2d12': 'var(--text)',
  '#374151': 'var(--muted)', '#4b5563': 'var(--muted)', '#59636e': 'var(--muted)', '#6b7280': 'var(--muted)',
  '#9ca3af': 'var(--p-grey)', '#d1d5db': 'var(--line)', '#d0d7de': 'var(--line)',
  '#1d4ed8': 'var(--p-blue)', '#2f6fde': 'var(--p-blue)', '#4c8df6': 'var(--p-blue)',
  '#b91c1c': 'var(--p-red)', '#be185d': 'var(--p-red)',
  '#15803d': 'var(--p-green)',
  '#7c3aed': 'var(--p-violet)', '#6d28d9': 'var(--p-violet)',
  '#b45309': 'var(--p-amber)', '#92400e': 'var(--p-amber)', '#9a4a00': 'var(--p-amber)',
  '#c2410c': 'var(--p-orange)', '#9a3412': 'var(--p-orange)',
  // light fills: the role's colour, faint on the page
  '#93c5fd': mix('--p-blue', 28), '#bfdbfe': mix('--p-blue', 22), '#fde68a': mix('--p-amber', 28),
  '#fdba74': mix('--p-orange', 28), '#fed7aa': mix('--p-orange', 22), '#ffb070': mix('--p-orange', 28),
  '#fbcfe8': mix('--p-red', 22), '#ddd6fe': mix('--p-violet', 22), '#e5e7eb': mix('--p-grey', 22),
  '#ffffff': 'var(--bg)', '#fff': 'var(--bg)', 'white': 'var(--bg)',  // halos round labels, open dots
};

// the simulation's frames (t03 picture/grammars/video.grammar) are drawn dark on a card of their own: the card
// becomes the page, white the text, and its tones the theme's
const DARK = {
  '#0f1218': 'transparent', '#161b25': 'var(--panel)', '#1c212b': 'var(--chip)', '#5b6577': 'var(--line)',
  '#7d8798': 'var(--muted)', '#b7c0cc': 'var(--muted)', '#ffffff': 'var(--text)', '#d4b5fb': 'var(--p-violet)',
  '#7fd6a8': 'var(--p-green)', '#f4a09a': 'var(--p-red)', '#f2c879': 'var(--p-amber)',
  '#1f3a2c': mix('--p-green', 22), '#3a3320': mix('--p-amber', 22),
};

// an SVG text as a node of the page, themed; null when it is not an SVG. Scripts and foreign objects are dropped.
export function pictureNode(svg) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  if (root.nodeName !== 'svg') return null;
  for (const s of root.querySelectorAll('script, foreignObject')) s.remove();
  root.setAttribute('role', 'img');
  if (!root.getAttribute('aria-label')) root.setAttribute('aria-label', 'a picture of the example');
  return themePicture(document.importNode(root, true));
}

// the drawer's colours as the theme's: inline styles, so they win over its presentation attributes
export function themePicture(root) {
  const styled = root.querySelectorAll('style');
  if (styled.length) root.dataset.uniform = '1';               // its rule set every label to 16 units
  for (const s of styled) s.remove();                         // and would reach the whole page
  root.classList.add('pic');
  const dark = !!root.querySelector(':scope > rect[fill="#0f1218"]');
  const map = dark ? DARK : PALETTE;
  for (const e of [root, ...root.querySelectorAll('*')])
    for (const a of ['fill', 'stroke', 'stop-color', 'color']) {
      const v = (e.getAttribute(a) || '').trim().toLowerCase();
      if (map[v]) e.style.setProperty(a, map[v]);
    }
  watch(root);
  return root;
}

// each label's size on the screen: its drawn size in proportion, the picture's main size (16 units) being the
// chat's, whatever the picture's scale; a small label (an index) stays as much smaller. A label that would then run
// past the picture's edge is made just small enough to fit; none grows past twice its drawn size.
const sized = new ResizeObserver((entries) => {
  const px = parseFloat(getComputedStyle(document.body).fontSize) || 17;
  for (const { target } of entries) {
    if (!target.isConnected) { sized.unobserve(target); continue; }   // a simulation's frame that was replaced
    const vb = target.viewBox && target.viewBox.baseVal;
    const w = target.getBoundingClientRect().width;
    if (!vb || !vb.width || !w) continue;
    const scale = w / vb.width;
    for (const t of target.querySelectorAll('text')) {
      const drawn = target.dataset.uniform ? 16 : parseFloat(t.closest('[font-size]')?.getAttribute('font-size')) || 16;
      let units = Math.min(drawn * px / 16 / scale, drawn * 2);
      t.style.setProperty('font-size', units.toFixed(2) + 'px');
      const box = t.getBBox();
      const over = Math.max(box.x + box.width - (vb.x + vb.width - 4), (vb.x + 4) - box.x);
      if (over > 0 && box.width > 0) {
        units *= Math.max(0.5, (box.width - 2 * over) / box.width);
        t.style.setProperty('font-size', units.toFixed(2) + 'px');
      }
    }
  }
});
function watch(root) { sized.observe(root); }
