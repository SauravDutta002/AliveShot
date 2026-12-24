import { makeLevel } from './level.js';

const MZ = 2.8; // mezzanine height
export const harbor = makeLevel({ id: 'harbor', name: 'Harbor 9', arena: { x: 42, z: 28 } }, ({ add, pair, wall }) => {
  const CH = 2.6, CW = 2.5;
  const cont = (x, y, z, len, axis, c, c2) =>
    pair(x, y, z, axis === 'x' ? len : CW, CH, axis === 'x' ? CW : len, 'container', { c, c2, axis });
  const crate = (x, z, s = 1.3, y = 0) => pair(x, y, z, s, s, s, 'crate');

  // ---- perimeter -------------------------------------------------------------
  add(0, 0, -28.4, 85, 1.1, 0.8, 'quay');                                  // sea side: low wall
  add(0, 1.1, -28.4, 85, 20, 0.8, 'clip', { clip: true, noshot: true });
  add(0, 0, 28.4, 85, 5, 0.8, 'concrete');
  add(0, 5, 28.4, 85, 16, 0.8, 'clip', { clip: true, noshot: true });
  for (const s of [-1, 1]) {
    add(42.4 * s, 0, 0, 0.8, 5, 57.6, 'concrete');
    add(42.4 * s, 5, 0, 0.8, 16, 57.6, 'clip', { clip: true, noshot: true });
  }

  // ---- central warehouse (22 x 18, open steel roof) ---------------------------
  const H = 6.2;
  wall('z', -11, -9, 9, H, [[-2.6, 2.6, 0, 3.4], [-8, -6, 3.9, 5.3], [6, 8, 3.9, 5.3]]);
  wall('z', 11, -9, 9, H, [[-2.6, 2.6, 0, 3.4], [-8, -6, 3.9, 5.3], [6, 8, 3.9, 5.3]]);
  wall('x', -9, -11, 11, H, [[-8.5, -5.5, 0, 2.5], [1, 4.4, 1.1, 2.3], [-8, -3, 3.9, 5.3], [2, 8, 3.9, 5.3]]);
  wall('x', 9, -11, 11, H, [[5.5, 8.5, 0, 2.5], [-4.4, -1, 1.1, 2.3], [3, 8, 3.9, 5.3], [-8, -2, 3.9, 5.3]]);
  for (let x = -8; x <= 8; x += 4) add(x, H - 0.45, 0, 0.3, 0.45, 18, 'steel');
  for (const z of [-4.5, 4.5]) add(0, H - 0.2, z, 22, 0.2, 0.3, 'steel');
  pair(0, MZ - 0.2, -7.1, 21.6, 0.2, 3.4, 'grate');                        // mezzanines
  add(0, MZ - 0.2, 0, 2.6, 0.2, 10.8, 'grate');                             // bridge
  for (let i = 0; i < 8; i++)                                               // stairs up
    pair(4.2 + i * 0.46, 0, -4.7, 0.46, (i + 1) * 0.35, 1.4, 'step');
  pair(8.6, 0, -4.7, 1.5, MZ, 1.4, 'step');
  pair(-6.05, MZ, -5.45, 9.4, 1, 0.08, 'rail', { noshot: true, axis: 'x' });
  pair(2.6, MZ, -5.45, 2.4, 1, 0.08, 'rail', { noshot: true, axis: 'x' });
  pair(-1.26, MZ, 0, 0.08, 1, 10.4, 'rail', { noshot: true, axis: 'z' });
  for (const [x, z] of [[-10.5, -5.6], [-1.1, -5.6]]) pair(x, 0, z, 0.24, MZ - 0.2, 0.24, 'steel');
  crate(-4.6, 0.6); crate(-4.6, 1.9); crate(-4.6, 1.2, 1.1, 1.3);
  crate(-8.6, 5.4, 1.1);
  pair(0, 0, -2.4, 2.2, 1.5, 1.2, 'machine');
  pair(-9.6, 0, -4.4, 1.2, 1.2, 2.2, 'machine');

  // ---- spawn yards -----------------------------------------------------------
  cont(-31, 0, 0, 12, 'z', 0xd9501e, 0x1a74b4);
  cont(-31, CH, 2.9, 6, 'z', 0xe7e4da, 0xe7e4da);
  crate(-28.9, -4.6); crate(-28.9, -3.3, 1.1);
  pair(-26, 0, 0, 0.6, 1.05, 4, 'barrier', { axis: 'z' });
  pair(-36.5, 0, 9.4, 3.6, 1.05, 0.7, 'sandbag', { axis: 'x' });
  pair(-36.5, 0, -9.4, 3.6, 1.05, 0.7, 'sandbag', { axis: 'x' });

  // ---- lane by the water -------------------------------------------------------
  cont(-20, 0, -24.8, 12, 'x', 0x1f8a5b, 0xb52f2a);
  cont(-17, CH, -24.8, 6, 'x', 0xe9ae1c, 0xe9ae1c);
  cont(-20.5, 0, -14.6, 6, 'x', 0xb52f2a, 0x3b4f8f);
  crate(-24.3, -14.9); crate(-26.7, -24.7, 1.2); crate(-16.3, -20.2);
  pair(-9.6, 0, -19.4, 0.6, 1.05, 3.6, 'barrier', { axis: 'z' });
  pair(-9, 0, -13.2, 3.4, 1.05, 0.7, 'sandbag', { axis: 'x' });
  cont(-5.6, 0, -24.4, 6, 'z', 0x3b4f8f, 0x1a9a9c);
  pair(-13.2, 0, -26.6, 0.62, 0.92, 0.62, 'barrel', { c: 0xc93a1c });
  pair(-12.5, 0, -26.2, 0.62, 0.92, 0.62, 'barrel', { c: 0x1f78b8 });
  pair(-12.9, 0, -12.2, 0.62, 0.92, 0.62, 'barrel', { c: 0xe0a51c });

  // flatbed truck parked across the middle of each lane
  pair(1.6, 0.55, -18.6, 7.4, 0.35, 2.4, 'truckbed');
  pair(-3.2, 0.45, -18.6, 2.1, 2.2, 2.3, 'truckcab');
  pair(3.4, 0.9, -18.6, 1.9, 1.7, 2.1, 'cargo');

  // ---- container maze lane (the mirrored half of the lane above) -----------------
  cont(-24.6, 0, 13.6, 6, 'z', 0xe9ae1c, 0x1f8a5b);
  cont(-18.6, 0, 21.6, 12, 'x', 0x3b4f8f, 0xb52f2a);
  cont(-21.4, CH, 21.6, 6, 'x', 0xb52f2a, 0x3b4f8f);
  cont(-17.2, 0, 12.4, 6, 'x', 0xe7e4da, 0xe7e4da);
  crate(-13.4, 12.6); crate(-27.4, 21); crate(-13.8, 25.8, 1.2); crate(-21.8, 17.2, 1.1);
  pair(-10.2, 0, 15.4, 3.6, 1.05, 0.6, 'barrier', { axis: 'x' });
  pair(-31.6, 0, 18.4, 0.7, 1.05, 3.4, 'sandbag', { axis: 'z' });
  pair(-26.2, 0, 9, 0.62, 0.92, 0.62, 'barrel', { c: 0xc93a1c });
  pair(-25.4, 0, 26.6, 0.62, 0.92, 0.62, 'barrel', { c: 0x1f78b8 });

  // ---- sniper towers -----------------------------------------------------------
  const TX = -37.4, TZ = -23.4, TH = 3.85;
  pair(TX, TH - 0.2, TZ, 4.2, 0.2, 4.2, 'grate');
  for (const [dx, dz] of [[-1.95, -1.95], [1.95, -1.95], [-1.95, 1.95], [1.95, 1.95]])
    pair(TX + dx, 0, TZ + dz, 0.26, TH + 2.7, 0.26, 'steel');
  pair(TX, TH + 2.7, TZ, 4.8, 0.16, 4.8, 'panel');
  pair(TX + 2.05, TH, TZ, 0.12, 1.02, 4.2, 'plate');
  pair(TX, TH, TZ - 2.05, 4.2, 1.02, 0.12, 'plate');
  pair(TX - 2.05, TH, TZ, 0.12, 1.02, 4.2, 'plate');
  for (let i = 0; i < 11; i++)
    pair(TX - 1, 0, TZ + 2.33 + (10 - i) * 0.46, 1.5, (i + 1) * 0.35, 0.46, 'step');

  const pickups = [
    { k: 'hp', x: 0, y: MZ, z: 0 }, { k: 'ammo', x: 7.6, y: 0, z: 0 }, { k: 'ammo', x: -7.6, y: 0, z: 0 },
    { k: 'hp', x: -13, y: 0, z: -22.4 }, { k: 'hp', x: 13, y: 0, z: 22.4 },
    { k: 'ammo', x: -21, y: 0, z: 25.4 }, { k: 'ammo', x: 21, y: 0, z: -25.4 },
    { k: 'hp', x: -28, y: 0, z: 16.5 }, { k: 'hp', x: 28, y: 0, z: -16.5 },
  ];
  const left = [
    [-39, -14], [-39, -7], [-39, -2.5], [-39, 2.5], [-39, 7], [-39, 14], [-39, 20], [-35, -5], [-35, 0], [-35, 5],
    [-35, 13], [-35, 24], [-29, -20], [-29, -10],
  ];
  return { pickups, left };
});
