import { useEffect, useRef } from 'react';
import { useStore, set, get } from '../store.js';
import { WEAPONS } from '../shared/config.js';

const Icon = ({ d }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;
const I = {
  fire: 'M12 2v5M12 17v5M2 12h5M17 12h5M12 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3',
  aim: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 4v16M4 12h16',
  jump: 'M5 13l7-7 7 7M12 6v13', crouch: 'M5 9l7 7 7-7M12 16V4M4 20h16',
  reload: 'M19 8a8 8 0 1 0 1 6M20 3v5h-5', pause: 'M8 5v14M16 5v14', score: 'M4 6h16M4 12h16M4 18h10', chat: 'M4 5h16v11H11l-5 4v-4H4z',
};
const STICK = 52; // px of travel for full speed; pushing further forward sprints

/** Touch layer: left side is a floating stick, right side looks, buttons may be held while dragging. */
export default function Touch({ game }) {
  const layer = useRef(null), base = useRef(null), knob = useRef(null);
  const w = useStore(s => s.w), icons = useStore(s => s.icons), nades = useStore(s => s.nades), dead = useStore(s => !!s.dead), aiming = useStore(s => s.aiming), low = useStore(s => s.low), scores = useStore(s => s.showScores);

  useEffect(() => {
    const el = layer.current, held = new Map();
    const stick = (dx, dy, run) => { game.stick = [dx, dy]; game.stickRun = run; base.current.classList.toggle('run', run); knob.current.style.transform = `translate(${dx * STICK}px, ${-dy * STICK}px)`; };
    const home = () => { stick(0, 0, false); base.current.style.left = base.current.style.top = ''; base.current.classList.remove('on'); };
    const firing = () => { const f = [...held.values()].some(h => h.act === 'fire'); if (f && !game.fire) game.trigger = true; game.fire = f; };
    const down = e => {
      if (e.pointerType === 'mouse') return;
      e.preventDefault(); game.wakeAudio();
      const btn = e.target.closest('[data-act]'), act = btn?.dataset.act, h = { act, btn, x: e.clientX, y: e.clientY };
      btn?.classList.add('press');
      if (!act) {
        const taken = [...held.values()].some(q => q.act === 'stick');
        h.act = e.clientX < innerWidth * 0.42 && !taken ? 'stick' : 'look';
        if (h.act === 'stick') { h.ox = e.clientX; h.oy = e.clientY; Object.assign(base.current.style, { left: h.ox + 'px', top: h.oy + 'px' }); base.current.classList.add('on'); }
      }
      held.set(e.pointerId, h);
      if (act === 'fire') firing(); else if (act) press(act);
    };
    const press = act => {
      if (act === 'aim') game.toggleAim(); else if (act === 'jump') game.jump(); else if (act === 'crouch') game.toggleCrouch(); else if (act === 'reload') game.reload(); else if (act === 'nade') game.toss();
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
  }, [game]);

  const B = ({ act, label, on, cls = '', children }) => <button type="button" data-act={act} className={`tb b-${cls || act}${on ? ' on' : ''}`} aria-label={label} aria-pressed={on}>{children || <Icon d={I[act]} />}</button>;
  return (
    <div className={'touch' + (dead || scores ? ' off' : '')} ref={layer}>
      <div className="stick" ref={base}><i ref={knob} /></div>
      <div className="acts-t">
        {B({ act: 'fire', label: 'Fire' })}{B({ act: 'fire', label: 'Fire, left hand', cls: 'fire2' })}{B({ act: 'aim', label: 'Aim', on: aiming })}{B({ act: 'jump', label: 'Jump' })}{B({ act: 'crouch', label: 'Crouch or slide', on: low })}{B({ act: 'reload', label: 'Reload' })}
        {B({ act: 'nade', label: `Grenade, ${nades} left`, cls: nades ? 'nade' : 'nade none', children: <>{icons && <img src={icons[4]} alt="" />}<b>{nades}</b></> })}
        <div className="slots">{WEAPONS.map((x, i) => <button type="button" key={x.id} data-act={'w' + i} className={i === w ? 'on' : ''} aria-label={x.name}>{icons && <img src={icons[i]} alt="" />}</button>)}</div>
      </div>
      <div className="sys">{B({ act: 'chat', label: 'Chat' })}{B({ act: 'score', label: 'Scoreboard', on: scores })}{B({ act: 'pause', label: 'Pause' })}</div>
    </div>
  );
}
