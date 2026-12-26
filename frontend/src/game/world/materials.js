// Materials for map geometry. Indirect light (sky light and light bounced off walls) is baked per vertex, so shade stays
// soft and colourful at almost no cost, and even the simplest quality level keeps the same look.
import * as THREE from 'three';

export const GI_MAX = 2.5; // stored as sqrt(light / GI_MAX) in 8 bits

// Bright and clean: colours stay true until they get close to white, then roll off softly.
export const TONE = `
  vec3 tone(vec3 c){ float l=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(l),c,1.1),0.); c=mix(c,c*c*(3.-2.*min(c,1.)),.22*(1.-smoothstep(.6,1.1,l)));
    float p=max(c.r,max(c.g,c.b)); const float a=.68; if(p>a){ float d=1.-a, q=1.-d*d/(p+d-a); c=mix(c*q/p,vec3(q),1.-1./(.22*(p-q)+1.)); } return c; }`;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', TONE + 'vec3 CustomToneMapping( vec3 color ) { return tone( color * toneMappingExposure ); }');

// The flash of a shot is a light that is off nearly all the time: skip its share of the work for every pixel it does not reach.
{ const k = 'lights_fragment_begin', a = 'RE_Direct( directLight,', s = THREE.ShaderChunk[k], i = s.indexOf(a); if (i > 0 && s.lastIndexOf('NUM_POINT_LIGHTS', i) > 0) THREE.ShaderChunk[k] = s.slice(0, i) + 'if ( directLight.visible ) ' + s.slice(i); }

const swap = (s, list) => { for (const [a, b] of list) { if (!s.includes(a)) throw new Error('shader part missing: ' + a); s = s.replace(a, b); } return s; };
const COLOR = ['#include <color_vertex>', 'vColor = vec4( color.rgb * color.rgb, 1.0 );']; // colours are stored as square roots for precision in the darks
const LIGHT = { // o is how much open sky a spot can see
  full: 'irradiance += PI * giL; { float o = min( 1.0, giO * 1.25 ); radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * mix( o, 1.0, 0.12 ); }',
  plain: 'irradiance += PI * giL;',
};
/** Adds baked light, packed roughness and optional extras to a built-in material. */
function patch(m, key, { packed, ground, sway, time } = {}) {
  const full = m.isMeshStandardMaterial;
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    if (time) s.uniforms.time = time;
    if (ground) Object.assign(s.uniforms, ground);
    s.vertexShader = swap(s.vertexShader, [
      ['#include <common>', `#include <common>\n${ground ? 'varying vec2 vXZ;' : 'attribute vec4 gi; varying vec4 vGI;'}${sway ? 'uniform float time;' : ''}`],
      ...(ground ? [] : [COLOR]),
      ['#include <begin_vertex>', `#include <begin_vertex>\n${ground ? 'vXZ = position.xz;' : 'vGI = vec4( gi.rgb * gi.rgb * GI_MAX, gi.a );'}${sway ? 'transformed.xz += vec2( sin( time * 1.4 + position.x * .6 + position.z * .4 ), cos( time * 1.1 + position.z * .7 ) ) * color.a * .07; transformed.y += sin( time * 2.3 + position.x * 1.7 + position.z ) * color.a * .025;' : ''}`],
    ]).replace('#include <common>', `#define GI_MAX ${GI_MAX.toFixed(2)}\n#include <common>`);
    s.fragmentShader = swap(s.fragmentShader, [
      ['#include <common>', `#include <common>\n${ground ? 'varying vec2 vXZ; uniform sampler2D giMap, paintMap; uniform vec4 giArea, paintArea;' : 'varying vec4 vGI;'}`],
      ['#include <lights_fragment_maps>', (ground ? `vec4 g = texture2D( giMap, ( vXZ - giArea.xy ) / giArea.zw ); vec3 giL = g.rgb * g.rgb * ${GI_MAX.toFixed(2)}; float giO = g.a;` : 'vec3 giL = vGI.rgb; float giO = vGI.a;') + LIGHT[full ? 'full' : 'plain']],
      ...(packed && full ? [['#include <roughnessmap_fragment>', 'vec4 nr = texture2D( normalMap, vNormalMapUv ); float roughnessFactor = roughness * nr.a;'], ['#include <normal_fragment_maps>', 'vec3 mapN = nr.xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize( tbn * mapN );']] : []),
      ...(ground ? [['#include <map_fragment>', '#include <map_fragment>\n{ vec4 p = texture2D( paintMap, ( vXZ - paintArea.xy ) / paintArea.zw ); diffuseColor.rgb = mix( diffuseColor.rgb, p.rgb, p.a ); }']] : []),
    ]);
    if (sway) s.fragmentShader = '#undef DOUBLE_SIDED\n' + s.fragmentShader; // leaves are lit by the shape of the whole crown, not each card
  };
  return m;
}
/** How each surface differs from plain rough stone: [metalness, roughness scale, bump strength]. */
const LOOK = { container: [0.15, 1, 1], panel: [0.1, 1, 1], steel: [0.25, 1, 1], grate: [0.2, 1, 1], marble: [0, 0.8, 1], facade: [0.35, 1, 0.5], cloth: [0, 1, 0.7], turf: [0, 1, 0.8] };

