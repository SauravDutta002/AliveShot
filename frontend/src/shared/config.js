// Tunables shared by the server (authority) and the browser (prediction).
export const TICK = 30;

export const TEAMS = [
  { name: 'EMBER', color: '#ff7a2f', hex: 0xff7a2f },
  { name: 'TIDE', color: '#35b9ea', hex: 0x35b9ea },
];

export const MOVE = {
  radius: 0.35, stand: 1.8, crouch: 1.2, eyeStand: 1.64, eyeCrouch: 1.06,
  walk: 5.2, sprint: 7.7, crouchSpeed: 2.7, ads: 3.2, slide: 10.5, slideTime: 0.75,
  gravity: 22, jump: 8.1, step: 0.46,
};

// Weapon index is the wire id. Keys 1-6 follow this order.
export const WEAPONS = [
  {
    id: 'ar', name: 'MX-4 CARBINE', cls: 'Assault rifle', auto: true, dmg: 26, head: 2, rpm: 660,
    mag: 30, reserve: 120, reload: 2.3, near: 28, far: 60, min: 0.7,
    hip: 0.022, ads: 0.0016, move: 0.02, adsTime: 0.2, adsFov: 52, recoil: [0.0125, 0.0055], speed: 1,
  },
  {
    id: 'smg', name: 'HORNET-9', cls: 'Submachine gun', auto: true, dmg: 20, head: 1.7, rpm: 920,
    mag: 35, reserve: 140, reload: 1.9, near: 14, far: 36, min: 0.5,
    hip: 0.017, ads: 0.005, move: 0.008, adsTime: 0.15, adsFov: 60, recoil: [0.0085, 0.006], speed: 1.07,
  },
  {
    id: 'sniper', name: 'LONGBOW .338', cls: 'Bolt-action sniper', auto: false, dmg: 92, head: 2.5, rpm: 50,
    mag: 5, reserve: 25, reload: 3.1, near: 200, far: 300, min: 1,
    hip: 0.06, ads: 0, move: 0.05, adsTime: 0.28, adsFov: 17, recoil: [0.055, 0.012], speed: 0.93, scope: true, zoom: [4, 8],
  },
  {
    id: 'pistol', name: 'P-17 SIDEARM', cls: 'Pistol', auto: false, dmg: 34, head: 2, rpm: 400,
    mag: 12, reserve: 60, reload: 1.5, near: 16, far: 40, min: 0.55,
    hip: 0.012, ads: 0.002, move: 0.01, adsTime: 0.13, adsFov: 62, recoil: [0.021, 0.006], speed: 1.1,
  },
  {
    id: 'm416', name: 'M416', cls: 'Assault rifle', auto: true, dmg: 23, head: 2, rpm: 750,
    mag: 30, reserve: 150, reload: 2.1, near: 32, far: 70, min: 0.72,
    hip: 0.02, ads: 0.0013, move: 0.017, adsTime: 0.19, adsFov: 48, recoil: [0.0094, 0.0036], speed: 1,
  },
  {
    id: 'uzi', name: 'UZI', cls: 'Machine pistol', auto: true, dmg: 16, head: 1.6, rpm: 1150,
    mag: 32, reserve: 160, reload: 1.6, near: 10, far: 28, min: 0.45,
    hip: 0.02, ads: 0.0085, move: 0.006, adsTime: 0.12, adsFov: 64, recoil: [0.0078, 0.0075], speed: 1.12,
  },
];
export const GRENADE = WEAPONS.length; // kill-feed id for grenades

// Looks for guns. The position in this list is the skin's id on the wire; 0 is the plain gun.
export const SKINS = [
  { id: 'none', name: 'Standard' }, { id: 'frost', name: 'Frostbite' }, { id: 'magma', name: 'Magma' }, { id: 'gold', name: 'Royal Gold' }, { id: 'bengal', name: 'Bengal Tiger' }, { id: 'scale', name: 'Dragon Scale' },
  { id: 'koi', name: 'Golden Koi' }, { id: 'hex', name: 'Neon Hex' }, { id: 'galaxy', name: 'Galaxy' }, { id: 'sunset', name: 'Sunset' }, { id: 'damascus', name: 'Damascus' }, { id: 'racer', name: 'Racer' },
];
/** What each gun wears until the player changes it, in the order of WEAPONS. */
export const FIRST_SKINS = [4, 7, 5, 3, 1, 2];
/** A clean list of six skin ids from whatever a browser sent. */
export const cleanSkins = l => WEAPONS.map((_, i) => (Array.isArray(l) && Number.isInteger(l[i]) && l[i] >= 0 && l[i] < SKINS.length ? l[i] : 0));

/** How strongly shooting pushes the aim: 0 is off, 1 uses every gun's own recoil values above. */
export const RECOIL = 0;

// Topping up a half-full magazine skips the bolt pull, so it is quicker.
export const reloadTime = (w, mag) => WEAPONS[w].reload * (mag > 0 ? 0.78 : 1);

export const RULES = {
  hp: 100, respawn: 4, regenDelay: 6, regenRate: 14, protect: 1.6, nades: 2,
  fuse: 2.1, blast: 7.5, blastDmg: 135, pickupTime: 20, countdown: 4, overtime: 60, maxPlayers: 12, switchWait: 15,
};

export const OPTIONS = {
  map: [0, 1, 2, 3, 4],
  minutes: [1, 3, 5, 10, 15],
  limit: [0, 25, 50, 75, 100],
  size: [0, 1, 2, 3, 4, 5, 6],
  skill: [0, 1, 2],
  ammo: [0, 1, 2], // 0 normal, 1 never runs out but guns still reload, 2 no reloading at all
};
export const DEFAULTS = { map: 0, minutes: 5, limit: 50, size: 4, skill: 1, ammo: 0 };

// flag bits in player state
export const F = { crouch: 1, sprint: 2, ads: 4, air: 8, slide: 16, reload: 32, protect: 64 };
