// Works out the soft light of each map once, on the developer's machine, and saves it next to the game's other files:
// sunlight that bounces off floors and walls, blue light from the sky, and the shade under roofs and trees.
//   npm run bake            bakes the maps whose shape changed
//   npm run bake -- harbor  bakes one map again
//   npm run bake -- harbor --draft  a rough version in a few seconds, for trying things out
import fs from 'node:fs';
import os from 'node:os';
import { gzipSync, gunzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { Kit } from '../src/game/world/geo.js';
import { pack, unpack, fingerprint } from '../src/game/world/light.js';
import { skyColor } from '../src/game/world/sky.js';
import { makeLevel } from '../src/shared/level.js';

const GI_MAX = 2.5, CELL = 0.5, DRAFT = process.argv.includes('--draft'), RAYS0 = DRAFT ? 40 : 160, PASSES = DRAFT ? 2 : 3, IDS = ['harbor', 'garden', 'azure', 'fort', 'neon'];
const file = id => fileURLToPath(new URL(`../src/assets/light/${id}.bin`, import.meta.url));
const load = async id => (await import(`../src/game/maps/${id}.js`)).default;

/** Everything the workers and the main thread need to agree on: the sample points, in order. */
function scene(def) {
  const kit = new Kit(def.level); def.draw(kit, def.level);
  const { boxes, ARENA } = def.level, level = makeLevel({ id: 'bake', name: '', arena: ARENA }, ({ add }) => { for (const b of [...boxes, ...kit.shade]) if (!b.clip) add(b.x, b.y, b.z, b.w, b.h, b.d, b.m, b); return { pickups: [], left: [] }; });
  const near = Object.entries(kit.near).filter(([, b]) => b.lit && b.count), floor = { x: -ARENA.x - 1.5, z: -ARENA.z - 1.5 }; floor.nx = Math.ceil((ARENA.x + 1.5) * 2 / CELL); floor.nz = Math.ceil((ARENA.z + 1.5) * 2 / CELL); floor.w = floor.nx * CELL; floor.d = floor.nz * CELL;
  const pts = [], index = [], seen = new Map(); // unique points as [x, y, z, nx, ny, nz]; index says which one each vertex uses
  for (const [name, b] of near) { const g = name === 'leaf' ? 0.4 : 0.03; for (let i = 0; i < b.count; i++) { const v = [b.p[i * 3], b.p[i * 3 + 1], b.p[i * 3 + 2], b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]], k = v.slice(0, 3).map(x => Math.round(x / g)).join() + '/' + v.slice(3).map(x => Math.round(x * 4)).join(); let j = seen.get(k); if (j === undefined) { seen.set(k, j = pts.length); pts.push(v); } index.push(j); } }
  const first = pts.length; for (let j = 0; j < floor.nz; j++) for (let i = 0; i < floor.nx; i++) pts.push([floor.x + (i + 0.5) * CELL, 0, floor.z + (j + 0.5) * CELL, 0, 1, 0]);
  return { kit, level, near, floor, pts, index, first };
}

