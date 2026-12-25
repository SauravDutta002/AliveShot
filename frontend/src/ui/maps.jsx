// Pictures and short descriptions of the maps, taken from the game itself (tools: see README).
import { MAPS } from '../shared/maps.js';
const BIG = import.meta.glob('../assets/maps/*.webp', { eager: true, query: '?url', import: 'default' });
export const picture = (id, small) => BIG[`../assets/maps/${id}${small ? '-s' : ''}.webp`];
const ABOUT = { harbor: 'Container port with long lanes', garden: 'Roof park with launch pads', azure: 'White village with tight corners', fort: 'Desert fort on two floors', neon: 'Night rooftops with launch pads' };

/** Row of maps to choose from. */
export function MapPicker({ value, onPick, name = 'Map' }) {
  return (
    <div className="maps" role="group" aria-label={name}>
      {MAPS.map((m, i) => <button type="button" key={m.id} aria-pressed={value === i} title={ABOUT[m.id]} onClick={() => onPick(i)}><img src={picture(m.id, true)} alt="" draggable="false" /><b>{m.name}</b><span>{ABOUT[m.id]}</span></button>)}
    </div>
  );
}