export class Materials {
  constructor(painter, full) { this.painter = painter; this.full = full; this.time = { value: 0 }; this.made = {}; }
  /** near: with baked light. far: scenery, lit by the sky map alone. */
  get(name, far = false) { const k = name + (far ? '~' : ''); return this.made[k] ??= this.make(name, far); }
  make(name, far) {
    if (name === 'glow') return new THREE.MeshBasicMaterial({ vertexColors: true });
    if (name === 'neon') return new THREE.MeshBasicMaterial({ vertexColors: true, map: this.signs, transparent: true, depthWrite: false }); // lit signs and screens
    if (name === 'city') return new THREE.MeshBasicMaterial({ vertexColors: true, map: this.painter.get('city').map }); // towers at night, seen by their windows
    if (name === 'glass') return new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.15, roughness: 0.04, metalness: 0, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide });
    const full = this.full && !far, look = LOOK[name] || [0, 1, 1], opt = { vertexColors: true };
    if (name === 'leaf') Object.assign(opt, { map: this.leaves, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide });
    else if (name === 'sign') Object.assign(opt, { map: this.signs, alphaTest: 0.35 });
    else if (name !== 'paint' && name !== 'gloss') { const t = this.painter.get(name); opt.map = t.map; if (full) opt.normalMap = t.normalMap; }
    const packed = !!opt.normalMap, plain = !packed && !opt.map; // paint: flat colour. gloss: car paint, glazed tile, water pipes
    const m = full && name !== 'leaf' ? new THREE.MeshStandardMaterial({ ...opt, metalness: plain ? (name === 'gloss' ? 0.1 : 0.05) : look[0], roughness: plain ? (name === 'gloss' ? 0.22 : 0.62) : name === 'sign' ? 0.6 : look[1] }) : new THREE.MeshLambertMaterial(opt);
    if (packed) m.normalScale.setScalar(look[2]);
    if (far) return m;
    return patch(m, `gi-${packed ? 'n' : ''}${name === 'leaf' ? 'l' : ''}${full ? 'f' : ''}`, { packed, sway: name === 'leaf', time: this.time });
  }
  /** The floor of the arena: baked light and painted markings come from maps laid over the whole area. */
  ground(name, col, uniforms) {
    const t = this.painter.get(name), look = LOOK[name] || [0, 1, 1], opt = { map: t.map, color: new THREE.Color().setRGB(...col) }, m = this.full ? new THREE.MeshStandardMaterial({ ...opt, normalMap: t.normalMap, metalness: look[0], roughness: look[1] }) : new THREE.MeshLambertMaterial(opt);
    if (this.full) m.normalScale.setScalar(look[2]);
    return patch(m, 'ground-' + (this.full ? 'f' : ''), { packed: this.full, ground: uniforms });
  }
}