function solver(def, S, light) {
  const { level, pts, floor, first } = S, sd = def.sun.dir, L = Math.hypot(...sd), [sx, sy, sz] = sd.map(v => v / L), sun = def.sun.color.map(v => v * def.sun.power / Math.PI), dirs = [], open = skyColor(def.sky, 0, 0.7, 0.7), RAYS = RAYS0 * (def.rays || 1); // small bright signs need more rays
  for (let i = 0; i < RAYS; i++) { const u = (i + 0.5) / RAYS, a = i * 2.399963, r = Math.sqrt(u); dirs.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); } // more rays straight out, as light falls
  const solid = (x, y, z) => level.near(x, z).some(b => b.m !== 'shade' && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1), side = (x, y, z) => (Math.abs(y) > 0.6 ? (y > 0 ? 0 : 1) : Math.abs(x) > Math.abs(z) ? (x > 0 ? 2 : 3) : z > 0 ? 4 : 5);
  const place = pts.map(([x, y, z, a, b, c]) => { for (const d of [0.05, 0.12, 0.25]) { const p = [x + a * d, Math.max(0.02, y + b * d), z + c * d]; if (!solid(...p)) return p; } return null; });
  const key = (x, y, z, s) => ((Math.floor(x) + 64) * 128 + Math.floor(z) + 64) * 128 + Math.floor(y + 0.01) * 6 + s, walls = new Map();
  pts.forEach((p, i) => { if (i >= first || !place[i]) return; const k = key(p[0] + p[3] * 0.05, p[1], p[2] + p[5] * 0.05, side(p[3], p[4], p[5])); (walls.get(k) || walls.set(k, { list: [], v: [0, 0, 0] }).get(k)).list.push(i); });
  const albedo = b => (b.m === 'shade' ? b.albedo : def.albedo(b));
  return {
    place,
    /** Averages the last pass, so light can bounce again. */
    refresh() { for (const w of walls.values()) w.v = [0, 1, 2].map(c => w.list.reduce((s, i) => s + light[i * 4 + c], 0) / w.list.length); },
    solve(i, pass) {
      const o = place[i]; if (!o) { light[i * 4] = -1; return; }
      const [, , , nx, ny, nz] = pts[i], t = Math.abs(ny) > 0.9 ? [1, 0, 0] : [0, 1, 0], ux = t[1] * nz - t[2] * ny, uy = t[2] * nx - t[0] * nz, uz = t[0] * ny - t[1] * nx, ul = Math.hypot(ux, uy, uz), a = [ux / ul, uy / ul, uz / ul], b = [ny * a[2] - nz * a[1], nz * a[0] - nx * a[2], nx * a[1] - ny * a[0]];
      let r = 0, g = 0, bl = 0, sky = 0;
      for (const [p, q, n] of dirs) {
        const dx = a[0] * p + b[0] * q + nx * n, dy = a[1] * p + b[1] * q + ny * n, dz = a[2] * p + b[2] * q + nz * n, h = level.raycast(o[0], o[1], o[2], dx, dy, dz, 120);
        if (!h) { const c = skyColor(def.sky, dx, dy, dz); r += c[0]; g += c[1]; bl += c[2]; sky++; continue; }
        const x = o[0] + dx * h.t, y = o[1] + dy * h.t, z = o[2] + dz * h.t, c = h.box ? albedo(h.box) : def.floor, e = h.box && def.emit?.(h.box, h.n, x, y, z); if (e) { r += e[0]; g += e[1]; bl += e[2]; }
        let amb; if (!pass) amb = open.map(v => v * 0.35); else if (!h.box) { const fi = Math.floor((x - floor.x) / CELL), fj = Math.floor((z - floor.z) / CELL), k = first + fj * floor.nx + fi; amb = fi < 0 || fj < 0 || fi >= floor.nx || fj >= floor.nz ? open : light[k * 4] < 0 ? [0, 0, 0] : [light[k * 4], light[k * 4 + 1], light[k * 4 + 2]]; }
        else amb = walls.get(key(x + h.n[0] * 0.05, y, z + h.n[2] * 0.05, side(...h.n)))?.v || open.map(v => v * 0.3);
        const cs = h.n[0] * sx + h.n[1] * sy + h.n[2] * sz, lit = cs > 0 && !level.raycast(x + h.n[0] * 0.02, y + h.n[1] * 0.02, z + h.n[2] * 0.02, sx, sy, sz, 120) ? cs : 0;
        r += c[0] * (sun[0] * lit + amb[0]); g += c[1] * (sun[1] * lit + amb[1]); bl += c[2] * (sun[2] * lit + amb[2]);
      }
      light.set([r / RAYS, g / RAYS, bl / RAYS, sky / RAYS], i * 4);
    },
  };
}

