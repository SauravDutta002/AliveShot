// Weapon models. Side views are drawn as outlines and given thickness, round parts are turned on a lathe.
// The barrel points to -z and the origin is the pistol grip. lod 1 builds the light version other players carry.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { skinUniforms, skinTime } from './skins.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = (x, y, z, rx, ry, rz) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
/** Surface finish: colour, metalness, roughness, texture (0 smooth, 1 polymer, 2 stippled, 3 brushed, 4 wood, 5 fabric) and how much the edges are worn. skin: 1 shows the skin, 0.5 takes its trim colour, 0 stays as it is. */
export const fin = (hex, m, r, g = 0, w = 0, skin = 0) => ({ c: new THREE.Color(hex), v: [m, r, g / 8, w], s: skin });
export const F = {
  black: fin(0x33363a, 0.5, 0.5, 0, 0.75, 1), grey: fin(0x4b5056, 0.5, 0.48, 0, 0.7, 1), steel: fin(0x4a4d52, 0.88, 0.36, 3, 0.5), bare: fin(0xb4b7ba, 1, 0.3, 3), poly: fin(0x26282b, 0, 0.6, 1, 0, 1), dark: fin(0x1b1c1f, 0, 0.7, 1), grip: fin(0x202225, 0, 0.72, 2, 0, 0.5), tan: fin(0xa5875d, 0.04, 0.58, 1, 0.12, 1), tanGrip: fin(0x94784f, 0.02, 0.68, 2, 0, 0.5),
  od: fin(0x646c47, 0, 0.6, 1, 0.1, 1), rubber: fin(0x151618, 0, 0.92, 1), hole: fin(0x060607, 0, 1), brass: fin(0xc99a48, 1, 0.28), copper: fin(0xb4623a, 1, 0.3), wood: fin(0x7d4a24, 0, 0.4, 4, 0, 1), red: fin(0xb3261a, 0.1, 0.5),
  tube: fin(0x33363a, 0.5, 0.5, 0, 0.75), part: fin(0x33363a, 0.5, 0.5, 0, 0.75, 0.5), greyPart: fin(0x4b5056, 0.5, 0.48, 0, 0.7, 0.5), darkPart: fin(0x1b1c1f, 0, 0.7, 1, 0, 0.5), tin: fin(0x4a4d52, 0.88, 0.36, 3, 0.5, 1), darkMag: fin(0x1b1c1f, 0, 0.7, 1, 0, 1), // same looks; sights, rails and grips take the trim colour, magazines the skin
};

// ---- materials ----
let grain;
/** Tileable noise: r blotches, g fine grain, b and a the slope of the grain. */
function grainMap() {
  if (grain) return grain; const n = 256, d = new Uint8Array(n * n * 4), f = new Float32Array(n * n), c = new Float32Array(n * n); let s = 7; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647;
  const noise = (out, per, amp) => { const k = n / per, g = Float32Array.from({ length: per * per }, rnd), e = t => t * t * (3 - 2 * t); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / k, y = j / k, a = Math.floor(x), b = Math.floor(y), u = e(x - a), v = e(y - b), at = (p, q) => g[(q % per) * per + p % per]; out[j * n + i] += amp * ((at(a, b) * (1 - u) + at(a + 1, b) * u) * (1 - v) + (at(a, b + 1) * (1 - u) + at(a + 1, b + 1) * u) * v); } };
  for (const [p, a] of [[4, 0.4], [8, 0.3], [16, 0.18], [32, 0.12]]) noise(c, p, a); for (const [p, a] of [[64, 0.6], [128, 0.4]]) noise(f, p, a);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4, h = f[j * n + i]; d[o] = c[j * n + i] * 255; d[o + 1] = h * 255; d[o + 2] = 127.5 + (h - f[j * n + (i + 1) % n]) * 180; d[o + 3] = 127.5 + (h - f[((j + 1) % n) * n + i]) * 180; }
  grain = new THREE.DataTexture(d, n, n); grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.magFilter = THREE.LinearFilter; grain.minFilter = THREE.LinearMipmapLinearFilter; grain.generateMipmaps = true; grain.anisotropy = 4; grain.needsUpdate = true; return grain;
}
/** Shader part that lays a skin over the gun: a side view, folded over the top and under the belly so patterns run on across the edges. */
const SKIN = detail => `
        vec2 sB = vec2( 0. ); vec3 sG = vec3( 0. ), sD = vec3( 0., 1., 0. ); float sS = 0.;
        if( skinFx.x > .5 && vPaint > .25 ) { vec3 sn = normalize( vO ), sa = abs( sn );
          if( vPaint > .75 ) {
            bool face = sa.z > .72, under = sn.y < -.45; vec2 sp = face ? vec2( vP.x - vP.z, vP.y - .0225 ) : vec2( -vP.z, vP.y + ( under ? abs( vP.x ) - .045 : - mix( .0225, abs( vP.x ), smoothstep( .3, .7, sa.y ) ) ) ), su = ( sp - skinBox.xy ) * skinBox.zw; vec4 A = texture2D( skinA, su ), B = texture2D( skinB, su );
            sD = face ? sD : normalize( vec3( ( under ? 1. : -1. ) * sign( vP.x ) * sa.y, sa.x, 0. ) + 1e-4 ); sB = B.xy * 2. - 1.; sS = skinFx.z; fR = B.z; fM = B.w; diffuseColor.rgb = A.rgb;${detail ? ' bump = vec2( 0. ); diffuseColor.rgb *= .95 + .10 * g1.r; { float ew = smoothstep( .08, .24, 1. - max( an.x, max( an.y, an.z ) ) ) * smoothstep( .62, .80, g1.r + g2.g * .25 ) * vFin.w * .55; diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .5 ), ew ); fM = mix( fM, 1., ew ); fR = mix( fR, .3, ew ); }' : ''}
            float pu = skinFx.w > 3.5 ? 1. : skinFx.w > 2.5 ? .55 + .45 * sin( skinTime * 2.6 + dot( floor( sp * 170. ), vec2( 2.9, 7.3 ) ) ) : skinFx.w > 1.5 ? .28 + 1.25 * pow( .5 + .5 * cos( 6.2832 * ( sp.x * 3.4 - skinTime * .5 ) ), 5. ) : skinFx.w > .5 ? .74 + .30 * sin( skinTime * 1.5 + sp.x * 21. + sin( sp.y * 44. ) * 1.4 ) : 1.; sG = A.rgb * A.a * skinFx.y * pu;
            #ifdef USE_ENVMAP
              sG += A.rgb * ( .07 + .17 * B.w ) * envMapIntensity; // keeps colours rich in the shade, where metal would only mirror the blue sky
            #endif
            if( skinFx.w > 3.5 ) { float gl = ( sp.x + sp.y * .7 - fract( skinTime * .17 ) * 2.6 + .7 ) / .016; sG += ( A.rgb * .7 + .1 ) * exp( - gl * gl ); } // a glint runs along polished metal now and then
          } else { diffuseColor.rgb = skinTrim.rgb${detail ? ' * ( .82 + .34 * g1.r )' : ''}; fM = skinTrim.a * .8; sG = skinTrim.rgb * .12 * skinTrim.a; fR = ${detail ? 'mix( .30, fR, .35 )' : '.36'}; }
        }`;
/** Shader part for uniforms: camouflage, folds and weave in cloth, webbing in nylon. It is tied to each body part, so it moves with it. */
const CLOTHES = `
        float wr = .5; { float kd = floor( vFin.z * 8. + .5 );
          if( kd == 5. ) { float a = n3( vP * vec3( 11., 7.5, 11. ) + 3. ) * .65 + n3( vP * vec3( 24., 17., 24. ) ) * .35, b = n3( vP * vec3( 9., 13., 9. ) + 17. ) * .6 + n3( vP * 31. + 5. ) * .4; diffuseColor.rgb *= mix( 1.12, .58, smoothstep( .50, .54, a ) ); diffuseColor.rgb *= mix( 1., 1.42, smoothstep( .60, .64, b ) ); diffuseColor.rgb *= mix( 1., .5, smoothstep( .66, .69, n3( vP * vec3( 15., 21., 15. ) + 41. ) ) );
            wr = n3( vP * vec3( 26., 62., 26. ) + n3( vP * 14. ) * 3. ); diffuseColor.rgb *= .84 + .32 * wr; }
          else if( kd == 1. ) { float w = abs( fract( vP.y * 40. ) - .5 ); wr = smoothstep( .28, .44, w ) * .4; diffuseColor.rgb *= .93 + .2 * wr; }
        }`;
