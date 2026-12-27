// Each scene is a pure function of u in [0, 1), so every loop can be recorded frame by frame.
// A scene also names a portal, the point in which the next scene is already waiting at a seventh of its size.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const TAU = Math.PI * 2, FLOOR = -2.3;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const clamp = x => Math.min(1, Math.max(0, x));
export const ease = (u, a, b) => { const x = clamp((u - a) / (b - a)); return x * x * (3 - 2 * x); };
const mix = THREE.MathUtils.lerp, hash = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const hold = u => ease(u, 0, 0.16) * (1 - ease(u, 0.93, 1));
const SILVER = new THREE.Color(0xc9d2e2), COPPER = new THREE.Color(0xd08a66), SLATE = new THREE.Color(0x52648c), NIGHT = new THREE.Color(0x24304f);

const phys = o => new THREE.MeshPhysicalMaterial(o);
const silver = o => phys({ color: 0xc4ccda, metalness: 1, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.2, ...o });
const copper = o => phys({ color: 0xc98060, metalness: 1, roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.2, ...o });
const lamp = (color, strength = 1.6) => phys({ color, emissive: color, emissiveIntensity: strength, roughness: 0.3 });
const bead = o => phys({ color: 0xffffff, roughness: 0.2, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06, ...o });
// Real refraction. Whatever stands behind the glass is bent by it, and dispersion splits the light.
const glass = o => phys({ color: 0xffffff, transmission: 1, roughness: 0.04, ior: 1.42, thickness: 0.4, dispersion: 6, attenuationColor: 0xc3d0ea, attenuationDistance: 7, specularIntensity: 0.8, ...o });

function mesh(geometry, material, at, shadow = true) { const m = new THREE.Mesh(geometry, material); if (at) m.position.copy(at); m.castShadow = shadow; m.receiveShadow = shadow; return m; }
const ring = (r, w, m = silver()) => mesh(new THREE.TorusGeometry(r, w, 16, 200), m);
const flat = (r, w, at, m) => { const x = ring(r, w, m); x.rotation.x = Math.PI / 2; x.position.copy(at); return x; };
function many(count, geometry, material, shadow = true) {
  const it = new THREE.InstancedMesh(geometry, material, count), o = new THREE.Object3D(); it.frustumCulled = false; it.castShadow = shadow;
  for (let i = 0; i < count; i++) it.setColorAt(i, SILVER);
  it.put = (i, p, s, c, r) => { o.position.copy(p); typeof s === 'number' ? o.scale.setScalar(Math.max(s, 1e-4)) : o.scale.copy(s); r ? o.rotation.set(r.x, r.y, r.z) : o.rotation.set(0, 0, 0); o.updateMatrix(); it.setMatrixAt(i, o.matrix); if (c) it.setColorAt(i, c); };
  it.done = () => { it.instanceMatrix.needsUpdate = true; it.instanceColor.needsUpdate = true; }; return it;
}

// Solid numerals, extruded from the outlines of the typeface that the headings use.
const glyphs = await fetch('glyphs.json').then(r => r.json());
export function numeral(string, size, material, depth = 0.16) {
  const g = new THREE.Group(); let x = 0;
  for (const c of string) {
    const s = new THREE.ShapePath(); glyphs[c].d.forEach(([op, ...a]) => { if (op === 'm') s.moveTo(a[0], a[1]); else if (op === 'l') s.lineTo(a[0], a[1]); else if (op === 'q') s.quadraticCurveTo(...a); });
    const m = mesh(new THREE.ExtrudeGeometry(s.toShapes(false), { depth, bevelEnabled: true, bevelThickness: 0.016, bevelSize: 0.009, bevelSegments: 4, curveSegments: 14 }), material); m.position.x = x; g.add(m); x += glyphs[c].w + 0.02;
  }
  g.children.forEach(m => { m.position.x -= x / 2; }); g.scale.setScalar(size); return g;
}

