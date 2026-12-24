// Login state. The token lives in this browser only; the server stores just a hash of it.
import { set, get } from './store.js';
import { net, apiUrl } from './net.js';

const read = k => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k, v) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* private mode */ } };
let vid = read('aliveshot-id');
if (!vid) { vid = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); write('aliveshot-id', vid); }

export const hello = () => ({ t: 'hi', vid, token: read('aliveshot-token') || undefined });

export async function api(path, data) {
  const token = read('aliveshot-token');
  let r;
  try { r = await fetch(apiUrl() + '/api/' + path, { method: data ? 'POST' : 'GET', headers: { ...(data && { 'content-type': 'application/json' }), ...(token && { authorization: 'Bearer ' + token }) }, body: data && JSON.stringify(data) }); }
  catch { throw new Error('Could not reach the server. Check your connection and try again.'); }
  const v = await r.json().catch(() => ({}));
  if (r.status === 401 && token && path !== 'login') { write('aliveshot-token', null); set({ user: null }); }
  if (!r.ok) throw new Error(v.error || 'Something went wrong. Please try again.');
  return v;
}
export async function signIn(kind, data) {
  const { token, user } = await api(kind, data);
  write('aliveshot-token', token); set({ user, ...(!get().name && { name: user.name }) }); net.send(hello());
}
export async function signOut() { await api('logout', {}).catch(() => {}); write('aliveshot-token', null); set({ user: null, admin: false }); net.send(hello()); }

/** Called whenever the server connection opens, and after matches to refresh the numbers. */
export async function refreshAccount() {
  try {
    if (!get().config) set({ config: await api('config') });
    if (read('aliveshot-token')) set({ user: (await api('me')).user });
  } catch { /* guests can still play */ }
}
