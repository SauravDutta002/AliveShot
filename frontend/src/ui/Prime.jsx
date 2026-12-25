import { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import Scope from './Scope.jsx';

/** Draws the parts of the in-game display once, almost invisibly, while the menu is up. Browsers prepare each new kind of drawing the first time it appears, which would otherwise be a hitch in the middle of a fight. */
export default function Prime() {
  const icons = useStore(s => s.icons), ready = useStore(s => !s.loading), [done, setDone] = useState(false), start = ready && !!icons;
  useEffect(() => { if (!start) return; const t = setTimeout(() => setDone(true), 1800); return () => clearTimeout(t); }, [start]);
  if (!start || done) return null;
  return (
    <div className="hud prime" aria-hidden="true">
      <Scope reg={() => null} /><div className="hurt" style={{ opacity: 1, visibility: 'visible' }} />
      <div className="top"><div className="side t0 mine"><span>EMBER</span><b>0123</b></div><div className="clock hot"><b>4:56</b><span>789</span></div><div className="side t1"><span>TIDE</span><b>89</b></div></div>
      <div className="hitmark kill" style={{ opacity: 1 }}><i /><i /><i /><i /></div><div className="numbers"><b style={{ left: '40%', top: '40%' }}>26</b><b className="head" style={{ left: '44%', top: '40%' }}>52</b></div><div className="dmg"><i /></div>
      <ol className="feed"><li className="mine"><b className="c0">Havoc</b>{icons.map((s, i) => <img key={i} src={s} alt="" />)}<i>HS</i><b className="c1">Mako</b></li></ol>
      {['good', 'mid', 'low'].map((c, i) => <div key={c} className={`vitals ${c} healing`} style={{ left: 28 + i * 300 }}><div className="hp"><b>100</b><span>Protected</span></div><div className="bar"><u style={{ width: '80%' }} /><i style={{ width: '60%' }} /></div></div>)}
      <div className="ammo"><ul>{icons.slice(0, 6).map((s, i) => <li key={i} className={i ? '' : 'on'}><kbd>{i}</kbd><img src={s} alt="" /></li>)}</ul><div className="held"><img src={icons[0]} alt="" /></div><div className="count low"><b>30</b><span>120</span></div><p>MX-4 CARBINE</p><div className="reload"><i style={{ animationDuration: '2s' }} /></div></div>
      <div className="dead"><p>Taken out by <b className="c1">Mako</b></p><small>They have 40 health left.</small><div className="respawn"><i style={{ width: '50%' }} /></div></div>
      <div className="banner"><b>HEADSHOT</b><span>Mako</span></div><div className="toast">Ammo and grenades refilled</div><div className="countdown"><p>You are EMBER</p><strong>321</strong></div>
    </div>
  );
}
