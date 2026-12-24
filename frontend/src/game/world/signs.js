// Lettering and painted signs, drawn on one sheet per map.
import * as THREE from 'three';
/** rows: [height, draw(ctx, width, height)] stacked from the top of a sheet W wide. Returns a texture; use signUV for the same rows. */
export function signSheet(rows, H = 1024, W = 1024, scale = 1) {
  const c = document.createElement('canvas'); c.width = W * scale; c.height = H * scale; const g = c.getContext('2d'); g.scale(scale, scale); let y = 0;
  for (const [h, draw] of rows) { g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip(); g.translate(0, y); draw(g, W, h); g.restore(); y += h; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** UV corners for the part from u0 to u1 of a row. */
export function signUV(heights, i, u0 = 0, u1 = 1, H = 1024) { let y = 0; for (let k = 0; k < i; k++) y += heights[k]; const t = 1 - (y + 1) / H, b = 1 - (y + heights[i] - 1) / H; return [u0, b, u1, b, u1, t, u0, t]; }
export const text = (s, font, fill, x = 512, max = 980) => (g, w, h) => { g.font = font; g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, h / 2, max); };
/** A flat sign on the face of a box. face: x X z Z, u and v measured from the middle of the sign. */
export function board(b, face, at, u, v, w, h, uv, col = [1, 1, 1]) {
  const a = u - w / 2, c = u + w / 2, y0 = v - h / 2, y1 = v + h / 2;
  if (face === 'Z') b.quad([a, y0, at], [c, y0, at], [c, y1, at], [a, y1, at], [0, 0, 1], uv, col); else if (face === 'z') b.quad([c, y0, at], [a, y0, at], [a, y1, at], [c, y1, at], [0, 0, -1], uv, col);
  else if (face === 'X') b.quad([at, y0, c], [at, y0, a], [at, y1, a], [at, y1, c], [1, 0, 0], uv, col); else b.quad([at, y0, a], [at, y0, c], [at, y1, c], [at, y1, a], [-1, 0, 0], uv, col);
}
