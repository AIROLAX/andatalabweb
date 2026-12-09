// © 2026 Andata Lab (andatalab.com). Todos los derechos reservados. Prohibida su copia o reutilización sin autorización por escrito.
// Cinco esculturas de datos, una por acto. three.js + bloom.
// Cada escultura: { g, modes, mode, face, setMode(i), up(ctx), tap(), read(), ghost(t), actions }
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const mobile = matchMedia('(max-width:860px)').matches, touch = matchMedia('(hover:none)').matches;
const fmt = n => Math.round(n).toLocaleString('es-MX');
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
const hdr = (c, k) => new THREE.Color(c).multiplyScalar(k);
const addMat = (c, k, op = 1) => new THREE.MeshBasicMaterial({ color: hdr(c, k), toneMapped: false, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
const stats = window.__stats = { granos: 0, mezcla: 0, latas: 0, libros: 0 };

function rayD2(x, y, z, o, d) { const vx = x - o.x, vy = y - o.y, vz = z - o.z, t = vx * d.x + vy * d.y + vz * d.z, cx = vx - d.x * t, cy = vy - d.y * t, cz = vz - d.z * t; return cx * cx + cy * cy + cz * cz; }
let dotTex;
function dot() {
  if (dotTex) return dotTex;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  return (dotTex = new THREE.CanvasTexture(c));
}
const ptsMat = (c, k, size, op = 1) => new THREE.PointsMaterial({ color: hdr(c, k), size, map: dot(), transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, sizeAttenuation: true });

/* enjambre de piezas que cambian de formación (granos, latas) */
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color(), _v = new THREE.Vector3();
class Swarm {
  constructor(n, geo, mat, seed, fall, nearD2) {
    this.n = n; this.fall = fall; this.nearD2 = nearD2; this.near = -1; this.force = -1; this.first = true; this.live = false; this.L = [];
    this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false;
    this.P = new Float32Array(n * 3); this.S = new Float32Array(n * 3); this.Q = Array.from({ length: n }, () => new THREE.Quaternion());
    this.pop = new Float32Array(n); this.rate = new Float32Array(n); this.col = Array.from({ length: n }, () => new THREE.Color(1, 1, 1));
    const r = rng(seed); for (let i = 0; i < n; i++) { this.rate[i] = 2.2 + r() * 4.5; this.mesh.setColorAt(i, this.col[i]); }
  }
  layout(fn) {
    const n = this.n, L = { p: new Float32Array(n * 3), s: new Float32Array(n * 3), d: new Float32Array(n * 3), q: [] };
    const o = { p: new THREE.Vector3(), s: new THREE.Vector3(), q: new THREE.Quaternion(), d: new THREE.Vector3() };
    for (let i = 0; i < n; i++) { o.q.identity(); o.s.set(1, 1, 1); o.d.set(0, 0, 1); o.p.set(0, 0, 0); fn(i, o); L.p.set([o.p.x, o.p.y, o.p.z], i * 3); L.s.set([o.s.x, o.s.y, o.s.z], i * 3); L.d.set([o.d.x, o.d.y, o.d.z], i * 3); L.q.push(o.q.clone()); }
    this.L.push(L); return this;
  }
  step(dt, mode, ray, a, b, popAmt, popScale, glow) {
    const L = this.L[mode], n = this.n, P = this.P, S = this.S; let best = -1, bd = 1e9;
    for (let i = 0; i < n; i++) {
      const j = i * 3, k = this.first ? 1 : 1 - Math.exp(-dt * this.rate[i]);
      P[j] += (L.p[j] - P[j]) * k; P[j + 1] += (L.p[j + 1] - P[j + 1]) * k; P[j + 2] += (L.p[j + 2] - P[j + 2]) * k;
      S[j] += (L.s[j] - S[j]) * k; S[j + 1] += (L.s[j + 1] - S[j + 1]) * k; S[j + 2] += (L.s[j + 2] - S[j + 2]) * k;
      this.Q[i].slerp(L.q[i], k);
      let f = 0;
      if (ray) { const d2 = rayD2(P[j], P[j + 1], P[j + 2], ray.o, ray.d); f = Math.exp(-d2 * this.fall) * a; if (d2 < bd) { bd = d2; best = i; } }
      if (i === this.force) f = Math.max(f, .9);
      const pp = this.pop[i] += (f - this.pop[i]) * Math.min(1, dt * 9);
      _p.set(P[j] + L.d[j] * pp * popAmt, P[j + 1] + L.d[j + 1] * pp * popAmt, P[j + 2] + L.d[j + 2] * pp * popAmt);
      _s.set(S[j], S[j + 1], S[j + 2]).multiplyScalar((1 + pp * popScale) * b);
      _m.compose(_p, this.Q[i], _s); this.mesh.setMatrixAt(i, _m);
      this.mesh.setColorAt(i, _c.copy(this.col[i]).multiplyScalar(1 + pp * glow));
      if (pp > .5 && this.live && this.onHit) this.onHit(i);
    }
    this.first = false; this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor.needsUpdate = true;
    this.near = bd < this.nearD2 ? best : -1;
  }
}

/* ─── I · Semilla: mazorca de 64 razas ─── */
function mazorca() {
  const g = new THREE.Group(), tilt = new THREE.Group(); g.add(tilt);
  const AR = 16, AL = 32, N = AR * AL, r = rng(64);
  const sw = new Swarm(N, new THREE.SphereGeometry(1, 14, 10), new THREE.MeshStandardMaterial({ roughness: .28, metalness: 0 }), 64, 26, .02); tilt.add(sw.mesh);
  const stops = ['#f7efd2', '#f6cf4a', '#f0a52c', '#e0661f', '#b3261e', '#6a1f52', '#3a2f86', '#1c2452', '#17131d'].map(c => new THREE.Color(c));
  const razaCol = Array.from({ length: 64 }, (_, i) => { const f = i / 63 * (stops.length - 1), a = Math.floor(f); return stops[a].clone().lerp(stops[Math.min(a + 1, stops.length - 1)], f - a); });
  // 8 granos por raza, repartidos a lo largo de la mazorca con algo de mezcla
  const order = Array.from({ length: N }, (_, i) => ({ i, key: (i % AL) + (r() - .5) * 11 })).sort((a, b) => a.key - b.key);
  const raza = new Uint8Array(N), member = new Uint8Array(N);
  order.forEach((o, idx) => { raza[o.i] = idx >> 3; member[o.i] = idx & 7; });
  for (let i = 0; i < N; i++) sw.col[i].copy(razaCol[raza[i]]);
  const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
  sw.layout((i, o) => { // mazorca
    const j = Math.floor(i / AL), k = i % AL, u = (k + .5) / AL, rad = .45 * (1 - .5 * u * u) * (.72 + .28 * Math.min(1, u * 7)), th = (j + (k % 2) * .5) / AR * TAU, sc = 1 - .28 * u * u;
    o.p.set(Math.cos(th) * rad, .46 + k * .072, Math.sin(th) * rad); o.q.setFromAxisAngle(Y, Math.PI / 2 - th); o.d.set(Math.cos(th), 0, Math.sin(th)); o.s.set(.085 * sc, .045, .074 * sc);
  }).layout((i, o) => { // 64 razas: un montón por raza
    const R = raza[i], m = member[i], a = (m - 1) / 7 * TAU, rr = m ? .1 : 0;
    o.p.set(((R % 8) - 3.5) * .4 + Math.cos(a) * rr, 2.84 - (R >> 3) * .32 + Math.sin(a) * rr, 0); o.s.set(.046, .046, .032);
  }).layout((i, o) => { // espiral: como se acomoda una semilla
    const idx = raza[i] * 8 + member[i], rad = 1.5 * Math.sqrt((idx + .5) / N), th = idx * 2.39996, dx = Math.cos(th) * rad, dy = Math.sin(th) * rad, c = Math.cos(.38), s = Math.sin(.38), k = .042 + .03 * idx / N;
    o.p.set(dx, 1.52 + dy * c, -dy * s); o.q.setFromAxisAngle(X, -.38); o.d.set(0, s, c); o.s.set(k, k, k * .7);
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.17, .31, 2.3, 20), new THREE.MeshStandardMaterial({ color: '#2a1c0c', roughness: .9 })); core.position.y = 1.6; tilt.add(core);
  const hit = new Uint8Array(N); sw.onHit = i => { if (!hit[i]) { hit[i] = 1; stats.granos++; } }; let cs = 1;
  const S = {
    g, modes: ['Mazorca', '64 razas', 'Espiral'], mode: 0, face: false,
    setMode(i) { S.mode = i; S.face = i !== 0; },
    up({ dt, a, b, ray, real }) {
      const cob = S.mode === 0 ? 1 : 0; tilt.rotation.z += (cob * .2 - tilt.rotation.z) * Math.min(1, dt * 3);
      cs += (cob - cs) * Math.min(1, dt * (cob ? 2 : 8)); core.scale.setScalar(Math.max(.001, cs * b)); sw.live = real;
      sw.step(dt, S.mode, ray, a, b, S.mode === 0 ? .34 : .22, .7, 1.3);
    },
    read: () => `<b>${fmt(stats.granos)}</b> de 512 granos tocados${sw.near >= 0 ? ` · raza <b>${raza[sw.near] + 1}</b> de 64` : ''}`,
    ghost: t => _v.set(Math.sin(t * .8) * .35, 1.5 + Math.sin(t * .55) * .8, .4),
  };
  return S;
}

/* ─── II · Fuego: la cazuela ─── */
const ING = [['Chile ancho', 0], ['Ajonjolí', 1], ['Chile mulato', 0], ['Almendra', 1], ['Chile pasilla', 0], ['Pasas', 1], ['Chipotle', 0], ['Canela', 1], ['Jitomate', 0], ['Clavo', 1], ['Tomate verde', 0], ['Pimienta', 1], ['Cacao', 0], ['Comino', 1], ['Cacahuate', 0], ['Anís', 1], ['Pepita', 0], ['Ajo', 1], ['Tortilla', 0], ['Cebolla', 1], ['Pan', 1], ['Plátano macho', 1]];
function cazuela() {
  const g = new THREE.Group(), Y0 = .85, YL = Y0 + .56, N = ING.length;
  const prof = [[0, 0], [.7, 0], [1, .1], [1.22, .34], [1.32, .6], [1.36, .72], [1.29, .72], [1.2, .58], [.98, .3], [.68, .15], [0, .13]].map(([x, y]) => new THREE.Vector2(x, y));
  const clay = new THREE.MeshStandardMaterial({ color: '#9a1f1a', roughness: .38, metalness: .05, side: THREE.DoubleSide });
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 80), clay); bowl.position.y = Y0; g.add(bowl);
  for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(.17, .05, 10, 24, Math.PI), clay); h.position.set(sx * 1.36, Y0 + .64, 0); h.rotation.z = -sx * Math.PI / 2; g.add(h); }
  const liq = new THREE.Mesh(new THREE.CircleGeometry(1.19, 72), new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uMix: { value: 0 }, uSpin: { value: 0 } }, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform float uT,uMix,uSpin; varying vec2 vUv;
      void main(){ vec2 p=vUv*2.-1.; float r=length(p); float a=atan(p.y,p.x)+uSpin*(1.25-r)+sin(r*7.-uT*1.3)*.22;
        float bands=sin(a*3.+r*5.5)*.5+.5; float fine=sin(a*9.-r*14.+uT)*.5+.5;
        vec3 sep=mix(vec3(1.,.60,.08),vec3(.10,.28,1.),smoothstep(.35,.65,bands));
        vec3 mole=mix(vec3(.20,.03,.012),vec3(.80,.20,.04),bands*.5+fine*.22);
        vec3 col=mix(sep*(.55+.5*fine),mole,uMix)*(1.75-r*.9);
        col+=vec3(1.,.62,.3)*pow(fine*bands,7.)*.55*(.4+uMix);
        gl_FragColor=vec4(col,1.); }` }));
  liq.rotation.x = -Math.PI / 2; liq.position.y = YL; g.add(liq);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.78, .028, 8, 96), addMat('#ff6a1f', 2.6)); ring.rotation.x = Math.PI / 2; ring.position.y = Y0 - .16; g.add(ring);
  // lumbre y vapor
  const mk = (n, mat) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; g.add(pts); return pts; };
  const r = rng(2), NF = 70, NS = 130, fire = mk(NF, ptsMat('#ff7a2a', 2.2, .2, .9)), steam = mk(NS, ptsMat('#ffe9cf', 1.1, .26, .0));
  const fs = Array.from({ length: NF }, () => [r() * TAU, .15 + r() * .75, r(), .5 + r()]), ss = Array.from({ length: NS }, () => [r() * TAU, r(), r(), .25 + r() * .5]);
  // ingredientes
  const balls = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false }), N); balls.frustumCulled = false; balls.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(balls);
  const cA = hdr('#ffb020', 1.9), cB = hdr('#2f6bff', 2.6); ING.forEach(([, w], i) => balls.setColorAt(i, w ? cB : cA));
  let mix = 0, mine = 0, pend = 0, spin = 0, prev = null, near = -1, done = false, inPot = 0;
  const S = {
    g, face: true, camY: 5.5, actions: [{ label: 'Vaciar la olla', run() { mix = 0; done = false; } }],
    tap() { if (done) { mix = 0; done = false; } else pend += TAU * 1.5; },
    onDrag(dx) { pend += Math.abs(dx) * .012; },
    up({ t, dt, a, b, ray, real }) {
      let da = 0;
      if (ray && ray.d.y < -.02) { const k = (YL - ray.o.y) / ray.d.y, x = ray.o.x + ray.d.x * k, z = ray.o.z + ray.d.z * k, rad = Math.hypot(x, z);
        if (rad < 2.3 && rad > .08) { const ang = Math.atan2(z, x); if (prev !== null) { da = ang - prev; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; if (Math.abs(da) > 1) da = 0; } prev = ang; } else prev = null; } else prev = null;
      if (!real) da *= mix < .3 ? .5 : 0; // sin visitante, la olla solo se asoma
      let own = real ? Math.abs(da) : 0; if (pend > 0) { const d = Math.min(pend, dt * 5); pend -= d; da += d; own += d; }
      if (!done) { mix = Math.min(1, mix + Math.abs(da) / 30); mine = Math.min(1, mine + own / 30); if (mix >= 1) done = true; }
      spin += da * 1.1 + dt * (.18 + mix * .5); stats.mezcla = Math.max(stats.mezcla, Math.min(mix, mine));
      liq.material.uniforms.uT.value = t; liq.material.uniforms.uMix.value = sstep(.1, 1, mix); liq.material.uniforms.uSpin.value = spin;
      ring.scale.setScalar(1 + .04 * Math.sin(t * 9)); ring.material.opacity = .6 + .4 * mix;
      let bd = .05; near = -1; inPot = 0;
      for (let i = 0; i < N; i++) {
        const w = ING[i][1], th = (i + 1) / (N + 1), f = sstep(th - .05, th, mix), ang = t * (w ? -.2 : .26) + i * .9, R = (w ? 1.98 : 1.66) * (1 - f) + .3 * f * (1 - f) * 4 * .5;
        const x = Math.cos(ang + f * 5) * R, z = Math.sin(ang + f * 5) * R, y = (2.05 + .28 * Math.sin(t * .7 + i * 1.7)) * (1 - f * f) + YL * f * f, sc = (1 - sstep(.8, 1, f)) * b;
        if (f >= 1) inPot++;
        let pop = 0; if (ray && f < .3) { const d2 = rayD2(x, y, z, ray.o, ray.d); if (d2 < bd) { bd = d2; near = i; } pop = Math.exp(-d2 * 40) * a; }
        _p.set(x, y, z); _s.setScalar(Math.max(.0001, sc * (1 + pop * .9))); _m.compose(_p, liq.quaternion, _s); balls.setMatrixAt(i, _m);
      }
      balls.instanceMatrix.needsUpdate = true;
      const fa = fire.geometry.attributes.position.array, sa = steam.geometry.attributes.position.array;
      for (let i = 0; i < NF; i++) { const q = fs[i], ph = (q[2] + t * q[3] * .9) % 1; fa[i * 3] = Math.cos(q[0] + ph) * q[1] * (1 - ph * .35); fa[i * 3 + 1] = .18 + ph * (Y0 - .22); fa[i * 3 + 2] = Math.sin(q[0] + ph) * q[1] * (1 - ph * .35); }
      for (let i = 0; i < NS; i++) { const q = ss[i], ph = (q[2] + t * q[3] * .35) % 1, rr = q[1] * 1.05 * (1 + ph * .7); sa[i * 3] = Math.cos(q[0] + spin * .3 + ph * 2) * rr; sa[i * 3 + 1] = YL + .05 + ph * 1.9; sa[i * 3 + 2] = Math.sin(q[0] + spin * .3 + ph * 2) * rr; }
      fire.geometry.attributes.position.needsUpdate = true; steam.geometry.attributes.position.needsUpdate = true;
      fire.material.opacity = .9 * b; steam.material.opacity = (.05 + .5 * mix) * b;
    },
    read: () => done ? '<b>Mole listo.</b> 22 ingredientes, dos mundos, una olla.<br>Toca la olla para vaciarla.' : `Mezcla <b>${Math.round(mix * 100)}%</b> · ${inPot} de 22 ingredientes en la olla${near >= 0 ? `<br><b>${ING[near][0]}</b> · ${ING[near][1] ? 'llegó por mar' : 'Mesoamérica'}` : ''}`,
    ghost: t => _v.set(Math.cos(t * 1.5) * .8, YL, Math.sin(t * 1.5) * .8),
  };
  return S;
}

/* ─── III · Conserva: una lata por año ─── */
const MS = { 1914: 'Nace Compañía Comercial Herdez en Monterrey', 1947: 'Acuerdo con McCormick: nace McCormick de México', 1959: 'El calendario de la cocina moderna del museo marca octubre de 1959', 1962: 'Sale la línea de productos con la marca Herdez', 1987: 'Se crea Fundación Herdez', 1991: 'Grupo Herdez llega a la Bolsa Mexicana de Valores', 2000: 'Abre el museo en Seminario 18', 2010: 'La cocina tradicional mexicana, patrimonio de la UNESCO', 2026: 'Esta propuesta' };
function latas() {
  const g = new THREE.Group(), Y0 = 1914, N = 2026 - Y0 + 1, X = new THREE.Vector3(1, 0, 0);
  const sw = new Swarm(N, new THREE.CylinderGeometry(.088, .088, .2, 22), new THREE.MeshStandardMaterial({ roughness: .34, metalness: .15 }), 1914, 70, .035); g.add(sw.mesh);
  const keys = Object.keys(MS).map(Number), gold = hdr('#ffbe3d', 2.3);
  for (let i = 0; i < N; i++) { const y = Y0 + i; MS[y] ? sw.col[i].copy(gold) : sw.col[i].set(Math.floor(y / 10) % 2 ? '#cfd3dc' : '#9aa1b0'); }
  sw.layout((i, o) => { const y = Y0 + i, a = (y % 10) / 10 * TAU; o.p.set(Math.cos(a) * .35, .38 + i * .0208, Math.sin(a) * .35); o.d.set(Math.cos(a), 0, Math.sin(a)); o.s.set(1.04, 1.04, 1.04); })
    .layout((i, o) => { const y = Y0 + i; o.p.set(((y % 10) - 4.5) * .26, .36 + (Math.floor(y / 10) - 191) * .215, 0); })
    .layout((i, o) => { const rad = 1.5 * Math.sqrt((i + .5) / N), th = i * 2.39996; o.p.set(Math.cos(th) * rad, 1.58 + Math.sin(th) * rad, 0); o.q.setFromAxisAngle(X, Math.PI / 2); o.s.set(1, .6, 1); });
  const halo = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 12, 8), addMat('#ffd27a', 2.6, .95), keys.length); halo.frustumCulled = false; g.add(halo);
  const seen = new Set(); sw.onHit = i => { if (!seen.has(i)) { seen.add(i); stats.latas = seen.size; } };
  let shown = -1;
  const S = {
    g, modes: ['Torre', 'Despensa', 'Tapas'], mode: 0, face: false,
    setMode(i) { S.mode = i; S.face = i !== 0; },
    up({ t, dt, a, b, ray, real }) {
      const mine = real && sw.near >= 0; sw.live = real; sw.force = mine ? -1 : keys[Math.floor(t / 2.8) % keys.length] - Y0;
      sw.step(dt, S.mode, ray, real ? a : a * .35, b, .3, .55, .9); shown = real && sw.near >= 0 ? sw.near : sw.force;
      keys.forEach((y, k) => { const i = y - Y0, j = i * 3; _p.set(0, .15, 0).applyQuaternion(sw.Q[i]); _p.x += sw.P[j]; _p.y += sw.P[j + 1]; _p.z += sw.P[j + 2]; _s.setScalar(b * (.8 + .35 * Math.sin(t * 3 + k) + sw.pop[i])); _m.compose(_p, sw.Q[i], _s); halo.setMatrixAt(k, _m); });
      halo.instanceMatrix.needsUpdate = true;
    },
    read: () => { const y = Y0 + shown; return shown < 0 ? '' : `<b>${y}</b>${MS[y] ? ' · ' + MS[y] : ''}<br>${stats.latas} de 113 latas vistas`; },
    ghost: t => _v.set(Math.sin(t * .5) * .9, 1.5 + Math.sin(t * .37) * 1, .6),
  };
  return S;
}

/* ─── IV · Memoria: 7,200 libros ─── */
function biblioteca() {
  const g = new THREE.Group(), N = 7200, r = rng(1831);
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .6 }), N); mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(mesh);
  const colArr = new Float32Array(N * 3), base = new Float32Array(N * 3); mesh.instanceColor = new THREE.InstancedBufferAttribute(colArr, 3); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const pal = ['#8a2219', '#c04a2c', '#dcb56a', '#efe3c4', '#2f6d5c', '#2b5490', '#6a4426', '#d0912b', '#9ea2aa', '#f1eee6'].map(c => new THREE.Color(c));
  for (let i = 0; i < N; i++) { const c = pal[Math.floor(r() * pal.length)], k = .75 + r() * .5; base[i * 3] = c.r * k; base[i * 3 + 1] = c.g * k; base[i * 3 + 2] = c.b * k; }
  const mk = () => ({ p: new Float32Array(N * 3), s: new Float32Array(N * 3), n: new Float32Array(N * 3), a: new Float32Array(N), glow: 1 });
  const L = [mk(), mk(), mk()], ROWS = 20, PER = N / ROWS, RW = 1.9;
  for (let i = 0; i < N; i++) { // estantes curvos
    const row = Math.floor(i / PER), k = i % PER, f = (k / (PER - 1) - .5) * 1.9, h = .08 + r() * .032, j = i * 3, T = L[0];
    T.p[j] = RW * Math.sin(f); T.p[j + 1] = .32 + row * .131 + h / 2; T.p[j + 2] = -.5 + RW * (1 - Math.cos(f)); T.a[i] = -f;
    T.s[j] = .0082; T.s[j + 1] = h; T.s[j + 2] = .07; T.n[j] = -Math.sin(f); T.n[j + 2] = Math.cos(f);
  }
  for (let i = 0; i < N; i++) { // constelación
    const y0 = 1 - 2 * (i + .5) / N, rr = Math.sqrt(1 - y0 * y0), th = i * 2.39996, rad = 1.0 + .5 * r() * r(), j = i * 3, T = L[1], k = .011 + r() * .012;
    T.p[j] = rr * Math.cos(th) * rad; T.p[j + 1] = 1.58 + y0 * rad * .9; T.p[j + 2] = rr * Math.sin(th) * rad; T.a[i] = r() * TAU;
    T.s[j] = T.s[j + 1] = T.s[j + 2] = k; T.n[j] = rr * Math.cos(th); T.n[j + 1] = y0; T.n[j + 2] = rr * Math.sin(th);
  }
  L[1].glow = 1.5;
  { // el año del recetario más antiguo, escrito con libros
    const cw = 440, ch = 170, c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
    x.font = '900 158px Inter, Arial Black, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('1831', cw / 2, ch / 2 + 8);
    const d = x.getImageData(0, 0, cw, ch).data, px = []; for (let yy = 0; yy < ch; yy++) for (let xx = 0; xx < cw; xx++) if (d[(yy * cw + xx) * 4 + 3] > 128) px.push(xx, yy);
    const T = L[2], M = px.length / 2 || 1;
    for (let i = 0; i < N; i++) { const q = Math.floor(r() * M) * 2, j = i * 3; T.p[j] = ((px[q] || 0) + r()) / cw * 3.3 - 1.65; T.p[j + 1] = 2.2 - ((px[q + 1] || 0) + r()) / ch * 1.28; T.p[j + 2] = (r() - .5) * .14; T.s[j] = .011; T.s[j + 1] = .026 + r() * .018; T.s[j + 2] = .02; T.n[j + 2] = 1; }
    L[2].glow = 1.35;
  }
  const P = new Float32Array(N * 3), Sc = new Float32Array(N * 3), A = new Float32Array(N), pop = new Float32Array(N), rate = new Float32Array(N), hit = new Uint8Array(N);
  for (let i = 0; i < N; i++) rate[i] = 1.1 + r() * 3.4;
  let first = true, glow = 1; const mat = mesh.instanceMatrix.array;
  const S = {
    g, modes: ['Estantes', 'Constelación', '1831'], mode: 0, face: true,
    setMode(i) { S.mode = i; S.face = i !== 1; },
    up({ dt, a, b, ray, real }) {
      const T = L[S.mode]; glow += (T.glow - glow) * Math.min(1, dt * 2.5); const kp = Math.min(1, dt * 8);
      for (let i = 0; i < N; i++) {
        const j = i * 3, k = first ? 1 : 1 - Math.exp(-dt * rate[i]);
        const x = P[j] += (T.p[j] - P[j]) * k, y = P[j + 1] += (T.p[j + 1] - P[j + 1]) * k, z = P[j + 2] += (T.p[j + 2] - P[j + 2]) * k;
        Sc[j] += (T.s[j] - Sc[j]) * k; Sc[j + 1] += (T.s[j + 1] - Sc[j + 1]) * k; Sc[j + 2] += (T.s[j + 2] - Sc[j + 2]) * k; A[i] += (T.a[i] - A[i]) * k;
        let f = 0; if (ray) { const d2 = rayD2(x, y, z, ray.o, ray.d); if (d2 < .5) f = Math.exp(-d2 * 16) * a; }
        const pp = pop[i] += (f - pop[i]) * kp; if (pp > .5 && real && !hit[i]) { hit[i] = 1; stats.libros++; }
        const cs = Math.cos(A[i]), sn = Math.sin(A[i]), q = (1 + pp * .55) * b, sx = Sc[j] * q * (1 + pp * 1.2), sy = Sc[j + 1] * q, sz = Sc[j + 2] * q, o = i * 16, pl = pp * .3;
        mat[o] = cs * sx; mat[o + 1] = 0; mat[o + 2] = -sn * sx; mat[o + 3] = 0; mat[o + 4] = 0; mat[o + 5] = sy; mat[o + 6] = 0; mat[o + 7] = 0;
        mat[o + 8] = sn * sz; mat[o + 9] = 0; mat[o + 10] = cs * sz; mat[o + 11] = 0; mat[o + 12] = x + T.n[j] * pl; mat[o + 13] = y + T.n[j + 1] * pl; mat[o + 14] = z + T.n[j + 2] * pl; mat[o + 15] = 1;
        const gl = glow * (1 + pp * 2.2); colArr[j] = base[j] * gl; colArr[j + 1] = base[j + 1] * gl; colArr[j + 2] = base[j + 2] * gl;
      }
      first = false; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    },
    read: () => `Hojeaste <b>${fmt(stats.libros)}</b> de 7,200 libros`,
    ghost: t => _v.set(Math.sin(t * .45) * 1.1, 1.55 + Math.sin(t * .8) * .9, .2),
  };
  return S;
}

/* ─── V · Mesa: tu plato ─── */
function plato() {
  const g = new THREE.Group(), tilt = new THREE.Group(), spin = new THREE.Group(); tilt.position.y = 1.5; tilt.rotation.x = 1.02; g.add(tilt); tilt.add(spin);
  const v2 = a => a.map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(v2([[0, 0], [.5, 0], [.6, .035], [1.22, .17], [1.43, .215], [1.44, .245], [1.22, .205], [.6, .075], [0, .065]]), 96), new THREE.MeshStandardMaterial({ color: '#c9c3b6', roughness: .32, side: THREE.DoubleSide })); spin.add(body);
  const cv = document.createElement('canvas'); cv.width = cv.height = 1024; const x = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const tg = new THREE.LatheGeometry(v2([[.001, .068], [.6, .079], [1.22, .209], [1.435, .249]]), 96), pa = tg.attributes.position, ua = tg.attributes.uv;
  for (let i = 0; i < pa.count; i++) ua.setXY(i, pa.getX(i) / 2.9 + .5, pa.getZ(i) / 2.9 + .5);
  const top = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ map: tex, color: '#d2d0cc', roughness: .36, side: THREE.DoubleSide })); spin.add(top);
  const NP = 70, pg = new THREE.BufferGeometry(), pp = new Float32Array(NP * 3); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3)); const sparks = new THREE.Points(pg, ptsMat('#ffd27a', 2.2, .09, .9)); sparks.frustumCulled = false; tilt.add(sparks);
  const SEC = ['#1f4fa8', '#d9a11e', '#c8432b', '#2f7d5b', '#6a1f52', '#e0661f', '#17131d'];
  function petals(r0, r1, n, col, alt) {
    for (let i = 0; i < n; i++) { const a = i / n * TAU, w = Math.PI / n * .92;
      x.save(); x.rotate(a); x.beginPath(); x.moveTo(r0, 0); x.bezierCurveTo((r0 + r1) / 2, -Math.tan(w) * r1 * .9, r1, -Math.tan(w) * r1 * .35, r1, 0); x.bezierCurveTo(r1, Math.tan(w) * r1 * .35, (r0 + r1) / 2, Math.tan(w) * r1 * .9, r0, 0);
      x.fillStyle = i % 2 ? alt : col; x.fill(); x.lineWidth = 5; x.strokeStyle = col; x.stroke(); x.beginPath(); x.arc((r0 + r1) / 2, 0, (r1 - r0) * .1, 0, TAU); x.fillStyle = '#f6f1e6'; x.fill(); x.restore(); }
  }
  let key = '';
  function paint() {
    const V = window.__visit, tt = V ? V.t : [1, 1, 1, 1, 1, 1, 1], sum = tt.reduce((a, b) => a + b, 0) || 1, secs = V ? sum : 0;
    const k = [stats.granos, Math.round(stats.mezcla * 12), stats.latas, stats.libros, Math.floor(secs / 4)].join('|'); if (k === key) return; key = k;
    x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#f6f1e6'; x.fillRect(0, 0, 1024, 1024); x.translate(512, 512);
    let a0 = -Math.PI / 2; x.lineWidth = 30; // la orilla: tu tiempo en cada sección
    tt.forEach((v, i) => { const a1 = a0 + Math.max(v, sum * .012) / (sum * 1.084) * TAU; x.strokeStyle = SEC[i % SEC.length]; x.beginPath(); x.arc(0, 0, 484, a0 + .012, a1 - .012); x.stroke(); a0 = a1; });
    petals(352, 458, 8 + stats.granos % 17, '#1f4fa8', '#9db8ea');
    petals(246, 340, 6 + Math.round(stats.mezcla * 12), '#c8432b', '#f0b3a2');
    petals(150, 234, 5 + stats.latas % 13, '#d9a11e', '#f2dc9b');
    petals(70, 140, 4 + stats.libros % 11, '#2f7d5b', '#a8d6c0');
    x.strokeStyle = '#1f4fa8'; x.lineWidth = 6; for (const rr of [346, 240, 145, 64]) { x.beginPath(); x.arc(0, 0, rr, 0, TAU); x.stroke(); }
    const nd = 1 + Math.min(23, Math.floor(secs / 10)); x.fillStyle = '#1f4fa8'; for (let i = 0; i < nd; i++) { const a = i / nd * TAU; x.beginPath(); x.arc(Math.cos(a) * 42, Math.sin(a) * 42, 6, 0, TAU); x.fill(); }
    x.beginPath(); x.arc(0, 0, 20, 0, TAU); x.fillStyle = '#d9a11e'; x.fill(); tex.needsUpdate = true;
  }
  let acc = 1, drag = 0;
  const S = {
    g, face: true,
    actions: [{ label: 'Descargar mi plato', run() { stats.plato = 1; paint(); const wg = cv.getContext('2d'); wg.save(); wg.font = '600 20px Inter, system-ui, sans-serif'; wg.textAlign = 'center'; wg.fillStyle = 'rgba(0,0,0,.4)'; wg.fillText('ANDATA LAB · PROPUESTA', cv.width / 2, cv.height - 16); wg.restore(); cv.toBlob(b => { if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'mi-plato-nuestra-cocina.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }); } }],
    onDrag(dx) { drag += dx * .012; },
    up({ t, dt, a, b, ndc }) {
      acc += dt; if (acc > .6) { acc = 0; paint(); }
      spin.rotation.y += dt * .22 + drag; drag *= .9;
      tilt.rotation.x += (1.02 - ndc.y * .22 * a - tilt.rotation.x) * Math.min(1, dt * 4); tilt.rotation.z += (-ndc.x * .25 * a - tilt.rotation.z) * Math.min(1, dt * 4);
      tilt.scale.setScalar(Math.max(.001, b * .88));
      for (let i = 0; i < NP; i++) { const an = i / NP * TAU + t * .25, rr = 1.62 + .1 * Math.sin(t * 1.3 + i * 2.1); pp[i * 3] = Math.cos(an) * rr; pp[i * 3 + 1] = .25 + .14 * Math.sin(t + i * 1.7); pp[i * 3 + 2] = Math.sin(an) * rr; }
      pg.attributes.position.needsUpdate = true; sparks.material.opacity = .9 * b;
    },
    read: () => { const V = window.__visit, s = V ? V.t.reduce((a, b) => a + b, 0) : 0; return `Granos <b>${fmt(stats.granos)}</b> · Mezcla <b>${Math.round(stats.mezcla * 100)}%</b> · Latas <b>${stats.latas}</b> · Libros <b>${fmt(stats.libros)}</b><br>${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')} en la página. La orilla es tu tiempo en cada sección.`; },
    ghost: t => _v.set(Math.sin(t * .6) * .8, 1.5 + Math.cos(t * .8) * .5, .6),
  };
  return S;
}

