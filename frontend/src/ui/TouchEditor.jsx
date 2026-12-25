import { FaHeart } from 'react-icons/fa6';
import { useRef, useState } from 'react';
import { useStore, set, get } from '../store.js';
import { BUTTONS, NAMES, Glyph, place } from './buttons.jsx';
import { WEAPONS } from '../shared/config.js';

export default function TouchEditor() {
  const settings = useStore(s => s.settings), icons = useStore(s => s.icons), before = useRef(settings), [sel, setSel] = useState('fire'), drag = useRef(null), root = useRef(null);
  const layout = settings.layout || {}, save = p => set({ settings: { ...get().settings, ...p } });
  // reads where a control is on screen now, so untouched ones start from their default spot
  const spot = id => { if (layout[id]) return layout[id]; const r = root.current.querySelector(`[data-id="${id}"]`).getBoundingClientRect(); return { x: (r.x + r.width / 2) / innerWidth, y: (r.y + r.height / 2) / innerHeight, s: 1 }; };
  const put = (id, p) => { const l = get().settings.layout || {}; save({ layout: { ...l, [id]: { ...spot(id), ...l[id], ...p } } }); };
  const down = e => { const el = e.target.closest('[data-id]'); if (!el) return; e.preventDefault(); const id = el.dataset.id, p = spot(id); setSel(id); drag.current = { id, dx: e.clientX - p.x * innerWidth, dy: e.clientY - p.y * innerHeight }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = e => { const d = drag.current; if (!d) return; const c = (v, m) => Math.max(0.03, Math.min(0.97, v / m)); put(d.id, { x: c(e.clientX - d.dx, innerWidth), y: c(e.clientY - d.dy, innerHeight) }); };
  const up = () => { drag.current = null; };
  const mark = id => (sel === id ? ' sel' : ''), size = layout[sel]?.s ?? 1;
  return (
    <div className="hud mobile editor" style={{ '--btn': settings.btnOpacity }}>
      <div className="touch" ref={root} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div data-id="stick" className={'stick' + mark('stick')} style={place(layout, 'stick')}><i /></div>
        {BUTTONS.map(([id, label]) => <button type="button" key={id} data-id={id} className={`tb b-${id}${mark(id)}`} style={place(layout, id)} aria-label={label}><Glyph id={id} /></button>)}
        <div data-id="slots" className={'slots' + mark('slots')} style={place(layout, 'slots')}>{WEAPONS.map((w, i) => <button type="button" key={w.id} tabIndex={-1} aria-label={w.name}>{icons && <img src={icons[i]} alt="" />}</button>)}</div>
        <div data-id="vitals" className={'vitals good' + mark('vitals')} style={place(layout, 'vitals')}><div className="hp"><FaHeart aria-hidden="true" /><b>100</b></div><div className="bar"><i style={{ width: '100%' }} /></div></div>
        <div data-id="ammo" className={'ammo' + mark('ammo')} style={place(layout, 'ammo')}><div className="count"><b>30</b><span>150</span></div></div>
      </div>
      <div className="tools panel">
        <p>Drag any control. <b>{NAMES[sel]}</b></p>
        <label><span>Size</span><input type="range" min="0.6" max="1.8" step="0.05" value={size} onChange={e => put(sel, { s: +e.target.value })} /></label>
        <label><span>Visibility</span><input type="range" min="0.25" max="1" step="0.05" value={settings.btnOpacity} onChange={e => save({ btnOpacity: +e.target.value })} /></label>
        <div><button className="btn main" onClick={() => set({ editing: false })}>Save</button><button className="btn" onClick={() => { set({ settings: { ...get().settings, layout: before.current.layout, btnOpacity: before.current.btnOpacity }, editing: false }); }}>Cancel</button><button className="btn quiet" onClick={() => save({ layout: {}, btnOpacity: 0.85 })}>Reset</button></div>
      </div>
      <div className="rotate"><b>Turn your phone sideways</b><p>You can move the buttons once the screen is wide.</p></div>
    </div>
  );
}
