// The rooftop's dragon: a painted paper kite by day, a hologram by night. It winds through the air above the deck.
import * as THREE from 'three';
import { mat4 } from './geo.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SEG = 80;
/** Light-only material: k runs from head (0) to tail (1), vR is brighter where the surface turns away. */
const holo = (body, time, inst) => new THREE.ShaderMaterial({ uniforms: { t: time }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  vertexShader: `attribute float k; varying float vK, vR, vY; void main(){ vec4 p = vec4(position,1.); vec3 n = normal; ${inst ? 'p = instanceMatrix * p; n = mat3(instanceMatrix) * n;' : ''} vec4 w = modelMatrix * p; vec4 m = viewMatrix * w; vK = k; vY = w.y; vR = 1. - abs(dot(normalize(mat3(viewMatrix) * mat3(modelMatrix) * n), normalize(-m.xyz))); gl_Position = projectionMatrix * m; }`,
  fragmentShader: `uniform float t; varying float vK, vR, vY; void main(){ ${body} }` });

export function dragon(root, day, time) {
  const piece = new THREE.CylinderGeometry(0.5, 0.62, 0.62, 10, 1, true); piece.rotateX(Math.PI / 2); const fin = new THREE.ConeGeometry(0.2, 1, 4); fin.translate(0, 0.9, 0);
  const cone = (r, h, x, y, z, rx, rz = 0, n = 6) => new THREE.ConeGeometry(r, h, n).applyMatrix4(mat4(x, y, z, rx, 0, rz)), parts = [new THREE.IcosahedronGeometry(1, 1).applyMatrix4(mat4(0, 0.1, 0, 0, 0, 0, 0.95, 0.78, 1.15)), new THREE.CylinderGeometry(0.42, 0.7, 1.7, 8).applyMatrix4(mat4(0, 0.12, 1.35, Math.PI / 2, 0, 0, 1.1, 1, 0.62)), new THREE.CylinderGeometry(0.3, 0.55, 1.5, 8).applyMatrix4(mat4(0, -0.5, 1.1, Math.PI / 2 + 0.32, 0, 0, 1, 1, 0.35))];
  for (const s of [-1, 1]) { parts.push(cone(0.17, 2.1, s * 0.62, 1.05, -0.95, -0.95, -s * 0.35), cone(0.12, 1.1, s * 0.95, 0.35, -0.75, -1.3, -s * 0.8), cone(0.2, 0.9, s * 0.8, -0.35, -0.55, -1.5, -s * 1.1), new THREE.SphereGeometry(0.16, 8, 6).applyMatrix4(mat4(s * 0.55, 0.5, 0.72)), new THREE.TorusGeometry(1.5, 0.035, 5, 18, 1.5).applyMatrix4(mat4(s * 1.7, 0.1, 1.9, 0.4, s > 0 ? 0 : Math.PI, 0.2))); for (let q = 0; q < 3; q++) parts.push(cone(0.07, 0.3, s * 0.3, -0.22, 1.2 + q * 0.33, Math.PI)); }
  const skull = mergeGeometries(parts.map(g => { const h = g.index ? g.toNonIndexed() : g; for (const a of Object.keys(h.attributes)) if (a !== 'position' && a !== 'normal') h.deleteAttribute(a); return h; })), ks = new THREE.InstancedBufferAttribute(Float32Array.from({ length: SEG }, (_, i) => i / SEG), 1); piece.setAttribute('k', ks); fin.setAttribute('k', ks); skull.setAttribute('k', new THREE.Float32BufferAttribute(new Float32Array(skull.attributes.position.count), 1));
  let mat, headMat;
  if (day) { mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); headMat = new THREE.MeshLambertMaterial({ color: 0xffb21e }); }
  else { const scan = 'float s = .55+.45*sin(vY*26.-t*7.);'; mat = holo(`vec3 c = mix(vec3(.05,.9,1.), vec3(1.,.12,.62), smoothstep(0.,1.,vK)); ${scan} gl_FragColor = vec4(c*((.12+1.1*vR*vR)*1.5+.1)*(.72+.28*s), 1.);`, time, true); headMat = holo(`vec3 c = mix(vec3(.05,.95,1.), vec3(.9,1.,1.), vR*.4); ${scan} gl_FragColor = vec4(c*(.2+1.6*vR*vR)*(.72+.28*s), 1.);`, time); }
  const body = new THREE.InstancedMesh(piece, mat, SEG), fins = new THREE.InstancedMesh(fin, mat, SEG), head = new THREE.Mesh(skull, headMat), eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshBasicMaterial({ color: day ? new THREE.Color(0.02, 0.02, 0.03) : new THREE.Color(4, 0.6, 0.2) })), eye2 = eye.clone(); eye.position.set(0.58, 0.52, 0.8); eye2.position.set(-0.58, 0.52, 0.8); head.add(eye, eye2);
  if (day) { const c = new THREE.Color(), PAL = [0xe8322b, 0xff8a1e, 0xffd02b, 0x25b06a, 0x1f8fe0, 0x7a4be0]; for (let i = 0; i < SEG; i++) { body.setColorAt(i, c.set(PAL[Math.floor(i / 5) % 6])); fins.setColorAt(i, c.set(i % 2 ? 0xffd34a : 0xfff4d8)); } }
  for (const m of [body, fins, head]) { m.frustumCulled = false; root.add(m); }
  const path = (a, out) => out.set(Math.cos(a) * (15 + Math.sin(a * 2) * 3), 12.4 + Math.sin(a * 3) * 2.1, Math.sin(a) * (11 + Math.cos(a * 3) * 1.8)), A = new THREE.Vector3(), C = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3();
  const pose = (a, scale, put) => { path(a, A); path(a + 0.02, C); Q.lookAt(C, A, UP); M.copy(Q).scale(S.setScalar(scale)).setPosition(A); put(M); };
  return t => { const a0 = t * 0.16; for (let i = 0; i < SEG; i++) { const k = i / SEG, s = (0.75 + Math.sin(Math.min(1, k * 2.4) * Math.PI / 2) * 0.55) * (1 - k * k * 0.85) * 1.05; pose(a0 - 0.075 - i * 0.0315, s, m => { body.setMatrixAt(i, m); fins.setMatrixAt(i, m); }); } body.instanceMatrix.needsUpdate = fins.instanceMatrix.needsUpdate = true; pose(a0, 1.05, m => { head.matrixAutoUpdate = false; head.matrix.copy(m); }); };
}