/** Reads colour and finish from the vertices. detail: grain, wear and stipple for the first-person view. shade: uniform with the light around the player. body: soldiers, with glowing goggles and a thin bright outline. */
export function gunMaterial({ detail = false, plain = false, shade, body = false, rim, lift, skin = detail } = {}) {
  const m = plain ? new THREE.MeshLambertMaterial({ vertexColors: true }) : new THREE.MeshStandardMaterial({ vertexColors: true });
  m.customProgramCacheKey = () => `gun${+detail}${+plain}${+!!shade}${+body}${+skin}`; if (skin) m.skin = skinUniforms();
  m.onBeforeCompile = s => {
    const swap = (k, list) => { for (const [a, b] of list) { if (!s[k].includes(a)) throw new Error('shader part missing: ' + a); s[k] = s[k].replace(a, b); } }; if (detail) s.uniforms.grainMap = { value: grainMap() }; if (shade) s.uniforms.shade = shade; if (body) { s.uniforms.rim = rim; s.uniforms.lift = lift; } if (skin) Object.assign(s.uniforms, m.skin, { skinTime });
    swap('vertexShader', [['#include <common>', '#include <common>\nattribute vec4 fin; varying vec4 vFin; varying vec3 vP, vO; varying float vPaint;'], ['#include <color_vertex>', 'vColor = vec4( color.rgb * color.rgb, 1.0 ); vFin = fin; vPaint = color.a;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vO = normal;']]);
    swap('fragmentShader', [['#include <common>', `#include <common>\nvarying vec4 vFin; varying vec3 vP, vO; varying float vPaint; ${skin ? 'uniform sampler2D skinA, skinB; uniform vec4 skinBox, skinFx, skinTrim; uniform float skinTime;' : ''} ${detail ? 'uniform sampler2D grainMap;' : ''} ${detail || skin ? 'uniform mat3 normalMatrix;' : ''} ${shade ? 'uniform vec3 shade;' : ''} ${body ? 'uniform vec3 rim; uniform float lift;' : ''}${body && !skin ? `
        float h3( vec3 p ) { p = fract( p * .3183099 + .1 ); p *= 17.; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
        float n3( vec3 x ) { vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( h3( i ), h3( i + vec3( 1., 0., 0. ) ), f.x ), mix( h3( i + vec3( 0., 1., 0. ) ), h3( i + vec3( 1., 1., 0. ) ), f.x ), f.y ), mix( mix( h3( i + vec3( 0., 0., 1. ) ), h3( i + vec3( 1., 0., 1. ) ), f.x ), mix( h3( i + vec3( 0., 1., 1. ) ), h3( i + vec3( 1. ) ), f.x ), f.y ), f.z ); }` : ''}`],
      ['#include <color_fragment>', `#include <color_fragment>\nfloat fM = vFin.x, fR = vFin.y;${detail ? `
        vec3 on = normalize( vO ), an = abs( on ), gT, gB; vec2 gu; if( an.x > an.y && an.x > an.z ){ gu = vP.zy; gT = vec3(0.,0.,1.); gB = vec3(0.,1.,0.); } else if( an.y > an.z ){ gu = vP.zx; gT = vec3(0.,0.,1.); gB = vec3(1.,0.,0.); } else { gu = vP.xy; gT = vec3(1.,0.,0.); gB = vec3(0.,1.,0.); }
        float kind = floor( vFin.z * 8. + .5 ); vec4 g1 = texture2D( grainMap, gu * 7. ), g2 = texture2D( grainMap, gu * ( kind == 2. ? 26. : 44. ) ); vec2 bump = ( g2.ba - .5 ) * ( kind == 1. ? .5 : kind == 2. ? 2.6 : kind == 5. ? .9 : .06 );
        diffuseColor.rgb *= .84 + .32 * g1.r; fR += ( g1.r - .5 ) * .2 + ( kind == 1. ? ( g2.g - .5 ) * .2 : 0. );
        if( kind == 2. ) diffuseColor.rgb *= .72 + .5 * g2.g;
        if( kind == 3. ) { float b = texture2D( grainMap, gu * vec2( 1.2, 60. ) ).g; fR += ( b - .5 ) * .16; diffuseColor.rgb *= .92 + .16 * b; }
        if( kind == 4. ) { float b = texture2D( grainMap, vec2( gu.x * 2.2 + g1.r * .4, gu.y * 26. ) ).r; diffuseColor.rgb *= .5 + 1.05 * b; fR += .2 * ( .5 - b ); }
        if( kind == 5. ) { vec2 w = gu * 900.; diffuseColor.rgb *= .84 + .16 * sin( w.x ) * sin( w.y ); }
        float worn = vFin.w * smoothstep( .05, .2, 1. - max( an.x, max( an.y, an.z ) ) ) * smoothstep( .4, .62, g1.r + g2.g * .25 ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .5, .51, .52 ), worn * .75 ); fM = mix( fM, 1., worn ); fR = mix( fR, .34, worn );` : ''}${skin ? SKIN(detail) : ''}${body && !skin ? CLOTHES + '\ndiffuseColor.rgb = mix( diffuseColor.rgb, pow( diffuseColor.rgb, vec3( .72 ) ), lift );' : ''}`],
      ...(plain ? [] : [['#include <roughnessmap_fragment>', 'float roughnessFactor = clamp( fR, .06, 1. );'], ['#include <metalnessmap_fragment>', 'float metalnessFactor = fM;']]),
      ...(detail ? [['#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( normal + normalMatrix * ( gT * bump.x + gB * bump.y ) );']] : []),
      ...(body && !skin && !plain ? [['#include <clearcoat_normal_fragment_begin>', `#include <clearcoat_normal_fragment_begin>
        { vec3 px = dFdx( vViewPosition ), py = dFdy( vViewPosition ), r1 = cross( py, normal ), r2 = cross( normal, px ); float dt = dot( px, r1 ); vec3 gr = sign( dt ) * ( dFdx( wr ) * r1 + dFdy( wr ) * r2 ) * .0045; normal = normalize( abs( dt ) * normal + gr ); } // folds catch the light`]] : []),
      ...(skin && !plain ? [['#include <clearcoat_normal_fragment_begin>', '#include <clearcoat_normal_fragment_begin>\nif( sB.x != 0. || sB.y != 0. ) normal = normalize( normal + normalMatrix * ( vec3( 0., 0., -sB.x ) + sD * sB.y ) );']] : []),
      ...(skin ? [['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if( sS > 0. ) { float nv = 1. - abs( dot( normal, normalize( vViewPosition ) ) ); vec3 ir = .5 + .5 * cos( 6.2832 * ( vec3( 0., .33, .67 ) + nv * 1.1 - vP.z * 1.4 + .32 ) ); float lm = dot( diffuseColor.rgb, vec3( .3, .55, .15 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, ir * ( lm * 1.7 + .02 ), sS * smoothstep( .0, .7, nv + .12 ) ); }
        totalEmissiveRadiance += sG;`]] : []),
      ...(body ? [['#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vFin.w * 1.7 + diffuseColor.rgb * lift * .22 + rim * pow( 1. - max( 0., dot( normal, normalize( vViewPosition ) ) ), 3. );']] : []),
      ...(shade ? [['#include <lights_fragment_maps>', `#include <lights_fragment_maps>\nirradiance *= shade;${plain ? '' : ' radiance *= shade;'}`]] : []),
    ]);
  };
  return m;
}
/** Sight glass. The aiming mark is drawn by angle, not on the glass, so it stays on target while the gun sways, like a real red-dot sight. */
const optic = body => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: 'varying vec3 d; varying vec2 q; attribute vec2 disc; void main(){ q = disc; vec4 c = inverse( modelMatrix ) * vec4( cameraPosition, 1. ); d = position - c.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }',
  fragmentShader: `varying vec3 d; varying vec2 q; float ln( float x, float w ){ float a = fwidth( x ); return 1. - smoothstep( w - a, w + a, abs( x ) ); }
    void main(){ vec2 a = d.xy / max( .001, -d.z ); float r = length( a ), e = length( q ), m = 0.; vec3 col; ${body}
      float rim = smoothstep( .82, 1., e ), al = .07 + .3 * rim * rim; vec3 glass = mix( vec3( .3, .55, .62 ), vec3( .1, .05, .16 ), rim ); gl_FragColor = linearToOutputTexel( vec4( mix( glass, col, min( 1., m ) ), max( al, min( 1., m ) ) ) ); }` });
