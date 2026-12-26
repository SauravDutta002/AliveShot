import { useEffect, useRef } from 'react';
import { useStore, set, get } from '../store.js';
import { voice } from '../voice.js';
import { WEAPONS } from '../shared/config.js';
import { BUTTONS, Glyph, place } from './buttons.jsx';

const STICK = 52; // px of travel for full speed; pushing further forward sprints

/** Touch layer: left side is a floating stick, right side looks, buttons may be held while dragging. */
export default function Touch({ game }) {
  const layer = useRef(null), base = useRef(null), knob = useRef(null);
  const w = useStore(s => s.w), icons = useStore(s => s.icons), nades = useStore(s => s.nades), dead = useStore(s => !!s.dead), aiming = useStore(s => s.aiming), scoped = useStore(s => s.scoped), micOn = useStore(s => s.mic === 'on'), zoom = useStore(s => s.zoom), low = useStore(s => s.low), scores = useStore(s => s.showScores), solo = useStore(s => s.solo), layout = useStore(s => s.settings.layout), opacity = useStore(s => s.settings.btnOpacity);
  const spot = place(layout, 'stick');

  useEffect(() => {
    const el = layer.current, held = new Map();
    const stick = (dx, dy, run) => { game.stick = [dx, dy]; game.stickRun = run; base.current.classList.toggle('run', run); knob.current.style.transform = `translate(${dx * STICK}px, ${-dy * STICK}px)`; };
    const home = () => { stick(0, 0, false); base.current.style.left = spot?.left || ''; base.current.style.top = spot?.top || ''; base.current.classList.remove('on'); };
    const firing = () => { const f = [...held.values()].some(h => h.act === 'fire'); if (f && !game.fire) game.trigger = true; game.fire = f; };
    const down = e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault(); game.wakeAudio();
      const btn = e.target.closest('[data-act]'), act = btn?.dataset.act, h = { act, btn, x: e.clientX, y: e.clientY };
      btn?.classList.add('press');
      if (!act) {
        const taken = [...held.values()].some(q => q.act === 'stick');
        h.act = (layout?.stick?.x > 0.5 ? e.clientX > innerWidth * 0.58 : e.clientX < innerWidth * 0.42) && !taken ? 'stick' : 'look';
        if (h.act === 'stick') { h.ox = e.clientX; h.oy = e.clientY; Object.assign(base.current.style, { left: h.ox + 'px', top: h.oy + 'px' }); base.current.classList.add('on'); }
      }
      held.set(e.pointerId, h);
      if (act === 'fire') firing(); else if (act) press(act);
    };
    const press = act => {
      if (act === 'aim') game.toggleAim(); else if (act === 'zoom') game.zoom(); else if (act === 'mic') voice.toggle(); else if (act === 'jump') game.jump(); else if (act === 'crouch') game.toggleCrouch(); else if (act === 'reload') game.reload(); else if (act === 'nade') game.toss();
      else if (act[0] === 'w') game.select(+act[1]); else if (act === 'score') set({ showScores: !get().showScores });
      else if (act === 'pause') set({ locked: false, showScores: false }); else if (act === 'chat') set({ locked: false, chatOpen: true, showScores: false });
    };
    const move = e => {
      const h = held.get(e.pointerId); if (!h) return;
      if (h.act === 'stick') {
        const x = (e.clientX - h.ox) / STICK, y = (h.oy - e.clientY) / STICK, l = Math.hypot(x, y), k = l > 1 ? 1 / l : l < 0.14 ? 0 : 1;
        stick(x * k, y * k, l > 1.3 && y * k > 0.7);
      } else if (['look', 'fire', 'aim', 'jump', 'crouch'].includes(h.act)) game.look(e.clientX - h.x, e.clientY - h.y);
      h.x = e.clientX; h.y = e.clientY;
    };
    const up = e => { const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); h.btn?.classList.remove('press'); if (h.act === 'stick') home(); if (h.act === 'fire') firing(); };
    const reset = () => { held.forEach(h => h.btn?.classList.remove('press')); held.clear(); home(); firing(); };
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); window.addEventListener('blur', reset); document.addEventListener('visibilitychange', reset);
    el.addEventListener('touchstart', stop, { passive: false }); el.addEventListener('contextmenu', stop);
    return () => {
      game.stick = [0, 0]; game.stickRun = false; game.fire = game.trigger = false;
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); window.removeEventListener('blur', reset); document.removeEventListener('visibilitychange', reset);
    };
  }, [game, layout]);

  const on = { aim: aiming, crouch: low };
  const sys = (id, label, active) => <button type="button" data-act={id} className={'tb b-' + id + (active ? ' on' : '')} aria-label={label} aria-pressed={active}><Glyph id={id} /></button>;
  return (
    <div className={'touch' + (dead || scores ? ' off' : '')} ref={layer} style={{ '--btn': opacity }}>
      <div className="stick" ref={base} style={spot}><i ref={knob} /></div>
      <div className="acts-t">
        {BUTTONS.map(([id, label]) => (
          <button type="button" key={id} data-act={id === 'fire2' ? 'fire' : id} className={`tb b-${id}${on[id] ? ' on' : ''}${id === 'nade' && !nades ? ' b-none' : ''}`} style={place(layout, id)} aria-label={label} aria-pressed={on[id]}><Glyph id={id} />{id === 'nade' && <b>{nades}</b>}</button>
        ))}
        {scoped && <button type="button" data-act="zoom" className="tb b-zoom" aria-label="Change zoom">{zoom}x</button>}
        <div className="slots" style={place(layout, 'slots')}>{WEAPONS.map((x, i) => <button type="button" key={x.id} data-act={'w' + i} className={i === w ? 'on' : ''} aria-label={x.name}>{icons && <img src={icons[i]} alt="" />}</button>)}</div>
      </div>
      <div className="sys">{!solo && sys('mic', micOn ? 'Microphone is on' : 'Microphone is off', micOn)}{!solo && sys('chat', 'Chat')}{sys('score', 'Scoreboard', scores)}{sys('pause', 'Pause')}</div>
    </div>
  );
}
