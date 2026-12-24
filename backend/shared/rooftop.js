// The rooftop, high above the city: Sky Garden by day, Neon Heights by night. Launch pads throw players up to the
// centre deck and to the walkways; stairs are the slower, quieter way up.
import { makeLevel } from './level.js';

const DECK = 2.8, WALK = 3.4;
const rooftop = (id, name) => makeLevel({ id, name, arena: { x: 38, z: 26 } }, ({ add, pair, pad }) => {
  // ---- edge of the roof: parapet and glass, with the city beyond ----
  for (const s of [-1, 1]) {
    add(0, 0, 26.3 * s, 77.2, 1.1, 0.6, 'parapet', { axis: 'x' }); add(0, 1.1, 26.3 * s, 77.2, 20, 0.6, 'clip', { clip: true, noshot: true });
    add(38.3 * s, 0, 0, 0.6, 1.1, 53.2, 'parapet', { axis: 'z' }); add(38.3 * s, 1.1, 0, 0.6, 20, 53.2, 'clip', { clip: true, noshot: true });
  }

  // ---- centre: a raised garden deck over an open undercroft ----
  add(0, DECK - 0.24, 0, 17, 0.24, 13, 'deck');
  add(0, 0, 0, 3.2, DECK - 0.24, 3.2, 'core');                            // glowing lift shaft
  add(0, DECK, 0, 3.4, 0.7, 3.4, 'projector');                            // the dragon's projector
  for (const [x, z] of [[-8, -6], [-8, 6], [-4, -6]]) pair(x, 0, z, 0.5, DECK - 0.24, 0.5, 'pillar');
  for (let i = 0; i < 8; i++) pair(-12.4 + i * 0.5, 0, -4.4, 0.5, (i + 1) * 0.35, 2.2, 'stair');
  pair(-6.2, DECK, 4.6, 3, 1, 1, 'planter', { tree: 1 });
  pair(-7.6, DECK, -1, 0.9, 1, 2.6, 'planter');
  pair(1.6, DECK, -5.6, 3.6, 1, 0.8, 'planter');
  pair(-4.6, 0, 1.2, 1.2, 1.2, 1.2, 'crate');
  pair(-5.2, 0, -3.4, 2.4, 1.05, 0.8, 'planter');
  pad(-11.4, 2.6, 13.4);                                                  // up to the deck

  // ---- spawn terraces ----
  pair(-32.6, 0, 0, 3.6, 3, 7.4, 'hut');
  pair(-27.2, 0, -5.4, 1, 1.05, 4.4, 'planter', { tree: 1 });
  pair(-27.2, 0, 5.4, 1, 1.05, 4.4, 'planter');
  pair(-33.6, 0, 11.4, 3.6, 1.05, 0.9, 'planter'); pair(-33.6, 0, -11.4, 3.6, 1.05, 0.9, 'planter');
  // big neon walls break the long view into the centre
  pair(-20.4, 0, 3.6, 0.6, 3.6, 6.4, 'signwall', { sign: 0 });
  pair(-18.6, 0, -8.6, 5, 2.4, 0.6, 'signwall', { sign: 1 });
  pair(-22.4, 0, -2.4, 1.3, 1.3, 1.3, 'crate'); pair(-16.2, 0, -0.6, 1.1, 1.1, 1.1, 'crate');

  // ---- roof plant lane, with a walkway under the billboards ----
  pair(-12.4, WALK - 0.2, -21.6, 15, 0.2, 3, 'walk');
  pair(-12.4, WALK, -23.2, 15, 4.2, 0.3, 'billboard', { sign: 2 });
  for (const x of [-19.6, -12.4, -5.2]) pair(x, 0, -22.8, 0.4, WALK - 0.2, 0.4, 'pillar');
  pair(-15.6, WALK, -20.3, 3.4, 0.95, 0.16, 'glass'); pair(-9.2, WALK, -20.3, 3.4, 0.95, 0.16, 'glass');
  pad(-21.8, -21.6, 14.2);                                                // up to the walkway
  pair(-27.6, 0, -16.6, 4, 2.3, 3, 'hvac'); pair(-27.6, 0, -22.8, 2.6, 1.2, 2.2, 'hvac');
  pair(-19.4, 0, -14.8, 3, 1.2, 2.2, 'hvac');
  pair(-11.4, 0, -13.6, 3.4, 2.3, 2.2, 'hvac');
  pair(-14.6, 0, -18, 1.3, 1.3, 1.3, 'crate');
  pair(-7, 0, -17.6, 5, 0.95, 0.95, 'duct', { axis: 'x' });
  pair(0, 0, -11.6, 4.4, 1.05, 1, 'planter', { tree: 1 });
  pair(1.4, 0, -20.4, 2.4, 2.4, 3.2, 'rack');

  // ---- night market lane (the mirrored half of the lane above) ----
  pair(-24.6, 0, 12.6, 3.4, 2.7, 2.6, 'stall', { sign: 3 });
  pair(-15.4, 0, 21.6, 3.4, 2.7, 2.6, 'stall', { sign: 4 });
  pair(-15.6, 0, 13, 3.4, 2.7, 2.6, 'stall', { sign: 5 });
  pair(-28.6, 0, 20.6, 1, 2, 2.4, 'vend');
  pair(-21.4, 0, 18, 2.4, 0.95, 1, 'planter', { tree: 1 });
  pair(-8.4, 0, 17.4, 1, 1.05, 3.4, 'planter', { tree: 1 });
  pair(-23.4, 0, 23.6, 1.3, 1.3, 1.3, 'crate'); pair(-10.6, 0, 24.6, 1.2, 1.2, 1.2, 'crate');

  return {
    pickups: [
      { k: 'hp', x: 0, y: DECK, z: 3.4 }, { k: 'hp', x: 0, y: DECK, z: -3.4 }, { k: 'ammo', x: -3, y: 0, z: 0 }, { k: 'ammo', x: 3, y: 0, z: 0 },
      { k: 'ammo', x: -12.4, y: WALK, z: -21.8 }, { k: 'ammo', x: 12.4, y: WALK, z: 21.8 },
      { k: 'hp', x: -15.6, y: 0, z: 17.2 }, { k: 'hp', x: 15.6, y: 0, z: -17.2 }, { k: 'hp', x: -23.4, y: 0, z: -17.6 }, { k: 'hp', x: 23.4, y: 0, z: 17.6 },
    ],
    left: [[-36, -16], [-36, -8], [-36, -3], [-36, 3], [-36, 8], [-36, 16], [-36, 22], [-36, -22], [-29.4, -1.5], [-29.4, 1.5], [-30, 9], [-30, -9], [-31, 16], [-32, -17]],
  };
});
export const garden = rooftop('garden', 'Sky Garden'), neon = rooftop('neon', 'Neon Heights');