const HOT = 'col = mix( vec3( 1., .05, .02 ), vec3( 1., .42, .28 ), clamp( m * 1.3 - .9, 0., .4 ) );';
let mats = null;
export const gunMats = () => mats ??= {
  gun: gunMaterial({ detail: true }), glow: new THREE.MeshBasicMaterial({ vertexColors: true }), lens: new THREE.MeshStandardMaterial({ color: 0x2b1f4a, metalness: 1, roughness: 0.05 }), mark: new THREE.MeshStandardMaterial({ map: marks(), transparent: true, roughness: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  dot: optic(`m = 1. - smoothstep( .0022, .0036, r ) + .4 * exp( -r * 320. ); ${HOT}`),
  holo: optic(`m = ln( r - .0165, .0011 ) + ( 1. - smoothstep( .0014, .0026, r ) ) + ln( min( abs( a.x ), abs( a.y ) ), .0008 ) * step( .0165, r ) * step( r, .0215 ) + .1 * exp( -abs( r - .0165 ) * 300. ); ${HOT}`),
  reflex: optic('m = ln( r - .0125, .0011 ) * .9 + ( 1. - smoothstep( .0014, .0027, r ) ) + .1 * exp( -abs( r - .0125 ) * 320. ); col = mix( vec3( .05, 1., .25 ), vec3( .5, 1., .5 ), clamp( m * 1.3 - .9, 0., .4 ) );'),
};
const TEXT = ['MX-4 CARBINE  CAL 5.56 MM', 'HORNET-9  9x19 SD', 'LONGBOW  .338 LM  BOLT ACTION', 'P-17  9x19  AUSTRIA', 'M416 D  5.56x45', 'UZI  9 MM PARABELLUM', 'SAFE  SEMI  AUTO', 'SN 04-271 988'];
function marks() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'); g.fillStyle = 'rgba(215,218,220,.8)'; g.font = '600 24px "Saira Condensed", "Arial Narrow", sans-serif'; g.textBaseline = 'middle'; TEXT.forEach((s, i) => g.fillText(s, 4, i * 32 + 17, 500));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// ---- builder ----
class Builder {
  constructor(lod = 0) { this.lod = lod; this.parts = {}; this.part = 'body'; }
  add(kind, g, f, mark) {
    if (this.lod && kind !== 'gun') return this; if (g.index) g = g.toNonIndexed(); const n = g.attributes.position.count; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && !(kind === 'mark' && k === 'uv') && k !== 'disc') g.deleteAttribute(k);
    if (kind === 'gun') { const c = new Uint8Array(n * 4), v = new Uint8Array(n * 4), a = [f.c.r, f.c.g, f.c.b, (f.s || 0) ** 2].map(x => Math.round(Math.sqrt(x) * 255)), b = f.v.map(x => Math.round(x * 255)); if (this.lod) b[3] = 0; for (let i = 0; i < n; i++) { c.set(a, i * 4); v.set(b, i * 4); } g.setAttribute('color', new THREE.BufferAttribute(c, 4, true)); g.setAttribute('fin', new THREE.BufferAttribute(v, 4, true)); }
    if (kind === 'glow') { const c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(f, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    g.clearGroups?.(); ((this.parts[this.part] ??= {})[kind] ??= []).push(g); return this;
  }
  /** Outline seen from the side, as [z, y] points, w thick. holes: more outlines cut out of it. */
  prof(f, pts, w, { bevel = 0.002, seg = 1, x = 0, holes = [] } = {}) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), e = this.lod ? 0 : Math.min(bevel, w / 2 - 1e-4); for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p))));
    let g = new THREE.ExtrudeGeometry(s, { depth: w - e * 2, bevelEnabled: e > 0, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: seg }); g.translate(0, 0, e - w / 2); g.rotateY(-Math.PI / 2); g.translate(x, 0, 0); if (seg > 1 && !this.lod) g = toCreasedNormals(g, 0.7); return this.add('gun', g, f);
  }
  /** Cross-section as [x, y] points, running from z0 to z1. */
  along(f, pts, z0, z1, { bevel = 0.0015, seg = 1 } = {}) {
    const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), a = Math.min(z0, z1), L = Math.abs(z1 - z0), e = this.lod ? 0 : bevel; let g = new THREE.ExtrudeGeometry(s, { depth: L - e * 2, bevelEnabled: e > 0, bevelSize: e, bevelOffset: -e, bevelThickness: e, bevelSegments: seg }); g.translate(0, 0, a + e); if (pts.length > 9 && !this.lod) g = toCreasedNormals(g, 0.6); return this.add('gun', g, f);
  }
  /** Turned part along z from [z, radius] points. A closed loop of points makes a tube. */
  turn(f, pts, y = 0, x = 0, seg = 24) {
    const loop = pts.length > 3 && pts[0][0] === pts.at(-1)[0] && pts[0][1] === pts.at(-1)[1]; let l = pts.map(([z, r]) => [Math.max(r, 1e-5), z]); const area = l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - q[0] * p[1]; }, 0); if (loop ? area < 0 : l[0][1] > l.at(-1)[1]) l.reverse();
    const out = [l[0]]; for (let i = 1; i < l.length - 1; i++) { const a = Math.atan2(l[i][1] - l[i - 1][1], l[i][0] - l[i - 1][0]), b = Math.atan2(l[i + 1][1] - l[i][1], l[i + 1][0] - l[i][0]); out.push(l[i]); if (Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > 0.5) out.push(l[i]); } out.push(l.at(-1)); // a doubled point keeps the edge sharp
    const g = new THREE.LatheGeometry(out.map(p => new THREE.Vector2(...p)), this.lod ? 8 : seg); g.rotateX(Math.PI / 2); g.translate(x, y, 0); return this.add('gun', g, { c: f.c, v: [...f.v.slice(0, 3), 0], s: f.s });
  }
  box(f, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) { const s = Math.min(w, h, d), g = this.lod || s < 0.0062 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, s * 0.14); return this.lod && Math.max(w, h, d) < 0.018 ? this : this.add('gun', g.applyMatrix4(M4(x, y, z, rx, ry, rz)), f); }
  /** Round bar along z, or turned by rx, ry, rz. */
  cyl(f, r, len, x, y, z, { r2 = r, rx = 0, ry = 0, rz = 0, seg = 16 } = {}) { if (this.lod && Math.max(r, len) < 0.014) return this; const g = new THREE.CylinderGeometry(r2, r, len, this.lod ? 7 : seg); g.rotateX(-Math.PI / 2); return this.add('gun', g.applyMatrix4(M4(x, y, z, rx, ry, rz)), { c: f.c, v: [...f.v.slice(0, 3), 0], s: f.s }); }
  /** Pins and screws through the side, both ends showing. */
  pin(f, r, w, y, z) { if (this.lod) return this; for (const s of [-1, 1]) { this.cyl(f, r, 0.0024, s * w / 2, y, z, { ry: s * Math.PI / 2, seg: 14 }); this.box(F.hole, 0.0006, r * 0.36, r * 1.3, s * (w / 2 + 0.0012), y, z, 0.6); } return this; }
  /** Accessory rail with its row of teeth, z0 at the back. */
  rail(z0, z1, y, f = F.part, w = 0.0212) { this.along(f, [[-w * 0.36, y - 0.002], [w * 0.36, y - 0.002], [w * 0.36, y + 0.0035], [-w * 0.36, y + 0.0035]], z0, z1, { bevel: 0 }); if (this.lod) return this; for (let z = z0 - 0.004; z > z1 + 0.003; z -= 0.01) this.along(f, [[-w / 2, y + 0.0036], [-w * 0.36, y + 0.0022], [w * 0.36, y + 0.0022], [w / 2, y + 0.0036], [w / 2, y + 0.006], [w * 0.4, y + 0.0082], [-w * 0.4, y + 0.0082], [-w / 2, y + 0.006]], z, z - 0.0052, { bevel: 0 }); return this; }
  glass(kind, r, x, y, z, w = r, h = r) { const g = new THREE.CircleGeometry(1, 36), p = g.attributes.position, d = new Float32Array(p.count * 2); if (w !== r || h !== r) for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), k = Math.pow(Math.pow(Math.abs(X), 8) + Math.pow(Math.abs(Y), 8), -1 / 8); if (X || Y) p.setXY(i, X * k, Y * k); } for (let i = 0; i < p.count; i++) d.set([p.getX(i), p.getY(i)], i * 2); g.setAttribute('disc', new THREE.BufferAttribute(d, 2)); g.scale(w, h, 1); g.translate(x, y, z); return this.add(kind, g); }
  glow(c, r, x, y, z) { return this.add('glow', new THREE.CircleGeometry(r, 12).translate(x, y, z), c); }
  /** Engraved text on the left (-1) or right (1) side. */
  mark(row, w, x, y, z, side = -1) { if (this.lod) return this; const g = new THREE.PlaneGeometry(w, w / 16), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i), 1 - (row + 1 - u.getY(i)) / 8); g.rotateY(side * Math.PI / 2); g.translate(x, y, z); return this.add('mark', g); }
  build(points) {
    if (this.lod) return { geometry: mergeGeometries(Object.values(this.parts).flatMap(p => p.gun || [])), points };
    const root = new THREE.Group(), own = points.muzzle && gunMaterial({ detail: true }), M = own ? { ...gunMats(), gun: own } : gunMats(); root.mat = own; root.parts = {}; root.points = points;
    for (const [name, kinds] of Object.entries(this.parts)) { const p = root.parts[name] = new THREE.Group(); root.add(p); for (const [k, l] of Object.entries(kinds)) { const o = new THREE.Mesh(mergeGeometries(l), M[k]); o.renderOrder = ['dot', 'holo', 'reflex'].includes(k) ? 5 : k === 'mark' ? 1 : 0; o.frustumCulled = false; p.add(o); } }
    return root;
  }
}

