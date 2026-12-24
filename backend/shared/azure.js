// AZURE BAY - a white island village above the sea. A promenade on one side, a shopping street on the other,
// and a walk over the rooftops that joins the houses to the blue-domed chapel in the middle.
import { makeLevel } from './level.js';

const R = 3.15, T = 0.3; // roof height and thickness
export const azure = makeLevel({ id: 'azure', name: 'Azure Bay', arena: { x: 38, z: 26 } }, ({ add, pair, wall, round, stairs }) => {
  const both = (axis, at, a0, a1, h, open, m, t) => { wall(axis, at, a0, a1, h, open, m, t); wall(axis, -at, -a1, -a0, h, open.map(([a, b, c, d]) => [-b, -a, c, d]), m, t); };
  const curb = (x, y, z, w, d, h = 0.95) => pair(x, y, z, w, h, d, 'curb');

  // ---- edges: open sea on one side, a row of houses on the other ----
  add(0, 0, -26.3, 77.2, 1.1, 0.6, 'parapet', { axis: 'x' }); add(0, 1.1, -26.3, 77.2, 20, 0.6, 'clip', { clip: true, noshot: true });
  add(0, 0, 26.5, 77.8, 9, 1, 'row'); add(0, 9, 26.5, 77.8, 12, 1, 'clip', { clip: true, noshot: true });
  for (const s of [-1, 1]) { add(38.4 * s, 0, 0, 0.8, 4.4, 53, 'edge', { axis: 'z' }); add(38.4 * s, 4.4, 0, 0.8, 17, 53, 'clip', { clip: true, noshot: true }); }

  // ---- chapel: four rooms of stone with crossing passages below, a terrace and dome on top ----
  pair(-4.05, 0, -3.55, 4.9, R - T, 3.9, 'chapel'); pair(4.05, 0, -3.55, 4.9, R - T, 3.9, 'chapel');
  add(0, R - T, 0, 13, T, 11, 'terrace');
  add(0, 0, 0, 1.1, R - T, 1.1, 'pier');
  add(0, R, 0, 4.5, 2.7, 2, 'dome', { r: 2.35 }); add(0, R, 0, 2, 2.7, 4.5, 'hull'); add(0, R, 0, 3.5, 2.7, 3.5, 'hull');
  stairs(-7.2, -6.45, 1, 0, 9, 1.9); pair(-2.03, 0, -6.45, 2.06, R, 1.9, 'landing');
  curb(-6.3, R, -5.1, 0.4, 0.8); curb(-6.3, R, 1.3, 0.4, 8.4); curb(-4.8, R, -5.3, 2.6, 0.4); curb(2.95, R, -5.3, 6.7, 0.4);
  pair(4.9, R, -3.4, 0.7, 2.6, 1.9, 'belfry');

  // ---- roof house, joined to the chapel by a bridge ----
  pair(-23.5, 0, -6.45, 7, R, 7.1, 'house', { v: 0 });
  stairs(-27.95, -11.4, 0, 1, 9, 1.9); pair(-27.95, 0, -6.2, 1.9, R, 2.12, 'landing');
  pair(-13.25, R - T, -3.8, 13.5, T, 1.8, 'bridge');
  for (const x of [-10.2, -16.4]) pair(x, 0, -3.8, 0.8, R - T, 1.8, 'pier');
  for (const z of [-4.62, -2.98]) curb(-13.25, R, z, 13.5, 0.16, 0.5);
  curb(-23.5, R, -9.8, 7, 0.4); curb(-20.2, R, -7.2, 0.4, 4.8); curb(-24.7, R, -3.1, 4.6, 0.4); curb(-26.8, R, -8.6, 0.4, 2);
  round(-22.6, R, -6.6, 0.42, 0.8, 'pot');

  // ---- walk-through house with a roof terrace ----
  both('z', -25.8, 6, 13, R - T, [[8.6, 10.3, 0, 2.3]], 'wall', 0.4); both('z', -18.2, 6, 13, R - T, [[11, 12.2, 1.1, 2.2]], 'wall', 0.4);
  both('x', 6.2, -25.6, -18.4, R - T, [[-24.6, -22.9, 0, 2.3], [-21.4, -19.6, 1.1, 2.2]], 'wall', 0.4); both('x', 12.8, -25.6, -18.4, R - T, [[-21.8, -20.1, 0, 2.3]], 'wall', 0.4);
  pair(-22, R - T, 9.5, 8, T, 7, 'terrace'); pair(-24.6, 0, 11.9, 1.4, 1, 1, 'chest');
  stairs(-17.05, 13.3, 0, -1, 9, 1.9); pair(-17.05, 0, 8.1, 1.9, R, 2.12, 'landing');
  curb(-25.8, R, 9.5, 0.4, 7); curb(-22.2, R, 12.8, 6.8, 0.4); curb(-22.2, R, 6.2, 6.8, 0.4); curb(-18.2, R, 11.6, 0.4, 2);

  // ---- squares between the houses ----
  round(-22.6, 0, 1.5, 1.6, 0.75, 'fountain'); round(-22.6, 0.75, 1.5, 0.3, 1.5, 'spout');
  round(-13.4, 0, 1.9, 1.05, 0.85, 'treepot', { tree: 'olive' });
  pair(-9.4, 0, 6.4, 0.6, 1.1, 3.4, 'lowwall', { axis: 'z' });
  pair(-31.4, 0, -1.6, 0.6, 1.1, 3.6, 'lowwall', { axis: 'z' }); round(-30.6, 0, 5.6, 0.5, 0.9, 'pot');

  // ---- promenade (the mirrored half is the shopping street) ----
  pair(-21.2, 0, -21.6, 4.4, 1.05, 1.7, 'boat', { axis: 'x' });
  pair(-28.4, 0, -18.4, 1.5, 0.95, 1.5, 'table'); pair(-16, 0, -17, 1.5, 0.95, 1.5, 'table');
  pair(-12.2, 0, -21.8, 0.6, 1.15, 4.4, 'lowwall', { axis: 'z' });
  pair(-6.6, 0, -23.4, 3.4, 2.5, 2.4, 'kiosk');
  pair(-9.6, 0, -12.8, 3.6, 2.6, 2.6, 'shed');
  round(-17.6, 0, -12.6, 0.55, 0.95, 'pot'); round(-16.4, 0, -12.2, 0.42, 0.8, 'pot');
  pair(-31.6, 0, -23, 1.2, 1.2, 1.2, 'crate'); pair(-25.6, 0, -13.8, 1.2, 1.2, 1.2, 'crate');
  pair(-1.8, 0, -17.6, 3.2, 1.05, 1.4, 'boat', { axis: 'x' });

  // ---- shopping street (the mirrored half is the promenade) ----
  pair(-28, 0, 20.8, 4, 2.7, 3.2, 'hut');
  pair(-19.8, 0, 21.4, 3.2, 1.05, 1.5, 'cart', { axis: 'x' });
  pair(-11.4, 0, 18, 0.6, 1.15, 4, 'lowwall', { axis: 'z' });
  pair(-12.6, 0, 24, 2.8, 2.4, 1.8, 'kiosk');
  pair(-5.6, 0, 12.4, 3, 1.05, 0.9, 'planter', { axis: 'x' });
  round(-6.4, 0, 20.4, 0.9, 0.85, 'well');
  pair(-33, 0, 14, 0.9, 1.05, 3.2, 'planter', { axis: 'z' }); pair(-15.4, 0, 15.6, 1.1, 1.1, 1.1, 'crate');

  return {
    pickups: [
      { k: 'hp', x: 0, y: R, z: 3.9 }, { k: 'hp', x: 0, y: R, z: -3.9 }, { k: 'ammo', x: -3.4, y: 0, z: 0 }, { k: 'ammo', x: 3.4, y: 0, z: 0 },
      { k: 'ammo', x: -24.6, y: R, z: -6.6 }, { k: 'ammo', x: 24.6, y: R, z: 6.6 }, { k: 'hp', x: -22, y: 0, z: 9.4 }, { k: 'hp', x: 22, y: 0, z: -9.4 },
      { k: 'hp', x: -16.8, y: 0, z: -20.4 }, { k: 'hp', x: 16.8, y: 0, z: 20.4 },
    ],
    left: [[-36, -20], [-36, -14], [-36, -8], [-36, -3], [-36, 2], [-36, 7], [-36, 12], [-36, 18], [-36, 23], [-33, -5], [-33, 1], [-33, 7], [-33, -17], [-33, 18]],
  };
});
