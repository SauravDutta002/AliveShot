// SUNSTONE FORT - a desert palace. Two gatehouses face each other across a marble pavilion, with a bazaar along
// one wall and a water garden along the other. The wall walk runs all the way round, one floor up.
import { makeLevel } from './level.js';

const R = 3.15, T = 0.3, GX = 17; // walkway height and thickness, distance of the gatehouses
export const fort = makeLevel({ id: 'fort', name: 'Sunstone Fort', arena: { x: 40, z: 27 } }, ({ add, pair, round, stairs }) => {
  const curb = (x, y, z, w, d, h = 0.95) => pair(x, y, z, w, h, d, 'merlon');

  // ---- outer walls ----
  for (const s of [-1, 1]) {
    add(0, 0, 27.5 * s, 82, 5.6, 1, 'outer', { axis: 'x' }); add(0, 5.6, 27.5 * s, 82, 16, 1, 'clip', { clip: true, noshot: true });
    add(40.5 * s, 0, 0, 1, 5.6, 54, 'outer', { axis: 'z' }); add(40.5 * s, 5.6, 0, 1, 16, 54, 'clip', { clip: true, noshot: true });
  }

  // ---- marble pavilion ----
  add(0, 0, 0, 15.6, 0.35, 11.6, 'plinth'); add(0, 0.35, 0, 14, 0.35, 10, 'plinth');
  for (const [x, z] of [[-5.6, -3.7], [-5.6, 3.7], [-2, -3.7], [-2, 3.7]]) round(x, 0.7, z, 0.3, 3.2, 'column');
  add(0, 3.9, 0, 13.4, 0.35, 9.4, 'canopy');
  add(0, 0.7, 0, 3.6, 0.5, 3.6, 'basin'); add(0, 1.2, 0, 0.7, 1.1, 0.7, 'spout');

  // ---- gatehouse and curtain wall: solid stone with three arches, and a covered gallery over the main gate ----
  for (const [a, b] of [[-24, -17.5], [-13.5, -2], [2, 13.5], [17.5, 24]]) pair(-GX, 0, (a + b) / 2, 3, R, b - a, 'keep');
  for (const z of [-15.5, 0, 15.5]) pair(-GX, R - T, z, 3, T, 4, 'arch', { axis: 'z' });
  for (const x of [-GX - 1.35, -GX + 1.35]) {
    pair(x, R, 0, 0.3, 0.95, 18, 'sill'); pair(x, R + 2.1, 0, 0.3, 0.5, 18, 'lintel');
    for (let i = 0; i < 7; i++) pair(x, R + 0.95, -8.6 + i * 2.8667, 0.3, 1.15, 0.8, 'pier');
  }
  pair(-GX, R + 2.6, 0, 3.4, 0.3, 18.4, 'gallery');
  // wall walk: low battlements with gaps to shoot through
  for (const z of [11.2, 15.5, 19.8]) { curb(-GX - 1.3, R, -z, 0.4, 2.4); curb(-GX + 1.3, R, -z, 0.4, 2.4); curb(-GX - 1.3, R, z, 0.4, 2.4); curb(-GX + 1.3, R, z, 0.4, 2.4); }
  stairs(-19.35, -4.4, 0, -1, 9, 1.7); pair(-19.35, 0, -9.5, 1.7, R, 1.95, 'landing');

  // ---- ramparts along both long walls, over a shaded arcade ----
  pair(0, R - T, -25.5, 31, T, 3, 'walk'); pair(-GX, R - T, -25.5, 3, T, 3, 'walk'); pair(GX, R - T, -25.5, 3, T, 3, 'walk');
  for (const x of [-15, -10, -5, 0, 5, 10, 15]) pair(x, 0, -24.35, 0.8, R - T, 0.7, 'post');
  for (const x of [-GX, GX]) pair(x, 0, -25.5, 3, R - T, 3, 'keep');
  for (const x of [-13.4, -9.8, -6.2, 3.6, 7.2, 10.8, 14]) curb(x, R, -24.2, 2.3, 0.4);
  stairs(-6.4, -23.1, 1, 0, 9, 1.7); pair(-1.28, 0, -23.1, 1.96, R, 1.7, 'landing');

  // ---- between the gate and the pavilion ----
  pair(-11.6, 0, 4.6, 1, 1.05, 3.4, 'planter', { axis: 'z' }); pair(-11.2, 0, -4.4, 1.3, 1.3, 1.3, 'crate'); pair(-11.2, 0, -5.9, 1.1, 1.1, 1.1, 'crate');

  // ---- water garden (the mirrored half is the bazaar) ----
  pair(-9.2, 0, -11.6, 3.8, 1.05, 1, 'planter', { axis: 'x' }); pair(-4, 0, -16.6, 1, 1.05, 3.8, 'planter', { axis: 'z', palm: 1 });
  pair(-10.8, 0, -18, 3, 2.4, 2.2, 'stall'); round(-0.4, 0, -11.6, 0.7, 1, 'urn'); round(-14, 0, -20.6, 0.55, 0.95, 'urn');
  // ---- bazaar (the mirrored half is the water garden) ----
  pair(-12.4, 0, 11, 3.2, 2.4, 2.2, 'stall'); pair(-6.2, 0, 12.8, 3.2, 2.4, 2.2, 'stall');
  pair(-9.6, 0, 18.6, 2.8, 1.1, 1.4, 'cart', { axis: 'x' }); pair(-3.2, 0, 18.8, 1.5, 1.05, 1.5, 'sacks'); pair(-13.8, 0, 21.2, 1.2, 1.2, 1.2, 'crate');

  // ---- spawn yards ----
  pair(-27.4, 0, 0, 4, 2.7, 6, 'tent');
  pair(-23.4, 0, 8.4, 1.4, 1.1, 2.8, 'cart', { axis: 'z' }); round(-30, 0, -9.6, 1.1, 0.85, 'well'); pair(-30.4, 0, 12.6, 3.2, 2.4, 2.2, 'stall');
  pair(-24.6, 0, -15.4, 1, 1.05, 3.8, 'planter', { axis: 'z', palm: 1 }); pair(-26, 0, 20.4, 3.8, 1.05, 1, 'planter', { axis: 'x', palm: 1 });
  pair(-31, 0, -20.6, 1.3, 1.3, 1.3, 'crate'); pair(-29.6, 0, -20.9, 1.1, 1.1, 1.1, 'crate'); pair(-34.6, 0, 6, 0.9, 1.05, 3, 'sandbag', { axis: 'z' }); pair(-34.6, 0, -4.6, 0.9, 1.05, 3, 'sandbag', { axis: 'z' });

  return {
    pickups: [
      { k: 'hp', x: -4, y: 0.7, z: 0 }, { k: 'hp', x: 4, y: 0.7, z: 0 }, { k: 'ammo', x: -GX, y: R, z: 0 }, { k: 'ammo', x: GX, y: R, z: 0 },
      { k: 'ammo', x: 0, y: R, z: -25.8 }, { k: 'ammo', x: 0, y: R, z: 25.8 }, { k: 'hp', x: -6.6, y: 0, z: -20.6 }, { k: 'hp', x: 6.6, y: 0, z: 20.6 },
      { k: 'hp', x: -12.6, y: 0, z: 14.4 }, { k: 'hp', x: 12.6, y: 0, z: -14.4 },
    ],
    left: [[-38, -20], [-38, -13], [-38, -7], [-38, -2], [-38, 3], [-38, 8], [-38, 14], [-38, 21], [-33, -14], [-33, -7.5], [-32.6, -2], [-32.6, 2.4], [-34, 18], [-35, 11.4]],
  };
});