/* ─── los cinco espacios ─── */
const ACTS = [
  { n: '1', t: 'Sala 1', col: '#ffd23f', place: 'Sala 1', room: 'Una tradición milenaria', st: 'Muro de partículas', img: 'metate', es: 'Un muro completo de proyección y una cámara de profundidad que lee el cuerpo.', hace: 'Se mueve frente al muro y su silueta se vuelve granos de maíz de luz.', tech: ['Proyectores de muro', 'Cámara de profundidad', 'Bocinas'], piece: 'Mazorca de datos', what: '512 granos de luz, uno por cada una de las 64 razas de maíz de México.', hint: 'Pasa el cursor para desgranar · haz clic para cambiar de forma', hintT: 'Pasa el dedo para desgranar · toca para cambiar de forma' },
  { n: '2', t: 'Sala 2', col: '#e2543a', place: 'Sala 2', room: 'Cocina virreinal', st: 'Mesa interactiva', img: 'virreinal', es: 'Una mesa con proyección desde el techo y un sensor que lee las manos.', hace: 'Acerca la mano y lleva los ingredientes. Entre varios arman la receta.', tech: ['Proyector cenital', 'Sensor de manos', 'Sonido espacial'], piece: 'La cazuela', what: '22 ingredientes del mole: dorados los de Mesoamérica, azules los que llegaron por mar.', hint: 'Menea en círculos sobre la olla para hacer el mole', hintT: 'Toca la olla para darle una vuelta · o desliza de lado' },
  { n: '3', t: 'Sala 3', col: '#5fd39a', place: 'Sala 3', room: 'Cocina moderna', st: 'Sala de data art', img: 'moderna', es: 'Muros y piso cubiertos por una sola imagen, generada con datos del museo.', hace: 'Entra y la imagen reacciona a dónde está parado.', tech: ['Proyección 360°', 'Sensor de presencia', 'Datos en vivo'], piece: 'Una lata por año', what: '113 latas, de 1914 a hoy. Las doradas marcan momentos de Herdez, de su Fundación y de la cocina mexicana.', hint: 'Pasa el cursor por una lata · haz clic para reordenar', hintT: 'Pasa el dedo por una lata · toca para reordenar' },
  { n: '4', t: 'Biblioteca', col: '#5b93f5', place: 'Biblioteca', room: 'Gastronomía Mexicana', st: 'Mesa táctil del acervo', img: 'biblioteca', es: 'Los 7,200 títulos digitalizados, en una mesa táctil y un muro de pantallas.', hace: 'Toca un libro, abre su ficha y manda la receta a su teléfono.', tech: ['Mesa táctil', 'Pantallas táctiles', 'Acervo digitalizado'], piece: '7,200 libros', what: 'Cada punto es un título del acervo. Se ordenan como estante, como constelación o como 1831, el año del recetario más antiguo.', hint: 'Pasa el cursor para hojear · haz clic para reordenar', hintT: 'Pasa el dedo para hojear · toca para reordenar' },
  { n: '5', t: 'Terraza', col: '#ffffff', place: 'Terraza', room: 'Frente al Zócalo', st: 'Retrato de datos', img: '', es: 'Una pantalla que detecta el rostro, sin identificar a nadie, y arma un retrato con la visita.', hace: 'Se para frente a la pantalla y se lleva su retrato con un QR.', tech: ['Detección de rostro', 'Pantalla LED', 'Boleto con QR'], piece: 'Tu plato', what: 'Un plato de talavera que se pinta con tu visita: lo que tocaste en cada sala de esta maqueta.', hint: 'Arrastra para girarlo · descárgalo y llévatelo', hintT: 'Desliza para girarlo · descárgalo y llévatelo' },
];
const OVER = { n: '◇', t: 'Edificio', col: '#ffffff', piece: 'Maqueta 3D del museo', what: 'Esquema ilustrativo, no un plano: las medidas salen de la primera visita. Los puntos que caminan la ruta son boletos.', st: '', tech: ['Projection mapping', 'Cámara de profundidad', 'Pantallas táctiles', 'Una sola app'], hint: 'Mueve el cursor para girar la maqueta · elige un espacio para entrar', hintT: 'Elige un espacio para entrar · o sigue bajando' };

