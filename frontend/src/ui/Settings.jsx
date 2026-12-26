import { useStore, set, get, DEFAULT_SETTINGS } from '../store.js';
import { MAPS } from '../shared/maps.js';
import { Cross, autoThick } from './Cross.jsx';
import { picture } from './maps.jsx';

const CROSS = Object.fromEntries(Object.entries(DEFAULT_SETTINGS).filter(([k]) => k.startsWith('cross')));

export default function Settings({ game }) {
  const s = useStore(x => x.settings);
  const put = (k, v) => { set({ settings: { ...get().settings, [k]: v } }); game?.applySettings(); };
  const touch = useStore(x => x.touch), thick = s.crossThick ?? autoThick(touch);
  const slider = (k, label, min, max, step, show) => (
    <label className="row"><span>{label}</span><input type="range" min={min} max={max} step={step} value={s[k]} onChange={e => put(k, +e.target.value)} /><output>{show(s[k])}</output></label>
  );
  return (
    <div className="settings">
      {touch ? slider('touchSens', 'Look sensitivity', 0.3, 3, 0.05, v => v.toFixed(2)) : slider('sens', 'Mouse sensitivity', 0.1, 4, 0.05, v => v.toFixed(2))}
      {touch && <label className="row check"><span>Auto-fire on enemies</span><input type="checkbox" checked={s.autofire} onChange={e => put('autofire', e.target.checked)} /></label>}
      {touch && <div className="row"><span>Button layout</span><button className="btn wide" onClick={() => set({ editing: true })}>Move buttons, health and bullets</button></div>}
      {slider('fov', 'Field of view', 65, 105, 1, v => v + '°')}
      {slider('vol', 'Volume', 0, 1, 0.05, v => Math.round(v * 100) + '%')}
      {slider('voice', 'Other players\' voices', 0, 1, 0.05, v => v ? Math.round(v * 100) + '%' : 'Off')}
      {slider('music', 'Menu music', 0, 1, 0.05, v => v ? Math.round(v * 100) + '%' : 'Off')}
      <div className="row"><span>Graphics</span>
        <div className="seg" role="group" aria-label="Graphics quality">{['auto', 'low', 'medium', 'high'].map(q => <button key={q} aria-pressed={s.quality === q} onClick={() => put('quality', q)}>{q[0].toUpperCase() + q.slice(1)}</button>)}</div>
      </div>
      <div className="row"><span>Enemy outline</span>
        <div className="seg foes" role="group" aria-label="Enemy outline color">{[['#ff2430', 'Red'], ['#ffe11f', 'Yellow'], ['#ff3df2', 'Pink'], ['', 'Off']].map(([c, l]) => <button key={l} aria-pressed={s.foe === c} onClick={() => put('foe', c)}>{c && <i style={{ background: c }} />}{l}</button>)}</div>
      </div>
      <fieldset className="crosshair"><legend>Crosshair</legend>
        <div className="preview" style={{ backgroundImage: `url(${picture(MAPS[s.map]?.id || 'harbor', true)})` }}><Cross fixed /></div>
        <div className="row"><span>Shape</span>
          <div className="seg" role="group" aria-label="Crosshair shape">{[['cross', 'Cross'], ['tee', 'T'], ['circle', 'Circle'], ['dot', 'Dot']].map(([q, l]) => <button key={q} aria-pressed={s.cross === q} onClick={() => put('cross', q)}>{l}</button>)}</div>
        </div>
        <div className="row"><span>Color</span>
          <div className="swatches" role="group" aria-label="Crosshair color">{[['#ffffff', 'White'], ['#4dff7c', 'Green'], ['#36f1ff', 'Cyan'], ['#ffe14d', 'Yellow'], ['#ff6ad5', 'Pink'], ['#ff4a3a', 'Red'], ['#111111', 'Black']].map(([c, l]) => <button key={c} style={{ background: c }} aria-label={l} aria-pressed={s.crossColor === c} onClick={() => put('crossColor', c)} />)}</div>
        </div>
        <label className="row"><span>Thickness</span><input type="range" min="0.5" max="5" step="0.25" value={thick} onChange={e => put('crossThick', +e.target.value)} /><output>{thick}</output></label>
        {s.cross !== 'dot' && slider('crossSize', s.cross === 'circle' ? 'Size' : 'Length', 0.3, 2.5, 0.1, v => v.toFixed(1))}
        {s.cross !== 'dot' && slider('crossGap', 'Gap', -3, 15, 1, v => v)}
        {slider('crossAlpha', 'Visibility', 0.2, 1, 0.05, v => Math.round(v * 100) + '%')}
        {s.cross !== 'dot' && <label className="row check"><span>Dot in the middle</span><input type="checkbox" checked={s.crossDot} onChange={e => put('crossDot', e.target.checked)} /></label>}
        <label className="row check"><span>Dark edge</span><input type="checkbox" checked={s.crossEdge} onChange={e => put('crossEdge', e.target.checked)} /></label>
        <button type="button" className="link" onClick={() => { set({ settings: { ...get().settings, ...CROSS } }); }}>Reset crosshair</button>
      </fieldset>
      <label className="row check"><span>Show FPS and ping</span><input type="checkbox" checked={s.fps} onChange={e => put('fps', e.target.checked)} /></label>
    </div>
  );
}
export const CONTROLS = [['W A S D', 'Move'], ['Shift', 'Sprint'], ['Space', 'Jump'], ['C', 'Crouch, or slide while sprinting'], ['Left click', 'Fire'], ['Right click', 'Aim / scope'], ['Shift, V', 'Steady the scope, change zoom'], ['R', 'Reload'], ['1 – 6, wheel', 'Switch gun'], ['Q', 'Last gun'], ['G', 'Grenade'], ['Tab', 'Scoreboard'], ['Enter', 'Chat'], ['M', 'Microphone on or off'], ['B', 'Hold to talk'], ['Esc', 'Pause']];
const GESTURES = [['Left thumb', 'Drag to move. Push far forward to sprint'], ['Right thumb', 'Drag to look around'], ['Fire', 'Hold to shoot. Keep dragging to aim'], ['Aim', 'Tap for sights or scope, tap again to stop'], ['Crouch', 'Tap to crouch, or slide while sprinting'], ['Gun icons', 'Tap to switch guns'], ['Grenade', 'Tap to throw'], ['Microphone', 'Tap to talk to everyone, tap again to stop']];
export const Controls = () => <dl className="keys">{(useStore(s => s.touch) ? GESTURES : CONTROLS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
