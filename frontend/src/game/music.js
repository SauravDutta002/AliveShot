// Menu and lobby theme, an original piece (its source is tools/theme.js).
import url from '../assets/theme.mp3';

// The file holds the loop plus a second of wrap-around at each end, which hides the MP3 padding at the join.
const LEAD = 1, LOOP = 16 * 4 * 60 / 104;
let ctx, gain, loading, want = 0, sleep;
// browsers keep a page silent until the first click, tap or key press
const wake = () => { if (want && !document.hidden && ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); };
function apply() {
  if (!ctx) return;
  clearTimeout(sleep);
  const on = want && !document.hidden, t = ctx.currentTime;
  gain.gain.cancelScheduledValues(t); gain.gain.setTargetAtTime(on ? want : 0, t, on ? 0.4 : 0.3);
  if (on) wake(); else sleep = setTimeout(() => ctx.suspend(), 1500); // costs nothing during a match
}
async function load() {
  const data = await (await fetch(url)).arrayBuffer(), AC = window.AudioContext || window.webkitAudioContext;
  const c = new AC(), buffer = await c.decodeAudioData(data), s = c.createBufferSource(); gain = c.createGain(); gain.gain.value = 0;
  s.buffer = buffer; s.loop = true; s.loopStart = LEAD; s.loopEnd = LEAD + LOOP; s.connect(gain).connect(c.destination); s.start(0, LEAD); ctx = c;
  for (const e of ['pointerup', 'touchend', 'keydown', 'click']) window.addEventListener(e, wake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', apply); apply();
}
export const music = {
  /** 0 fades out and pauses; anything above plays at that loudness. */
  level(v) { want = v; apply(); if (v && !loading) loading = load().catch(e => { loading = null; console.info('Music is off:', e.message); }); },
  get state() { return { ctx: ctx?.state, gain: gain?.gain.value }; },
};
