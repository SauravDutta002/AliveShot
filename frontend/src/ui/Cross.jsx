import { useStore } from '../store.js';

/** Line thickness until the player picks one. Phone screens are small, so lines are thinner there. */
export const autoThick = touch => (touch ? 1 : 2);
/** Bars spread with the gun's real accuracy; the engine writes --gap and the "hot" class while playing. */
export function Cross({ fixed, reg }) {
  const s = useStore(x => x.settings), touch = useStore(x => x.touch), r = devicePixelRatio || 1, px = v => +v.toFixed(3) + 'px';
  const t = Math.max(1, Math.round((s.crossThick ?? autoThick(touch)) * r)) / r; // whole screen pixels, so thin lines stay sharp
  const style = { '--c': s.crossColor, '--t': px(t), '--h': px(-Math.floor(t * r / 2 + 0.01) / r), '--l': px((touch ? 7.5 : 10) * s.crossSize), '--g': px(s.crossGap), '--a': s.crossAlpha, ...(fixed && { '--gap': '4px' }) };
  return <div className={`cross ${s.cross}${s.crossDot || s.cross === 'dot' ? '' : ' nodot'}${s.crossEdge ? '' : ' noedge'}`} ref={reg} style={style}><i /><i /><i /><i /><u /><b /></div>;
}