// ---- shared parts ----
const RED = [2.4, 0.18, 0.1], GREEN = [0.35, 1.6, 0.6], AMBER = [2, 1, 0.25];
/** Curved box magazine: top at z, y, w wide, d deep, len long, bending forward by curve. */
function magazine(b, f, z, y, w, d, len, curve, { ribs = 3, base = F.dark, round = true } = {}) {
  const at = t => [z - curve * Math.pow(t, 1.7), y - len * t], n = b.lod ? 3 : 9, edge = (k, t) => { const [cz, cy] = at(t), [az, ay] = at(Math.min(1, t + 0.04)), l = Math.hypot(az - cz, ay - cy) || 1, tz = (az - cz) / l, ty = (ay - cy) / l; return [cz + ty * k * -1, cy + tz * k]; }, T = Array.from({ length: n + 1 }, (_, i) => i / n * 0.955), strip = (a, c, t0 = 0, t1 = 0.955) => { const l = T.map(t => t0 + (t1 - t0) * t / 0.955); return [...l.map(t => edge(a, t)), ...l.reverse().map(t => edge(c, t))]; };
  b.prof(f, strip(-d / 2, d / 2), w, { bevel: 0.0025, seg: 2 }); if (!b.lod) for (let i = 0; i < ribs; i++) { const u = -d / 2 + d * (i + 0.75) / (ribs + 0.5); b.prof(f, strip(u - 0.002, u + 0.002, 0.3, 0.9), w + 0.0022, { bevel: 0.0008 }); }
  const [ez, ey] = edge(0, 0.98), a = Math.atan2(at(1)[0] - at(0.9)[0], -(at(1)[1] - at(0.9)[1])); b.box(base, w + 0.006, 0.013, d + 0.006, 0, ey, ez, a); if (round && !b.lod) for (let i = 0; i < 2; i++) b.add('gun', new THREE.CapsuleGeometry(0.0048, 0.018, 3, 8).rotateX(Math.PI / 2).translate(i ? 0.0035 : -0.0035, y + 0.004 - i * 0.004, z + 0.002), F.brass);
}
const trigger = (b, z, y, f = F.steel) => b.prof(f, [[z, y], [z - 0.004, y - 0.008], [z - 0.001, y - 0.018], [z - 0.007, y - 0.025], [z - 0.011, y - 0.02], [z - 0.0105, y - 0.008], [z - 0.011, y]], 0.0068, { bevel: 0.001 });
/** Pistol grip for rifles. */
const rifleGrip = (b, f) => b.prof(f, [[0.043, 0.016], [-0.027, 0.01], [-0.022, -0.008], [-0.0255, -0.02], [-0.014, -0.036], [-0.0165, -0.048], [-0.0025, -0.066], [0.0035, -0.094], [0.045, -0.0985], [0.0525, -0.089], [0.034, -0.042], [0.034, -0.014], [0.05, 0.004]], 0.0305, { bevel: 0.0075, seg: 3 });
/** Sliding-stock rifle receiver shared by both carbines: upper, lower, trigger, controls. */
function receiver(b, f) {
  b.prof(f, [[0.052, 0.054], [0.052, 0.036], [0.036, 0.012], [0.012, 0.004], [-0.03, 0.006], [-0.081, 0.008], [-0.0835, -0.026], [-0.151, -0.021], [-0.154, 0.054]], 0.0335, { bevel: 0.0028, seg: 2 });
  b.prof(f, [[0.047, 0.051], [0.05, 0.092], [0.04, 0.1025], [-0.186, 0.1025], [-0.188, 0.062], [-0.158, 0.05]], 0.0395, { bevel: 0.0045, seg: 2 });
  b.box(F.hole, 0.0012, 0.021, 0.064, 0.0198, 0.0835, -0.076).box(F.bare, 0.0014, 0.0135, 0.052, 0.0203, 0.0835, -0.08).box(f, 0.0024, 0.0165, 0.068, 0.0222, 0.0655, -0.076, 0, 0, 0.34); for (let i = 0; i < 4; i++) b.box(F.hole, 0.0016, 0.0125, 0.0016, 0.0205, 0.0835, -0.064 - i * 0.008);
  b.prof(f, [[-0.03, 0.074], [-0.044, 0.095], [-0.04, 0.074]], 0.007, { x: 0.0215 }).cyl(f, 0.0068, 0.03, 0.0205, 0.0835, 0.024, { rx: -0.32, ry: 0.42 }).cyl(F.steel, 0.0052, 0.008, 0.026, 0.0885, 0.038, { rx: -0.32, ry: 0.42 }); // brass deflector, forward assist
  b.pin(F.steel, 0.0035, 0.0335, 0.043, -0.146).pin(F.steel, 0.0035, 0.0335, 0.03, 0.036).pin(F.steel, 0.0022, 0.0335, 0.026, -0.024).pin(F.steel, 0.0022, 0.0335, 0.026, -0.046);
  b.cyl(F.steel, 0.0052, 0.003, -0.018, 0.027, 0.012, { ry: Math.PI / 2 }).box(F.steel, 0.0032, 0.0052, 0.024, -0.0195, 0.0275, 0.002, 0.1).box(F.steel, 0.003, 0.03, 0.011, -0.0182, 0.042, -0.084, 0.05).box(F.steel, 0.0036, 0.011, 0.015, -0.0195, 0.052, -0.083).cyl(F.steel, 0.0055, 0.004, 0.0185, 0.022, -0.088, { ry: Math.PI / 2 }); // selector, bolt catch, magazine release
  b.box(f, 0.0125, 0.0042, 0.056, 0, -0.0215, -0.052, 0.03).box(f, 0.0125, 0.0042, 0.018, 0, -0.0145, -0.0185, 0.9); trigger(b, -0.036, 0.012); b.mark(6, 0.036, -0.01695, 0.0375, 0.013).mark(7, 0.05, -0.01695, -0.008, -0.118);
  b.part = 'bolt'; b.prof(f, [[0.043, 0.0965], [0.057, 0.0965], [0.059, 0.1005], [0.057, 0.1035], [0.043, 0.1035]], 0.046, { bevel: 0.0016 }).box(f, 0.012, 0.007, 0.05, 0, 0.1, 0.03).box(F.steel, 0.009, 0.0062, 0.019, -0.0215, 0.1002, 0.0455); b.part = 'body';
}
const flash = (b, z, y) => { b.turn(F.steel, [[z, 0.0092], [z - 0.003, 0.0112], [z - 0.016, 0.0112], [z - 0.018, 0.0104], [z - 0.046, 0.0112], [z - 0.05, 0.0098], [z - 0.05, 0.0045], [z - 0.02, 0.0045]], y); if (!b.lod) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + 0.5; b.box(F.hole, 0.0022, 0.0022, 0.024, Math.cos(a) * 0.0103, y + Math.sin(a) * 0.0103, z - 0.032, 0, 0, a); } };

