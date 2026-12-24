// Murals, shop signs and neon for the rooftop maps, all on one sheet that is 2048 wide.
import { signSheet, signUV } from './signs.js';
import { dice } from './geo.js';

const ROWS = [572, 572, 576, 374, 128, 250, 88], H = 2560, TAU = Math.PI * 2, FONT = '"Saira Condensed", Impact, sans-serif';
/** Where each picture is: [row, from, to]. */
const AT = { wide0: [0, 0, 1], wide1: [1, 0, 1], wall0: [2, 0, 0.5], wall1: [2, 0.5, 1], side0: [3, 0, 0.381], side1: [3, 0.381, 0.762], vend0: [3, 0.762, 0.881], vend1: [3, 0.881, 1], shop0: [4, 0, 1 / 3], shop1: [4, 1 / 3, 2 / 3], shop2: [4, 2 / 3, 1], menu0: [5, 0, 1 / 3], menu1: [5, 1 / 3, 2 / 3], menu2: [5, 2 / 3, 1], team0: [6, 0, 0.25], team1: [6, 0.25, 0.5], lift: [6, 0.5, 0.625] };
export const pic = name => signUV(ROWS, ...AT[name], H);

const word = (g, s, x, y, size, fill, max, weight = 900) => { g.font = `${weight} ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(s, x, y, max); };
const blob = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
/** Overlapping fans, the classic Japanese wave pattern. */
function waves(g, x0, x1, y0, y1, r, cols) { let k = 0; for (let y = y0; y < y1 + r; y += r * 0.5, k++) for (let x = x0 - r + (k % 2) * r; x < x1 + r; x += r * 2) cols.forEach((c, i) => blob(g, x, y + r, r * (1 - i / cols.length), c)); }
function koi(g, x, y, s, a, c1, c2) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); const path = (c, f) => { g.fillStyle = c; g.beginPath(); f(); g.fill(); };
  path(c2, () => { g.moveTo(-70, 0); g.bezierCurveTo(-110, -10, -140, -62, -170, -54); g.bezierCurveTo(-150, -20, -146, -8, -128, 2); g.bezierCurveTo(-148, 18, -152, 40, -160, 70); g.bezierCurveTo(-124, 62, -96, 26, -70, 6); });
  for (const k of [-1, 1]) path(c2, () => { g.moveTo(36, 20 * k); g.bezierCurveTo(24, 66 * k, -4, 84 * k, -30, 82 * k); g.bezierCurveTo(-14, 56 * k, -4, 40 * k, 6, 24 * k); });
  path('#fffaf0', () => { g.moveTo(106, 0); g.bezierCurveTo(92, -42, 10, -46, -84, -4); g.lineTo(-84, 6); g.bezierCurveTo(10, 46, 92, 42, 106, 0); });
  g.save(); g.beginPath(); g.moveTo(106, 0); g.bezierCurveTo(92, -42, 10, -46, -84, -4); g.lineTo(-84, 6); g.bezierCurveTo(10, 46, 92, 42, 106, 0); g.clip(); for (const [u, v, r] of [[60, -16, 26], [10, 12, 30], [-34, -10, 20], [84, 14, 10], [-66, 6, 12]]) { g.fillStyle = c1; g.beginPath(); g.ellipse(u, v, r * 1.3, r, 0.4, 0, TAU); g.fill(); } g.restore();
  blob(g, 84, -14, 5, '#17212b'); blob(g, 84, 14, 5, '#17212b'); g.restore();
}
const bird = (g, x, y, s, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - 60 * s, y - 34 * s); g.quadraticCurveTo(x - 18 * s, y - 38 * s, x, y); g.quadraticCurveTo(x + 22 * s, y - 40 * s, x + 66 * s, y - 28 * s); g.quadraticCurveTo(x + 24 * s, y - 12 * s, x + 8 * s, y + 14 * s); g.quadraticCurveTo(x - 4 * s, y + 22 * s, x - 26 * s, y + 26 * s); g.quadraticCurveTo(x - 12 * s, y + 6 * s, x - 60 * s, y - 34 * s); g.fill(); };
const leaf = (g, x, y, a, l, w, c, rib) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * 0.25, -w, l * 0.7, -w * 0.9, l, 0); g.bezierCurveTo(l * 0.7, w * 0.9, l * 0.25, w, 0, 0); g.fill(); g.strokeStyle = rib; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 0); g.lineTo(l * 0.92, 0); for (let k = 1; k < 7; k++) for (const s of [-1, 1]) { g.moveTo(l * k * 0.12, 0); g.lineTo(l * (k * 0.12 + 0.13), s * w * 0.62 * Math.sin(k / 7 * 3.1)); } g.stroke(); g.restore(); };
const blossom = (g, x, y, s, c = '#ffc2d6') => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.fillStyle = c; g.beginPath(); g.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.56, s * 0.42, a, 0, TAU); g.fill(); } blob(g, x, y, s * 0.24, '#f0527f'); };
/** A quilt of quarter circles, dots and stripes. */
function quilt(g, w, h, n, cols, seed) {
  const r = dice(seed), s = w / n; for (let j = 0; j * s < h; j++) for (let i = 0; i < n; i++) { const x = i * s, y = j * s, a = r.pick(cols), b = r.pick(cols.filter(c => c !== a)), k = Math.floor(r(0, 5)), q = Math.floor(r(0, 4)); g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip(); g.fillStyle = a; g.fillRect(x, y, s + 1, s + 1); g.translate(x + s / 2, y + s / 2); g.rotate(q * Math.PI / 2);
    if (k < 2) { blob(g, -s / 2, -s / 2, s, b); if (k) blob(g, -s / 2, -s / 2, s * 0.5, a); } else if (k === 2) { blob(g, 0, 0, s * 0.4, b); blob(g, 0, 0, s * 0.18, a); } else if (k === 3) { g.fillStyle = b; for (let t = -2; t < 3; t += 1.25) g.fillRect(-s / 2, t * s * 0.2, s, s * 0.12); } else { blob(g, -s / 2, 0, s / 2, b); blob(g, s / 2, 0, s / 2, b); } g.restore(); }
}
function drinks(g, w, h, back, seed) {
  const r = dice(seed), cols = ['#e8452f', '#2f8fe0', '#f5b51c', '#3aae5c', '#f2f2ee', '#8a4fc7', '#ef6a9a', '#17324d'], q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, back[0]); q.addColorStop(1, back[1]); g.fillStyle = q; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 4; j++) { const y = 12 + j * (h - 60) / 4, kind = Math.floor(r(0, 2)); for (let i = 0; i < 6; i++) { const x = 12 + i * (w - 24) / 6, c = r.pick(cols), cw = (w - 24) / 6 - 8, ch = kind ? 56 : 46, top = y + 62 - ch; g.fillStyle = c; g.beginPath(); g.roundRect(x + 4, top, cw, ch, 5); g.fill(); if (kind) { g.fillRect(x + 4 + cw * 0.3, top - 8, cw * 0.4, 12); } g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(x + 4, top + ch * 0.36, cw, ch * 0.26); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 8, top + 3, 4, ch - 6); } g.fillStyle = '#f7f7f3'; g.fillRect(8, y + 63, w - 16, 10); g.fillStyle = '#d8372b'; for (let i = 0; i < 6; i++) g.fillRect(20 + i * (w - 24) / 6, y + 65, 14, 6); }
  g.fillStyle = '#1b2530'; g.fillRect(14, h - 44, w - 28, 34); g.fillStyle = '#44525f'; g.fillRect(20, h - 40, w - 40, 6);
}

const SHOPS = { day: [['JUICE BAR', '#ff7a3d', '#fff'], ['BLOOM & CO', '#1f9d7f', '#fff'], ['COFFEE & CAKE', '#2b5fa8', '#fff']], night: [['NOODLES', '#ffb02e'], ['ARCADE', '#ff2d95'], ['TEA & BUNS', '#5dffb0']] };
const MENU = [['ORANGE   MANGO   LIME', 'FRESH PRESSED'], ['ROSES   TULIPS   FERNS', 'CUT THIS MORNING'], ['LATTE   MOCHA   PIE', 'BAKED ON THE ROOF']], MENU2 = [['MISO   SPICY   VEGGIE', 'HOT ALL NIGHT'], ['HIGH SCORE 999 990', 'INSERT COIN'], ['JASMINE   OOLONG   BAO', 'OPEN LATE']];

const day = [
  [ROWS[0], (g, w, h) => { // two koi leaping over the bay
    const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#6fcdea'); q.addColorStop(1, '#e6f8f2'); g.fillStyle = q; g.fillRect(0, 0, w, h); blob(g, 640, 290, 220, '#ff6a4d'); blob(g, 640, 290, 190, '#ff7f5c');
    for (const [x, y, s] of [[180, 130, 1], [980, 110, 1.2], [1500, 90, 0.9], [1880, 170, 1.1]]) for (const [u, v, r] of [[0, 0, 44], [48, 8, 34], [-48, 10, 32], [90, 18, 20]]) blob(g, x + u * s, y + v * s, r * s, '#ffffff');
    g.fillStyle = '#3f86b8'; g.beginPath(); g.moveTo(1160, 420); g.lineTo(1420, 170); g.lineTo(1500, 170); g.lineTo(1780, 420); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(1348, 240); g.lineTo(1420, 170); g.lineTo(1500, 170); g.lineTo(1578, 240); g.lineTo(1530, 226); g.lineTo(1490, 262); g.lineTo(1450, 228); g.lineTo(1400, 256); g.fill();
    waves(g, 0, w, 380, h, 78, ['#ffffff', '#1c5f94', '#ffffff', '#2f9cc4', '#ffffff', '#1c5f94']); koi(g, 470, 250, 1.35, -0.75, '#ff5a2b', '#ffb27d'); koi(g, 850, 300, 1.2, -2.45, '#1f2f45', '#ff9d6b');
    g.strokeStyle = '#6b4030'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(w, 40); g.quadraticCurveTo(w - 260, 60, w - 470, 190); g.moveTo(w - 210, 62); g.quadraticCurveTo(w - 260, 150, w - 230, 230); g.stroke(); const r = dice(4); for (let i = 0; i < 44; i++) { const t = r(0, 1); blossom(g, w - 470 * t + r(-40, 40), 40 + 150 * t * t + r(-52, 60), r(16, 30), r.pick(['#ffd1e0', '#ffb3cd', '#fff0f5'])); } }],
  [ROWS[1], (g, w, h) => { // headline between big leaves
    g.fillStyle = '#fff2d8'; g.fillRect(0, 0, w, h); blob(g, 1590, 300, 210, '#ffb52e'); blob(g, 1590, 300, 176, '#ffc659'); const r = dice(8), G = ['#0f7a5c', '#1fa673', '#66c08a', '#0b5a55', '#a6d96c'];
    for (const [x, y, a0, a1, n] of [[-20, 600, -1.5, 0, 9], [w + 20, 600, -3.1, -1.7, 9], [-20, -30, 0.1, 1.3, 6], [w + 20, -30, 1.9, 3, 6]]) for (let i = 0; i < n; i++) leaf(g, x, y, a0 + (a1 - a0) * (i + 0.5) / n + r(-0.08, 0.08), r(330, 480), r(46, 74), G[i % 5], 'rgba(255,255,255,.35)');
    word(g, 'ALIVESHOT', w / 2 - 60, 250, 330, '#123a56', 1200); word(g, 'SKY GARDEN CUP', w / 2 - 60, 440, 118, '#ff5a3c', 1000); for (const [x, y, s] of [[1420, 110, 1.1], [1540, 180, 0.8], [1310, 70, 0.7]]) bird(g, x, y, s, '#ffffff'); }],
  [ROWS[2], (g, w, h) => { word(g, 'SKY', w * 0.25, 190, 330, '#fff', 480); word(g, 'GARDEN', w * 0.25, 430, 210, '#fff', 520); g.strokeStyle = '#fff'; g.lineWidth = 14; g.beginPath(); g.moveTo(90, 310); g.lineTo(w * 0.5 - 90, 310); g.stroke(); g.translate(w / 2, 0); word(g, 'BLOOM', w * 0.25, 360, 270, '#fff', 520); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.save(); g.translate(w * 0.25 + Math.cos(a) * 62, 130 + Math.sin(a) * 62); g.rotate(a); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, 48, 20, 0, 0, TAU); g.fill(); g.restore(); } blob(g, w * 0.25, 130, 20, '#fff'); }],
  [ROWS[3], (g, w, h) => { g.save(); quilt(g, 780, h, 8, ['#ff6a4d', '#ffc247', '#1fa6a0', '#fff4dd', '#1c5f94', '#ffb3c7'], 11); g.translate(780, 0); quilt(g, 780, h, 8, ['#0f7a5c', '#a6d96c', '#fff4dd', '#ffb52e', '#ef6a9a', '#2f9cc4'], 23); g.translate(780, 0); g.beginPath(); g.rect(0, 0, 244, h); g.clip(); drinks(g, 244, h, ['#eaf8ff', '#c9e8f5'], 5); g.restore(); g.save(); g.translate(1804, 0); drinks(g, 244, h, ['#fff7e4', '#ffe2ba'], 9); g.restore(); }],
  [ROWS[4], (g, w, h) => SHOPS.day.forEach(([s, b, f], k) => { g.fillStyle = b; g.fillRect(k * w / 3, 0, w / 3, h); word(g, s, (k + 0.5) * w / 3, h / 2 + 5, 108, f, 600); })],
  [ROWS[5], (g, w, h) => MENU.forEach(([a, b], k) => { const x = (k + 0.5) * w / 3; g.fillStyle = SHOPS.day[k][1]; g.fillRect(k * w / 3, 0, w / 3, h); g.fillStyle = '#fff8ea'; g.fillRect(k * w / 3 + 18, 18, w / 3 - 36, h - 36); word(g, b, x, 90, 84, SHOPS.day[k][1], 600); word(g, a, x, 176, 50, '#38424c', 600, 700); })],
  [ROWS[6], (g, w, h) => { word(g, 'EMBER', w * 0.125, h / 2 + 3, 92, '#fff', 480); word(g, 'TIDE', w * 0.375, h / 2 + 3, 92, '#fff', 480); word(g, 'LIFT', w * 0.5625, h / 2 + 3, 86, '#fff', 240); }],
];

/** Glass tubes full of light. */
const tube = (g, col, path, w = 9) => { for (const [lw, a, blur] of [[w * 2.2, 0.35, 40], [w, 1, 22], [w * 0.4, 1, 0]]) { g.save(); g.globalAlpha = a; g.shadowColor = col; g.shadowBlur = blur; g.lineWidth = lw; g.strokeStyle = blur ? col : '#fff'; path(); g.restore(); } };
const lit = (g, s, x, y, size, col, max) => { g.font = `900 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; for (const [blur, a] of [[60, 0.8], [22, 1]]) { g.save(); g.globalAlpha = a; g.shadowColor = col; g.shadowBlur = blur; g.fillStyle = col; g.fillText(s, x, y, max); g.lineWidth = 4; g.strokeStyle = '#fff'; g.globalAlpha = 0.85; g.strokeText(s, x, y, max); g.restore(); } };
const back = (g, x, w, h, a, b) => { const q = g.createLinearGradient(x, 0, x + w, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, 0, w, h); g.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 0; k < h; k += 6) g.fillRect(x, k, w, 2); };
const frame = (g, x, w, h, col, pad) => tube(g, col, () => g.strokeRect(x + pad, pad, w - pad * 2, h - pad * 2));
const PINK = '#ff2d95', CYAN = '#21e6ff';
const night = [
  [ROWS[0], (g, w, h) => { // sunset over a grid
    back(g, 0, w, h, '#2a0a52', '#5e0f5c'); const q = g.createLinearGradient(0, 30, 0, 420), x = w / 2; q.addColorStop(0, '#ffe26b'); q.addColorStop(1, PINK); g.fillStyle = q; blob(g, x + 620, 306, 230, q); g.fillStyle = '#3d0d56'; for (let k = 0; k < 7; k++) g.fillRect(x + 360, 306 + k * 30, 520, 5 + k * 3);
    g.save(); g.strokeStyle = CYAN; g.lineWidth = 3; g.globalAlpha = 0.8; for (let k = -20; k <= 20; k++) { g.beginPath(); g.moveTo(x + k * 60, 436); g.lineTo(x + k * 260, h); g.stroke(); } for (let k = 0; k < 6; k++) { const v = 436 + 137 * (k / 5) ** 1.7; g.beginPath(); g.moveTo(0, v); g.lineTo(w, v); g.stroke(); } g.restore();
    lit(g, 'ALIVESHOT', x - 280, 236, 330, PINK, 1240); lit(g, 'LAST TEAM SHINING', x - 280, 436, 100, CYAN, 1100); frame(g, 0, w, h, CYAN, 14); }],
  [ROWS[1], (g, w, h) => { // koi circling a moon
    back(g, 0, w, h, '#04182c', '#22083a'); const y = h / 2, x = 400; tube(g, '#ffd23c', () => { g.beginPath(); g.arc(x, y, 170, 0, 7); g.stroke(); }, 8);
    for (const s of [0, Math.PI]) { g.save(); g.translate(x, y); g.rotate(s); g.scale(1.15, 1.15); tube(g, s ? CYAN : PINK, () => { g.beginPath(); g.moveTo(-96, -34); g.bezierCurveTo(-50, -104, 60, -100, 92, -28); g.bezierCurveTo(50, -46, -20, -52, -96, -34); g.moveTo(92, -28); g.lineTo(122, 6); g.moveTo(92, -28); g.lineTo(84, 18); g.stroke(); }, 7); g.restore(); }
    lit(g, 'NEON HEIGHTS', 1270, 226, 270, CYAN, 1300); lit(g, 'OPEN TILL SUNRISE', 1270, 420, 110, PINK, 1100); frame(g, 0, w, h, PINK, 14); }],
  [ROWS[2], (g, w, h) => { const c = w / 2; back(g, 0, c, h, '#1a0830', '#04182c'); frame(g, 0, c, h, PINK, 22); lit(g, 'KOI', c / 2, 210, 300, PINK, 800); lit(g, 'SKY BAR', c / 2, 440, 170, CYAN, 800); back(g, c, c, h, '#04182c', '#22083a'); frame(g, c, c, h, CYAN, 22); lit(g, 'LUCKY', c * 1.5, 200, 270, CYAN, 860); lit(g, 'DRAGON', c * 1.5, 420, 210, '#ffb02e', 860); }],
  [ROWS[3], (g, w, h) => { [['EMBER', '#ff7a2f', '#1c0d10', '#2a1016'], ['TIDE', '#35b9ea', '#08131f', '#0c2036']].forEach(([s, c, a, b], k) => { g.save(); g.beginPath(); g.rect(k * 780, 0, 780, h); g.clip(); back(g, k * 780, 780, h, a, b); lit(g, s, k * 780 + 390, h / 2, 250, c, 660); frame(g, k * 780, 780, h, c, 16); g.restore(); }); for (const [x, b, s] of [[1560, ['#bfe9ff', '#5fb6e8'], 5], [1804, ['#ffd6ee', '#e86fb4'], 9]]) { g.save(); g.translate(x, 0); g.beginPath(); g.rect(0, 0, 244, h); g.clip(); drinks(g, 244, h, b, s); g.restore(); } }],
  [ROWS[4], (g, w, h) => SHOPS.night.forEach(([s, c], k) => { back(g, k * w / 3, w / 3, h, '#120a26', '#1c0f2e'); lit(g, s, (k + 0.5) * w / 3, h / 2 + 4, 104, c, 600); })],
  [ROWS[5], (g, w, h) => MENU2.forEach(([a, b], k) => { const c = SHOPS.night[k][1], x = (k + 0.5) * w / 3; back(g, k * w / 3, w / 3, h, '#0c0a18', '#191230'); lit(g, b, x, 90, 84, c, 600); word(g, a, x, 180, 48, '#e8e4ff', 600, 700); frame(g, k * w / 3, w / 3, h, c, 12); })],
  [ROWS[6], (g, w, h) => { lit(g, 'EMBER', w * 0.125, h / 2 + 3, 78, '#ff7a2f', 480); lit(g, 'TIDE', w * 0.375, h / 2 + 3, 78, '#35b9ea', 480); lit(g, 'LIFT', w * 0.5625, h / 2 + 3, 74, CYAN, 240); }],
];
export const murals = (isDay, scale = 1) => signSheet(isDay ? day : night, H, 2048, scale);
