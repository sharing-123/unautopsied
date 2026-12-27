import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as build from './scenes.js';

const evidence = await fetch('evidence.json').then(r => r.json());
const { ease } = build, $ = s => document.querySelector(s), n = x => Math.round(x).toLocaleString('en');
const { us, brazil, shock, states } = evidence, x1 = x => x.toFixed(1), million = x => (x / 1e6).toFixed(1) + ' million', pct = x => Math.round(100 * x) + '%';
const AD = us.ratios.AD, BR = brazil.ratios.AD, first = us.yearly[0], final = us.yearly.at(-1), big = states.filter(s => s.deaths > 2000), top = big.reduce((a, b) => b.autopsy > a.autopsy ? b : a), low = big.reduce((a, b) => b.autopsy < a.autopsy ? b : a), y20 = shock.ratio['2020'];
const PER = 100;

const CHAPTERS = [
  { id: 'stars', name: 'The sky', seconds: 9, html: `<h2>Most of these deaths were never looked into</h2><p>Each star is ${PER} adults who died of a cardiovascular cause in an American emergency department or on the way there. The bright ones had an autopsy. <strong>${pct(us.autopsied / (us.autopsied + us.not_autopsied))}</strong> did.</p>` },
  { id: 'years', name: 'The years', seconds: 8, html: `<h2>${us.years[2]} years of certificates, one doorway each</h2><p>We read every American death record from ${us.years[0]} to ${us.years[1]}, apart from the year used to write the rules. The light along each frame is the share with an autopsy, ${pct(first[2] / first[1])} in ${first[0]} and ${pct(final[2] / final[1])} in ${final[0]}.</p>` },
  { id: 'body', name: 'The body', seconds: 8, html: `<h2>From outside, sudden deaths look alike</h2><p>When nobody examines the body, someone still has to write down a cause. In the first minutes a heart attack, a clot in the lung and a torn aorta can leave the same few facts behind.</p>` },
  { id: 'aorta', name: 'The aorta', seconds: 9, html: `<h2>One of them hides inside a wall</h2><p>In aortic dissection the inner layer of the great artery tears. Blood enters the wall and splits it along its length.</p>` },
  { id: 'tear', name: 'The tear', seconds: 9, html: `<h2>You can find it by opening the vessel</h2><p>The tear can be a centimetre or two long. A scan would have shown it in life. After death without a scan, an autopsy is the usual way to see it.</p>` },
  { id: 'thousand', name: 'The comparison', seconds: 9, html: `<h2>Recorded <strong>${x1(AD.rr)}</strong> times as often after an autopsy</h2><p>Among 1,000 cardiovascular deaths of the same age, sex and year, ${x1(us.per_1000[0])} were attributed to dissection with an autopsy and ${x1(us.per_1000[1])} without one. The 95% interval of the ratio runs from ${x1(AD.low)} to ${x1(AD.high)}. In Brazil the ratio was ${x1(BR.rr)}.</p>` },
  { id: 'controls', name: 'The controls', seconds: 9, html: `<h2>Autopsy does not raise everything</h2><p>Causes that only an examination can confirm move to the right. Brain haemorrhage and lung cancer, which are usually known before death, do not. Copper is the United States and silver is Brazil.</p>` },
  { id: 'ceiling', name: 'The ceiling', seconds: 10, html: `<h2>How many could be missing?</h2><p>At most <strong>${n(us.ceiling)}</strong> in the American records, if autopsied deaths were typical. They are not. Coroners choose whom to examine, and the more they favour likely dissections, the smaller the gap becomes.</p><form><label>Suppose dissection really is <output>1.0</output> times as common among the autopsied. Then about <output>${n(us.ceiling)}</output> went unrecorded.<input type="range" min="1" max="${Math.ceil(us.tipping * 1.1)}" step="0.1" value="1"></label></form>` },
  { id: 'states', name: 'Brazil', seconds: 9, html: `<h2>Where more bodies are examined, more dissections appear</h2><p>Each column is a Brazilian state, and its height is dissection per 1,000 cardiovascular deaths. ${top.name} examined ${pct(top.autopsy)} of them and ${low.name} ${pct(low.autopsy)}.</p>` },
  { id: 'shock', name: 'The year 2020', seconds: 9, html: `<h2>Then the autopsies stopped</h2><p>In 2020 Brazil performed ${pct(y20.aut.rr)} of its usual number, and recorded ${pct(y20.AD.rr)} of its usual dissections. Brain haemorrhage held at ${pct(y20.ICH.rr)}. We noticed this after opening the data, so it was not part of the registered plan.</p>` },
  { id: 'after', name: 'The sky again', seconds: 9, html: `<h2>The dim stars are not empty</h2><p>These records cannot say who was missed. They show that what a country knows about sudden death depends on how often it looks.</p>` },
];
const capture = location.search.includes('capture'), small = () => innerWidth <= 820;