// ---- the six guns ----
function ar(lod) {
  const b = new Builder(lod); receiver(b, F.black); rifleGrip(b, F.grip);
  b.along(F.tan, [[0.0125, 0.0495], [0.0235, 0.0605], [0.0245, 0.09], [0.0155, 0.1025], [-0.0155, 0.1025], [-0.0245, 0.09], [-0.0235, 0.0605], [-0.0125, 0.0495]], -0.19, -0.475, { bevel: 0.003, seg: 2 }); // slim handguard with slots
  if (!lod) for (let i = 0; i < 6; i++) { const z = -0.222 - i * 0.0435; for (const s of [-1, 1]) b.box(F.hole, 0.0011, 0.0088, 0.0325, s * 0.02415, 0.0755, z, 0, 0, s * -0.034).box(F.hole, 0.0011, 0.0075, 0.0325, s * 0.0183, 0.0548, z, 0, 0, s * -0.785); b.box(F.hole, 0.0088, 0.001, 0.0325, 0, 0.0495, z); }
  b.rail(0.03, -0.473, 0.102); b.turn(F.steel, [[-0.47, 0.0092], [-0.52, 0.0092], [-0.522, 0.0082], [-0.572, 0.0082]], 0.078); flash(b, -0.57, 0.078); b.box(F.steel, 0.017, 0.026, 0.022, 0, 0.083, -0.462);
  b.turn(F.part, [[0.05, 0.0148], [0.054, 0.0172], [0.06, 0.0172], [0.062, 0.0142], [0.2, 0.0142]], 0.07);
  b.prof(F.tan, [[0.086, 0.0885], [0.236, 0.0885], [0.246, 0.079], [0.2465, -0.027], [0.232, -0.0335], [0.2175, -0.021], [0.173, 0.029], [0.098, 0.047], [0.086, 0.054]], 0.0335, { bevel: 0.0065, seg: 3, holes: [[[0.214, 0.032], [0.228, 0.03], [0.228, 0.004], [0.2, 0.034]]] }).prof(F.rubber, [[0.2445, 0.084], [0.2565, 0.078], [0.258, -0.028], [0.245, -0.032]], 0.034, { bevel: 0.0035, seg: 2 }).box(F.dark, 0.02, 0.014, 0.03, 0, 0.043, 0.13).pin(F.steel, 0.0032, 0.0335, 0.058, 0.205);
  // red-dot sight on a riser
  b.prof(F.part, [[-0.044, 0.1105], [-0.044, 0.119], [-0.055, 0.1255], [-0.089, 0.1255], [-0.1, 0.119], [-0.1, 0.1105]], 0.0275, { bevel: 0.002 }).box(F.steel, 0.007, 0.011, 0.02, 0.0165, 0.1145, -0.07);
  b.turn(F.part, [[-0.054, 0.0255], [-0.0555, 0.0268], [-0.061, 0.0268], [-0.0625, 0.026], [-0.081, 0.026], [-0.0825, 0.0268], [-0.089, 0.0268], [-0.0905, 0.0255], [-0.0905, 0.0242], [-0.054, 0.0242], [-0.054, 0.0255]], 0.1505, 0, 40).cyl(F.part, 0.0085, 0.012, 0, 0.1805, -0.072, { rx: Math.PI / 2 }).cyl(F.steel, 0.0068, 0.003, 0, 0.1868, -0.072, { rx: Math.PI / 2 }).cyl(F.part, 0.0092, 0.013, 0.031, 0.1505, -0.072, { ry: Math.PI / 2 }).cyl(F.steel, 0.0074, 0.003, 0.0382, 0.1505, -0.072, { ry: Math.PI / 2 });
  b.glass('dot', 0.0242, 0, 0.1505, -0.086); b.mark(0, 0.088, -0.0201, 0.067, -0.03);
  b.part = 'mag'; magazine(b, F.grey, -0.117, 0.006, 0.0225, 0.059, 0.166, 0.034); b.part = 'body';
  return b.build({ grip: V(0, -0.034, 0.008), hold: V(0, 0.0725, -0.345), mag: V(0, -0.092, -0.128), bolt: V(-0.026, 0.1, 0.05), muzzle: V(0, 0.078, -0.625), eject: V(0.028, 0.084, -0.076), sight: V(0, 0.1505, 0.1), butt: V(0, 0.04, 0.255) });
}
function m416(lod) {
  const b = new Builder(lod); receiver(b, F.grey); rifleGrip(b, F.tanGrip);
  b.along(F.grey, [[0.0125, 0.0475], [0.0225, 0.0545], [0.0225, 0.0985], [0.0165, 0.1025], [-0.0165, 0.1025], [-0.0225, 0.0985], [-0.0225, 0.0545], [-0.0125, 0.0475]], -0.19, -0.425, { bevel: 0.002 }); // quad rail
  for (const s of [-1, 1]) { b.box(F.grey, 0.005, 0.016, 0.232, s * 0.0238, 0.0755, -0.3075); if (!lod) for (let z = -0.196; z > -0.42; z -= 0.01) b.box(F.grey, 0.0046, 0.0212, 0.0052, s * 0.0272, 0.0755, z); if (!lod) for (let i = 0; i < 5; i++) b.cyl(F.hole, 0.0036, 0.0012, s * 0.0227, 0.0945, -0.215 - i * 0.045, { ry: Math.PI / 2 }); }
  if (!lod) for (let z = -0.196; z > -0.42; z -= 0.01) b.box(F.grey, 0.0212, 0.0046, 0.0052, 0, 0.0455, z);
  b.rail(0.03, -0.423, 0.102, F.greyPart); b.turn(F.steel, [[-0.42, 0.0098], [-0.455, 0.0098], [-0.457, 0.0088], [-0.572, 0.0088]], 0.078); flash(b, -0.568, 0.078); b.prof(F.steel, [[-0.425, 0.064], [-0.45, 0.064], [-0.45, 0.092], [-0.436, 0.104], [-0.425, 0.104]], 0.022);
  b.box(F.part, 0.022, 0.011, 0.02, 0, 0.1155, -0.41).prof(F.part, [[-0.37, 0.1125], [-0.37, 0.1185], [-0.396, 0.1235], [-0.41, 0.1235], [-0.41, 0.1125]], 0.013, { bevel: 0.0014 }); // folded front sight
  b.prof(F.darkPart, [[-0.268, 0.043], [-0.31, 0.043], [-0.3095, 0.0265], [-0.305, 0.018], [-0.3065, 0.004], [-0.303, -0.042], [-0.2745, -0.042], [-0.2715, 0.004], [-0.273, 0.018], [-0.2685, 0.0265]], 0.0285, { bevel: 0.0085, seg: 3 }); if (!lod) for (let i = 0; i < 5; i++) b.box(F.rubber, 0.0292, 0.0026, 0.031, 0, -0.006 - i * 0.007, -0.289); // vertical grip
  b.turn(F.part, [[0.05, 0.0152], [0.054, 0.0178], [0.061, 0.0178], [0.063, 0.0148], [0.2, 0.0148]], 0.07);
  b.prof(F.tan, [[0.092, 0.0905], [0.228, 0.0905], [0.2425, 0.081], [0.2425, -0.024], [0.2285, -0.032], [0.212, -0.0215], [0.196, 0.018], [0.182, 0.036], [0.106, 0.043], [0.092, 0.052]], 0.04, { bevel: 0.0085, seg: 3 }).prof(F.rubber, [[0.2405, 0.087], [0.2535, 0.079], [0.2545, -0.025], [0.2405, -0.0305]], 0.037, { bevel: 0.004, seg: 2 }).box(F.dark, 0.024, 0.013, 0.036, 0, 0.0385, 0.132).pin(F.steel, 0.004, 0.04, 0.06, 0.2);
  // holographic sight: hooded window, buttons at the back
  b.prof(F.part, [[-0.022, 0.1105], [-0.022, 0.1235], [-0.03, 0.1295], [-0.112, 0.1295], [-0.119, 0.1235], [-0.119, 0.1105]], 0.0385, { bevel: 0.0025, seg: 2 }).box(F.steel, 0.008, 0.01, 0.024, -0.022, 0.1145, -0.066); for (const s of [-1, 1]) b.prof(F.part, [[-0.062, 0.128], [-0.066, 0.168], [-0.074, 0.1765], [-0.108, 0.1765], [-0.114, 0.17], [-0.114, 0.128]], 0.0042, { x: s * 0.0238, bevel: 0.0012 }).cyl(F.rubber, 0.0036, 0.003, s * 0.007, 0.126, -0.021, { seg: 12 }); b.box(F.part, 0.0515, 0.0042, 0.036, 0, 0.1758, -0.091).box(F.part, 0.0478, 0.0035, 0.034, 0, 0.1305, -0.091);
  b.glass('holo', 0, 0, 0.1532, -0.102, 0.0218, 0.0212); b.mark(4, 0.07, -0.0201, 0.067, -0.035);
  b.part = 'mag'; magazine(b, F.darkMag, -0.117, 0.006, 0.0235, 0.06, 0.172, 0.026, { ribs: 2, base: F.dark }); b.part = 'body';
  return b.build({ grip: V(0, -0.034, 0.008), hold: V(0, 0.0, -0.289), mag: V(0, -0.095, -0.127), bolt: V(-0.026, 0.1, 0.05), muzzle: V(0, 0.078, -0.625), eject: V(0.028, 0.084, -0.076), sight: V(0, 0.1532, 0.125), butt: V(0, 0.04, 0.25) });
}
function smg(lod) { // roller-delayed 9 mm with a full-length silencer
  const b = new Builder(lod), T = 0.074;
  b.along(F.black, [[0.0165, 0.036], [0.0195, 0.047], [0.0195, 0.066], [0.0225, 0.073], [0.0215, 0.084], [0.0135, 0.0955], [0, 0.0985], [-0.0135, 0.0955], [-0.0215, 0.084], [-0.0225, 0.073], [-0.0195, 0.066], [-0.0195, 0.047], [-0.0165, 0.036]], 0.07, -0.205, { bevel: 0.0015 });
  for (const s of [-1, 1]) b.box(F.black, 0.0022, 0.0055, 0.2, s * 0.0196, 0.0535, -0.05); b.box(F.hole, 0.0012, 0.0165, 0.05, 0.0217, 0.079, -0.085, 0, 0, -0.1).box(F.bare, 0.0014, 0.011, 0.038, 0.0221, 0.079, -0.088, 0, 0, -0.1);
  b.prof(F.poly, [[0.062, 0.041], [0.0545, 0.028], [0.036, 0.016], [0.0335, -0.004], [0.045, -0.05], [0.0535, -0.083], [0.046, -0.094], [0.0065, -0.092], [0.0015, -0.07], [-0.0135, -0.052], [-0.012, -0.041], [-0.024, -0.027], [-0.02, -0.013], [-0.0285, -0.001], [-0.032, 0.006], [-0.068, 0.008], [-0.0725, -0.017], [-0.0275, -0.0175], [-0.026, -0.022], [-0.0755, -0.022], [-0.0805, 0.012], [-0.088, 0.018], [-0.09, 0.041]], 0.0315, { bevel: 0.0065, seg: 3 }); trigger(b, -0.044, 0.014);
  b.prof(F.black, [[-0.088, 0.04], [-0.0895, 0.003], [-0.141, 0.007], [-0.142, 0.04]], 0.0285, { bevel: 0.002 }).box(F.steel, 0.007, 0.018, 0.008, 0, -0.004, -0.083, -0.4).cyl(F.steel, 0.0055, 0.003, -0.0165, 0.0275, 0.014, { ry: Math.PI / 2 }).box(F.steel, 0.0034, 0.005, 0.022, -0.0182, 0.024, 0.004, 0.3);
  b.along(F.poly, [[0.0175, 0.0375], [0.0265, 0.047], [0.028, 0.066], [0.0255, 0.083], [0.0165, 0.0915], [-0.0165, 0.0915], [-0.0255, 0.083], [-0.028, 0.066], [-0.0265, 0.047], [-0.0175, 0.0375]], -0.203, -0.345, { bevel: 0.0035, seg: 2 }); if (!lod) for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.box(F.dark, 0.0016, 0.03, 0.0062, s * 0.0277, 0.063, -0.222 - i * 0.0155);
  b.turn(F.black, [[-0.34, 0.0195], [-0.343, 0.0208], [-0.478, 0.0208], [-0.481, 0.0225], [-0.496, 0.0225], [-0.5, 0.02], [-0.5, 0.0065], [-0.47, 0.0065]], T, 0, 32); if (!lod) for (const z of [-0.36, -0.405, -0.45]) b.turn(F.steel, [[z, 0.0208], [z, 0.0212], [z - 0.003, 0.0212], [z - 0.003, 0.0208]], T);
  b.cyl(F.black, 0.0095, 0.11, 0, 0.1035, -0.22, { seg: 16 }); b.rail(0.052, -0.155, 0.1); for (const s of [-1, 1]) b.cyl(F.steel, 0.0048, 0.17, s * 0.0205, 0.052, 0.15, { seg: 10 }); b.prof(F.black, [[0.06, 0.036], [0.078, 0.036], [0.08, 0.09], [0.062, 0.096]], 0.044, { bevel: 0.004, seg: 2 }).prof(F.rubber, [[0.222, 0.09], [0.234, 0.092], [0.243, 0.05], [0.243, 0.0], [0.234, -0.022], [0.222, -0.018]], 0.034, { bevel: 0.006, seg: 3 });
  // small open reflex sight
  b.prof(F.part, [[-0.02, 0.109], [-0.02, 0.117], [-0.03, 0.1225], [-0.068, 0.1225], [-0.074, 0.117], [-0.074, 0.109]], 0.0275, { bevel: 0.002 }).along(F.part, [[0.0215, 0.121], [0.0225, 0.158], [0.0165, 0.1665], [-0.0165, 0.1665], [-0.0225, 0.158], [-0.0215, 0.121], [-0.0178, 0.121], [-0.019, 0.157], [-0.0148, 0.1628], [0.0148, 0.1628], [0.019, 0.157], [0.0178, 0.121]], -0.056, -0.068, { bevel: 0.0008 });
  b.glass('reflex', 0, 0, 0.1425, -0.064, 0.0186, 0.0204); b.mark(1, 0.062, -0.0199, 0.0445, -0.12);
  b.part = 'mag'; magazine(b, F.tin, -0.1145, 0.01, 0.0205, 0.036, 0.185, 0.034, { ribs: 2, base: F.black }); b.part = 'bolt'; b.cyl(F.steel, 0.0048, 0.03, -0.024, 0.0985, -0.205, { ry: -1.2 }).cyl(F.poly, 0.0072, 0.018, -0.0385, 0.1035, -0.211, { ry: -1.2 }); b.part = 'body';
  return b.build({ grip: V(0, -0.036, 0.01), hold: V(0, 0.062, -0.272), mag: V(0, -0.108, -0.126), bolt: V(-0.04, 0.1, -0.208), muzzle: V(0, T, -0.51), eject: V(0.028, 0.08, -0.085), sight: V(0, 0.1425, 0.12), butt: V(0, 0.045, 0.24) });
}
function sniper(lod) { // .338 bolt-action in a thumbhole stock
  const b = new Builder(lod), T = 0.085, S = 0.158;
  b.prof(F.od, [[0.33, 0.083], [0.17, 0.081], [0.135, 0.069], [0.1, 0.061], [0.052, 0.066], [-0.29, 0.066], [-0.44, 0.062], [-0.452, 0.052], [-0.445, 0.034], [-0.36, 0.022], [-0.2, 0.012], [-0.178, -0.008], [-0.098, -0.008], [-0.09, 0.008], [-0.034, 0.006], [-0.026, -0.012], [-0.012, -0.05], [-0.002, -0.088], [0.044, -0.094], [0.056, -0.08], [0.068, -0.05], [0.12, -0.034], [0.2, -0.034], [0.29, -0.046], [0.33, -0.048]], 0.046, { bevel: 0.0095, seg: 3, holes: [[[0.046, 0.036], [0.092, 0.036], [0.116, 0.016], [0.108, -0.008], [0.074, -0.014], [0.058, 0.0], [0.05, 0.016]]] });
  b.prof(F.rubber, [[0.328, 0.081], [0.346, 0.074], [0.349, -0.042], [0.328, -0.047]], 0.044, { bevel: 0.006, seg: 2 }).prof(F.poly, [[0.18, 0.08], [0.186, 0.101], [0.198, 0.107], [0.294, 0.107], [0.306, 0.1], [0.31, 0.081]], 0.038, { bevel: 0.009, seg: 3 }); for (const z of [0.205, 0.285]) b.pin(F.steel, 0.004, 0.046, 0.064, z); if (!lod) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.box(F.hole, 0.001, 0.0075, 0.03, s * 0.0229, 0.0425, -0.275 - i * 0.043, 0.02);
  b.turn(F.steel, [[0.062, 0.0145], [0.058, 0.0195], [-0.21, 0.0195], [-0.222, 0.0168], [-0.3, 0.0148], [-0.76, 0.0112]], T, 0, 28); if (!lod) for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; b.box(F.dark, 0.0034, 0.0016, 0.33, Math.cos(a) * 0.0128, T + Math.sin(a) * 0.0128, -0.54, -Math.sin(a) * -0.0072, Math.cos(a) * -0.0072, a + Math.PI / 2); } // fluted barrel
  b.prof(F.black, [[-0.752, T - 0.014], [-0.752, T + 0.014], [-0.762, T + 0.0185], [-0.834, T + 0.0185], [-0.842, T + 0.013], [-0.842, T - 0.013], [-0.834, T - 0.0185], [-0.762, T - 0.0185]], 0.034, { bevel: 0.003, seg: 2 }); for (const z of [-0.776, -0.797, -0.818]) b.box(F.hole, 0.0346, 0.02, 0.0105, 0, T, z, 0.22); b.cyl(F.hole, 0.0052, 0.001, 0, T, -0.8426);
  b.box(F.hole, 0.0012, 0.0175, 0.092, 0.0192, T + 0.004, -0.085).box(F.bare, 0.0016, 0.012, 0.075, 0.0186, T + 0.004, -0.09).box(F.black, 0.0125, 0.0045, 0.062, 0, -0.014, -0.058).box(F.black, 0.0125, 0.0045, 0.012, 0, -0.01, -0.0895, 0.9); trigger(b, -0.04, 0.01);
  for (const s of [-1, 1]) { b.cyl(F.black, 0.0062, 0.2, s * 0.017, 0.016, -0.33, { rx: 0.05, seg: 10 }).cyl(F.steel, 0.0042, 0.07, s * 0.017, 0.022, -0.225, { rx: 0.05, seg: 10 }).cyl(F.rubber, 0.0085, 0.022, s * 0.017, 0.0245, -0.18, { rx: 0.05, seg: 10 }); } b.box(F.black, 0.046, 0.016, 0.026, 0, 0.022, -0.428); // folded bipod
  // scope: rings, tube, bells, turrets, sunshade
  b.rail(0.028, -0.2, T + 0.0185); for (const z of [-0.028, -0.152]) { b.prof(F.part, [[z + 0.011, 0.112], [z + 0.011, S + 0.012], [z + 0.006, S + 0.0215], [z - 0.006, S + 0.0215], [z - 0.011, S + 0.012], [z - 0.011, 0.112]], 0.036, { bevel: 0.0025 }); if (!lod) for (const s of [-1, 1]) for (const d of [-0.006, 0.006]) b.cyl(F.steel, 0.0026, 0.004, s * 0.0145, S + 0.0212, z + d, { rx: Math.PI / 2, seg: 8 }); }
  b.turn(F.tube, [[0.067, 0.0215], [0.04, 0.0205], [0.022, 0.0172], [-0.19, 0.0172], [-0.236, 0.0285], [-0.29, 0.0295], [-0.292, 0.0312], [-0.372, 0.0312], [-0.375, 0.0295], [-0.375, 0.0278], [-0.3, 0.0278]], S, 0, 40); if (!lod) for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283; b.box(F.rubber, 0.0022, 0.0022, 0.022, Math.cos(a) * 0.0232, S + Math.sin(a) * 0.0232, 0.09, 0, 0, a); }
  b.turn(F.tube, [[0.066, 0.0215], [0.072, 0.0232], [0.11, 0.0232], [0.112, 0.0215], [0.109, 0.0192], [0.066, 0.0192], [0.066, 0.0215]], S, 0, 40).box(F.part, 0.036, 0.036, 0.04, 0, S, -0.09); b.cyl(F.part, 0.0138, 0.024, 0, S + 0.029, -0.09, { rx: Math.PI / 2, seg: 24 }).cyl(F.steel, 0.0105, 0.0026, 0, S + 0.0422, -0.09, { rx: Math.PI / 2, seg: 24 }).cyl(F.part, 0.0125, 0.02, 0.027, S, -0.09, { ry: Math.PI / 2, seg: 24 }).cyl(F.part, 0.0125, 0.016, -0.025, S, -0.09, { ry: Math.PI / 2, seg: 24 });
  if (!lod) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; b.box(F.rubber, 0.0016, 0.018, 0.0016, Math.cos(a) * 0.0138, S + 0.029, -0.09 + Math.sin(a) * 0.0138, 0, -a, 0); }
  if (!lod) { b.add('lens', new THREE.SphereGeometry(0.052, 28, 8, 0, 6.2832, 0, 0.56).rotateX(-Math.PI / 2).translate(0, S, -0.302)); b.add('lens', new THREE.SphereGeometry(0.034, 24, 6, 0, 6.2832, 0, 0.59).rotateX(Math.PI / 2).translate(0, S, 0.072)); } b.mark(2, 0.1, -0.0197, T + 0.002, -0.06).mark(7, 0.045, -0.0235, 0.045, 0.24);
  b.part = 'mag'; b.prof(F.black, [[-0.092, 0.01], [-0.095, -0.058], [-0.184, -0.052], [-0.182, 0.01]], 0.03, { bevel: 0.0035, seg: 2 }).box(F.dark, 0.035, 0.012, 0.098, 0, -0.056, -0.139, -0.066); if (!lod) for (const z of [-0.115, -0.138, -0.161]) b.box(F.black, 0.0318, 0.045, 0.0045, 0, -0.022, z, -0.05);
  b.part = 'bolt'; b.turn(F.bare, [[0.05, 0.0105], [0.048, 0.013], [-0.05, 0.013], [-0.052, 0.011]], 0).cyl(F.bare, 0.0052, 0.052, 0.034, -0.012, 0.03, { ry: Math.PI / 2, rx: 0, rz: -0.36, r2: 0.0042 }).add('gun', new THREE.SphereGeometry(0.0118, 18, 12).translate(0.062, -0.0235, 0.03), F.poly); b.part = 'body';
  const g = b.build({ grip: V(0, -0.036, 0.016), hold: V(0, 0.042, -0.3), mag: V(0, -0.045, -0.139), bolt: V(0.062, T - 0.0235, 0.05), muzzle: V(0, T, -0.85), eject: V(0.032, T + 0.004, -0.085), sight: V(0, S, 0.2), butt: V(0, 0.02, 0.345) }); if (!lod) { g.parts.bolt.position.set(0, T, 0.02); g.boltHome = g.parts.bolt.position.clone(); } return g;
}
function pistol(lod) {
  const b = new Builder(lod);
  b.prof(F.poly, [[0.034, 0.041], [0.041, 0.031], [0.029, 0.018], [0.0285, 0.006], [0.0365, -0.03], [0.0485, -0.077], [0.0445, -0.0845], [0.0035, -0.0845], [0.0005, -0.076], [-0.0055, -0.058], [-0.004, -0.05], [-0.0125, -0.033], [-0.0105, -0.024], [-0.0175, -0.008], [-0.03, -0.0128], [-0.072, -0.0128], [-0.084, 0.0], [-0.0865, 0.018], [-0.148, 0.018], [-0.1495, 0.041]], 0.0298, { bevel: 0.0058, seg: 3, holes: [[[-0.0245, 0.013], [-0.0265, -0.0045], [-0.0345, -0.0082], [-0.068, -0.0082], [-0.077, 0.0035], [-0.0785, 0.013]]] });
  if (!lod) { for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(F.rubber, 0.0012, 0.0052, 0.03, s * 0.0149, -0.012 - i * 0.0098, 0.0145 + i * 0.0032, 0.24); for (const z of [-0.105, -0.118, -0.131]) b.box(F.dark, 0.021, 0.0035, 0.0055, 0, 0.0168, z); } trigger(b, -0.0425, 0.015, F.poly); b.box(F.steel, 0.0032, 0.0062, 0.034, -0.0163, 0.034, -0.022).pin(F.steel, 0.0024, 0.0298, 0.0265, -0.046).pin(F.steel, 0.002, 0.0298, 0.0285, -0.0665).box(F.steel, 0.003, 0.0055, 0.0085, -0.0158, 0.004, -0.0165); b.mark(7, 0.026, -0.0151, 0.0275, -0.117);
  b.turn(F.steel, [[-0.1, 0.0068], [-0.155, 0.0068], [-0.155, 0.0045], [-0.14, 0.0045]], 0.0575).cyl(F.steel, 0.0036, 0.004, 0, 0.0445, -0.1505);
  b.part = 'bolt'; b.prof(F.black, [[0.036, 0.0405], [0.036, 0.069], [0.031, 0.0745], [-0.149, 0.0745], [-0.1535, 0.069], [-0.1535, 0.0405]], 0.0262, { bevel: 0.0042, seg: 2 }); // slide
  if (!lod) for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) b.box(F.hole, 0.0009, 0.0205, 0.0017, s * 0.0131, 0.0575, 0.028 - i * 0.0042, 0.12); for (let i = 0; i < 5; i++) b.box(F.hole, 0.0009, 0.0205, 0.0017, s * 0.0131, 0.0575, -0.122 - i * 0.0042, 0.12); } b.box(F.steel, 0.012, 0.0016, 0.036, 0.0055, 0.0742, -0.045).box(F.steel, 0.0016, 0.0125, 0.036, 0.0128, 0.0682, -0.045);
  b.box(F.part, 0.0046, 0.0078, 0.0052, 0, 0.078, -0.1425); for (const s of [-1, 1]) b.box(F.part, 0.0066, 0.0085, 0.0062, s * 0.0068, 0.0782, 0.027).glow(GREEN, 0.00135, s * 0.0068, 0.0792, 0.0302); b.box(F.black, 0.0202, 0.003, 0.0062, 0, 0.0752, 0.027).glow(AMBER, 0.0015, 0, 0.0795, -0.1398); b.mark(3, 0.052, -0.01315, 0.0565, -0.075);
  b.part = 'mag'; b.box(F.steel, 0.0205, 0.1, 0.029, 0, -0.03, 0.0125, 0.24).prof(F.poly, [[0.052, -0.0845], [0.0535, -0.094], [0.0005, -0.094], [0.0005, -0.0845]], 0.031, { bevel: 0.002 }); b.part = 'body';
  return b.build({ grip: V(0, -0.034, 0.014), hold: V(-0.012, -0.04, 0.008), mag: V(0, -0.09, 0.026), bolt: V(-0.018, 0.07, 0.02), muzzle: V(0, 0.0575, -0.17), eject: V(0.018, 0.074, -0.045), sight: V(0, 0.0806, 0.19), butt: V(0, 0, 0.05) });
}
function uzi(lod) {
  const b = new Builder(lod), T = 0.07;
  b.along(F.black, [[0.0225, 0.0405], [0.0235, 0.046], [0.0235, 0.089], [0.0185, 0.0985], [-0.0185, 0.0985], [-0.0235, 0.089], [-0.0235, 0.046], [-0.0225, 0.0405]], 0.086, -0.182, { bevel: 0.0022, seg: 2 }); // stamped steel body with pressed ribs
  for (const s of [-1, 1]) { for (const z of [-0.158, -0.13, 0.058]) b.box(F.black, 0.0032, 0.032, 0.0085, s * 0.0238, 0.0665, z); b.box(F.black, 0.0026, 0.0058, 0.262, s * 0.0235, 0.0455, -0.048); } b.box(F.hole, 0.0012, 0.0175, 0.05, 0.0236, 0.0765, -0.052).box(F.bare, 0.0015, 0.012, 0.042, 0.0239, 0.0765, -0.055).box(F.hole, 0.0062, 0.0012, 0.105, 0, 0.0986, -0.045);
  b.prof(F.poly, [[0.03, 0.044], [0.028, 0.026], [0.03, -0.02], [0.034, -0.086], [-0.026, -0.086], [-0.022, -0.02], [-0.024, 0.0], [-0.03, 0.004], [-0.069, 0.004], [-0.0725, -0.0205], [-0.024, -0.0205], [-0.0235, -0.0255], [-0.0775, -0.0255], [-0.0835, 0.02], [-0.0895, 0.044]], 0.0335, { bevel: 0.0055, seg: 2 }); trigger(b, -0.042, 0.012); if (!lod) for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.box(F.rubber, 0.0014, 0.0038, 0.036, s * 0.0168, -0.014 - i * 0.0085, 0.004);
  b.prof(F.wood, [[-0.092, 0.0395], [-0.094, 0.018], [-0.106, 0.006], [-0.166, 0.006], [-0.18, 0.018], [-0.1815, 0.0395]], 0.0435, { bevel: 0.0085, seg: 3 }); if (!lod) for (let i = 0; i < 5; i++) b.box(F.hole, 0.044, 0.0018, 0.058, 0, 0.0125 + i * 0.0045, -0.137);
  b.turn(F.steel, [[-0.18, 0.0185], [-0.202, 0.0185], [-0.205, 0.0165], [-0.206, 0.0092], [-0.285, 0.0088], [-0.287, 0.008], [-0.287, 0.0046], [-0.25, 0.0046]], T); if (!lod) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; b.box(F.steel, 0.0022, 0.0022, 0.018, Math.cos(a) * 0.0186, T + Math.sin(a) * 0.0186, -0.192, 0, 0, a); }
  for (const s of [-1, 1]) b.prof(F.part, [[-0.156, 0.098], [-0.158, 0.113], [-0.1675, 0.118], [-0.175, 0.113], [-0.176, 0.098]], 0.0034, { x: s * 0.0125, bevel: 0.0008 }).prof(F.part, [[0.076, 0.098], [0.075, 0.114], [0.0685, 0.118], [0.0625, 0.114], [0.06, 0.098]], 0.0034, { x: s * 0.0135, bevel: 0.0008 }).glow(GREEN, 0.0013, s * 0.0064, 0.1108, 0.0662);
  b.box(F.steel, 0.0024, 0.0135, 0.0036, 0, 0.1052, -0.166).glow(AMBER, 0.0014, 0, 0.111, -0.1635); for (const s of [-1, 1]) b.box(F.part, 0.0072, 0.013, 0.0035, s * 0.0064, 0.1055, 0.0675); b.box(F.part, 0.026, 0.006, 0.0035, 0, 0.1005, 0.0675);
  for (const s of [-1, 1]) b.prof(F.steel, [[0.084, 0.052], [0.084, 0.058], [0.206, 0.066], [0.206, 0.06]], 0.0034, { x: s * 0.0185, bevel: 0.0008 }).prof(F.steel, [[0.084, 0.05], [0.084, 0.056], [0.2, 0.012], [0.2, 0.006]], 0.0034, { x: s * 0.0148, bevel: 0.0008 }); b.prof(F.black, [[0.198, 0.074], [0.206, 0.076], [0.214, 0.046], [0.214, 0.0], [0.206, -0.02], [0.198, -0.016]], 0.036, { bevel: 0.0035, seg: 2 }).box(F.steel, 0.034, 0.03, 0.008, 0, 0.06, 0.087); b.mark(5, 0.085, -0.02375, 0.074, -0.03);
  b.part = 'mag'; b.box(F.tin, 0.0225, 0.19, 0.0355, 0, -0.085, 0.003, 0.02).box(F.black, 0.0275, 0.009, 0.041, 0, -0.181, 0.005, 0.02); if (!lod) for (const s of [-1, 1]) for (const z of [-0.006, 0.01]) b.box(F.steel, 0.0014, 0.075, 0.0032, s * 0.0113, -0.135, z, 0.02);
  b.part = 'bolt'; b.cyl(F.steel, 0.0082, 0.011, 0, 0.1045, -0.112, { rx: Math.PI / 2, r2: 0.0062 }); if (!lod) for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; b.box(F.hole, 0.0012, 0.006, 0.0012, Math.cos(a) * 0.0076, 0.103, -0.112 + Math.sin(a) * 0.0076); } b.part = 'body';
  return b.build({ grip: V(0, -0.036, 0.004), hold: V(0, 0.03, -0.138), mag: V(0, -0.15, 0.004), bolt: V(-0.012, 0.106, -0.112), muzzle: V(0, T, -0.3), eject: V(0.03, 0.078, -0.052), sight: V(0, 0.1112, 0.250), butt: V(0, 0.03, 0.21) });
}
export const buildGun = [ar, smg, sniper, pistol, m416, uzi];

