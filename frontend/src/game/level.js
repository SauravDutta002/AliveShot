// The map being played or shown behind the menu. Everything on the client asks it for walls and pickups.
import { MAPS } from '../shared/maps.js';
export let level = MAPS[0];
export const setLevel = l => { level = l; };
export const raycast = (...a) => level.raycast(...a);
