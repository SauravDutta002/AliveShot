import { useEffect, useRef, useState } from 'react';
import { FaCheck } from 'react-icons/fa6';
import { useStore, set, get } from '../store.js';
import { WEAPONS, SKINS, RECOIL } from '../shared/config.js';

/** Small picture of a gun wearing a skin (made by tools/skin-pictures.js). */
export const gunPicture = (w, k) => `/skins/${WEAPONS[w].id}-${SKINS[k]?.id || 'none'}.webp?v=1`;
const steady = w => 1 - Math.min(1, w.recoil[0] / 0.06);
const STATS = [['Damage', w => w.dmg, w => w.dmg / 40], ['Shots per minute', w => w.rpm, w => w.rpm / 1150], ['Range', w => Math.min(200, w.far) + ' m', w => w.far / 80], ...(RECOIL ? [['Steadiness', w => Math.round(steady(w) * 100), steady]] : []), ['Speed on foot', w => Math.round(w.speed * 100) + '%', w => (w.speed - 0.85) / 0.27], ['Magazine', w => w.mag, w => w.mag / 35]];

/** Turn a gun around and choose its skin. Everybody in the match sees the choice. */
export default function Guns({ game }) {
  const s = useStore(x => x.settings), icons = useStore(x => x.icons), [w, setW] = useState(() => (get().phase === 'play' ? get().w : s.first)), W = WEAPONS[w], own = s.skins[w], drag = useRef(null), root = useRef(null), stage = useRef(null);
  const save = p => set({ settings: { ...get().settings, ...p } }), wearIt = skins => { save({ skins }); game.newSkins(); }, close = () => set({ guns: false });
  useEffect(() => { game.showGun(w); }, [game, w]);
  useEffect(() => { const esc = e => { if (e.key === 'Escape') close(); }; addEventListener('keydown', esc); return () => { removeEventListener('keydown', esc); game.showGun(); }; }, [game]);
  // keeps the gun in the middle of the space the panels leave free
  useEffect(() => { const fit = () => { const r = stage.current?.getBoundingClientRect(); if (r && game.stand) game.stand.shift = [r.left + r.width / 2 - innerWidth / 2, innerHeight / 2 - (r.top + r.height / 2)], game.stand.room = [r.width, r.height]; }; fit(); const o = new ResizeObserver(fit); o.observe(stage.current); addEventListener('resize', fit); return () => { o.disconnect(); removeEventListener('resize', fit); }; }, [game]);
  useEffect(() => { root.current.querySelector('.skins [aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' }); }, [w]);
  const move = e => { const d = drag.current; if (!d) return; game.turnGun(e.clientX - d.x, e.clientY - d.y); d.x = e.clientX; d.y = e.clientY; };
  return (
    <main className="guns" ref={root}>
      <header><h1>Guns and skins</h1><button className="btn main" onClick={close}>{get().phase === 'play' ? 'Back to the match' : 'Done'}</button></header>
      <ul className="rack">{WEAPONS.map((x, i) => <li key={x.id}><button aria-pressed={i === w} onClick={() => setW(i)}>{icons && <img src={icons[i]} alt="" />}<span><b>{x.name}</b>{s.first === i && <small>You start with this</small>}</span></button></li>)}</ul>
      <div className="stand" ref={stage} onPointerDown={e => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onWheel={e => { game.stand.zoom = Math.max(0.45, Math.min(1.25, game.stand.zoom * (e.deltaY > 0 ? 1.08 : 0.92))); }}><p>Drag to turn it around</p></div>
      <section className="facts"><h2>{W.name}</h2><p>{W.cls}</p>
        <dl>{STATS.map(([k, v, f]) => <div key={k}><dt>{k}</dt><dd>{v(W)}</dd><i><u style={{ width: Math.max(4, Math.min(100, f(W) * 100)) + '%' }} /></i></div>)}</dl>
        <button className="btn" disabled={s.first === w} onClick={() => save({ first: w })}>{s.first === w ? <><FaCheck aria-hidden="true" /> Your starting gun</> : 'Start with this gun'}</button>
      </section>
      <section className="skins"><h2>{SKINS[own].name}<button className="link" onClick={() => wearIt(WEAPONS.map(() => own))}>Use on all guns</button></h2>
        <div role="group" aria-label="Skin">{SKINS.map((k, i) => <button key={k.id} aria-pressed={i === own} onClick={() => wearIt(s.skins.map((v, j) => (j === w ? i : v)))}><img src={gunPicture(w, i)} alt="" draggable="false" /><span>{k.name}</span></button>)}</div>
      </section>
    </main>
  );
}