export function buildNade(lod) {
  const b = new Builder(lod); b.turn(F.od, [[-0.037, 0.004], [-0.034, 0.016], [-0.022, 0.0275], [0, 0.0315], [0.02, 0.0275], [0.03, 0.018], [0.034, 0.0125]], 0); for (const p of b.parts.body.gun) p.rotateX(-Math.PI / 2);
  if (!lod) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; for (const y of [-0.016, 0, 0.015]) b.box(F.od, 0.017 - Math.abs(y) * 0.25, 0.0115, 0.005, Math.cos(a) * (0.0305 - Math.abs(y) * 0.2), y, Math.sin(a) * (0.0305 - Math.abs(y) * 0.2), 0, Math.PI / 2 - a, 0); }
  b.cyl(F.steel, 0.0115, 0.02, 0, 0.041, 0, { rx: Math.PI / 2 }).prof(F.steel, [[-0.008, 0.052], [0.012, 0.053], [0.026, 0.042], [0.036, 0.006], [0.033, 0.005], [0.022, 0.039], [0.01, 0.048], [-0.008, 0.047]], 0.011, { bevel: 0.0006 }); if (!lod) b.add('gun', new THREE.TorusGeometry(0.0115, 0.0014, 6, 22).rotateY(0.4).translate(-0.018, 0.046, 0.002), F.bare); return b.build({});
}

