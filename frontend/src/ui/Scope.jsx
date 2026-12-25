import { useEffect, useState } from 'react';
import { useStore } from '../store.js';

const ticks = [];
for (let m = 5; m <= 60; m += 5) { const h = m % 10 ? 1.3 : 2.4; ticks.push(`M${m} ${-h}V${h}M${-m} ${-h}V${h}M${-h} ${m}H${h}`); if (m <= 40) ticks.push(`M${-h} ${-m}H${h}`); }
const dots = [20, 30, 40, 50].flatMap(y => Array.from({ length: y / 10 }, (_, i) => [(i + 1) * 5, y]).flatMap(([x, y]) => [[x, y], [-x, y]]));
let uses = 0;

/** What you see through the sniper scope. Marks are in mils (1 m wide at 1,000 m), so they grow with the zoom like in a real one. */
export default function Scope({ reg }) {
  const zoom = useStore(s => s.zoom), touch = useStore(s => s.touch), [hint] = useState(() => !touch && uses < 6), R = 800 / zoom;
  useEffect(() => { uses++; }, []);
  return (
    <div className="scope">
      <div className="eye" ref={reg('eye')} /><div className="tube" />
      <svg viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} aria-hidden="true">
        <g className="thin"><path d="M-62 0H-3M3 0H62M0 -230V-3M0 3V62" /><path d={ticks.join('')} /></g>
        <path className="post" d="M-230 0H-62M62 0H230M0 62V230" />
        {dots.map(([x, y]) => <circle key={x + ',' + y} cx={x} cy={y} r=".45" />)}
        {[20, 40].map(n => <g key={n} fontSize="4.2"><text x={n} y="-4.4" textAnchor="middle">{n / 10}</text><text x={-n} y="-4.4" textAnchor="middle">{n / 10}</text><text x="4" y={n + 1.5}>{n / 10}</text></g>)}
        <path className="lit" d="M-3 0H3M0 -3V3" />
      </svg>
      <div className="read"><b ref={reg('range')}>--- m</b><span>{zoom}x</span></div>
      <div className="air full"><i ref={reg('breath')} /></div>
      {hint && <p>Hold Shift to steady. Wheel or V to zoom.</p>}
    </div>
  );
}
