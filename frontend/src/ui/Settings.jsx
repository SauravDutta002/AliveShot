import { useStore, set, get } from '../store.js';
import { Cross } from './Cross.jsx';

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
      {touch && <div className="row"><span>Button layout</span><button className="btn wide" onClick={() => set({ editing: true })}>Move and resize buttons</button></div>}
      {slider('fov', 'Field of view', 65, 105, 1, v => v + '°')}
      {slider('vol', 'Volume', 0, 1, 0.05, v => Math.round(v * 100) + '%')}
      {slider('music', 'Menu music', 0, 1, 0.05, v => v ? Math.round(v * 100) + '%' : 'Off')}
      <div className="row"><span>Graphics</span>
        <div className="seg" role="group" aria-label="Graphics quality">{['auto', 'low', 'medium', 'high'].map(q => <button key={q} aria-pressed={s.quality === q} onClick={() => put('quality', q)}>{q[0].toUpperCase() + q.slice(1)}</button>)}</div>
      </div>
      <div className="row"><span>Crosshair</span>
        <div className="seg" role="group" aria-label="Crosshair shape">{[['cross', 'Cross'], ['tee', 'T'], ['circle', 'Circle'], ['dot', 'Dot']].map(([q, l]) => <button key={q} aria-pressed={s.cross === q} onClick={() => put('cross', q)}>{l}</button>)}</div>
      </div>
      <div className="row"><span>Crosshair color</span>
        <div className="swatches" role="group" aria-label="Crosshair color">{[['#ffffff', 'White'], ['#4dff7c', 'Green'], ['#36f1ff', 'Cyan'], ['#ffe14d', 'Yellow'], ['#ff6ad5', 'Pink']].map(([c, l]) => <button key={c} style={{ background: c }} aria-label={l} aria-pressed={s.crossColor === c} onClick={() => put('crossColor', c)} />)}</div>
        <div className="preview"><Cross fixed /></div></div>
      {slider('crossSize', 'Crosshair size', 0.6, 2, 0.1, v => v.toFixed(1))}
      <label className="row check"><span>Show FPS and ping</span><input type="checkbox" checked={s.fps} onChange={e => put('fps', e.target.checked)} /></label>
    </div>
  );
}
export const CONTROLS = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['C', 'Crouch, or slide while sprinting'], ['Left click', 'Fire'], ['Right click', 'Aim / scope'], ['Shift, V', 'Steady the scope, change zoom'], ['R', 'Reload'], ['1 – 6, wheel', 'Switch gun'], ['Q', 'Last gun'], ['G', 'Grenade'], ['Tab', 'Scoreboard'], ['Enter', 'Chat'], ['Esc', 'Pause']];
const GESTURES = [['Left thumb', 'Drag to move. Push far forward to sprint'], ['Right thumb', 'Drag to look around'], ['Fire', 'Hold to shoot. Keep dragging to aim'], ['Aim', 'Tap for sights or scope, tap again to stop'], ['Crouch', 'Tap to crouch, or slide while sprinting'], ['Gun icons', 'Tap to switch guns'], ['Grenade', 'Tap to throw']];
export const Controls = () => <dl className="keys">{(useStore(s => s.touch) ? GESTURES : CONTROLS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
