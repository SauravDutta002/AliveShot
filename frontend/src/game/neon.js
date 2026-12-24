// NEON HEIGHTS: draws the rooftop level, the city around it and the hologram dragon.
import * as THREE from 'three';
import { neon } from '../shared/neon.js';
import { Bucket, rgb, mat4, bakeSky, addMeshes, addPickups, controls } from './world.js';

const MOON = new THREE.Vector3(-0.5, 0.42, -0.62).normalize();
const PINK = [1, 0.12, 0.52], CYAN = [0.08, 0.85, 1], VIOLET = [0.5, 0.22, 1], AMBER = [1, 0.55, 0.16], TEAM = [[1, 0.4, 0.1], [0.12, 0.62, 1]];
const css = (c, a) => `rgba(${c.map(v => Math.round(v * 255)).join()},${a})`, times = (c, k) => c.map(v => v * k);
let seed = 11; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a);

const sky = {
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `
    varying vec3 d; uniform vec3 sun;
    float h(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
    float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p; a*=.5; } return s; }
    void main(){
      vec3 v = normalize(d); float y = max(v.y, 0.), m = dot(v, sun);
      vec3 c = mix(vec3(.62,.13,.50), vec3(.15,.09,.42), smoothstep(0.,.22,y)); c = mix(c, vec3(.018,.028,.12), smoothstep(.14,.8,y));
      c += vec3(.05,.42,.52) * exp(-y*11.) * (.55 + .45*sin(atan(v.z,v.x)*2. + 1.));
      vec2 g = vec2(atan(v.z,v.x)*70., v.y*90.); float st = h(floor(g)); vec2 f = fract(g)-.5;
      c += vec3(.9,.95,1.2) * step(.985,st) * smoothstep(.16,.0,length(f)) * (.4+st*20.-19.) * smoothstep(.1,.4,y) * 1.6;
      vec2 p = v.xz/(v.y+.16); float k = fbm(p*1.3 + fbm(p*2.)*.7), cov = smoothstep(.5,.8,k)*smoothstep(.02,.25,v.y);
      c = mix(c, mix(vec3(.30,.10,.36), vec3(.42,.46,.75), smoothstep(.2,1.,m)), cov*.6);
      vec3 t = normalize(cross(sun, vec3(0,1,0))), b = cross(t, sun); vec2 q = vec2(dot(v,t), dot(v,b))/.125; float r = length(q);
      if (m > 0. && r < 1.) { float cr = fbm(q*2.2+3.); c = vec3(1.5,1.38,1.52) * (.62+.5*smoothstep(.3,.62,cr)) * (1.-.25*r*r); }
      c += vec3(.42,.36,.72) * pow(max(m,0.), 90.) * .8 + vec3(.24,.16,.45) * pow(max(m,0.), 9.) * .5;
      if (v.y < 0.) c = mix(vec3(.45,.10,.38), vec3(.05,.04,.12), smoothstep(0.,-.4,v.y));
      gl_FragColor = vec4(c, 1.);
    }`,
};

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// places in the sign atlas: [x, y, w, h] out of 2048
const SIGNS = [[0, 0, 1024, 576], [1024, 0, 1024, 492], [0, 580, 2048, 573], [0, 1160, 680, 200], [684, 1160, 680, 200], [1368, 1160, 680, 200], [0, 1366, 1020, 340], [1028, 1366, 1020, 340]];
function signAtlas() {
  return canvasTexture(2048, 2048, g => {
    g.fillStyle = '#05040c'; g.fillRect(0, 0, 2048, 2048); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const tube = (col, path, w = 9) => { for (const [lw, a, blur] of [[w * 2.2, 0.35, 40], [w, 1, 22], [w * 0.4, 1, 0]]) { g.save(); g.globalAlpha = a; g.shadowColor = col; g.shadowBlur = blur; g.lineWidth = lw; g.strokeStyle = blur ? col : '#fff'; path(); g.restore(); } };
    const word = (s, x, y, size, col, max, fill = true) => { g.font = `900 ${size}px "Saira Condensed", Impact, sans-serif`; for (const [blur, a] of [[60, 0.8], [22, 1]]) { g.save(); g.globalAlpha = a; g.shadowColor = col; g.shadowBlur = blur; g.fillStyle = col; if (fill) g.fillText(s, x, y, max); g.lineWidth = 4; g.strokeStyle = '#fff'; g.globalAlpha = 0.85; g.strokeText(s, x, y, max); g.restore(); } };
    const back = (i, a, b) => { const [x, y, w, h] = SIGNS[i], q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(0,0,0,.16)'; for (let k = 0; k < h; k += 6) g.fillRect(x, y + k, w, 2); return [x + w / 2, y + h / 2, w, h]; };
    const frame = (i, col, pad = 22) => { const [x, y, w, h] = SIGNS[i]; tube(col, () => g.strokeRect(x + pad, y + pad, w - pad * 2, h - pad * 2)); };
    { // koi circling a moon
      const [x, y] = back(0, '#1a0830', '#04182c'); frame(0, '#ff2d95'); tube('#ffd23c', () => { g.beginPath(); g.arc(x - 260, y, 150, 0, 7); g.stroke(); }, 8);
      for (const s of [0, Math.PI]) { g.save(); g.translate(x - 260, y); g.rotate(s); tube(s ? '#21e6ff' : '#ff2d95', () => { g.beginPath(); g.moveTo(-96, -34); g.bezierCurveTo(-50, -104, 60, -100, 92, -28); g.bezierCurveTo(50, -46, -20, -52, -96, -34); g.moveTo(92, -28); g.lineTo(122, 6); g.moveTo(92, -28); g.lineTo(84, 18); g.stroke(); }, 7); g.restore(); }
      word('KOI', x + 180, y - 76, 250, '#ff2d95', 480); word('SKY BAR', x + 180, y + 118, 120, '#21e6ff', 460);
    }
    { const [x, y] = back(1, '#04182c', '#22083a'); frame(1, '#21e6ff'); word('HEIGHTS', x, y - 40, 250, '#21e6ff', 880); word('ROOFTOP GARDEN', x, y + 140, 92, '#ff2d95', 880); }
    { // the wide billboard: sunset grid and headline
      const [x, y, w, h] = back(2, '#2a0a52', '#5e0f5c'), top = y - h / 2, q = g.createLinearGradient(0, top + 30, 0, top + 420); q.addColorStop(0, '#ffe26b'); q.addColorStop(1, '#ff2d95');
      g.save(); g.beginPath(); g.rect(x - w / 2, top, w, h); g.clip(); g.fillStyle = q; g.beginPath(); g.arc(x + 620, y + 20, 230, 0, 7); g.fill(); g.fillStyle = '#3d0d56'; for (let k = 0; k < 7; k++) g.fillRect(x + 360, y + 20 + k * 30, 520, 5 + k * 3);
      g.strokeStyle = '#21e6ff'; g.lineWidth = 3; g.globalAlpha = 0.8; for (let k = -20; k <= 20; k++) { g.beginPath(); g.moveTo(x + k * 60, y + 150); g.lineTo(x + k * 260, y + h / 2); g.stroke(); } for (let k = 0; k < 6; k++) { const v = y + 150 + 137 * (k / 5) ** 1.7; g.beginPath(); g.moveTo(x - w / 2, v); g.lineTo(x + w / 2, v); g.stroke(); } g.restore();
      word('ALIVESHOT', x - 280, y - 50, 330, '#ff2d95', 1240); word('LAST TEAM SHINING', x - 280, y + 150, 100, '#21e6ff', 1100); frame(2, '#21e6ff', 14);
    }
    [['NOODLES', '#ffb02e'], ['ARCADE', '#ff2d95'], ['TEA & BUNS', '#5dffb0']].forEach(([s, c], k) => { const [x, y] = back(3 + k, '#120a26', '#1c0f2e'); word(s, x, y, 150, c, 600); frame(3 + k, c, 10); });
    [['EMBER', '#ff7a2f'], ['TIDE', '#35b9ea']].forEach(([s, c], k) => { const [x, y] = back(6 + k, '#0c0a18', '#141024'); word(s, x, y, 260, c, 860); frame(6 + k, c, 16); });
  });
}
const uvOf = i => { const [x, y, w, h] = SIGNS[i].map(v => v / 2048), a = 1 - y - h, b = 1 - y; return [x, a, x + w, a, x + w, b, x, b]; };

/** Glass towers with lit windows; one texture tile is 8 x 16 windows. */
const windows = () => canvasTexture(256, 512, g => {
  g.fillStyle = '#0a0a1c'; g.fillRect(0, 0, 256, 512); const cols = ['#ffd9a0', '#ffc070', '#9fe8ff', '#ff8ad0', '#c9b8ff'];
  for (let j = 0; j < 16; j++) { const row = rnd(); for (let i = 0; i < 8; i++) { const on = rnd() < 0.2 + row * 0.42; g.globalAlpha = on ? rr(0.35, 1) : 1; g.fillStyle = on ? cols[Math.floor(rnd() * rnd() * 5)] : '#12122a'; g.fillRect(i * 32 + 5, j * 32 + 7, 22, 17); } } g.globalAlpha = 1;
});

export function buildNeon(renderer, T) {
  const { boxes, pads, pickups, ARENA } = neon, scene = new THREE.Group();
  const std = (t, o = {}) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, metalness: 0, ...o });
  const signs = signAtlas(), win = windows(); win.wrapS = win.wrapT = THREE.RepeatWrapping;
  const mats = {
    concrete: std(T.concrete), panel: std(T.panel, { metalness: 0.35 }), steel: std(T.steel, { metalness: 0.55 }), grate: std(T.grate, { metalness: 0.45 }), crate: std(T.crate),
    paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.4 }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }), sign: new THREE.MeshBasicMaterial({ map: signs, vertexColors: true }), tower: new THREE.MeshBasicMaterial({ map: win, vertexColors: true }),
  };
  const B = Object.fromEntries(['concrete', 'panel', 'steel', 'grate', 'crate', 'paint', 'glow', 'sign'].map(k => [k, new Bucket()]));
  const far = { tower: new Bucket(), paint: new Bucket(), glow: new Bucket(), sign: new Bucket() };
  const leaves = new Bucket(), glass = new Bucket(), halo = new Bucket(), pools = []; // pools: [x, z, radius, colour, strength] of light on the floor

  const { background, env } = bakeSky(renderer, sky, MOON);
  const moon = new THREE.DirectionalLight(0xaab8ff, 2.5); moon.position.copy(MOON).multiplyScalar(90); moon.castShadow = true;
  Object.assign(moon.shadow.camera, { left: -48, right: 48, top: 38, bottom: -38, near: 20, far: 170 }); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.035;
  scene.add(moon, new THREE.HemisphereLight(0x8a92ff, 0xb0508c, 1.55));

  // ---- building blocks ----
  const G = B.glow, P = B.paint, DARK = [0.035, 0.035, 0.06], MID = [0.1, 0.1, 0.16];
  const strip = (x0, y0, z0, x1, y1, z1, c, k = 2.4) => G.box(x0, y0, z0, x1, y1, z1, 1, times(c, k).map(v => v + 0.12 * k));
  /** Upright picture facing +-x or +-z, centred at x,y,z, with a soft halo behind it. */
  const board = (bk, i, x, y, z, w, h, axis, dir, k = 1.35, glow = null) => {
    const u = w / 2, v = h / 2, f = (bucket, a, b, e, uv, col) => (axis === 'z'
      ? bucket.quad([x - a * dir, y - b, z + e * dir], [x + a * dir, y - b, z + e * dir], [x + a * dir, y + b, z + e * dir], [x - a * dir, y + b, z + e * dir], [0, 0, dir], uv, col)
      : bucket.quad([x + e * dir, y - b, z + a * dir], [x + e * dir, y - b, z - a * dir], [x + e * dir, y + b, z - a * dir], [x + e * dir, y + b, z + a * dir], [dir, 0, 0], uv, col));
    f(bk, u, v, 0, uvOf(i), [k, k, k]); if (glow) f(halo, u + 1.5, v + 1.3, 0.05, [0, 0, 1, 0, 1, 1, 0, 1], times(glow, 0.42));
  };
  const tree = (x, y, z, big) => {
    const c = [0.16, 0.09, 0.1]; let px = x, pz = z, py = y;
    for (let k = 0; k < 4; k++) { const nx = x + rr(-0.16, 0.16) * k, nz = z + rr(-0.16, 0.16) * k, len = 0.5 * big, g = new THREE.CylinderGeometry(0.07 - k * 0.012, 0.09 - k * 0.012, len + 0.06, 7); P.geo(g, mat4((px + nx) / 2, py + len / 2, (pz + nz) / 2, (nz - pz) / len, 0, -(nx - px) / len), c); px = nx; pz = nz; py += len; }
    for (let k = 0; k < 5; k++) { const a = k * 1.26 + rnd(), g = new THREE.CylinderGeometry(0.02, 0.045, 1.1, 5); P.geo(g, mat4(px + Math.cos(a) * 0.4, py + 0.12, pz + Math.sin(a) * 0.4, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9), c); }
    for (let k = 0; k < 120; k++) {
      const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 1.55 * big, h = py + 0.15 + (1 - (r / 1.6 / big) ** 2) * rr(-0.15, 1.05) * big, s = rr(0.3, 0.56), e = new THREE.Euler(rr(-0.9, 0.9), rnd() * 6.283, rr(-0.9, 0.9));
      const m = new THREE.Matrix4().compose(new THREE.Vector3(px + Math.cos(a) * r, h, pz + Math.sin(a) * r), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s, s)), v = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => new THREE.Vector3(i, j, 0).applyMatrix4(m).toArray());
      const l = rr(0.72, 1.1) * (0.7 + 0.3 * Math.min(1, (h - py + 0.3) / 1.1)); leaves.quad(...v, [0, 1, 0], [0, 0, 1, 0, 1, 1, 0, 1], [l, l * 0.92, l]);
    }
  };
  const lantern = (x, y, z, c = [3, 0.9, 0.3], s = 1) => { G.geo(new THREE.SphereGeometry(1, 10, 7), mat4(x, y, z, 0, 0, 0, 0.17 * s, 0.2 * s, 0.17 * s), c); for (const d of [-0.2, 0.2]) P.geo(new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 0.05, 8), mat4(x, y + d * s, z), DARK); };

  boxes.forEach((b, i) => {
    const a = [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1], side = b.x < 0 ? 0 : 1, wide = b.w > b.d, face = b.flip ? -1 : 1;
    switch (b.m) {
      case 'clip': break;
      case 'parapet': {
        B.concrete.box(...a, 4, [0.34, 0.35, 0.46]); P.box(b.x0 - 0.05, b.y1, b.z0 - 0.05, b.x1 + 0.05, b.y1 + 0.08, b.z1 + 0.05, 1, DARK);
        const L = b.axis === 'x', c = L ? (b.z < 0 ? CYAN : PINK) : TEAM[side], s = L ? -Math.sign(b.z) : -Math.sign(b.x), e = 0.31 * s;
        L ? strip(b.x0, 0.86, b.z + e - 0.015, b.x1, 0.92, b.z + e + 0.015, c) : strip(b.x + e - 0.015, 0.86, b.z0, b.x + e + 0.015, 0.92, b.z1, c);
        const n = Math.round((L ? b.w : b.d) / 4);
        for (let k = 0; k < n; k++) { const u0 = (L ? b.x0 : b.z0) + (k + 0.03) * (L ? b.w : b.d) / n, u1 = u0 + (L ? b.w : b.d) / n * 0.94; const q = L ? [[u0, b.z], [u1, b.z]] : [[b.x, u0], [b.x, u1]]; glass.quad([q[0][0], 1.18, q[0][1]], [q[1][0], 1.18, q[1][1]], [q[1][0], 2.5, q[1][1]], [q[0][0], 2.5, q[0][1]], [0, 0, 1], [0, 0, 1, 0, 1, 1, 0, 1], [0.35, 0.6, 0.9]); L ? P.box(u0, 2.5, b.z - 0.03, u1, 2.55, b.z + 0.03, 1, MID) : P.box(b.x - 0.03, 2.5, u0, b.x + 0.03, 2.55, u1, 1, MID); }
        break;
      }
      case 'deck': case 'walk': {
        B.concrete.box(...a, 4, [0.4, 0.4, 0.55]); const c = b.m === 'deck' ? VIOLET : side ? PINK : CYAN, y = b.y0 + 0.06, o = 0.02;
        strip(b.x0 - o, y, b.z0 - o, b.x1 + o, y + 0.07, b.z0, c); strip(b.x0 - o, y, b.z1, b.x1 + o, y + 0.07, b.z1 + o, c); strip(b.x0 - o, y, b.z0, b.x0, y + 0.07, b.z1, c); strip(b.x1, y, b.z0, b.x1 + o, y + 0.07, b.z1, c);
        for (let x = b.x0 + 2; x < b.x1 - 1; x += 3.2) strip(x, b.y0 - 0.02, b.z - 0.6, x + 0.12, b.y0, b.z + 0.6, [0.8, 0.8, 1], 1.8); break; // ceiling lights
      }
      case 'core': P.box(...a, 1, DARK); for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const u = -1.3 + k * 0.65, c = k % 2 ? PINK : CYAN; strip(u - 0.04, 0.15, s * 1.61 - 0.01, u + 0.04, b.y1 - 0.1, s * 1.61 + 0.01, c); strip(s * 1.61 - 0.01, 0.15, u - 0.04, s * 1.61 + 0.01, b.y1 - 0.1, u + 0.04, c); } pools.push([0, 0, 7.5, VIOLET, 0.75]); break;
      case 'projector': P.box(...a, 1, DARK); P.box(b.x0 - 0.06, b.y1 - 0.1, b.z0 - 0.06, b.x1 + 0.06, b.y1, b.z1 + 0.06, 1, MID); strip(b.x0 - 0.02, b.y0 + 0.24, b.z0 - 0.02, b.x1 + 0.02, b.y0 + 0.3, b.z1 + 0.02, CYAN); G.geo(new THREE.CylinderGeometry(1.25, 1.25, 0.03, 40), mat4(b.x, b.y1 + 0.01, b.z), [0.25, 2.2, 2.6]); G.geo(new THREE.CylinderGeometry(0.95, 0.95, 0.04, 40), mat4(b.x, b.y1 + 0.01, b.z), [0.02, 0.05, 0.1]); break;
      case 'pillar': B.steel.box(...a, 2, [0.5, 0.5, 0.65]); strip(b.x0 - 0.01, 0.3, b.z - 0.03, b.x1 + 0.01, b.y1 - 0.3, b.z + 0.03, side ? PINK : CYAN, 1.8); break;
      case 'stair': B.concrete.box(...a, 4, [0.42, 0.42, 0.56]); { const e = b.flip ? b.x1 : b.x0; strip(e - 0.012, b.y1 - 0.06, b.z0 + 0.08, e + 0.012, b.y1 - 0.025, b.z1 - 0.08, CYAN, 1.8); } break;
      case 'planter': {
        B.concrete.box(...a, 4, [0.5, 0.48, 0.6]); P.box(b.x0 + 0.08, b.y1 - 0.02, b.z0 + 0.08, b.x1 - 0.08, b.y1 + 0.02, b.z1 - 0.08, 1, [0.05, 0.035, 0.04]);
        const c = i % 3 ? PINK : CYAN, y = b.y0 + 0.03; strip(b.x0 - 0.012, y, b.z0 - 0.012, b.x1 + 0.012, y + 0.05, b.z1 + 0.012, c, 1.7); if (!b.y0) pools.push([b.x, b.z, Math.max(b.w, b.d) * 0.75 + 0.8, c, 0.5]);
        const len = wide ? b.w : b.d, n = Math.round(len / 0.34); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n * (len - 0.3) - (len - 0.3) / 2, s = rr(0.16, 0.24), v = rr(-0.12, 0.12), g = rr(0.7, 1.2); P.geo(new THREE.IcosahedronGeometry(1, 0), mat4(b.x + (wide ? u : v), b.y1 + 0.06, b.z + (wide ? v : u), rnd(), rnd() * 6, 0, s, s * 0.8, s), [0.05 * g, 0.2 * g, 0.13 * g]); }
        if (b.tree) for (const u of len > 4.2 ? [-len * 0.28, len * 0.28] : [0]) tree(b.x + (wide ? u : 0), b.y1, b.z + (wide ? 0 : u), len > 4.2 ? 0.9 : 1.05); break;
      }
      case 'crate': B.crate.box(...a, 0, [0.62, 0.6, 0.78]); break;
      case 'hut': {
        const c = TEAM[side]; B.panel.box(...a, 4, [0.4, 0.4, 0.56]); P.box(b.x0 - 0.15, b.y1, b.z0 - 0.15, b.x1 + 0.15, b.y1 + 0.16, b.z1 + 0.15, 1, DARK); strip(b.x0 - 0.17, b.y1 + 0.02, b.z0 - 0.17, b.x1 + 0.17, b.y1 + 0.08, b.z1 + 0.17, c);
        for (const s of [-1, 1]) { board(B.sign, 6 + side, b.x + s * (b.w / 2 + 0.03), 2.12, b.z, 4.4, 1.46, 'x', s, 1.5, c); for (const z of [-3, 3]) { P.box(b.x + s * (b.w / 2) - 0.04, 0, b.z + z - 0.45, b.x + s * (b.w / 2) + 0.04, 2.1, b.z + z + 0.45, 1, MID); strip(b.x + s * (b.w / 2 + 0.05) - 0.01, 2.14, b.z + z - 0.45, b.x + s * (b.w / 2 + 0.05) + 0.01, 2.2, b.z + z + 0.45, c); } pools.push([b.x + s * 3.2, b.z, 5, c, 0.8]); }
        P.geo(new THREE.CylinderGeometry(0.05, 0.08, 6, 8), mat4(b.x, 6, b.z - 2.6), MID); G.geo(new THREE.SphereGeometry(0.14, 10, 8), mat4(b.x, 9.05, b.z - 2.6), [5, 0.3, 0.3]); break;
      }
      case 'signwall': { P.box(...a, 1, DARK); const c = b.sign ? CYAN : PINK, x = wide ? b.w : b.d; for (const s of [-1, 1]) { board(B.sign, b.sign, wide ? b.x : b.x + s * (b.w / 2 + 0.012), b.y + b.h / 2, wide ? b.z + s * (b.d / 2 + 0.012) : b.z, x - 0.16, b.h - 0.16, wide ? 'z' : 'x', s, 1.35, c); pools.push([wide ? b.x : b.x + s * 2, wide ? b.z + s * 2 : b.z, x * 0.8, c, 0.95]); } break; }
      case 'billboard': {
        P.box(...a, 1, DARK); board(B.sign, b.sign, b.x, b.y + b.h / 2, b.z + face * (b.d / 2 + 0.012), b.w - 0.2, b.h - 0.2, 'z', face, 1.5, PINK); board(B.sign, b.sign, b.x, b.y + b.h / 2, b.z - face * (b.d / 2 + 0.012), b.w - 0.2, b.h - 0.2, 'z', -face, 1.2);
        for (const u of [-5, 0, 5]) pools.push([b.x + u, b.z + face * 5, 6, u ? PINK : VIOLET, 0.6]); break;
      }
      case 'glass': glass.box(...a, 1, [0.5, 0.9, 1.1]); for (const u of [b.x0, b.x1 - 0.06]) P.box(u, b.y0, b.z0 - 0.02, u + 0.06, b.y1 + 0.04, b.z1 + 0.02, 1, MID); strip(b.x0, b.y1, b.z0, b.x1, b.y1 + 0.035, b.z1, CYAN, 1.8); break;
      case 'hvac': {
        B.panel.box(...a, 4, [0.55, 0.57, 0.68]); P.box(b.x0 - 0.02, 0, b.z0 - 0.02, b.x1 + 0.02, 0.16, b.z1 + 0.02, 1, DARK); const n = Math.max(1, Math.round(b.w / 1.8)), r = Math.min(0.75, b.d * 0.36);
        for (let k = 0; k < n; k++) { const x = b.x0 + (k + 0.5) * b.w / n; P.geo(new THREE.CylinderGeometry(r, r, 0.14, 20), mat4(x, b.y1 + 0.05, b.z), DARK); for (let q = 0; q < 5; q++) P.geo(new THREE.BoxGeometry(r * 1.7, 0.02, 0.13), mat4(x, b.y1 + 0.13, b.z, 0.25, q * 0.63, 0), [0.4, 0.4, 0.48]); }
        for (const s of [b.z0 - 0.012, b.z1 - 0.012]) for (let k = 0; k < 7; k++) P.box(b.x0 + 0.25, 0.35 + k * 0.12, s, b.x1 - 0.25, 0.4 + k * 0.12, s + 0.024, 1, DARK); break;
      }
      case 'duct': B.steel.box(...a, 2, [0.75, 0.77, 0.9]); for (let x = b.x0; x < b.x1; x += 1.22) P.box(x, b.y0, b.z0 - 0.04, x + 0.09, b.y1 + 0.04, b.z1 + 0.04, 1, MID); break;
      case 'rack': P.box(...a, 1, DARK); for (const s of [-1, 1]) for (let j = 0; j < 9; j++) for (let k = 0; k < 9; k++) { if (rnd() < 0.3) continue; const c = [CYAN, CYAN, VIOLET, PINK, [0.2, 1, 0.5]][Math.floor(rnd() * 5)], z = b.z0 + 0.25 + k * (b.d - 0.5) / 8.6, y = 0.25 + j * 0.235, x = b.x + s * (b.w / 2 + 0.008); strip(x - 0.006, y, z, x + 0.006, y + 0.05, z + rr(0.06, 0.24), c, rr(0.7, 2)); } pools.push([b.x - 2, b.z, 3, CYAN, 0.6], [b.x + 2, b.z, 3, CYAN, 0.6]); break;
      case 'stall': {
        const c = [AMBER, PINK, [0.36, 1, 0.69]][b.sign - 3], warm = [1.5, 0.82, 0.4]; P.box(...a, 1, [0.09, 0.05, 0.09]);
        for (const s of [-1, 1]) {
          const z = b.z + s * b.d / 2; G.box(b.x0 + 0.2, 1.02, z - 0.015, b.x1 - 0.2, 1.78, z + 0.015, 1, warm); B.crate.box(b.x0 + 0.05, 0.05, z - 0.02, b.x1 - 0.05, 0.92, z + 0.02, 1.4, [0.5, 0.36, 0.42]); P.box(b.x0, 0.92, z - 0.12, b.x1, 1.0, z + 0.12, 1, [0.35, 0.2, 0.13]);
          for (let k = 0; k < 9; k++) { const x = b.x0 + 0.4 + k * (b.w - 0.8) / 8, h = rr(0.12, 0.4); P.box(x - 0.09, 1.02, z - 0.03, x + 0.09, 1.02 + h, z + 0.035, 1, times([[0.7, 0.15, 0.1], [0.1, 0.35, 0.3], [0.65, 0.45, 0.1]][k % 3], 0.7)); }
          for (let k = 0; k < 9; k++) P.geo(new THREE.BoxGeometry(b.w / 9, 0.03, 0.75), mat4(b.x0 + (k + 0.5) * b.w / 9, 1.86, z + s * 0.3, s * 0.35, 0, 0), k % 2 ? [0.75, 0.7, 0.72] : times(c, 0.55));
          board(B.sign, b.sign, b.x, 2.32, z + s * 0.02, 2.55, 0.74, 'z', s, 1.6, c); for (const x of [b.x0 + 0.15, b.x1 - 0.15]) lantern(x, 1.55, z + s * 0.5); pools.push([b.x, z + s * 1.4, 3.6, AMBER, 1]);
        }
        P.box(b.x0 - 0.1, b.y1, b.z0 - 0.1, b.x1 + 0.1, b.y1 + 0.1, b.z1 + 0.1, 1, DARK); break;
      }
      case 'vend': P.box(...a, 1, [0.5, 0.06, 0.22]); for (const s of [-1, 1]) { const x = b.x + s * (b.w / 2 + 0.008); G.box(x - 0.008, 0.55, b.z0 + 0.12, x + 0.008, 1.85, b.z1 - 0.12, 1, [0.5, 1.5, 1.7]); for (let j = 0; j < 4; j++) for (let k = 0; k < 8; k++) P.box(x - 0.02, 0.62 + j * 0.31, b.z0 + 0.22 + k * 0.26, x + 0.02, 0.84 + j * 0.31, b.z0 + 0.35 + k * 0.26, 1, [[0.8, 0.1, 0.1], [0.1, 0.5, 0.2], [0.9, 0.6, 0.05], [0.15, 0.2, 0.7]][(j * 3 + k) % 4]); pools.push([b.x + s * 1.6, b.z, 3, CYAN, 0.9]); } break;
    }
  });
  // lantern strings over the market lanes
  for (const s of [-1, 1]) for (const [x0, z0, x1, z1] of [[-24.6, 13.9, -15.6, 14.3], [-15.6, 14.3, -15.4, 20.3], [-24.6, 13.9, -27.4, 21]]) {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.95); for (let k = 0; k <= n; k++) { const u = k / n, x = (x0 + (x1 - x0) * u) * s, z = (z0 + (z1 - z0) * u) * s, y = 3.9 - Math.sin(u * Math.PI) * 0.55; if (k % 2) lantern(x, y - 0.24, z, k % 4 === 1 ? [3, 0.7, 0.25] : [2.8, 0.35, 0.9], 0.9); P.box(x - 0.45, y, z - 0.012, x + 0.45, y + 0.02, z + 0.012, 1, DARK); }
  }

  // ---- floor: dark wet paving, contact shadows, painted light ----
  const FW = 80, FD = 56, paint = (w, h, draw) => canvasTexture(w, h, g => { g.translate(w / 2, h / 2); g.scale(w / FW, h / FD); draw(g); });
  let ground;
  {
    const ao = paint(1280, 896, g => { g.fillStyle = '#fff'; g.fillRect(-40, -28, 80, 56); g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 16; g.fillStyle = '#000'; for (const b of boxes) if (!b.clip && b.y0 < 0.5) g.fillRect(b.x0, b.z0, b.w, b.d); }); ao.channel = 1; ao.colorSpace = THREE.NoColorSpace;
    const g = new THREE.PlaneGeometry(FW, FD); g.rotateX(-Math.PI / 2); const uv = g.attributes.uv; g.setAttribute('uv1', uv.clone()); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * FW / 6, uv.getY(i) * FD / 6);
    ground = new THREE.Mesh(g, mats.ground = new THREE.MeshStandardMaterial({ map: T.concrete.map, normalMap: T.concrete.normalMap, normalScale: new THREE.Vector2(0.5, 0.5), color: 0x4c5070, roughness: 0.3, metalness: 0.25, aoMap: ao })); ground.receiveShadow = true; scene.add(ground);
    const light = paint(2048, 1434, g => {
      g.fillStyle = '#000'; g.fillRect(-40, -28, 80, 56); g.globalCompositeOperation = 'lighter';
      const pool = (x, z, r, c, a) => { const q = g.createRadialGradient(x, z, 0, x, z, r); q.addColorStop(0, css(c, a * 0.5)); q.addColorStop(0.45, css(c, a * 0.17)); q.addColorStop(1, css(c, 0)); g.fillStyle = q; g.fillRect(x - r, z - r, r * 2, r * 2); };
      pools.forEach(p => pool(...p)); for (const [k, x] of [[0, -38], [1, 38]]) for (let z = -24; z <= 24; z += 8) pool(x, z, 7, TEAM[k], 0.55); for (let x = -36; x <= 36; x += 8) { pool(x, -26, 5, CYAN, 0.6); pool(x, 26, 5, PINK, 0.6); }
      // inlaid guide lines run from each base to its launch pads
      const line = (c, pts) => { for (const [w, a] of [[0.5, 0.12], [0.2, 0.3], [0.07, 1]]) { g.strokeStyle = css(c, a); g.lineWidth = w; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); } };
      for (const s of [1, -1]) { const c = TEAM[s > 0 ? 0 : 1], f = l => l.map(([x, z]) => [x * s, z * s]); line(c, f([[-30, 0], [-24.4, 0], [-24.4, 8.6], [-13.4, 8.6], [-13.4, 2.6], [-12.4, 2.6]])); line(c, f([[-30, 0], [-24.4, 0], [-24.4, -11.8], [-23.2, -13], [-23.2, -21.6], [-22.8, -21.6]])); line(c, f([[-35, -6], [-35, 6]])); }
      for (const p of pads) { pool(p.x, p.z, 4, CYAN, 1.4); for (const r of [1, 1.25]) { g.strokeStyle = css(CYAN, 0.9); g.lineWidth = 0.09; g.beginPath(); g.arc(p.x, p.z, r, 0, 7); g.stroke(); } }
      // puddles break the light up
      g.globalCompositeOperation = 'multiply'; for (let k = 0; k < 900; k++) { g.fillStyle = `rgba(20,16,44,${rr(0.05, 0.3)})`; g.beginPath(); g.ellipse(rr(-40, 40), rr(-28, 28), rr(0.1, 1.1), rr(0.05, 0.5), rnd() * 3, 0, 7); g.fill(); }
    });
    const lg = new THREE.PlaneGeometry(FW, FD); lg.rotateX(-Math.PI / 2); const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ map: light, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: 0xd8d8d8, fog: false })); lm.position.y = 0.005; scene.add(lm);
  }

  // ---- the city ----
  const tower = (x, z, w, d, top, tint) => { // the roof garden is 120 m up
    const u = rr(0, 1), v = rr(0, 1), s = far.tower.p.length / 3; far.tower.box(x - w / 2, -120, z - d / 2, x + w / 2, top, z + d / 2, 26, tint); const uv = far.tower.u; for (let k = s; k < far.tower.p.length / 3; k++) { uv[k * 2] = uv[k * 2] * 1.3 + u; uv[k * 2 + 1] = uv[k * 2 + 1] * 0.8 + v; }
    far.paint.box(x - w / 2 - 0.3, top, z - d / 2 - 0.3, x + w / 2 + 0.3, top + 1.2, z + d / 2 + 0.3, 1, [0.03, 0.03, 0.07]); const c = [PINK, CYAN, VIOLET, AMBER][Math.floor(rnd() * 4)];
    if (rnd() < 0.5) far.glow.box(x - w / 2 - 0.4, top + 0.3, z - d / 2 - 0.4, x + w / 2 + 0.4, top + 0.9, z + d / 2 + 0.4, 1, times(c, 1.8)); if (rnd() < 0.3) { far.paint.box(x - 0.3, top, z - 0.3, x + 0.3, top + 16, z + 0.3, 1, [0.05, 0.05, 0.08]); far.glow.box(x - 0.6, top + 16, z - 0.6, x + 0.6, top + 17, z + 0.6, 1, [5, 0.3, 0.3]); }
    if (rnd() < 0.35) for (const s of [-1, 1]) { const q = w / 2 + 0.4; far.glow.box(x + s * q - 0.3, top - rr(30, 70), z + d / 2, x + s * q + 0.3, top, z + d / 2 + 0.5, 1, times(c, 1.6)); }
  };
  for (let ring = 0; ring < 5; ring++) { const n = 18 + ring * 7, R = 78 + ring * 46; for (let k = 0; k < n; k++) { const a = (k + rr(-0.3, 0.3)) / n * 6.283, r = R + rr(-10, 14), w = rr(15, 26) + ring * 2, x = Math.cos(a) * r * 1.12, z = Math.sin(a) * r, moonside = Math.cos(a - Math.atan2(MOON.z, MOON.x)) > 0.86, l = rr(0.75, 1.25); tower(x, z, w, rr(14, 24), Math.min(moonside ? 14 : 99, -30 + rnd() * (50 + ring * 20) + rnd() * rnd() * 46), [l, l * 0.95, l * 1.1]); } }
  for (const [x, z, h, i] of [[-96, 34, 46, 0], [104, -26, 52, 1], [30, 112, 40, 0]]) { tower(x, z, 28, 28, h, [1, 1, 1.1]); const X = Math.abs(x) > Math.abs(z); board(far.sign, i, X ? x - Math.sign(x) * 14.6 : x, h - 11, X ? z : z - Math.sign(z) * 14.6, 26, 14.6, X ? 'x' : 'z', X ? -Math.sign(x) : -Math.sign(z), 1.7); }
  far.paint.box(-39, -120, -27, 39, -0.05, 27, 1, [0.03, 0.03, 0.06]); far.glow.box(-39.2, -2.2, -27.2, 39.2, -1.8, 27.2, 1, times(VIOLET, 1.6));
  { // streets far below
    const c = canvasTexture(1024, 1024, g => { g.fillStyle = '#0a0718'; g.fillRect(0, 0, 1024, 1024); for (let k = 0; k < 22; k++) { const u = k / 22 * 1024 + 8; for (const [w, col] of [[20, 'rgba(255,60,150,.16)'], [7, k % 3 ? 'rgba(255,170,80,.75)' : 'rgba(60,220,255,.7)']]) { g.fillStyle = col; g.fillRect(u - w / 2, 0, w, 1024); g.fillRect(0, u - w / 2, 1024, w); } } });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshBasicMaterial({ map: c })); m.rotation.x = -Math.PI / 2; m.position.y = -119; scene.add(m);
  }

  const depth = addMeshes(scene, B, far, mats);
  const blossom = canvasTexture(128, 128, g => { for (let k = 0; k < 26; k++) { const x = rr(16, 112), y = rr(16, 112), r = rr(6, 11); if (Math.hypot(x - 64, y - 64) > 54) continue; g.fillStyle = ['#ffc4e1', '#ff9ccc', '#ffe3f1', '#f77fbb'][k % 4]; for (let p = 0; p < 5; p++) { const a = p * 1.257 + k; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.62, r * 0.42, a, 0, 7); g.fill(); } g.fillStyle = '#d43a86'; g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill(); } });
  { const m = new THREE.Mesh(leaves.build(), new THREE.MeshLambertMaterial({ map: blossom, vertexColors: true, alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: blossom, emissiveIntensity: 0.34 })); m.castShadow = true; m.matrixAutoUpdate = false; scene.add(m); }
  scene.add(new THREE.Mesh(glass.build(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, fog: false })));
  const add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false };
  scene.add(new THREE.Mesh(halo.build(), new THREE.MeshBasicMaterial({ map: T.glow, vertexColors: true, ...add })));

  const lamps = [[-5, 2, 0x35d8ff], [5, 2, 0xff4fa8], [0, 7.5, 0x9a7bff]].map(([x, y, c]) => { const l = new THREE.PointLight(c, y > 5 ? 60 : 26, y > 5 ? 20 : 11, 1.7); l.position.set(x, y, 0); scene.add(l); return l; });

  // ---- things that move ----
  const holo = (color, vertex = '') => new THREE.ShaderMaterial({ uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `uniform float t; attribute float k; varying float vK, vR, vY; varying vec2 vU; void main(){ vK = k; vU = uv; vec4 p = vec4(position,1.); vec3 n = normal; ${vertex} vec4 w = modelMatrix * p; vY = w.y; vec4 e = viewMatrix * w; vR = 1.-abs(dot(normalize(e.xyz), normalize(mat3(viewMatrix)*mat3(modelMatrix)*n))); gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform float t; varying float vK, vR, vY; varying vec2 vU; void main(){ ${color} }` });

  // the dragon: scaled rings strung along a winding path, with a sculpted head
  const SEG = 86, piece = new THREE.CylinderGeometry(0.5, 0.62, 0.62, 9, 1, true); piece.rotateX(Math.PI / 2);
  const shine = holo('vec3 c = mix(vec3(.05,.9,1.), vec3(1.,.12,.62), smoothstep(0.,1.,vK)); float s = .55+.45*sin(vY*26.-t*7.); float f = .10+.95*vR*vR; gl_FragColor = vec4(c*(f*1.5+.1)*(.72+.28*s), 1.);', 'p = instanceMatrix * p; n = mat3(instanceMatrix) * n;');
  piece.setAttribute('k', new THREE.InstancedBufferAttribute(Float32Array.from({ length: SEG }, (_, i) => i / SEG), 1));
  const body = new THREE.InstancedMesh(piece, shine, SEG), fin = new THREE.ConeGeometry(0.16, 0.95, 4); fin.translate(0, 0.85, 0); fin.setAttribute('k', piece.attributes.k); const fins = new THREE.InstancedMesh(fin, shine, SEG);
  const hb = new Bucket(), cone = (r, h, x, y, z, rx, rz = 0, sx = 1, sy = 1, n = 6) => hb.geo(new THREE.ConeGeometry(r, h, n), mat4(x, y, z, rx, 0, rz, sx, 1, sy), [1, 1, 1]);
  hb.geo(new THREE.IcosahedronGeometry(1, 1), mat4(0, 0.1, 0, 0, 0, 0, 0.95, 0.78, 1.15), [1, 1, 1]); hb.geo(new THREE.CylinderGeometry(0.42, 0.7, 1.7, 8), mat4(0, 0.12, 1.35, Math.PI / 2, 0, 0, 1.1, 1, 0.62), [1, 1, 1]); hb.geo(new THREE.CylinderGeometry(0.3, 0.55, 1.5, 8), mat4(0, -0.5, 1.1, Math.PI / 2 + 0.32, 0, 0, 1, 1, 0.35), [1, 1, 1]);
  for (const s of [-1, 1]) { cone(0.17, 2.1, s * 0.62, 1.05, -0.95, -0.95, -s * 0.35); cone(0.12, 1.1, s * 0.95, 0.35, -0.75, -1.3, -s * 0.8); cone(0.2, 0.9, s * 0.8, -0.35, -0.55, -1.5, -s * 1.1); hb.geo(new THREE.SphereGeometry(0.16, 8, 6), mat4(s * 0.55, 0.5, 0.72), [1, 1, 1]); for (let q = 0; q < 3; q++) cone(0.07, 0.3, s * 0.3, -0.22, 1.2 + q * 0.33, Math.PI); hb.geo(new THREE.TorusGeometry(1.5, 0.035, 5, 18, 1.5), mat4(s * 1.7, 0.1, 1.9, 0.4, s > 0 ? 0 : Math.PI, 0.2), [1, 1, 1]); }
  const hg = hb.build(); hg.setAttribute('k', new THREE.Float32BufferAttribute(new Float32Array(hg.attributes.position.count), 1)); const headMat = holo('vec3 c = mix(vec3(.05,.95,1.), vec3(.9,1.,1.), vR*.4); float s = .55+.45*sin(vY*26.-t*7.); gl_FragColor = vec4(c*(.16+1.5*vR*vR)*(.72+.28*s), 1.);'), head = new THREE.Mesh(hg, headMat);
  const eyes = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.6, 0.2) })), eye2 = eyes.clone(); eyes.position.set(0.58, 0.52, 0.78); eye2.position.set(-0.58, 0.52, 0.78); head.add(eyes, eye2);
  for (const m of [body, fins, head]) { m.frustumCulled = false; scene.add(m); }
  const path = (a, out) => out.set(Math.cos(a) * (12.5 + Math.sin(a * 2) * 2.5), 10.6 + Math.sin(a * 3) * 1.9, Math.sin(a) * (9 + Math.cos(a * 3) * 1.6));
  const A = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
  const pose = (a, scale, set) => { path(a, A); path(a + 0.02, C); Q.lookAt(C, A, UP); M.copy(Q).scale(S.setScalar(scale)).setPosition(A); set(M); };

  const beamG = new THREE.CylinderGeometry(6.5, 1.1, 6.2, 40, 1, true), beamM = holo('float a = (1.-vU.y); gl_FragColor = vec4(vec3(.1,.75,1.)*a*a*.13*(.8+.2*sin(vU.y*60.-t*5.)), 1.);'); beamG.setAttribute('k', new THREE.Float32BufferAttribute(new Float32Array(beamG.attributes.position.count), 1)); const beam = new THREE.Mesh(beamG, beamM); beam.position.y = 6.65; scene.add(beam);
  // launch pads: a lit disc with rings racing upwards
  const padM = holo('float a = 1.-vU.y, r = smoothstep(.75,1.,fract(vU.y*4.-t*1.8)); gl_FragColor = vec4(vec3(.12,.9,1.)*a*(a*.35+r*.9), 1.);');
  for (const p of pads) { const g = new THREE.CylinderGeometry(p.r * 1.02, p.r * 0.92, 2.6, 30, 1, true); g.setAttribute('k', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count), 1)); const m = new THREE.Mesh(g, padM); m.position.set(p.x, 1.32, p.z); scene.add(m); const d = new THREE.Mesh(new THREE.RingGeometry(0.3, p.r * 0.86, 36), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 1.7, 2.1) })); d.rotation.x = -Math.PI / 2; d.position.set(p.x, 0.02, p.z); scene.add(d); }

  // flying traffic between the towers
  const CARS = 110, cars = new THREE.InstancedMesh(new THREE.BoxGeometry(4.4, 0.5, 0.9), new THREE.MeshBasicMaterial({ vertexColors: false }), CARS), lanes = Array.from({ length: CARS }, (_, i) => { const k = i % 8; return { ax: k % 2, off: (k < 4 ? 1 : -1) * ([52, 60, 98, 110][k % 4]) * (k % 2 ? 1.1 : 1), y: [-22, 9, -46, 19, -12, 24, -34, 13][k], dir: k % 3 ? 1 : -1, s: rr(16, 27), p: rr(0, 480) }; });
  lanes.forEach((l, i) => cars.setColorAt(i, new THREE.Color(...(l.dir > 0 ? [3, 2.4, 1.7] : [3, 0.25, 0.3])))); cars.frustumCulled = false; scene.add(cars);
  // drifting petals
  const PN = 320, pp = new Float32Array(PN * 3), pv = Array.from({ length: PN }, () => [rr(0.35, 0.8), rr(0, 6.28)]); for (let i = 0; i < PN; i++) { pp[i * 3] = rr(-38, 38); pp[i * 3 + 1] = rr(0, 9); pp[i * 3 + 2] = rr(-26, 26); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const petals = new THREE.Points(pg, new THREE.PointsMaterial({ map: T.glow, size: 0.085, color: 0xffa6d2, transparent: true, opacity: 0.9, depthWrite: false })); petals.frustumCulled = false; scene.add(petals);

  const picks = addPickups(scene, pickups); let last = 0;
  return {
    root: scene, level: neon, sun: moon, sunDir: MOON, picks, env,
    look: { background, env, envIntensity: 1.15, fog: new THREE.Fog(0x3a1650, 70, 430), gunSun: 0xb4bfff, gunSky: 0x8f9cff, gunGround: 0xd04f9c },
    update(t) {
      const dt = Math.min(0.05, Math.max(0, t - last)); last = t;
      for (const m of [shine, headMat, beamM, padM]) m.uniforms.t.value = t;
      const a = t * 0.34; pose(a, 1.12, m => { head.matrixAutoUpdate = false; head.matrix.copy(m); });
      for (let i = 0; i < SEG; i++) { const u = i / SEG, s = 0.95 * (1 - u * u * 0.9) * (i < 4 ? 0.75 + i * 0.07 : 1); pose(a - 0.085 - i * 0.043, s, m => { body.setMatrixAt(i, m); fins.setMatrixAt(i, m); }); } body.instanceMatrix.needsUpdate = fins.instanceMatrix.needsUpdate = true;
      lanes.forEach((l, i) => { const u = ((l.p + t * l.s) % 480 - 240) * l.dir; if (l.ax) M.makeRotationY(Math.PI / 2).setPosition(l.off, l.y, u); else M.makeTranslation(u, l.y, l.off); cars.setMatrixAt(i, M); }); cars.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < PN; i++) { const [v, o] = pv[i]; pp[i * 3] += (0.5 + Math.sin(t + o) * 0.5) * dt; pp[i * 3 + 1] -= v * dt; pp[i * 3 + 2] += Math.cos(t * 0.8 + o) * 0.45 * dt; if (pp[i * 3 + 1] < 0) pp[i * 3 + 1] = 8 + (o % 1); if (pp[i * 3] > ARENA.x) pp[i * 3] = -ARENA.x; } pg.attributes.position.needsUpdate = true;
      picks.forEach((p, i) => { p.spin.rotation.y = t * 1.4 + i; p.spin.position.y = 0.6 + Math.sin(t * 2 + i) * 0.07; });
    },
    ...controls(scene, moon, mats, lamps, depth),
  };
}
