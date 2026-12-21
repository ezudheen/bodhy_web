// The learner's display settings, as www.bodhy.io's (v2's Settings, design 19 §4, §11): the theme (dark or light),
// the four colours chosen freely (text, background, the chips' edge and text) with a warning when they read badly,
// the text size, the font, the simulations' auto step, and whether the Now and Next cards show (hidden by default). Kept in this browser only, a convenience.
const KEY = 'display';
export const SIZES = [14, 15, 16, 17, 18, 20, 22, 24];
export const FONTS = {
  theme: null,                                       // the theme's own (Ubuntu Mono for the Ubuntu terminal)
  comfortaa: '"Comfortaa", system-ui, sans-serif',
  sans: 'system-ui, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  serif: 'Georgia, "Times New Roman", "DejaVu Serif", serif',
  rounded: 'ui-rounded, "SF Pro Rounded", Nunito, "Varela Round", Quicksand, system-ui, sans-serif',
  readable: 'Verdana, "DejaVu Sans", Tahoma, "Segoe UI", sans-serif',
  classic: '"Palatino Linotype", Palatino, "Book Antiqua", "URW Palladio L", P052, serif',
  handwritten: '"Comic Neue", "Comic Sans MS", "Chalkboard SE", "Comic Relief", cursive',
  mono: '"Ubuntu Mono", "DejaVu Sans Mono", "Liberation Mono", monospace',
};
export const AUTOS = { off: 0, slow: 1300, normal: 800, fast: 450 };   // ms a state stays on screen
export const THEMES = [['ubuntu', 'Ubuntu terminal'], ['bodhy', 'bodhy'], ['calm', 'Calm'], ['day', 'Daylight']];
const LIGHT = new Set(['day']);

// the four free colours, each chosen with one colour picker: the theme's variables each overrides
const FOUR = [
  ['ink', 'Text', ['--text']],
  ['bg', 'Background', ['--bg', '--panel']],
  ['chipLine', 'Chip border', ['--line']],
  ['chipInk', 'Chip text', ['--accent']],
];
const HEX = /^#[0-9a-f]{6}$/i;
const DEFAULT = { theme: 'ubuntu', colours: {}, size: 17, font: 'theme', auto: 'normal', cards: 'hide' };

export function load() {
  let d = {};
  try { d = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { d = {}; }
  const theme = THEMES.some(([t]) => t === d.theme) ? d.theme : localStorage.getItem('theme') || DEFAULT.theme;   // the old key
  const colours = {};
  for (const [k] of FOUR) if (HEX.test(d.colours?.[k] ?? '')) colours[k] = d.colours[k];
  return {
    theme: THEMES.some(([t]) => t === theme) ? theme : DEFAULT.theme,
    colours,
    size: SIZES.includes(d.size) ? d.size : DEFAULT.size,
    font: d.font in FONTS ? d.font : DEFAULT.font,
    auto: d.auto in AUTOS ? d.auto : DEFAULT.auto,
    cards: d.cards === 'show' ? 'show' : DEFAULT.cards,
  };
}
export const display = load();
export const autoStep = () => AUTOS[display.auto];

// WCAG contrast of two #rrggbb colours: 1 (the same) to 21 (black on white)
function contrast(a, b) {
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const toHex = (c) => {                                // a computed colour (rgb(…) or #…) as #rrggbb
  if (HEX.test(c.trim())) return c.trim().toLowerCase();
  const m = c.match(/\d+/g);
  return m ? '#' + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, '0')).join('') : '#000000';
};
const used = (k) => {                                 // the colour in use: the free choice, else the theme's
  const [, , vars] = FOUR.find(([id]) => id === k);
  return display.colours[k] || toHex(getComputedStyle(document.body).getPropertyValue(vars[0]));
};

export function apply() {
  const b = document.body;
  b.dataset.theme = display.theme;
  b.dataset.cards = display.cards;                     // the Now and Next cards: shown only when chosen
  for (const [k, , vars] of FOUR) for (const v of vars) {
    if (display.colours[k]) b.style.setProperty(v, display.colours[k]);
    else b.style.removeProperty(v);
  }
  b.style.setProperty('--fs', display.size + 'px');
  if (FONTS[display.font]) b.style.setProperty('--font', FONTS[display.font]);
  else b.style.removeProperty('--font');
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', used('bg'));
  try { localStorage.setItem(KEY, JSON.stringify(display)); localStorage.setItem('theme', display.theme); } catch { /* not kept: fine */ }
}

// the Settings panel's Display section (one row a setting), drawn from these settings and redrawn on each choice
export function drawDisplay(box) {
  const mk = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) n[k] = v;
      else if (v !== false && v != null) n.setAttribute(k, v === true ? '' : v);
    }
    n.append(...kids);
    return n;
  };
  const opt = (label, pressed, onclick, extra = {}) =>
    mk('button', { type: 'button', class: 'opt', 'aria-pressed': pressed ? 'true' : 'false', onclick, ...extra }, label);
  const redraw = () => { apply(); drawDisplay(box); };
  const row = (label, ...kids) => mk('div', { class: 'set-row' }, mk('span', { class: 'set-label' }, label), ...kids);
  const parts = [mk('h2', { class: 'set-head' }, 'Display')];
  parts.push(row('Theme', ...THEMES.map(([t, name]) =>
    opt(name, display.theme === t, () => {
      if (LIGHT.has(t) !== LIGHT.has(display.theme)) display.colours = {};   // free colours were chosen for the other mode
      display.theme = t; redraw();
    }))));
  for (const [k, label] of FOUR) {                    // one picker a colour: no swatches (an uncluttered panel)
    const own = mk('input', { type: 'color', value: used(k), title: label, 'aria-label': label });
    own.oninput = () => { display.colours = { ...display.colours, [k]: own.value }; apply(); };
    own.onchange = redraw;
    parts.push(row(label, own));
  }
  const weak = contrast(used('ink'), used('bg')) < 4.5 || contrast(used('chipInk'), used('bg')) < 4.5;
  if (weak) parts.push(mk('p', { class: 'warn', role: 'status' }, 'These colours are hard to read.'));
  if (Object.keys(display.colours).length) parts.push(mk('p', {}, opt('Reset colours', false, () => { display.colours = {}; redraw(); })));
  const i = SIZES.indexOf(display.size);
  parts.push(row('Size',
    opt('−', false, () => { display.size = SIZES[i - 1]; redraw(); }, { 'aria-label': 'smaller', disabled: i === 0 }),
    mk('span', {}, String(display.size)),
    opt('+', false, () => { display.size = SIZES[i + 1]; redraw(); }, { 'aria-label': 'larger', disabled: i === SIZES.length - 1 })));
  parts.push(row('Font', ...Object.entries(FONTS).map(([f, fam]) =>
    opt(f === 'theme' ? "theme's" : f, display.font === f, () => { display.font = f; redraw(); }, fam ? { style: `font-family:${fam}` } : {}))));
  parts.push(row('Auto step', ...Object.keys(AUTOS).map((a) => opt(a, display.auto === a, () => { display.auto = a; redraw(); }))));
  parts.push(row('Now and Next', ...[['hide', 'hidden'], ['show', 'shown']].map(([c, label]) =>
    opt(label, display.cards === c, () => { display.cards = c; redraw(); }))));
  box.replaceChildren(...parts);
}
