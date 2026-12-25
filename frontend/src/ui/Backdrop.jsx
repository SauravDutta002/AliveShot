import { useEffect, useState } from 'react';
import { useStore } from '../store.js';
import { MAPS } from '../shared/maps.js';
import { picture } from './maps.jsx';

/** A picture of the map while the real one is being built, with progress if a match is waiting for it. */
export default function Backdrop({ ready }) {
  const phase = useStore(s => s.phase), i = useStore(s => (s.phase === 'menu' ? s.settings.map : s.lobby?.opt.map)), loading = useStore(s => s.loading), load = useStore(s => s.load);
  const map = MAPS[i] || MAPS[0], on = !ready || !!loading, [gone, setGone] = useState(false);
  useEffect(() => { if (on) { setGone(false); return; } const t = setTimeout(() => setGone(true), 700); return () => clearTimeout(t); }, [on]);
  if (gone && !on) return null;
  return (
    <div className={'backdrop' + (on ? '' : ' off')} style={{ backgroundImage: `url(${picture(map.id)})` }}>
      {phase === 'play' && on && <div className="building" role="status"><b>{map.name}</b><div><i style={{ transform: `scaleX(${load})` }} /></div><p>Getting the map ready</p></div>}
    </div>
  );
}
