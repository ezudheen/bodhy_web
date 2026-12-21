// The client's only door to the server (design 08 §1): JSON in, JSON out; the server here or at API (config.js),
// the session's cookie with it.
import { API } from './config.js';
export async function post(path, body) {
  const r = await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'include' });
  return r.json();
}
export async function get(path) {
  const r = await fetch(API + path, { credentials: 'include' });
  return r.json();
}
export async function del(path) {
  const r = await fetch(API + path, { method: 'DELETE', credentials: 'include' });
  return r.json();
}