let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas: $('#gl'), antialias: false, preserveDrawingBuffer: capture, powerPreference: 'high-performance' }); } catch { document.body.className = 'plain'; $('#panel').innerHTML = CHAPTERS.map(c => `<section>${c.html.replace(/<form>.*<\/form>/, '')}</section>`).join(''); throw new Error('WebGL is unavailable, so the page shows its text only'); }
await Promise.all(['400 40px Marcellus', '400 20px Figtree', '500 20px Figtree'].map(f => document.fonts.load(f)));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(31, 1, 0.1, 300);
const night = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
  vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 p; float r(vec2 q){ return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){ float h = p.y + 0.02; vec3 c = vec3(0.0028, 0.0045, 0.0105) + vec3(0.016, 0.026, 0.058) * exp(-h * h * 14.0) + vec3(0.030, 0.014, 0.008) * exp(-pow(h + 0.05, 2.0) * 120.0) * exp(-p.x * p.x * 6.0); gl_FragColor = vec4(c + (r(gl_FragCoord.xy) - 0.5) * 0.003, 1.0); }` })); scene.add(night);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.03).texture; scene.environmentIntensity = 0.5;
const key = new THREE.SpotLight(0xfff0e2, 620, 40, 0.6, 0.85), rim = new THREE.SpotLight(0x88a8f0, 480, 40, 0.9, 1), fill = new THREE.PointLight(0xe8a88a, 26, 30);
key.position.set(5, 9.5, 7); rim.position.set(-7.5, 4.5, -7); fill.position.set(-5.5, 1.5, 6.5); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 10; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.camera.near = 3; key.shadow.camera.far = 24; scene.add(key, rim, fill);

// A polished floor for the scenes that stand on one. A second sheet carries the soft shadows.
const floor = new THREE.Group(), mirror = new Reflector(new THREE.PlaneGeometry(120, 80), { textureWidth: 1280, textureHeight: 640, clipBias: 0.002, multisample: 4 });
mirror.material.uniforms.on = { value: 1 };
mirror.material.fragmentShader = `uniform sampler2D tDiffuse; uniform float on; varying vec4 q; varying vec2 at;
  void main(){ vec2 p = q.xy / q.w; vec3 c = vec3(0.0); float w = 0.0; for (int i = -3; i <= 3; i++) for (int j = -1; j <= 1; j++) { float k = exp(-float(i * i) * 0.16); c += min(texture2D(tDiffuse, p + vec2(float(j) * 0.0014, float(i) * 0.0030)).rgb, vec3(2.0)) * k; w += k; } gl_FragColor = vec4(c / w * 0.42 + vec3(0.0020, 0.0032, 0.0075), on * (1.0 - smoothstep(3.5, 15.0, length(at)))); }`;
mirror.material.vertexShader = 'uniform mat4 textureMatrix; varying vec4 q; varying vec2 at; void main(){ q = textureMatrix * vec4(position, 1.0); at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
mirror.material.transparent = true; mirror.rotation.x = -Math.PI / 2; mirror.position.y = -0.01;
// Reflector assumes a centred picture. Ours is shifted beside the text, and a mirror image has to shift the other way.
const reflect = mirror.onBeforeRender; mirror.onBeforeRender = (r, s, c) => { const e = c.projectionMatrix.elements; e[8] *= -1; reflect(r, s, c); e[8] *= -1; };
const shade = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), new THREE.ShadowMaterial({ opacity: 0.5 })); shade.rotation.x = -Math.PI / 2; shade.receiveShadow = true; floor.add(mirror, shade); scene.add(floor);

// Two neighbouring scenes are drawn apart and joined by a lens that blurs what is out of focus.
const plate = () => { const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); t.depthTexture = new THREE.DepthTexture(4, 4); return t; }, A = plate(), B = plate();
const lens = new ShaderPass(new THREE.ShaderMaterial({
  uniforms: { tDiffuse: { value: null }, a: { value: A.texture }, b: { value: B.texture }, da: { value: A.depthTexture }, db: { value: B.depthTexture }, mixed: { value: 0 }, ka: { value: 0 }, kb: { value: 0 }, focus: { value: 10 }, near: { value: 0.1 }, far: { value: 300 }, px: { value: new THREE.Vector2() }, reach: { value: 10 } },
  vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `varying vec2 v; uniform sampler2D a, b, da, db; uniform float mixed, ka, kb, focus, near, far, reach; uniform vec2 px;
    float depth(sampler2D d, vec2 p){ float z = texture2D(d, p).x * 2.0 - 1.0; return 2.0 * near * far / (far + near - z * (far - near)); }
    float coc(float z, float k){ return clamp(abs(z - focus) / z * 2.3 - 0.36, 0.0, 1.0) * k * reach; }
    vec3 look(sampler2D t, sampler2D d, float k){ vec3 c = texture2D(t, v).rgb; if (k <= 0.0) return c; float z = depth(d, v), own = coc(z, k), w = 1.0; c = min(c, vec3(6.0));
      for (int i = 1; i < 48; i++) { float r = sqrt(float(i) / 48.0) * reach, g = float(i) * 2.39996; vec2 p = v + vec2(cos(g), sin(g)) * r * px; float y = depth(d, p), s = coc(y, k); if (y > z) s = min(s, own * 1.5); float m = smoothstep(r - 1.0, r + 1.0, s); c += mix(c / w, min(texture2D(t, p).rgb, vec3(6.0)), m); w += 1.0; } return c / w; }
    void main(){ vec3 c = mixed >= 1.0 ? look(b, db, kb) : mixed <= 0.0 ? look(a, da, ka) : mix(look(a, da, ka), look(b, db, kb), mixed); vec2 q = v - 0.5; gl_FragColor = vec4(c * (1.0 - dot(q, q) * 0.55), 1.0); }`,
}));
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })); composer.addPass(lens); composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.6, 0.9)); composer.addPass(new OutputPass());
function size() { const r = Math.min(devicePixelRatio, small() ? 1.5 : 2), w = innerWidth, h = innerHeight; renderer.setPixelRatio(r); composer.setPixelRatio(r); renderer.setSize(w, h, false); composer.setSize(w, h); [A, B].forEach(t => t.setSize(w * r, h * r)); lens.uniforms.px.value.set(1 / (w * r), 1 / (h * r)); lens.uniforms.reach.value = h * r / 62; }
addEventListener('resize', size); size();

const stands = CHAPTERS.map(c => { const s = build[c.id]({ evidence }); s.group.visible = false; scene.add(s.group); return s; });
const box = $('#tags'), v = new THREE.Vector3(), c = new THREE.Vector3(), pointer = { x: 0, y: 0 }, BLUR = { years: 1, aorta: 0.5, tear: 0.7, thousand: 0.9, controls: 0.7, ceiling: 0.6, states: 0.9, shock: 0.9 };
stands.forEach(s => { s.nodes = s.tags.map(t => { const d = document.createElement('div'); d.textContent = t.text; d.className = 't ' + (t.cls || ''); d.style.opacity = 0; return box.appendChild(d); }); });
const Q = 1 / 7, side = i => i % 2 ? -0.2 : 0.2;

// `s` is the depth of the zoom. Whole numbers face a scene, and between two of them the next one grows out of a point in the last.
function draw(s, us, label = 1, shift, dolly = 1) {
  const last = stands.length - 1, i = Math.min(last, Math.floor(s)), k = Math.min(last, i + 1), f = s - i, a = stands[i], b = stands[k], w = innerWidth, h = innerHeight, S = Q ** -f, m = f > 0 ? ease(f, 0.36, 0.74) : 0;
  const far = small() ? 1.9 : Math.max(1, 1.85 / (w / h)), z = THREE.MathUtils.lerp(a.z, b.z, f) * 1.3 * far * dolly, lift = THREE.MathUtils.lerp(a.floor, b.floor, f) * 0.9; shift ??= small() ? 0 : THREE.MathUtils.lerp(side(i), side(k), ease(f, 0.1, 0.9));
  camera.aspect = w / h; camera.position.set(pointer.x * 0.9, lift + 0.15 + pointer.y * 0.5, z); camera.lookAt(0, 0.12, 0); camera.setViewOffset(w, h, -shift * w, small() ? h * 0.19 : 0, w, h); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); night.position.copy(camera.position);
  c.copy(a.portal).multiplyScalar((1 - Q ** f) / (1 - Q));
  const px = h * renderer.getPixelRatio() / 640 / (far * 0.75 + 0.25);
  const shoot = (stand, other, j, target) => {
    if (other !== stand) other.group.visible = false; stand.group.visible = true;
    if (stand === a) { stand.group.scale.setScalar(S); stand.group.position.copy(c).multiplyScalar(-S); } else { stand.group.scale.setScalar(S * Q); stand.group.position.copy(a.portal).sub(c).multiplyScalar(S); }
    stand.update(us[j], px); const g = stand.group, on = stand.floor * (1 - ease(Math.abs(j - s), 0.12, 0.6)); floor.visible = on > 0.02; floor.position.set(0, g.position.y - 2.3 * g.scale.y, 0); mirror.material.uniforms.on.value = on; shade.material.opacity = 0.5 * on;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
  };
  stands.forEach((t, j) => { if (j !== i && j !== k) t.group.visible = false; });
  if (m < 1) shoot(a, b, i, A); if (m > 0) shoot(b, a, k, B);
  const U = lens.uniforms; U.mixed.value = m; U.ka.value = BLUR[CHAPTERS[i].id] || 0; U.kb.value = BLUR[CHAPTERS[k].id] || 0; U.focus.value = z; composer.render();
  stands.forEach((stand, j) => { const near = label * (1 - ease(Math.abs(j - s), 0.04, 0.2)); stand.group.updateWorldMatrix(true, false);
    stand.tags.forEach((t, q) => { const d = stand.nodes[q], o = near * t.show(us[j]); d.style.opacity = o; if (o <= 0) return; if (d.textContent !== t.text) d.textContent = t.text; v.copy(t.at).applyMatrix4(stand.group.matrixWorld).project(camera); const half = d.offsetWidth / 2 + 14, x = Math.min(w - half - (small() ? 14 : 0), Math.max(half, (v.x + 1) / 2 * w)); d.style.transform = `translate(${x.toFixed(1)}px, ${Math.min(h - 26, Math.max(small() ? 64 : 30, (1 - v.y) / 2 * h)).toFixed(1)}px) translate(-50%, -50%)`; }); });
}
const panel = $('#panel'); let shown = '';
function write(html, cls, opacity = 1, foot = false) { if (html !== shown) { panel.innerHTML = html; shown = html; } panel.className = cls; panel.style.opacity = opacity; panel.style.visibility = opacity < 0.05 ? 'hidden' : 'visible'; $('footer').hidden = !foot; }
function travel(s, us) { const i = Math.round(s); draw(s, us); write(CHAPTERS[i].html, i % 2 ? 'right' : 'left', 1 - ease(Math.abs(s - i), 0.05, 0.28), CHAPTERS[i].id === 'body'); if (CHAPTERS[i].id === 'ceiling') { set(stands[i].now); panel.querySelector('input').value = stands[i].now; } }
// Linger at each scene, then sink into the next.
const pace = t => { const x = t * (CHAPTERS.length - 1), i = Math.min(CHAPTERS.length - 2, Math.floor(x)), f = THREE.MathUtils.clamp((x - i - 0.3) / 0.7, 0, 1); return i + f * f * (3 - 2 * f); };

window.shot = {
  chapters: CHAPTERS.map(({ id, seconds }) => ({ id, seconds })),
  clip(id, u) { travel(CHAPTERS.findIndex(c => c.id === id), CHAPTERS.map(() => u)); },
  at(s, u = 0.6) { travel(s, CHAPTERS.map(() => u)); },
  journey(t) { const x = Math.min(1, t * 1.04) * (CHAPTERS.length - 1); travel(pace(Math.min(1, t * 1.04)), CHAPTERS.map((_, i) => Math.min(0.9, Math.max(0, 0.62 + (x - i) * 0.34)))); },
  // The pointer as a visitor would move it, with a cursor that the recording can show.
  touch(u) { const i = CHAPTERS.findIndex(c => c.id === 'ceiling'), k = 1 + (us.tipping - 1) * (0.5 - 0.5 * Math.cos(u * Math.PI * 2)); stands[i].selection = k; travel(i, CHAPTERS.map(() => 0.2 + u * 0.6)); set(k); const r = panel.querySelector('input'); r.value = k; const b = r.getBoundingClientRect(), t = $('#tip'); t.hidden = false; t.style.cssText = 'padding:0;width:26px;height:26px;border-radius:50%;background:#e5a88a44;border:2px solid #f0b89b'; t.style.transform = `translate(${b.left + 8 + (b.width - 16) * (k - 1) / (r.max - 1) - 13}px, ${b.top + b.height / 2 - 13}px)`; },
  banner(u) { document.body.className = 'banner'; draw(0, CHAPTERS.map(() => u), 0, 0, 0.82 + 0.05 * Math.cos(u * Math.PI * 2)); write('<h1>Unautopsied</h1><p>What death certificates record when nobody looks inside</p>', ''); },
};
const set = k => { const o = panel.querySelectorAll('output'); if (!o[0]) return; o[0].textContent = x1(k); o[1].textContent = n(Math.max(0, (us.ceiling + AD.without[0]) / k - AD.without[0])); };
if (!capture) {
  $('#scroll').style.height = CHAPTERS.length * 180 + 'vh';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, want = { x: 0, y: 0 }, fine = matchMedia('(pointer: fine)').matches;
  if (!still && fine) addEventListener('pointermove', e => { want.x = e.clientX / innerWidth * 2 - 1; want.y = 1 - e.clientY / innerHeight * 2; });
  const reach = () => document.documentElement.scrollHeight - innerHeight; let at = 0;
  const tick = now => { const to = pace(scrollY / Math.max(1, reach())); at += (to - at) * (still ? 1 : 0.1); if (Math.abs(to - at) < 1e-4) at = to; pointer.x += (want.x - pointer.x) * 0.05; pointer.y += (want.y - pointer.y) * 0.05; travel(still ? Math.round(at) : at, CHAPTERS.map(c => still ? 0.7 : now / 1000 / c.seconds % 1)); requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  const rail = $('#rail'), stops = CHAPTERS.map((c, i) => { const b = document.createElement('button'); b.innerHTML = `<i></i><span>${c.name}</span>`; b.setAttribute('aria-label', c.name); b.onclick = () => scrollTo({ top: Math.min(1, (i + 0.1) / (CHAPTERS.length - 1)) * reach(), behavior: still ? 'auto' : 'smooth' }); return rail.appendChild(b); });
  setInterval(() => stops.forEach((b, i) => b.classList.toggle('on', i === Math.round(at))), 150);
  const ceiling = stands[CHAPTERS.findIndex(c => c.id === 'ceiling')]; panel.addEventListener('input', e => { ceiling.selection = +e.target.value; set(ceiling.selection); }); panel.addEventListener('submit', e => e.preventDefault());
  // Point at a state to read it.
  const map = stands[CHAPTERS.findIndex(c => c.id === 'states')], tip = $('#tip'), ray = new THREE.Raycaster(), spot = new THREE.Vector2(); let before = 0;
  addEventListener('pointermove', e => { if (e.timeStamp - before < 50) return; before = e.timeStamp; if (CHAPTERS[Math.round(at)].id !== 'states') { tip.hidden = true; return; }
    spot.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); let best = -1, near = 0.045; states.forEach((_, j) => { const mm = new THREE.Matrix4(); map.pick.getMatrixAt(j, mm); v.setFromMatrixPosition(mm).applyMatrix4(map.pick.matrixWorld).project(camera); const d = Math.hypot((v.x - spot.x) * innerWidth / innerHeight, v.y - spot.y); if (d < near) { near = d; best = j; } }); map.chosen = best; tip.hidden = best < 0;
    if (best >= 0) { const s = states[best]; tip.textContent = `${s.name}: ${pct(s.autopsy)} autopsied, ${x1(s.dissection)} dissections per 1,000`; tip.style.transform = `translate(${Math.min(e.clientX + 18, innerWidth - tip.offsetWidth - 12)}px, ${e.clientY + 18}px)`; } });
}
// The title stays until the first picture has been drawn.
const cover = $('#open'); if (capture) cover.remove(); else requestAnimationFrame(() => requestAnimationFrame(() => { cover.className = 'gone'; setTimeout(() => cover.remove(), 1200); }));
window.ready = true;
