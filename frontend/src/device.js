import { get, set } from './store.js';

// Follow whatever the player is actually using, so touch laptops and tablets with a mouse both work.
window.addEventListener('pointerdown', e => {
  const touch = e.pointerType !== 'mouse';
  if (touch !== get().touch) set({ touch, locked: touch ? get().locked : !!document.pointerLockElement });
}, true);

/** Fullscreen and landscape where the browser allows it (Android). iPhones ignore this and keep working. */
export function goFullscreen() {
  if (!get().touch || document.fullscreenElement) return;
  const el = document.documentElement, p = (el.requestFullscreen || el.webkitRequestFullscreen)?.call(el, { navigationUI: 'hide' });
  Promise.resolve(p).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
}
let wake = null;
export async function keepAwake(on) {
  try { if (on && !wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.addEventListener('release', () => { wake = null; }); } else if (!on) { wake?.release(); } } catch { /* optional */ }
}
export const buzz = ms => { if (get().touch) navigator.vibrate?.(ms); };