// ---- gloved hands ----
const GLOVE = fin(0x3a3d42, 0, 0.82, 5), PALM = fin(0x26282c, 0, 0.75, 2), PAD = fin(0x1a1b1e, 0, 0.55, 1), CLOTH = fin(0x5d6152, 0, 0.9, 5);
/** Hand closed around something upright, seen from its own palm: s 1 right, -1 left. trigger: the first finger reaches forward. */
export function buildHand(s, sleeve, trigger) {
  const b = new Builder(), team = fin(sleeve, 0, 0.7, 5), P = (x, y, z) => V(x * s, y, z);
  const bone = (f, a, c, r1, r2) => { const d = c.clone().sub(a), L = d.length(), m = new THREE.Matrix4().compose(a.clone().add(c).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1)); b.add('gun', new THREE.CylinderGeometry(r2, r1, L, 10, 1, true).applyMatrix4(m), f); b.add('gun', new THREE.SphereGeometry(r2, 10, 6).translate(c.x, c.y, c.z), f); };
  const blob = (f, x, y, z, rx, ry, rz) => b.add('gun', new THREE.SphereGeometry(1, 14, 9).applyMatrix4(new THREE.Matrix4().compose(P(x, y, z), new THREE.Quaternion(), V(rx, ry, rz))), f);
  b.add('gun', new RoundedBoxGeometry(0.029, 0.086, 0.07, 3, 0.0135).applyMatrix4(M4(0.0365 * s, -0.004, 0.012, 0, s * -0.14, 0)), GLOVE); blob(PALM, 0.024, 0.0, 0.024, 0.015, 0.036, 0.026); blob(GLOVE, 0.036, -0.012, 0.04, 0.02, 0.033, 0.022); blob(GLOVE, 0.024, 0.024, 0.036, 0.019, 0.021, 0.022);
  for (let i = 0; i < 4; i++) { // knuckle, two joints, tip
    const y = 0.0305 - i * 0.0205, k = [1, 1.04, 1, 0.88][i], r = 0.0104 * (i === 3 ? 0.9 : 1); let j = [P(0.041, y, -0.016), P(0.031, y - 0.001, -0.047 * k), P(-0.004, y - 0.003, -0.0525 * k), P(-0.0265, y - 0.004, -0.034 * k)]; if (trigger && !i) j = [P(0.041, y + 0.004, -0.016), P(0.034, y + 0.009, -0.055), P(0.014, y + 0.008, -0.074), P(-0.006, y + 0.006, -0.075)];
    bone(GLOVE, j[0], j[1], r * 1.08, r); bone(GLOVE, j[1], j[2], r, r * 0.94); bone(i ? PALM : GLOVE, j[2], j[3], r * 0.94, r * 0.82); b.add('gun', new RoundedBoxGeometry(0.009, 0.0155, 0.019, 1, 0.004).applyMatrix4(M4(0.0475 * s, y, -0.02, 0, s * 0.18, 0)), PAD);
  }
  const t = trigger ? [P(0.03, 0.026, 0.036), P(0.004, 0.0465, 0.037), P(-0.021, 0.0475, 0.014), P(-0.0285, 0.0445, -0.013)] : [P(0.03, 0.028, 0.032), P(0.012, 0.052, 0.022), P(-0.009, 0.0575, 0.002), P(-0.024, 0.054, -0.019)]; bone(GLOVE, t[0], t[1], 0.0135, 0.0118); bone(GLOVE, t[1], t[2], 0.0118, 0.0108); bone(PALM, t[2], t[3], 0.0108, 0.0092);
  b.add('gun', new RoundedBoxGeometry(0.006, 0.03, 0.036, 1, 0.0028).applyMatrix4(M4(0.0515 * s, 0.001, 0.014, 0, s * -0.14, 0)), team);
  b.part = 'arm'; const cuff = (f, pts) => b.turn(f, pts, 0, 0, 22); cuff(PAD, [[-0.006, 0.026], [0.004, 0.0335], [0.034, 0.0335], [0.04, 0.031]]); cuff(team, [[0.012, 0.0338], [0.013, 0.0352], [0.027, 0.0352], [0.028, 0.0338]]);
  const folds = []; for (let i = 0; i <= 34; i++) { const z = 0.034 + i * 0.0145; folds.push([z, 0.038 + i * 0.00082 + Math.sin(i * 1.7) * 0.0016 + Math.sin(i * 0.63 + 1) * 0.0018]); } cuff(CLOTH, [[0.034, 0.03], ...folds]); cuff(team, [[0.135, 0.0465], [0.137, 0.0482], [0.153, 0.0488], [0.155, 0.0468]]);
  const g = b.build({}); return { hand: g.parts.body, arm: g.parts.arm, wrist: P(0.036, -0.02, 0.046) };
}
