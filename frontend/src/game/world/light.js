// File format for baked light: a JSON header, then 4 bytes (light r, g, b as square roots, and open sky) per vertex and floor cell.
// Values are stored as differences along each channel, which makes neighbouring points compress well.
export function pack(head, parts) {
  const h = new TextEncoder().encode(JSON.stringify(head)), n = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(4 + h.length + n);
  new DataView(out.buffer).setUint32(0, h.length, true); out.set(h, 4); let o = 4 + h.length;
  for (const p of parts) { const m = p.length / 4; for (let c = 0; c < 4; c++) { let last = 0; for (let i = 0; i < m; i++) { const v = p[i * 4 + c]; out[o++] = v - last; last = v; } } }
  return out;
}
export function unpack(buf) {
  const len = new DataView(buf.buffer, buf.byteOffset).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))); let o = 4 + len;
  const read = m => { const p = new Uint8Array(m * 4); for (let c = 0; c < 4; c++) { let v = 0; for (let i = 0; i < m; i++) { v = (v + buf[o++]) & 255; p[i * 4 + c] = v; } } return p; };
  const near = {}; for (const [k, n] of Object.entries(head.near)) near[k] = read(n);
  return { hash: head.hash, near, floor: { ...head.floor, data: read(head.floor.nx * head.floor.nz) } };
}
/** Fingerprint of a map's shape. If it differs from the one in the file, the light was baked for an older version. */
export function fingerprint(kit) {
  let h = 2166136261; const add = v => { h = Math.imul(h ^ v, 16777619); };
  for (const [k, b] of Object.entries(kit.near)) if (b.lit) { for (const ch of k) add(ch.charCodeAt(0)); for (const v of b.p) add(Math.round(v * 200)); }
  for (const s of [...kit.level.boxes, ...kit.shade]) for (const v of [s.x, s.y, s.z, s.w, s.h, s.d]) add(Math.round(v * 200));
  return (h >>> 0).toString(36);
}
