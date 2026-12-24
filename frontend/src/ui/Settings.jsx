import { useStore, set, get } from '../store.js';

export default function Settings({ game }) {
  const s = useStore(x => x.settings);
  const put = (k, v) => { set({ settings: { ...get().settings, [k]: v } }); game?.applySettings(); };
  const touch = useStore(x => x.touch);
  const slider = (k, label, min, max, step, show) => (
    <label className="row"><span>{label}</span><input type="range" min={min} max={max} step={step} value={s[k]} onChange={e => put(k, +e.target.value)} /><output>{show(s[k])}</output></label>
  );
  return (
    <div className="settings">
      {touch ? slider('touchSens', 'Look sensitivity', 0.3, 3, 0.05, v => v.toFixed(2)) : slider('sens', 'Mouse sensitivity', 0.1, 4, 0.05, v => v.toFixed(2))}
      {touch && <label className="row check"><span>Auto-fire on enemies</span><input type="checkbox" checked={s.autofire} onChange={e => put('autofire', e.target.checked)} /></label>}
      {slider('fov', 'Field of view', 65, 105, 1, v => v + '°')}
      {slider('vol', 'Volume', 0, 1, 0.05, v => Math.round(v * 100) + '%')}
      <div className="row"><span>Graphics</span>
        <div className="seg" role="group" aria-label="Graphics quality">{['auto', 'low', 'medium', 'high'].map(q => <button key={q} aria-pressed={s.quality === q} onClick={() => put('quality', q)}>{q[0].toUpperCase() + q.slice(1)}</button>)}</div>
      </div>
      <label className="row check"><span>Show FPS and ping</span><input type="checkbox" checked={s.fps} onChange={e => put('fps', e.target.checked)} /></label>
    </div>
  );
}
export const CONTROLS = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['C', 'Crouch, or slide while sprinting'], ['Left click', 'Fire'], ['Right click', 'Aim / scope'], ['R', 'Reload'], ['1 – 4, wheel', 'Switch gun'], ['Q', 'Last gun'], ['G', 'Grenade'], ['Tab', 'Scoreboard'], ['Enter', 'Chat'], ['Esc', 'Pause']];
const GESTURES = [['Left thumb', 'Drag to move. Push far forward to sprint'], ['Right thumb', 'Drag to look around'], ['Fire', 'Hold to shoot. Keep dragging to aim'], ['Aim', 'Tap for sights or scope, tap again to stop'], ['Crouch', 'Tap to crouch, or slide while sprinting'], ['Gun icons', 'Tap to switch guns'], ['Grenade', 'Tap to throw']];
export const Controls = () => <dl className="keys">{(useStore(s => s.touch) ? GESTURES : CONTROLS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