const RW = 6.6, RH = 4.3, RD = 5.2, LV = 4.5, ZR = 1.7;
const POS = [[-7.1, 0], [0, 0], [7.1, 0], [0, LV], [0, LV * 2]];
const shellMat = new THREE.MeshStandardMaterial({ color: '#101018', roughness: .72, metalness: .15 });
const projMat = new THREE.MeshStandardMaterial({ color: '#2b2d38', roughness: .4, metalness: .6 });
const plinthMat = new THREE.MeshStandardMaterial({ color: '#0c0d12', roughness: .5, metalness: .4 });
const personMat = new THREE.MeshStandardMaterial({ color: '#2a2c37', roughness: .85 });

/* lo que se proyecta en el muro de cada espacio */
const WALL_FRAG = `uniform float uT,uOn,uMode; uniform vec3 uCol; varying vec2 vUv;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){ vec2 uv=vUv; vec2 p=(uv-.5)*vec2(1.53,1.); float v=0.; vec3 c=uCol;
  if(uMode<.5){ // milpa: tallos que crecen y granos que suben
    float n=30., col=floor(uv.x*n), fx=fract(uv.x*n)-.5; float hh=.18+.6*h(vec2(col,1.))*(.65+.35*sin(uT*.5+col*1.7));
    float stalk=smoothstep(.09,.02,abs(fx))*step(uv.y,hh)*(.55+.45*uv.y/hh);
    float gy=fract(uv.y*9.-uT*.22*(.5+h(vec2(col,3.)))+h(vec2(col,2.)));
    float grain=smoothstep(.3,.0,length(vec2(fx*1.4,(gy-.5)*.5)))*step(hh,uv.y)*step(.45,h(vec2(col,7.)));
    v=stalk*.8+grain*.9; c=mix(vec3(.25,.95,.45),uCol,max(smoothstep(.35,1.,uv.y/hh),step(hh,uv.y)));
  } else if(uMode<1.5){ // talavera: una roseta que gira
    float r=length(p), a=atan(p.y,p.x)+uT*.07; float pet=pow(abs(sin(a*8.)),1.5)*(.5+.5*sin(r*22.-uT*.9));
    float ring=smoothstep(.12,.0,abs(fract(r*4.5-uT*.08)-.5)-.3);
    v=(pet*.75+ring*.4)*smoothstep(.72,.08,r)+smoothstep(.03,.0,abs(r-.6))*.6; c=mix(uCol,vec3(.28,.5,1.),step(.5,fract(r*2.25+.25)));
  } else if(uMode<2.5){ // azulejos que se encienden
    vec2 g=uv*vec2(24.,15.), id=floor(g), f=fract(g)-.5; float on=step(.7,h(id+floor(uT*.5+h(id)*5.)));
    float tile=smoothstep(.47,.41,max(abs(f.x),abs(f.y))); v=tile*(.1+.95*on); c=mix(uCol,vec3(1.,.95,.8),on*step(.6,h(id+9.)));
  } else if(uMode<3.5){ // renglones de recetario
    float rows=24., row=floor(uv.y*rows); float sp=.25+h(vec2(row,2.))*.6; float x=uv.x*34.+uT*sp*(mod(row,2.)<1.?1.:-1.);
    float w=step(.3,h(vec2(floor(x),row))); float fy=abs(fract(uv.y*rows)-.5);
    v=smoothstep(.2,.1,fy)*w*smoothstep(0.,.12,fract(x))*smoothstep(1.,.86,fract(x))*.85; v+=smoothstep(.012,.0,abs(uv.x-fract(uT*.06)))*.5;
  } else { // terraza: cielo y ciudad
    float b=floor(uv.x*34.), bh=.1+.2*h(vec2(b,9.)); float tw=step(abs(uv.x-.44),.022)+step(abs(uv.x-.56),.022); bh=max(bh,tw*.5);
    bh=max(bh,(1.-smoothstep(.0,.07,abs(uv.x-.5)))*.36+step(abs(uv.x-.5),.07)*.3);
    float build=step(uv.y,bh); float win=step(.86,h(floor(uv*vec2(170.,80.))))*build*step(.02,uv.y);
    vec2 s=uv*vec2(90.,46.); float st=step(.988,h(floor(s)))*(.5+.5*sin(uT*2.+h(floor(s))*40.))*(1.-build);
    float edge=smoothstep(.012,.0,abs(uv.y-bh))*.6; v=st+win*.9+edge; c=mix(vec3(.8,.86,1.),vec3(1.,.74,.4),build);
    v*=smoothstep(0.,.1,uv.x)*smoothstep(1.,.9,uv.x); gl_FragColor=vec4(c*v*uOn,1.); return; }
  float vig=smoothstep(0.,.2,uv.x)*smoothstep(1.,.8,uv.x)*smoothstep(0.,.1,uv.y)*smoothstep(1.,.86,uv.y);
  gl_FragColor=vec4(c*v*uOn*vig*.95+vec3(.014,.014,.02),1.); }`;
