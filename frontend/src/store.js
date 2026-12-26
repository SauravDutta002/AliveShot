import { useSyncExternalStore } from 'react';
import { FIRST_SKINS, cleanSkins } from './shared/config.js';

const saved = (() => { try { return JSON.parse(localStorage.getItem('aliveshot') || '{}'); } catch { return {}; } })();
export const DEFAULT_SETTINGS = { sens: 1, fov: 82, vol: 0.7, music: 0.5, map: 0, quality: 'auto', fps: false, touchSens: 1, autofire: false, layout: {}, btnOpacity: 0.85, cross: 'cross', crossColor: '#ffffff', crossSize: 1, crossThick: null, crossGap: 0, crossAlpha: 1, crossDot: true, crossEdge: true, skins: FIRST_SKINS, first: 4, botSize: 1, botSkill: 1, ammo: 0, voice: 1, foe: '#ff2430' };

if (saved.settings?.skins) saved.settings.skins = cleanSkins(saved.settings.skins);
let state = {
  conn: 'connecting', lan: null, ready: false, loading: null, load: 0, error: '', name: saved.name || '', settings: { ...DEFAULT_SETTINGS, ...saved.settings },
  touch: matchMedia('(pointer: coarse)').matches, aiming: false, low: false,
  user: null, config: null, admin: false, editing: false, guns: false, mic: 'off', held: false, talking: {}, muted: [],
  me: 0, lobby: null, phase: 'menu', // menu | lobby | play | end
  solo: false, // a match against bots, run on this device
  locked: false, chatOpen: false, showScores: false, showSettings: false,
  hp: 100, mag: 30, res: 120, w: 0, nades: 2, reloading: 0, scoped: false, zoom: 4, dead: null, protect: false,
  score: [0, 0], clock: 0, limit: 0, over: false, count: 0, stats: {}, feed: [], chat: [], banner: null, end: null, fps: 0, ping: 0,
};
const subs = new Set();
export const get = () => state;
export function set(patch) {
  let changed = false;
  for (const k in patch) if (!Object.is(patch[k], state[k])) { changed = true; break; }
  if (!changed) return;
  state = { ...state, ...patch };
  if ('name' in patch || 'settings' in patch) try { localStorage.setItem('aliveshot', JSON.stringify({ name: state.name, settings: state.settings })); } catch { /* private mode */ }
  subs.forEach(f => f());
}
const sub = f => { subs.add(f); return () => subs.delete(f); };
export const useStore = pick => useSyncExternalStore(sub, () => pick(state));
