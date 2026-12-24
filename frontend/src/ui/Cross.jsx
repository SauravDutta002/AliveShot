import { useStore } from '../store.js';

/** Bars spread with the gun's real accuracy; the engine writes --gap and the "hot" class while playing. */
export function Cross({ fixed, reg }) {
  const s = useStore(x => x.settings);
  return <div className={`cross ${s.cross}`} ref={reg} style={{ '--c': s.crossColor, '--k': s.crossSize, ...(fixed && { '--gap': '6px' }) }}><i /><i /><i /><i /><u /><b /></div>;
}
