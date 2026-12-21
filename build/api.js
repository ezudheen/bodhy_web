// The build views' calls (design 17 §10): a program reply run again on another input, and its video.
import { API } from '../config.js';
async function json(res) {
  const body = await res.json().catch(() => ({ ok: false, error: `the server answered ${res.status}` }));
  if (!res.ok && body.ok === undefined) body.ok = false;
  return body;
}

export const api = {
  build: (text, input) =>
    fetch(API + '/api/build', { credentials: 'include', method: 'POST', body: JSON.stringify({ text, input }) }).then(json),
  movie: (text, input) =>
    fetch(API + '/api/movie', { credentials: 'include', method: 'POST', body: JSON.stringify({ text, input }) }).then((r) => (r.ok ? r.text() : Promise.reject(r))),
};

// a file the browser downloads, made here
export function download(name, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined) e.append(k instanceof Node ? k : String(k));
  return e;
}
