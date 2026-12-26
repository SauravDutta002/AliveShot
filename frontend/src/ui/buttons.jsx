// The phone controls: one list drives both the game overlay and the layout editor.
import { FaCommentDots, FaListOl, FaMicrophone, FaPause } from 'react-icons/fa6';
import { GiBullets, GiCrosshair, GiGrenade, GiJumpAcross, GiKneeling, GiReloadGunBarrel } from 'react-icons/gi';

export const ICONS = { fire: GiBullets, fire2: GiBullets, aim: GiCrosshair, jump: GiJumpAcross, crouch: GiKneeling, reload: GiReloadGunBarrel, nade: GiGrenade, chat: FaCommentDots, score: FaListOl, pause: FaPause, mic: FaMicrophone };
export const BUTTONS = [['fire', 'Fire'], ['fire2', 'Left fire'], ['aim', 'Scope'], ['jump', 'Jump'], ['crouch', 'Crouch or slide'], ['reload', 'Reload'], ['nade', 'Grenade']];
export const NAMES = { ...Object.fromEntries(BUTTONS), slots: 'Guns', stick: 'Move stick', vitals: 'Health', ammo: 'Bullets' };
/** Saved positions are fractions of the screen, so a layout survives a change of phone or orientation. */
export const place = (layout, id) => { const p = layout?.[id]; return p ? { left: p.x * 100 + '%', top: p.y * 100 + '%', right: 'auto', bottom: 'auto', margin: 0, transform: `translate(-50%, -50%) scale(${p.s})` } : undefined; };
export const Glyph = ({ id }) => { const I = ICONS[id]; return <I aria-hidden="true" />; };