if (!isMainThread) {
  const def = await load(workerData.id), S = scene(def), light = new Float32Array(workerData.light), next = new Float32Array(workerData.next), W = solver(def, S, light);
  parentPort.on('message', ({ pass }) => { if (pass) W.refresh(); for (let i = workerData.k; i < S.pts.length; i += workerData.n) { const keep = light.slice(i * 4, i * 4 + 4); W.solve(i, pass); next.set(light.subarray(i * 4, i * 4 + 4), i * 4); light.set(keep, i * 4); } parentPort.postMessage('done'); });
  parentPort.postMessage('ready');
} else {
  const only = process.argv.slice(2).filter(a => !a.startsWith('-')), todo = only.length ? only : IDS;
  for (const id of todo) {
    let def; try { def = await load(id); } catch (e) { if (only.length) throw e; if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; continue; }
    const S = scene(def), hash = fingerprint(S.kit); if (!only.length && fs.existsSync(file(id)) && unpack(gunzipSync(fs.readFileSync(file(id)))).hash === hash) { console.log(id, 'light is up to date'); continue; }
    const t0 = Date.now(), N = S.pts.length, light = new Float32Array(new SharedArrayBuffer(N * 16)), next = new Float32Array(new SharedArrayBuffer(N * 16)), n = Math.max(1, Math.min(+process.env.WORKERS || 8, os.availableParallelism() - 2));
    const team = await Promise.all(Array.from({ length: n }, (_, k) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { id, k, n, light: light.buffer, next: next.buffer } }); w.once('message', () => ok(w)); w.on('error', no); })));
    for (let pass = 0; pass < PASSES; pass++) { await Promise.all(team.map(w => new Promise(ok => { w.once('message', ok); w.postMessage({ pass }); }))); light.set(next); }
    team.forEach(w => w.terminate());
    // points hidden inside walls copy the nearest point that can see out
    const { floor, first, pts, index, near } = S, cell = (i, j) => first + j * floor.nx + i;
    for (let r = 0; r < 12; r++) { const fix = []; for (let j = 0; j < floor.nz; j++) for (let i = 0; i < floor.nx; i++) { if (light[cell(i, j) * 4] >= 0) continue; const s = [0, 0, 0, 0]; let m = 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + a, z = j + b; if (x < 0 || z < 0 || x >= floor.nx || z >= floor.nz) continue; const q = cell(x, z) * 4; if (light[q] < 0) continue; m++; for (let c = 0; c < 4; c++) s[c] += light[q + c]; } if (m) fix.push([cell(i, j), s.map(v => v / m)]); } if (!fix.length) break; for (const [q, v] of fix) light.set(v, q * 4); }
    const T = [Date.now() - t0], grid = new Map(), hidden = [], gk = (x, y, z) => ((Math.floor(x) + 256) * 512 + Math.floor(z) + 256) * 64 + Math.floor(y) + 8; for (let i = 0; i < first; i++) { if (light[i * 4] < 0) { hidden.push(i); continue; } const [x, y, z] = pts[i], k = gk(x, y, z); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    for (const i of hidden) { const [x, y, z, a, b, c] = pts[i]; let best = -1, bd = 9; for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (let dz = -2; dz <= 2; dz++) for (const j of grid.get(gk(x + dx, y + dy, z + dz)) || []) { const q = pts[j]; if (q[3] * a + q[4] * b + q[5] * c < 0.7) continue; const d = Math.abs(q[0] - x) + Math.abs(q[1] - y) + Math.abs(q[2] - z); if (d < bd) { bd = d; best = j; } } if (best < 0) light.set([0.2, 0.2, 0.2, 0.4], i * 4); else light.copyWithin(i * 4, best * 4, best * 4 + 4); }
    const byte = (i, out, o) => { for (let c = 0; c < 3; c++) out[o + c] = Math.min(255, Math.round(Math.sqrt(Math.max(0, light[i * 4 + c]) / GI_MAX) * 255)); out[o + 3] = Math.round(light[i * 4 + 3] * 255); };
    let at = 0; const parts = near.map(([, b]) => { const out = new Uint8Array(b.count * 4); for (let i = 0; i < b.count; i++) byte(index[at++], out, i * 4); return out; }), fl = new Uint8Array(floor.nx * floor.nz * 4); for (let i = 0; i < floor.nx * floor.nz; i++) byte(first + i, fl, i * 4);
    const data = gzipSync(pack({ hash: DRAFT ? hash + '-draft' : hash, near: Object.fromEntries(near.map(([k, b]) => [k, b.count])), floor }, [...parts, fl]), { level: 9 }); fs.mkdirSync(fileURLToPath(new URL('../src/assets/light', import.meta.url)), { recursive: true }); fs.writeFileSync(file(id), data);
    let most = 0, sum = 0; for (let i = first; i < N; i++) { sum += light[i * 4 + 1]; most = Math.max(most, light[i * 4 + 1]); }
    if (process.env.TIMES) console.log('rays done after', T[0], 'ms, hidden points', hidden.length, 'filled after', Date.now() - t0, 'ms');
    console.log(`${id}: ${N} points (${index.length} vertices), ${(data.length / 1024).toFixed(0)} KB, ${((Date.now() - t0) / 1000).toFixed(1)} s; floor light ${(sum / (N - first)).toFixed(2)} on average, ${most.toFixed(2)} at most; ${Object.entries(S.kit.near).map(([k, b]) => k + ' ' + b.count).join(', ')}`);
  }
}