function wallMat(mode, col, sky) {
  return new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOn: { value: 1 }, uMode: { value: mode }, uCol: { value: new THREE.Color(col) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: WALL_FRAG,
    transparent: !!sky, blending: sky ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: !sky, toneMapped: false });
}
function person(x, z, ry, k) {
  const g = new THREE.Group(), b = new THREE.Mesh(new THREE.CapsuleGeometry(.19, .8, 4, 12), personMat), hd = new THREE.Mesh(new THREE.SphereGeometry(.135, 14, 10), personMat);
  b.position.y = .82; b.scale.z = .7; hd.position.y = 1.6; g.add(b, hd); g.position.set(x, 0, z); g.rotation.y = ry; g.scale.setScalar(k); return g;
}
function makeRoom(i) {
  const col = i === 4 ? '#cfd9ff' : ACTS[i].col, open = i === 4, g = new THREE.Group(); g.position.set(POS[i][0], POS[i][1], 0);
  const add = m => (g.add(m), m);
  const slab = (w, h, d, x, y, z) => { const m = add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), shellMat)); m.position.set(x, y, z); return m; };
  const line = (pts, op = .6) => add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: hdr(col, 1.1), transparent: true, opacity: op, toneMapped: false })));
  slab(RW + .24, .12, RD, 0, -.06, 0);
  let wall;
  if (!open) {
    wall = add(new THREE.Mesh(new THREE.PlaneGeometry(RW, RH), wallMat(i, col))); wall.position.set(0, RH / 2, -RD / 2 + .01);
    slab(RW + .24, RH, .12, 0, RH / 2, -RD / 2 - .06); slab(.12, RH, RD, -RW / 2 - .06, RH / 2, 0); slab(.12, RH, RD, RW / 2 + .06, RH / 2, 0); slab(RW + .24, .12, RD, 0, RH + .06, 0);
    for (const sx of [-1, 1]) { const x = sx * (RW / 2 - .005); line([[x, 0, ZR - .6], [x, 2.3, ZR - .6], [x, 2.3, ZR + .6], [x, 0, ZR + .6]], .8); }
  } else {
    slab(RW + .24, .7, .12, 0, .35, -RD / 2 - .06); slab(.12, .7, RD, -RW / 2 - .06, .35, 0); slab(.12, .7, RD, RW / 2 + .06, .35, 0);
    wall = add(new THREE.Mesh(new THREE.PlaneGeometry(RW * 2.1, RH * 1.15), wallMat(4, col, true))); wall.position.set(0, RH * .575 + .3, -RD / 2 - 2.2);
  }
  const edges = add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(RW + .25, open ? .71 : RH + .13, RD + .01)), new THREE.LineBasicMaterial({ color: hdr(col, 1.1), transparent: true, opacity: .6, toneMapped: false })));
  edges.position.y = open ? .35 : RH / 2;
  const p = add(new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.83, .18, 72), plinthMat)); p.position.y = .05;
  const ring = add(new THREE.Mesh(new THREE.TorusGeometry(1.77, .012, 6, 160), addMat(ACTS[i].col, 1.3, .9))); ring.rotation.x = Math.PI / 2; ring.position.y = .145;
  const glow = add(new THREE.Mesh(new THREE.CircleGeometry(3.1, 48), new THREE.MeshBasicMaterial({ map: dot(), color: hdr(col, .55).lerp(new THREE.Color('#5f78ff'), .5), transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }))); glow.rotation.x = -Math.PI / 2; glow.position.y = .012;
  if (!open) {
    for (const sx of [-1, 1]) { // proyectores y su haz sobre el muro
      const px = sx * 1.7, py = RH - .3, pz = RD / 2 - .55, box = add(new THREE.Mesh(new THREE.BoxGeometry(.44, .2, .5), projMat)); box.position.set(px, py, pz);
      const x0 = sx < 0 ? -RW / 2 + .2 : -.5, x1 = sx < 0 ? .5 : RW / 2 - .2, y0 = .45, y1 = RH - .4, zb = -RD / 2 + .04, a = [px, py - .1, pz - .25];
      const v = new Float32Array([...a, x0, y0, zb, x1, y0, zb, ...a, x1, y0, zb, x1, y1, zb, ...a, x1, y1, zb, x0, y1, zb, ...a, x0, y1, zb, x0, y0, zb]);
      const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(v, 3));
      add(new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: hdr(col, 1), transparent: true, opacity: .03, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })));
    }
    const sy = RH - .2, sb = add(new THREE.Mesh(new THREE.BoxGeometry(.56, .12, .16), projMat)); sb.position.set(0, sy, 0); // sensor de profundidad
    const cone = add(new THREE.Mesh(new THREE.ConeGeometry(2.0, sy - .2, 48, 1, true), addMat('#ffffff', 1, .022))); cone.material.side = THREE.DoubleSide; cone.position.y = (sy + .2) / 2;
  }
  for (const [x, z, ry, k] of [[-2.55, 1.55, .7, 1], [2.45, 1.95, -.75, .95], [2.95, 1.35, -.9, .62]]) add(person(x, z, ry, k));
  const light = add(new THREE.PointLight(new THREE.Color(col).lerp(new THREE.Color('#ffffff'), .6), 0, 9, 1.5)); light.position.set(0, open ? 2.6 : RH - .9, 1.2);
  return { g, wall, edges, light, lv: 1 };
}
function makeRoute(scene) {
  const y0 = .07, pts = [[-12.6, y0], [-7.1, y0], [0, y0], [7.1, y0], [11.3, y0], [11.3, LV + y0], [3.9, LV + y0], [0, LV + y0], [-4.1, LV + y0], [-4.1, LV * 2 + y0], [0, LV * 2 + y0]].map(([x, y]) => new THREE.Vector3(x, y, ZR));
  const path = new THREE.CurvePath(); for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
  scene.add(new THREE.Mesh(new THREE.TubeGeometry(path, 420, .028, 6, false), addMat('#ffffff', 1.0, .6)));
  const N = 10, pm = new THREE.InstancedMesh(new THREE.SphereGeometry(.085, 10, 8), addMat('#ffffff', 2.4, 1), N); pm.frustumCulled = false; scene.add(pm);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 64), new THREE.MeshStandardMaterial({ color: '#09090d', roughness: .9 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -.13; scene.add(ground);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(26, 48), new THREE.MeshBasicMaterial({ map: dot(), color: hdr('#3b5bdb', .5), transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); halo.rotation.x = -Math.PI / 2; halo.position.set(0, -.12, 1); scene.add(halo);
  const q = new THREE.Quaternion();
  return { up(t) { for (let k = 0; k < N; k++) { path.getPointAt((t * .02 + k / N) % 1, _p); _p.y += .1; _s.setScalar(1 + .3 * Math.sin(t * 4 + k * 1.7)); _m.compose(_p, q, _s); pm.setMatrixAt(k, _m); } pm.instanceMatrix.needsUpdate = true; } };
}

export function start() {
  const track = $('#sc-track'), stage = $('#sc-stage'), canvas = $('#sc-gl'); if (!track || !stage || !canvas) return false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  let DPR = Math.min(devicePixelRatio || 1, mobile ? 1.75 : 1.5);
  renderer.setPixelRatio(DPR); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setClearColor('#05060a');
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .5, 600);
  scene.add(new THREE.HemisphereLight('#e6ecff', '#0a0c16', .7));
  const key = new THREE.DirectionalLight('#ffffff', 2.4); key.position.set(3, 5, 5); scene.add(key);
  const rim = new THREE.DirectionalLight('#6fa0ff', 1.6); rim.position.set(-4, 2.5, -3); scene.add(rim);
  const ptl = new THREE.PointLight('#ffd27a', 0, 5, 1.4); scene.add(ptl);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt); composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(4, 4), .6, .7, 1.0)); composer.addPass(new OutputPass());
  const rooms = POS.map((_, i) => { const R = makeRoom(i); scene.add(R.g); return R; }), route = makeRoute(scene);
  const S = [mazorca(), cazuela(), latas(), biblioteca(), plato()];
  S.forEach((s, i) => { s.b = 0; s.yaw = 0; s.yawV = 0; s.g.visible = false; s.g.position.set(POS[i][0], POS[i][1], 0); scene.add(s.g); });

  // interfaz
  const arc = $('#sc-arc'), panel = $('#sc-panel'), ui = $('#sc-ui'), chips = $('#sc-chips'), readEl = $('#sc-read'), tagBox = $('#sc-tags');
  const STEPS = [OVER, ...ACTS], NS = STEPS.length; stats.vis = [0, 0, 0, 0, 0];
  const goStep = i => { const top = track.getBoundingClientRect().top + scrollY, total = track.offsetHeight - innerHeight; scrollTo({ top: top + total * ((i + .3) / NS), behavior: 'smooth' }); };
  arc.innerHTML = STEPS.map((a, i) => `<li><button data-i="${i}" style="--c:${a.col}"><i>${a.n}</i><span>${a.t}</span></button></li>`).join('');
  arc.addEventListener('click', e => { const b = e.target.closest('button'); if (b) goStep(+b.dataset.i); });
  tagBox.innerHTML = ACTS.map((a, i) => `<button data-i="${i}" style="--c:${a.col}"><i>${a.n}</i><b>${a.place}</b><span>${a.st}</span></button>`).join('');
  tagBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) goStep(+b.dataset.i + 1); });
  const tags = [...tagBox.children];
  // en cada sala, etiquetas sobre el equipo que se instala
  const coBox = $('#sc-co'), SENS = ['Cámara de profundidad', 'Sensor de manos', 'Sensor de presencia', 'Pantallas táctiles'], WALLN = ['Muro de partículas', 'Muro con proyección', 'Proyección 360°', 'Muro de pantallas'];
  const CO = ACTS.map((a, i) => i < 4 ? [['Proyector', [-1.7, RH - .2, RD / 2 - .55]], [SENS[i], [0, RH - .14, 0]], [WALLN[i], [1.2, 3.25, -RD / 2]], ['Visitantes', [-2.55, 1.7, 1.55]]] : [['Pantalla LED', [1.3, .2, 1.3]], ['Vista al Zócalo', [-2.4, 3.5, -RD / 2 - 2.2]], ['Visitantes', [-2.55, 1.7, 1.55]]]);
  const coEls = CO.map(list => list.map(([txt]) => { const e = document.createElement('span'); e.innerHTML = `<i></i>${txt}`; coBox.appendChild(e); return e; }));
  let step = -1, active = -1, swapT = 0;
  function fillChips() {
    if (active < 0) { chips.innerHTML = touch ? ACTS.map((a, i) => `<button data-g="${i + 1}">${a.place}</button>`).join('') : ''; return; }
    const s = S[active];
    chips.innerHTML = (s.modes || []).map((m, i) => `<button data-m="${i}" class="${i === s.mode ? 'on' : ''}">${m}</button>`).join('') + (s.actions || []).map((a, i) => `<button data-a="${i}">${a.label}</button>`).join('');
  }
  chips.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.g) return goStep(+b.dataset.g); const s = S[active]; if (!s) return; if (b.dataset.m) { s.setMode(+b.dataset.m); fillChips(); } else s.actions[+b.dataset.a].run(); });
  function show(i) {
    step = i; active = i - 1; const a = STEPS[i]; if (i > 0) stats.vis[i - 1] = 1; panel.classList.add('out'); ui.classList.add('out'); clearTimeout(swapT);
    swapT = setTimeout(() => {
      panel.innerHTML = i === 0
        ? `<em>EL MUSEO · SEMINARIO 18, CENTRO HISTÓRICO</em><h3>Cinco espacios, cinco salas nuevas.</h3><p class="q"><b>Qué proponemos</b>Renovar la museografía completa: cada espacio se vuelve una sala digital, con proyección, pantallas y sensores.</p><p class="q"><b>Cómo se recorre</b>La línea de luz es la ruta: tres salas, biblioteca y terraza. Baja para entrar a cada una.</p>`
        : `<em>${a.place.toUpperCase()} · ${a.room.toUpperCase()}</em><h3>${a.st}</h3><p class="q"><b>Qué es</b>${a.es}</p><p class="q"><b>Qué hace el visitante</b>${a.hace}</p>` + (a.img ? `<figure class="hoy"><img src="../media/herdez/${a.img}.webp" alt="" loading="lazy"><figcaption>${a.place} hoy · foto: Fundación Herdez, CC BY-SA 4.0</figcaption></figure>` : '');
      $('#sc-name').textContent = a.piece; $('#sc-what').textContent = a.what; $('#sc-tech').innerHTML = a.tech.map(x => `<span>${x}</span>`).join('');
      $('#sc-hint').textContent = touch ? a.hintT : a.hint; fillChips(); panel.classList.remove('out'); ui.classList.remove('out');
    }, 220);
    [...arc.querySelectorAll('button')].forEach((b, j) => b.classList.toggle('on', j === i));
  }

  // puntero
  const ptr = { x: 0, y: 0, on: false, last: -9, down: false, drag: false, sx: 0, px: 0, t0: 0 }, win = { x: 0, y: 0 };
  const ndc = new THREE.Vector2(), caster = new THREE.Raycaster(), inv = new THREE.Matrix4(), ro = new THREE.Vector3(), rd = new THREE.Vector3(), tmp = new THREE.Vector3();
  addEventListener('pointermove', e => { win.x = e.clientX / innerWidth * 2 - 1; win.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  const setPtr = e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = -(e.clientY / innerHeight * 2 - 1); ptr.on = true; ptr.last = performance.now() / 1000; };
  stage.addEventListener('pointermove', e => {
    setPtr(e); if (!ptr.down) return;
    const dx = e.clientX - ptr.px; ptr.px = e.clientX; if (Math.abs(e.clientX - ptr.sx) > 7) ptr.drag = true;
    const s = S[active]; if (!ptr.drag || !s) return;
    if (s.onDrag) s.onDrag(dx); else { s.yaw += dx * .009; s.yawV = dx * .009; }
  });
  stage.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; setPtr(e); ptr.down = true; ptr.drag = false; ptr.sx = ptr.px = e.clientX; ptr.t0 = performance.now(); stage.style.cursor = 'grabbing'; });
  stage.addEventListener('pointerup', e => {
    if (ptr.down && !ptr.drag && performance.now() - ptr.t0 < 450 && !e.target.closest('button')) { const s = S[active]; if (s) { if (s.tap) s.tap(); else if (s.modes) { s.setMode((s.mode + 1) % s.modes.length); fillChips(); } } }
    ptr.down = false; stage.style.cursor = '';
  });
  stage.addEventListener('pointercancel', () => { ptr.down = false; });
  stage.addEventListener('pointerleave', () => { ptr.on = false; ptr.down = false; });

  let W = 0, H = 0, dist = 8.4, asp = 1.6, voKey = '';
  function resize() {
    const w = innerWidth, h = innerHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h; asp = w / h; voKey = '';
    dist = Math.max(asp > 1.2 ? 12.6 : 9.8, 4.2 / (.536 * asp)); camera.aspect = asp; camera.updateProjectionMatrix();
    renderer.setSize(w, h, false); composer.setPixelRatio(DPR); composer.setSize(w, h);
  }
  const pA = new THREE.Vector3(), tA = new THREE.Vector3(), pB = new THREE.Vector3(), tB = new THREE.Vector3(), pO = new THREE.Vector3(), tO = new THREE.Vector3(0, 6.3, 0);
  function roomPose(i, p, tg) { const far = asp > 1.2, ty = far ? 2.3 : 1.48, cy = S[i].camY || (far ? 2.8 : 1.75), dy = cy - ty; p.set(POS[i][0], POS[i][1] + cy, Math.sqrt(Math.max(1, dist * dist - dy * dy))); tg.set(POS[i][0], POS[i][1] + ty, 0); }
  let last = performance.now(), aS = .6, slow = 0, frames = 0, tick = 0, tagsOn = false, yawS = -.4, pitS = .17;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000), raw = (now - last) / 1000; last = now; const t = now / 1000;
    const tr = track.getBoundingClientRect(), vh = innerHeight, stageOn = tr.top < vh && tr.bottom > 0, heroOn = false, hk0 = stageOn ? clamp(tr.top / vh, 0, 1) : 1, hk = hk0 * hk0 * (3 - 2 * hk0);
    if (!stageOn && !heroOn) { if (tagsOn) { tagsOn = false; tagBox.classList.remove('on'); } coEls.forEach(els => els.forEach(el => { if (el._on) { el._on = false; el.classList.remove('on'); } })); return; }
    resize(); if (!W) return;
    // dónde está la cámara: -1 es el edificio completo, 0 a 4 cada espacio
    let camC = -1, s = 0, tt = 0;
    if (stageOn) {
      const total = Math.max(1, track.offsetHeight - vh), p = clamp(-tr.top / total, 0, .9999) * NS; s = Math.floor(p); tt = s < NS - 1 ? sstep(.72, 1, p - s) : 0;
      const want = tt > .5 ? s + 1 : s; if (want !== step) show(want); camC = s - 1 + tt;
    }
    const ov = clamp(-camC, 0, 1), wide = asp > 1;
    // de la portada (hk = 1) al recorrido (hk = 0) sin saltos
    const ox = wide ? -W * .2 * hk : 0, oy = wide ? H * .03 * hk : H * (.04 + .21 * hk), vk = ox.toFixed(1) + '|' + oy.toFixed(1);
    if (vk !== voKey) { voKey = vk; if (ox || oy) camera.setViewOffset(W, H, ox, oy, W, H); else camera.clearViewOffset(); camera.updateProjectionMatrix(); }
    // vista del edificio
    yawS += (-.3 - .14 * hk + win.x * .32 + Math.sin(t * .17) * .05 - yawS) * Math.min(1, dt * 2.5); pitS += (.17 - win.y * .07 - pitS) * Math.min(1, dt * 2.5);
    const dO = Math.max(15 / .78 / .536, 23 / (wide ? .52 + .08 * hk : .94) / (.536 * asp));
    pO.set(Math.sin(yawS) * Math.cos(pitS), Math.sin(pitS), Math.cos(yawS) * Math.cos(pitS)).multiplyScalar(dO).add(tO);
    if (ov >= 1) { camera.position.copy(pO); tmp.copy(tO); }
    else if (s === 0) { roomPose(0, pB, tB); const e = tt * tt * (3 - 2 * tt); camera.position.lerpVectors(pO, pB, e); tmp.lerpVectors(tO, tB, e); }
    else { roomPose(s - 1, pA, tA); if (tt > 0) { roomPose(s, pB, tB); camera.position.lerpVectors(pA, pB, tt); tmp.lerpVectors(tA, tB, tt); camera.position.z += Math.sin(Math.PI * tt) * dist * .55; } else { camera.position.copy(pA); tmp.copy(tA); } }
    camera.lookAt(tmp); camera.updateMatrixWorld();
    // presencia
    const real = stageOn && active >= 0 && ov < .5 && ptr.on && t - ptr.last < 4; aS += ((real ? 1 : .65) - aS) * Math.min(1, dt * 3);
    ptl.intensity = 0;
    S.forEach((sc, i) => {
      const near = ov > .5 || Math.abs(camC - i) < .8; sc.b = clamp(sc.b + (near ? dt * 2.4 : -dt * 4.5), 0, 1);
      const R = rooms[i]; R.lv += ((near ? 1 : .2) - R.lv) * Math.min(1, dt * 4);
      R.wall.material.uniforms.uT.value = t; R.wall.material.uniforms.uOn.value = R.lv; R.light.intensity = (i === 4 ? 2.4 : 7) * R.lv; R.edges.material.opacity = .2 + .45 * R.lv;
      sc.g.visible = sc.b > .002; if (!sc.g.visible) return;
      const mine = real && i === active;
      if (!(ptr.down && ptr.drag && i === active)) { sc.yaw += sc.yawV; sc.yawV *= .93; if (sc.face) { sc.yaw = Math.atan2(Math.sin(sc.yaw), Math.cos(sc.yaw)); sc.yaw += -sc.yaw * Math.min(1, dt * 2.4); } else sc.yaw += dt * .16; }
      sc.g.rotation.y = sc.yaw; sc.g.updateMatrixWorld();
      if (mine) ndc.set(ptr.x, ptr.y); else { tmp.copy(sc.ghost(t + i * 3.1)).applyMatrix4(sc.g.matrixWorld).project(camera); ndc.set(tmp.x, tmp.y); }
      caster.setFromCamera(ndc, camera); inv.copy(sc.g.matrixWorld).invert(); ro.copy(caster.ray.origin).applyMatrix4(inv); rd.copy(caster.ray.direction).transformDirection(inv);
      if (i === active && ov < .5) { ptl.position.copy(caster.ray.origin).addScaledVector(caster.ray.direction, camera.position.distanceTo(sc.g.position) - .9); ptl.intensity = 2.2 * aS * sc.b; }
      const bb = sc.b * sc.b * (3 - 2 * sc.b); sc.up({ t, dt, a: mine ? aS : .65, b: bb, ray: { o: ro, d: rd }, ndc, real: mine });
    });
    route.up(t);
    // etiquetas de los espacios, solo en la vista de edificio
    const showTags = ov > .6 && tr.top <= 2 && tr.bottom >= vh - 2;
    if (showTags !== tagsOn) { tagsOn = showTags; tagBox.classList.toggle('on', showTags); }
    if (showTags) tags.forEach((el, i) => { tmp.set(POS[i][0], POS[i][1] + (i === 4 ? 1.5 : RH) + .5, RD / 2).project(camera); el.style.transform = `translate(${((tmp.x * .5 + .5) * W).toFixed(1)}px,${((-tmp.y * .5 + .5) * H).toFixed(1)}px) translate(-50%,-100%)`; });
    const inRoom = stageOn && active >= 0 && ov < .02 && tt < .04 && tr.top <= 2 && tr.bottom >= vh - 2;
    coEls.forEach((els, i) => els.forEach((el, k) => {
      let on = inRoom && i === active;
      if (on) { const q = CO[i][k][1]; tmp.set(POS[i][0] + q[0], POS[i][1] + q[1], q[2]).project(camera); const sx = tmp.x * .5 + .5, sy = -tmp.y * .5 + .5; on = wide ? sx > .27 && sx < .7 && sy > .15 && sy < .92 : sx > .04 && sx < .7 && sy > .26 && sy < .6; if (on) el.style.transform = `translate(${(sx * W).toFixed(1)}px,${(sy * H).toFixed(1)}px) translate(-5px,-50%)`; }
      if (el._on !== on) { el._on = on; el.classList.toggle('on', on); }
    }));
    composer.render(dt);
    if (stageOn && ++tick % 8 === 0) { const h = active >= 0 ? S[active].read() : `<b>5</b> espacios en vivo · <b>10</b> boletos en ruta<br>Granos <b>${fmt(stats.granos)}</b> · Mezcla <b>${Math.round(stats.mezcla * 100)}%</b> · Latas <b>${stats.latas}</b> · Libros <b>${fmt(stats.libros)}</b>`; if (readEl.innerHTML !== h) readEl.innerHTML = h; }
    // si el equipo no puede, baja la resolución
    if (!document.hidden && raw < .5) { frames++; if (raw > 1 / 40) slow++; if (frames >= 120) { if (slow > 70 && DPR > .8) { DPR = Math.max(.8, DPR - .25); renderer.setPixelRatio(DPR); W = 0; } frames = 0; slow = 0; } }
  }
  document.body.classList.add('has-3d'); show(0); requestAnimationFrame(frame);
  return true;
}