// ------------------------------------------------ the sky. One star stands for a fixed number of deaths
const starMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { u: { value: 0 }, fade: { value: 1 }, scale: { value: 1 } },
  vertexShader: `attribute float kind; attribute float seed; attribute float size; uniform float u; uniform float scale; varying float k; varying float glow;
    void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); k = kind; float t = sin(6.28318 * (u * floor(1.0 + seed * 3.0) + seed)); glow = kind > 0.5 ? 0.86 + 0.14 * t : 0.7 + 0.3 * t; gl_PointSize = min(size * scale / -mv.z, 90.0); gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `uniform float fade; varying float k; varying float glow;
    void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = length(p), core = exp(-r * r * 26.0), halo = exp(-r * 4.6) * 0.34; float arms = (exp(-abs(p.x) * 46.0) * exp(-abs(p.y) * 3.8) + exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 3.8)) * 0.7;
      vec3 c = k > 1.5 ? vec3(1.0, 0.56, 0.36) : k > 0.5 ? vec3(0.86, 0.92, 1.0) : vec3(0.26, 0.36, 0.60); float a = k > 0.5 ? core * 1.5 + halo + arms : core * 0.85 + halo * 0.35; a *= smoothstep(1.0, 0.72, r); gl_FragColor = vec4(c * a * glow * fade, 1.0); }`,
});
function sky(data, last) {
  const g = new THREE.Group(), PER = 100, lit = Math.round(data.autopsied / PER), dim = Math.round(data.not_autopsied / PER), n = lit + dim, red1 = Math.round(data.ratios.AD.with[0] / PER), red0 = Math.round(data.ratios.AD.without[0] / PER);
  const many = Math.min(1, Math.pow(2500 / n, 0.4)), at = new Float32Array(n * 3), kind = new Float32Array(n), seed = new Float32Array(n), size = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // Two loose arms around the middle, wide enough to fill the view.
    const r = 0.35 + 6.6 * Math.pow(hash(i, 1), 0.72), a = r * 0.72 + (i % 2) * Math.PI + (hash(i, 2) + hash(i, 3) - 1) * (1.5 + 0.8 / r), y = (hash(i, 4) + hash(i, 5) + hash(i, 6) - 1.5) * (0.9 / (0.6 + r * 0.35));
    at.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); kind[i] = i < lit ? (i < red1 ? 2 : 1) : (i < lit + red0 ? 2 : 0); seed[i] = hash(i, 7); size[i] = many * (kind[i] > 1 ? 330 : kind[i] ? 130 + 120 * hash(i, 8) : 70 + 50 * hash(i, 8));
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); [['kind', kind], ['seed', seed], ['size', size]].forEach(([k, v]) => geo.setAttribute(k, new THREE.BufferAttribute(v, 1)));
  const m = starMaterial(), stars = new THREE.Points(geo, m), tilt = new THREE.Group(); stars.frustumCulled = false; tilt.rotation.set(0.62, 0, 0.2); tilt.add(stars); g.add(tilt);
  const tags = last ? [] : [{ text: 'autopsied', cls: 'silver', at: V(0, 0), show: hold }, { text: 'not autopsied', cls: 'dim', at: V(0, 0), show: hold }, { text: 'aortic dissection recorded', cls: 'copper', at: V(0, 0), show: hold }];
  const pick = last ? [] : [lit - 7, n - 5, 0].map((i, j) => { let best = i, d = 1e9; const want = [V(-1.9, 0, 2.2), V(2.7, 0, 0.6), V(0.4, 0, -2.6)][j]; for (let k = 0; k < n; k++) if (kind[k] === [1, 0, 2][j]) { const e = Math.hypot(at[k * 3] - want.x, at[k * 3 + 2] - want.z); if (e < d) { d = e; best = k; } } return best; });
  return { group: g, tags, per: PER, z: 9.2, floor: 0, portal: V(0, 0, 0), update(u, px) {
    m.uniforms.u.value = u; m.uniforms.scale.value = px; stars.rotation.y = Math.sin(u * TAU) * 0.07 + (last ? 0.8 : 0); tilt.updateMatrixWorld(true);
    pick.forEach((k, j) => { tags[j].at.set(at[k * 3], at[k * 3 + 1], at[k * 3 + 2]).applyMatrix4(stars.matrix).applyMatrix4(tilt.matrix); tags[j].at.y += 0.3; });
  } };
}
export const stars = ({ evidence }) => sky(evidence.us);
export const after = ({ evidence }) => sky(evidence.us, true);

// ------------------------------------------------ a corridor with one doorway per year
export function years({ evidence }) {
  const g = new THREE.Group(), Y = evidence.us.yearly, n = Y.length, top = Math.max(...Y.map(y => y[1])), share = Y.map(y => y[2] / y[1]), high = Math.max(...share);
  const frames = Y.map(([year, deaths], i) => {
    const f = new THREE.Group(), w = 2.5 * deaths / top + 0.55, h = 2.1, t = 0.05, m = silver({ roughness: 0.3 });
    f.add(mesh(new THREE.BoxGeometry(t, h * 2, 0.12), m, V(-w, 0)), mesh(new THREE.BoxGeometry(t, h * 2, 0.12), m, V(w, 0)), mesh(new THREE.BoxGeometry(w * 2 + t, t, 0.12), m, V(0, h)));
    const len = h * 1.9 * share[i] / high, light = lamp(0xe2a27f, 1.3); [-1, 1].forEach(s => { const b = mesh(new THREE.BoxGeometry(0.035, len, 0.035), light, V(s * (w - 0.1), -h + len / 2 + 0.05), false); f.add(b); });
    f.position.set(0, 0, 2.6 - i * (n > 1 ? 30 / n : 0)); g.add(f); return { f, light, w };
  }); g.rotation.y = 0.17;
  const a = Y[0], b = Y[n - 1], tags = [{ text: `${a[0]}`, cls: 'silver big', at: V(-frames[0].w + 0.45, 2.42, 2.6), show: hold }, { text: `${b[0]}`, cls: 'silver', at: V(0, 0.4, 3.2 - 30), show: hold }, { text: `${Math.round(100 * share[0])}% autopsied`, cls: 'copper', at: V(frames[0].w - 0.7, 2.4, 2.6), show: hold }];
  return { group: g, tags, z: 9.4, floor: 1, portal: V(-2.0, 0, -11.5), update(u) { frames.forEach(({ light }, i) => { light.emissiveIntensity = 0.75 + 1.1 * Math.pow(0.5 + 0.5 * Math.cos((u - i / n) * TAU), 6); }); } };
}

// ------------------------------------------------ the body, drawn as light
const holo = (colour, base, rim, flow) => new THREE.ShaderMaterial({
  vertexShader: 'varying vec3 n; varying vec3 e; varying vec3 w; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = -mv.xyz; w = position; gl_Position = projectionMatrix * mv; }',
  fragmentShader: 'uniform vec3 colour; uniform float base, rim, flow, u, fade; varying vec3 n; varying vec3 e; varying vec3 w; void main(){ float f = pow(1.0 - abs(dot(normalize(n), normalize(e))), 2.4); float band = pow(sin((w.y * 6.0 + u * 3.0) * 6.28318) * 0.5 + 0.5, 8.0); gl_FragColor = vec4(colour * (base + rim * f + flow * band) * fade, 1.0); }',
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { colour: { value: new THREE.Color(colour) }, base: { value: base }, rim: { value: rim }, flow: { value: flow }, u: { value: 0 }, fade: { value: 1 } },
});
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const [skin, vessels] = await Promise.all(['skin', 'vessels'].map(n => loader.loadAsync(`models/${n}.glb`).then(m => (m.scene.updateMatrixWorld(true), m.scene))));
export function body() {
  const g = new THREE.Group(), look = [holo(0x9db4e6, 0.014, 0.5, 0), holo(0xd98a66, 0.16, 0.6, 0.7)], box = new THREE.Box3().setFromObject(skin), size = box.getSize(V(0, 0)), k = 8.6 / size.y, inner = new THREE.Group();
  [skin, vessels].forEach((m, i) => { m.traverse(o => { if (o.isMesh) o.material = look[i]; }); inner.add(m); }); inner.scale.setScalar(k); box.getCenter(inner.position).multiplyScalar(-k); inner.position.y -= 1.7; g.add(inner);
  const halo = [ring(1.02, 0.008, copper()), ring(1.12, 0.004)]; halo.forEach(h => { h.position.set(0.06, 0.62, 0.5); g.add(h); });
  const ticks = many(60, new THREE.BoxGeometry(0.008, 1, 0.008), silver()); g.add(ticks); const p = V(0, 0);
  return { group: g, tags: [{ text: 'the chest', cls: 'copper', at: V(1.55, 1.2, 0.5), show: hold }], z: 9.6, floor: 0, portal: V(0.06, 0.62, 0.2), update(u) {
    look.forEach(m => { m.uniforms.u.value = u; }); inner.rotation.y = 0; g.rotation.y = Math.sin(u * TAU) * 0.16;
    for (let i = 0; i < 60; i++) { const a = i / 60 * TAU + u * TAU / 60, h = i % 5 ? 0.05 : 0.12; ticks.put(i, p.set(0.06 + Math.cos(a) * (1.16 + h / 2), 0.62 + Math.sin(a) * (1.16 + h / 2), 0.5), V(1, h, 1), SILVER, { x: 0, y: 0, z: a - Math.PI / 2 }); } ticks.done();
  } };
}

// ------------------------------------------------ the aorta in glass
export function aorta() {
  const g = new THREE.Group(), path = new THREE.CatmullRomCurve3([V(-0.55, -2.5, 0.35), V(-1.0, -1.5, 0.45), V(-1.12, -0.2, 0.4), V(-0.72, 1.15, 0.2), V(0.25, 1.75, -0.1), V(1.12, 1.15, -0.4), V(1.32, -0.2, -0.5), V(1.25, -1.8, -0.5), V(1.2, -3.6, -0.45)]);
  const tube = (r, m, a = 0, b = 1, c = path) => { const sub = new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => c.getPointAt(mix(a, b, i / 59)))); return mesh(new THREE.TubeGeometry(sub, 200, r, 56, false), m); };
  g.add(tube(0.56, glass({ thickness: 0.9, dispersion: 2.5, side: THREE.DoubleSide, envMapIntensity: 1.25, iridescence: 0.5 })));
  [[0.44, 1.0], [0.52, 1.06], [0.6, 1.0]].forEach(([t], i) => { const q = path.getPointAt(t), up = new THREE.CatmullRomCurve3([q.clone().add(V(0, 0.38)), q.clone().add(V(-0.1 + i * 0.12, 1.2)), q.clone().add(V(-0.38 + i * 0.4, 2.3, -0.1))]); g.add(mesh(new THREE.TubeGeometry(up, 60, 0.17, 36), glass({ thickness: 0.4 }))); });
  // The channel that a dissection opens inside the wall winds along the vessel.
  const N = 260, frames = path.computeFrenetFrames(N, false), around = (t, a, r) => { const i = Math.min(N, Math.round(t * N)); return path.getPointAt(t).addScaledVector(frames.normals[i], Math.cos(a) * r).addScaledVector(frames.binormals[i], Math.sin(a) * r); };
  const lane = new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => around(0.2 + 0.72 * i / 89, 0.4 + 5.4 * i / 89, 0.5))), channel = mesh(new THREE.TubeGeometry(lane, 400, 0.1, 24), lamp(0xcf7a54, 0.75)); g.add(channel);
  const flow = many(200, new THREE.SphereGeometry(0.036, 14, 10), bead({ color: 0x93a6cf, emissive: 0x6d86bb, emissiveIntensity: 0.35 }), false); g.add(flow); const full = channel.geometry.index.count, start = lane.getPointAt(0);
  const mark = ring(0.2, 0.014, copper()); mark.position.copy(start).add(V(0, 0, 0.12)); g.add(mark);
  return { group: g, tags: [{ text: 'the inner layer tears here', cls: 'copper', at: V(-0.6, -2.95, 0.8), show: hold }], z: 9.2, floor: 0.0, portal: start.clone(), update(u) {
    for (let i = 0; i < 200; i++) { const t = (hash(i) + u * (1 + i % 2)) % 1, a = hash(i, 2) * TAU, r = 0.36 * Math.sqrt(hash(i, 3)); flow.put(i, around(t, a, r), 0.6 + 0.7 * hash(i, 4)); } flow.done();
    channel.geometry.setDrawRange(0, Math.floor(full / 6 * ease(u, 0.06, 0.6)) * 6); channel.material.emissiveIntensity = 0.8 * (1 - ease(u, 0.93, 1)) + 0.1; mark.scale.setScalar(1 + 0.12 * Math.sin(u * TAU * 3)); g.rotation.y = Math.sin(u * TAU) * 0.13;
  } };
}

// ------------------------------------------------ the wall, seen from inside, as its first layer gives way
export function tear() {
  const g = new THREE.Group(), W = 5.2, H = 6.6, NX = 60, NY = 120, layers = [];
  const curve = x => 0.075 * x * x, slit = (y, open) => open * 0.78 * Math.exp(-Math.pow(Math.abs(y) / 1.45, 3));
  const sheet = (depth, material, give, lift) => [-1, 1].forEach(s => { const geo = new THREE.PlaneGeometry(1, H, NX, NY), m = mesh(geo, material, V(0, 0)); if (s < 0) geo.index.array.forEach((_, i, a) => { if (i % 3 === 0) [a[i + 1], a[i + 2]] = [a[i + 2], a[i + 1]]; }); m.material.side = THREE.DoubleSide; g.add(m); layers.push({ geo, s, depth, give, lift, base: geo.attributes.position.array.slice() }); });
  sheet(0, phys({ color: 0x34456f, roughness: 0.4, metalness: 0.45, sheen: 0.5, sheenColor: 0x8fa6dc, sheenRoughness: 0.4, iridescence: 0.6, envMapIntensity: 0.7 }), 1, 0.5);
  for (let i = 1; i <= 5; i++) sheet(-0.2 - i * 0.17, phys({ color: i % 2 ? 0xc07a5a : 0xe0b49c, metalness: 0.7, roughness: 0.36, clearcoat: 0.4 }), 0.94 - i * 0.115, 0);
  sheet(-1.5, phys({ color: 0x18223e, roughness: 0.6, metalness: 0.2 }), 0, 0);
  const ember = mesh(new THREE.SphereGeometry(0.5, 40, 30), new THREE.MeshBasicMaterial({ color: 0xffb48c }), V(0, 0, -1.42), false); ember.scale.set(0.5, 1.8, 0.1); g.add(ember); const light = new THREE.PointLight(0xffa074, 14, 6); light.position.set(0, 0, -0.75); g.add(light);
  const N = 240, flow = many(N, new THREE.SphereGeometry(0.04, 14, 10), bead({ emissive: 0xaabfe6, emissiveIntensity: 0.55 }), false); g.add(flow); const p = V(0, 0);
  const tags = [{ text: 'intima', cls: 'silver big', at: V(-1.95, 2.0, 0.4), show: hold }, { text: 'media', cls: 'copper big', at: V(1.75, -1.5, 0.3), show: hold }];
  return { group: g, tags, z: 7.6, floor: 0, portal: V(0, 0, -1.3), update(u) {
    const open = 0.32 + 0.68 * ease(u, 0.05, 0.5) * (1 - ease(u, 0.88, 1));
    layers.forEach(({ geo, s, depth, give, lift, base }) => { const a = geo.attributes.position.array; for (let i = 0; i < base.length; i += 3) { const t = base[i] + 0.5, y = base[i + 1], w = slit(y, open) * give, x = w + t * (W - w) * 0.9, near = Math.exp(-t * 7) * slit(y, open) * lift; a[i] = s * x; a[i + 1] = y; a[i + 2] = depth + curve(x) + near * (1 + 0.12 * Math.sin(u * TAU * 2 + y * 2)); } geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); });
    for (let i = 0; i < N; i++) { const t = (hash(i) + u * 2) % 1, inward = hash(i, 9) < 0.42, x = (hash(i, 1) - 0.5) * 3.6, y = mix(-3.4, 3.4, t) + (hash(i, 6) - 0.5) * 0.4, pull = inward ? ease(t, 0.18, 0.5) : 0; p.set(mix(x, slit(0, open) * 0.7 * (hash(i, 3) - 0.5), pull), mix(y, (hash(i, 4) - 0.5) * 1.6, pull), mix(0.9 + hash(i, 5) * 0.9, -1.25, ease(t, 0.35, 0.72) * (inward ? 1 : 0))); flow.put(i, p, (0.6 + 0.6 * hash(i, 7)) * ease(t, 0, 0.1) * (1 - ease(t, 0.72, 0.92) * (inward ? 1 : 0)) * (1 - ease(t, 0.94, 1))); } flow.done();
    light.intensity = 10 + 5 * open; ember.scale.x = 0.25 + 0.35 * open;
  } };
}

// ------------------------------------------------ a thousand deaths beside a thousand deaths
export function thousand({ evidence }) {
  const g = new THREE.Group(), [p1, p0] = evidence.us.per_1000, X = 1.75, TOP = 2.25, cols = [[p1, -X, COPPER], [p0, X, SILVER]];
  const dots = many(2000, new THREE.SphereGeometry(0.026, 10, 8), phys({ color: 0xffffff, roughness: 0.4, metalness: 0.4 }), false), high = Math.round(p1) + Math.round(p0), up = many(high, new THREE.SphereGeometry(0.098, 36, 26), bead()); g.add(dots, up);
  cols.forEach(([, x], i) => { g.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, TOP - FLOOR - 0.35, 96, 1, true), glass({ thickness: 0.25, side: THREE.DoubleSide, ior: 1.32 }), V(x, (TOP + FLOOR) / 2 - 0.1), false), flat(0.62, 0.02, V(x, TOP - 0.28), i ? silver() : copper()), flat(0.62, 0.025, V(x, FLOOR + 0.08), i ? silver() : copper()), flat(1.62, 0.012, V(x, FLOOR + 0.03), i ? silver() : copper())); });
  const big = cols.map(([v, x], i) => { const m = numeral(v < 10 ? v.toFixed(1) : String(Math.round(v)), 0.98, i ? silver() : copper()); m.position.set(x, TOP + 0.02, 0); g.add(m); return m; }), p = V(0, 0);
  for (let i = 0; i < 2000; i++) { const c = i < 1000 ? 0 : 1, k = i % 1000, r = 0.66 + 0.92 * Math.sqrt(k / 1000), a = k * 2.39996; dots.put(i, p.set(cols[c][1] + Math.cos(a) * r, FLOOR + 0.05, Math.sin(a) * r), 1, NIGHT.clone().lerp(SLATE, 0.6 + 0.4 * hash(i))); } dots.done();
  const tags = [{ text: 'per 1,000 autopsied', cls: 'copper', at: V(-X, FLOOR - 0.12, 1.75), show: hold }, { text: 'per 1,000 not autopsied', cls: 'silver', at: V(X, FLOOR - 0.12, 1.75), show: hold }];
  return { group: g, tags, z: 10.6, floor: 1, portal: V(0, 0.2, -0.4), update(u) {
    let j = 0; cols.forEach(([v, x, c], k) => { const n = Math.round(v), per = 5; for (let i = 0; i < n; i++, j++) { const lay = Math.floor(i / per), a = (i % per) / per * TAU + lay * 0.63 + u * TAU / 5, r = 0.32, y = FLOOR + 0.2 + lay * 0.4, come = ease(u, 0.03 + i / Math.max(n, 40) * 0.36, 0.13 + i / Math.max(n, 40) * 0.36) * (1 - ease(u, 0.94, 1)); up.put(j, p.set(x + Math.cos(a) * mix(1.2, r, come), mix(FLOOR + 0.05, y, come), Math.sin(a) * mix(1.2, r, come)), mix(0.3, 1, come), c); } }); up.done();
    big.forEach((m, i) => { m.rotation.y = Math.sin(u * TAU + i) * 0.22; });
  } };
}

// ------------------------------------------------ what else rises, and what does not
export function controls({ evidence }) {
  const g = new THREE.Group(), rows = [['AD', 'aortic dissection'], ['MYO', 'myocarditis'], ['AAA', 'ruptured abdominal aneurysm'], ['PE', 'pulmonary embolism'], ['ICH', 'brain haemorrhage'], ['LUNGCA', 'lung cancer']], x = r => Math.log(r) / Math.log(20) * 2.9 - 0.55, y = i => 1.75 - i * 0.68, data = rows.map(([k]) => [evidence.us.ratios[k], evidence.brazil.ratios[k]]);
  const pane = mesh(new THREE.BoxGeometry(0.06, 4.6, 1.7), glass({ thickness: 0.3, dispersion: 8 }), V(x(1), 0.05, 0), false); g.add(pane, mesh(new THREE.BoxGeometry(0.09, 0.05, 1.74), silver(), V(x(1), 2.36)), mesh(new THREE.BoxGeometry(0.09, 0.05, 1.74), silver(), V(x(1), -2.26)));
  const bars = data.map((pair, i) => pair.map((r, k) => { const z = k ? -0.34 : 0.34, m = k ? silver() : copper(), b = mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 36), m); b.rotation.z = Math.PI / 2; b.position.set(0, y(i), z); const end = mesh(new THREE.SphereGeometry(0.15, 40, 30), bead({ color: k ? SILVER : COPPER }), V(0, y(i), z)), span = mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 20), silver({ color: 0xffffff })); span.rotation.z = Math.PI / 2; span.position.set(0, y(i), z); g.add(b, end, span); return { b, end, span, r }; }));
  const tags = rows.map(([, name], i) => ({ text: name, cls: i > 3 ? 'dim' : i ? 'silver' : 'copper', at: V(i > 3 ? x(1) + 1.05 : Math.max(x(data[i][0].rr), x(data[i][1].rr)) + 0.1, y(i) + 0.33, 0.4), show: hold })); tags.push({ text: 'no difference', cls: 'small', at: V(x(1), -2.62, 0.8), show: hold });
  return { group: g, tags, z: 9.6, floor: 1, portal: V(x(1), 0.05, -0.2), update(u) {
    bars.forEach((pair, i) => pair.forEach(({ b, end, span, r }) => { const grow = ease(u, 0.04 + i * 0.05, 0.3 + i * 0.05) * (1 - ease(u, 0.94, 1)), to = x(1) + (x(r.rr) - x(1)) * grow, w = to - x(1); b.scale.y = Math.max(Math.abs(w), 0.001); b.position.x = x(1) + w / 2; end.position.x = to; const lo = x(r.low), hi = x(r.high); span.scale.y = Math.max(hi - lo, 0.001) * grow + 0.001; span.position.x = to + ((lo + hi) / 2 - x(r.rr)) * grow; })); g.rotation.y = -0.22 + Math.sin(u * TAU) * 0.1;
  } };
}

// ------------------------------------------------ the part below the surface
export function ceiling({ evidence }) {
  const g = new THREE.Group(), us = evidence.us, step = [1, 2, 5, 10, 20, 25, 50, 100, 200].find(s => us.ceiling / s < 420), seen = Math.round(us.recorded / step), max = Math.round(us.ceiling / step), found = us.ratios.AD.without[0];
  const top = many(seen, new THREE.SphereGeometry(0.088, 28, 20), bead({ color: 0xffffff })), low = many(max, new THREE.SphereGeometry(0.088, 24, 18), phys({ color: 0xffffff, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.6, clearcoat: 1, iridescence: 0.6 }), false); g.add(top, low);
  const water = mesh(new THREE.CylinderGeometry(2.75, 2.75, 0.07, 128), glass({ thickness: 0.22, ior: 1.33, roughness: 0.02 }), V(0, 0.55), false); g.add(water, flat(2.76, 0.025, V(0, 0.55)), flat(2.76, 0.008, V(0, 0.68), copper()));
  const pack = (i, n, s) => { const k = (i + 0.5) / n, r = Math.cbrt(k) * 0.118 * Math.cbrt(n) * 1.12, c = hash(i, 3), a = i * 2.39996, h = Math.sqrt(1 - c * c); return V(Math.cos(a) * h * r * 1.25, s * c * r * 1.15, Math.sin(a) * h * r * 1.25); };
  const A = Array.from({ length: seen }, (_, i) => pack(i, seen, 1)), B = Array.from({ length: max }, (_, i) => pack(i, max, -1)), p = V(0, 0), ghost = new THREE.Color(0x7f96c6);
  const tags = [{ text: 'on the certificates', cls: 'copper big', at: V(0, 0), show: hold }, { text: 'possibly missing', cls: 'silver big', at: V(0, 0), show: hold }];
  const scene = { group: g, tags, z: 7.9, floor: 0.5, step, selection: null, now: 1, portal: V(0, 0.5, 0), update(u) {
    const k = scene.selection ?? mix(1, us.tipping, 0.5 - 0.5 * Math.cos(u * TAU)), left = Math.max(0, (us.ceiling + found) / k - found) / step; scene.now = k;
    A.forEach((q, i) => { p.copy(q); p.y += 0.72; top.put(i, p, 1, COPPER); }); top.done();
    B.forEach((q, i) => { p.copy(q); p.y += 0.4 + Math.sin(u * TAU + i) * 0.012; low.put(i, p, clamp(left - i + 0.5), ghost); }); low.done();
    const r = 0.118 * Math.cbrt(Math.max(seen, 1)) * 1.3, b = 0.118 * Math.cbrt(Math.max(left, 1)) * 1.3; tags[0].at.set(0, 0.9 + r + 0.2, 0); tags[1].at.set(0, 0.25 - b - 0.3, 0); tags[1].text = `possibly missing, ${k.toFixed(1)}× enriched`; g.rotation.y = u * TAU / 6;
  } };
  return scene;
}

// ------------------------------------------------ 27 states at their real places
export function states({ evidence }) {
  const g = new THREE.Group(), map = new THREE.Group(), S = evidence.states, n = S.length, hi = Math.max(...S.map(s => s.dissection)), shares = S.map(s => s.autopsy), a1 = Math.max(...shares); map.rotation.x = 0.42; map.position.y = -0.55; g.add(map);
  const at = s => V((s.lon + 53) * 0.137, 0, -(s.lat + 14) * 0.137), dots = many(n, new THREE.CylinderGeometry(1, 1, 0.05, 48), phys({ color: 0xffffff, metalness: 0.7, roughness: 0.3 })), shafts = S.map(s => { const m = mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 32), glass({ thickness: 0.2, ior: 1.3 }), at(s)); map.add(m); return m; }), core = many(n, new THREE.CylinderGeometry(0.045, 0.045, 1, 20), lamp(0xffffff, 0.0)), heads = many(n, new THREE.SphereGeometry(0.115, 32, 24), bead()); map.add(dots, core, heads); [2.1, 3.0, 3.06].forEach((r, i) => map.add(flat(r, i === 1 ? 0.014 : 0.006, V(0, -0.03), i === 1 ? copper() : silver()))); const base = mesh(new THREE.CylinderGeometry(3, 3, 0.05, 128), phys({ color: 0x141d38, roughness: 0.22, metalness: 0.5, clearcoat: 1 }), V(0, -0.06)); map.add(base);
  const p = V(0, 0), dim = new THREE.Color(0x3f5078), col = new THREE.Color(), best = S.reduce((a, b) => b.deaths > 2000 && b.autopsy > a.autopsy ? b : a, { autopsy: 0 }), few = S.filter(s => s.deaths > 2000).reduce((a, b) => b.autopsy < a.autopsy ? b : a);
  const names = [best, few], tags = names.map(s => ({ s, text: `${s.name}, ${Math.round(100 * s.autopsy)}% autopsied`, cls: s === few ? 'dim' : 'copper', at: V(0, 0), show: hold }));
  const scene = { group: g, tags, pick: heads, chosen: -1, z: 9.4, floor: 1, portal: V(0.2, 0, 0), update(u) {
    map.rotation.y = Math.sin(u * TAU) * 0.2; map.updateMatrix(); map.updateMatrixWorld(true);
    S.forEach((s, i) => { const q = at(s), h = 0.12 + 2.3 * s.dissection / hi * ease(u, hash(i) * 0.2, 0.3 + hash(i) * 0.2) * (1 - ease(u, 0.94, 1)), k = Math.pow(s.autopsy / a1, 0.8), pop = i === scene.chosen ? 1.5 : 1; col.copy(dim).lerp(COPPER, k); dots.put(i, p.set(q.x, 0, q.z), V(0.1 + 0.05 * Math.sqrt(s.deaths / 5000), 1, 0.1 + 0.05 * Math.sqrt(s.deaths / 5000)), col); shafts[i].scale.y = h; shafts[i].position.y = h / 2; core.put(i, p.set(q.x, h / 2, q.z), V(1, h, 1), col); heads.put(i, p.set(q.x, h, q.z), (0.75 + 0.5 * k) * pop, col); const t = tags.find(t => t.s === s); if (t) t.at.set(q.x + (s === few ? -0.9 : -0.3), h + (s === few ? 0.2 : 0.42), q.z).applyMatrix4(map.matrix); });
    [dots, core, heads].forEach(m => m.done());
  } };
  return scene;
}

// ------------------------------------------------ the year in which autopsies stopped
export function shock({ evidence }) {
  const g = new THREE.Group(), M = evidence.shock.months, n = M.length, X = i => (i / (n - 1) - 0.5) * 5.9, H = 1.95, rows = [[2, 0.95, silver, SILVER, 'autopsies'], [3, 0, copper, COPPER, 'aortic dissection'], [4, -0.95, () => silver({ color: 0x5d72a3 }), SLATE, 'brain haemorrhage']], p = V(0, 0);
  const bars = rows.map(([, , , c]) => { const b = many(n, new THREE.BoxGeometry(0.052, 1, 0.3), phys({ color: 0xffffff, metalness: 0.85, roughness: 0.28, clearcoat: 0.5 })); b.c = c; g.add(b); return b; });
  // A pane at the level of 2017 to 2019 stands behind each row.
  rows.forEach(([, z, m]) => { const e = mesh(new THREE.BoxGeometry(6.2, 0.018, 0.018), m(), V(0, FLOOR + H, z)); g.add(e); }); g.add(mesh(new THREE.BoxGeometry(6.2, H, 0.03), glass({ thickness: 0.1, dispersion: 4 }), V(0, FLOOR + H / 2, 0.47), false)); g.rotation.x = 0.1;
  const y = [2017, 2020, 2022].map(v => M.findIndex(m => m[0] === v)), tags = [...rows.map(([, z, , , t], i) => ({ text: t, cls: ['silver', 'copper', 'dim'][i], at: V(-2.2 + i * 1.25, FLOOR + H + 0.36 + i * 0.36, z), show: hold })), ...y.map(i => ({ text: String(M[i][0]), cls: 'small', at: V(X(i), FLOOR - 0.2, 1.3), show: hold }))];
  return { group: g, tags, z: 9.2, floor: 1, portal: V(0.4, -0.8, 0), update(u) {
    rows.forEach(([k, z], r) => { for (let i = 0; i < n; i++) { const on = ease(u, 0.02 + i / n * 0.42, 0.1 + i / n * 0.42) * (1 - ease(u, 0.95, 1)), h = Math.max(M[i][k] * H * on, 0.01), wave = Math.exp(-Math.pow((i / n - (u * 1.3 - 0.1)) * 16, 2)) * 0.5; bars[r].put(i, p.set(X(i), FLOOR + h / 2, z), V(1, h, 1), new THREE.Color().copy(bars[r].c).multiplyScalar(0.85 + wave)); } bars[r].done(); }); g.rotation.y = 0.3 + Math.sin(u * TAU) * 0.14;
  } };
}
