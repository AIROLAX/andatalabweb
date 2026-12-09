// Museo Fundación Herdez · propuesta de Andata Lab
// © 2026 Andata Lab (andatalab.com). Todos los derechos reservados. Prohibida su copia o reutilización sin autorización por escrito.
// Portada (WebGL), comparador hoy/propuesta, dibujos de museografía, data art y datos de la visita.

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Protección básica: sin menú de guardar ni arrastre sobre imágenes, video y lienzos.
addEventListener('contextmenu', e => { if (e.target.closest && e.target.closest('main img, main video, main canvas, .cmp, .g, .th, #sc-stage')) e.preventDefault(); });
addEventListener('dragstart', e => { if (e.target.closest && e.target.closest('img, video, canvas')) e.preventDefault(); });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TAU = Math.PI * 2;
const mobile = matchMedia('(max-width:760px)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// qué está en pantalla (para no dibujar lo que no se ve)
const seen = new WeakMap();
const io = new IntersectionObserver(es => es.forEach(e => seen.set(e.target, e.isIntersecting)), { rootMargin: '80px' });
const watch = el => { seen.set(el, true); io.observe(el); return el; };

/* ───────────── 1. PORTADA: maíces nativos (GLSL) ───────────── */
function hero() {
  const cv = $('#hero-gl'); if (!cv) return () => {};
  const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) { cv.style.display = 'none'; return () => {}; }
  const vs = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  const fs = `precision highp float;
uniform vec2 r; uniform float t; uniform vec2 m;
vec2 h2(vec2 p){ p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))); return fract(sin(p)*43758.5453); }
float h1(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5453); }
vec3 raza(float k){
  vec3 c=vec3(.97,.76,.26);
  c=mix(c,vec3(.98,.93,.80),step(.30,k));
  c=mix(c,vec3(.93,.50,.16),step(.48,k));
  c=mix(c,vec3(.64,.13,.11),step(.62,k));
  c=mix(c,vec3(.19,.22,.52),step(.76,k));
  c=mix(c,vec3(.36,.16,.40),step(.88,k));
  c=mix(c,vec3(.07,.06,.09),step(.95,k));
  return c;
}
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;
  vec2 p=uv*12.5; p.x+=t*.10; p.y+=sin(p.x*.22+t*.17)*.5;
  p.y*=1.25;
  vec2 ip=floor(p), fp=fract(p); float d1=9., d2=9.; vec2 id=ip; vec2 cv=vec2(0.);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 g=vec2(float(i),float(j)); vec2 o=h2(ip+g);
    o=.5+.26*sin(t*.42+6.2831*o);
    vec2 dd=g+o-fp; float d=dot(dd,dd);
    if(d<d1){ d2=d1; d1=d; id=ip+g; cv=dd; } else if(d<d2){ d2=d; }
  }
  float edge=sqrt(d2)-sqrt(d1);
  float k=fract(h1(id)+.22*sin(t*.07+id.x*.11+id.y*.07));
  vec3 col=raza(k);
  float dome=smoothstep(0.,.13,edge);
  vec3 n=normalize(vec3(-cv*2.3,.62+.5*dome));
  vec2 lp=m;
  vec3 L=normalize(vec3(lp-uv,.5));
  float diff=max(dot(n,L),0.);
  float spec=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),28.);
  float fall=exp(-1.7*length(uv-lp));
  vec3 c=col*(.04+1.05*diff*fall+.08*fall)*dome*(.42+.58*smoothstep(0.,.7,edge))+spec*.8*dome*fall;
  c+=col*.035*dome;
  c*=1.-.35*dot(uv,uv);
  c=pow(c,vec3(.92));
  gl_FragColor=vec4(c,1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.style.display = 'none'; return () => {}; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, 'r'), uT = gl.getUniformLocation(pr, 't'), uM = gl.getUniformLocation(pr, 'm');
  const sec = watch(cv.parentElement);
  let mx = .35, my = .12, tx = mx, ty = my, touched = 0;
  sec.addEventListener('pointermove', e => {
    const b = cv.getBoundingClientRect();
    tx = (e.clientX - b.left - b.width / 2) / b.height; ty = -(e.clientY - b.top - b.height / 2) / b.height; touched = performance.now();
  });
  function size() {
    const d = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
    const w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
  }
  return t => {
    if (!seen.get(sec)) return;
    size();
    if (performance.now() - touched > 2500) { const a = cv.width / cv.height; tx = Math.sin(t * .23) * a * .32 + a * .12; ty = Math.cos(t * .31) * .22 + .08; }
    mx += (tx - mx) * .05; my += (ty - my) * .05;
    gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, calm ? 4 : t); gl.uniform2f(uM, mx, my);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

/* ───────────── 2. HOY Y DESPUÉS ───────────── */
const sprites = {};
function sprite(rgb) {
  if (sprites[rgb]) return sprites[rgb];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, `rgba(${rgb},1)`); g.addColorStop(.35, `rgba(${rgb},.42)`); g.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (sprites[rgb] = c);
}
const GOLD = '255,196,84', WARM = '255,226,170', BLUE = '96,150,255', TEAL = '130,235,220', WHITE = '255,255,255', GREEN = '120,240,170', RED = '255,110,80';
// k: contexto con helpers en coordenadas de la foto (u,v de 0 a 1)
function kit(x, map, unit) {
  return {
    x, unit,
    P: (u, v) => map(u, v),
    glow(u, v, r, rgb, a = 1) { const [px, py] = map(u, v), R = r * unit; x.globalAlpha = a; x.drawImage(sprite(rgb), px - R, py - R, R * 2, R * 2); x.globalAlpha = 1; },
    line(pts, rgb, a, w) { x.strokeStyle = `rgba(${rgb},${a})`; x.lineWidth = w * unit; x.beginPath(); pts.forEach(([u, v], i) => { const [px, py] = map(u, v); i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke(); },
  };
}
const bez = (a, c, b, t) => [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]];

const SCENES = [
  { // Sala 1 · metate
    src: 'metate', ar: 16 / 9, dark: .8,
    t: 'Sala 1 · Metate interactivo',
    d: 'Un proyector ilumina el metate real y un sensor lee las manos. Al moler en el aire, el maíz de luz se muele y corre.',
    labs: [[.33, .26, 'Sensor de manos', BLUE], [.5, .6, 'Maíz de luz', GOLD], [.74, .5, 'Luz sobre el objeto real', WARM]],
    init() { const r = rng(7); this.p = Array.from({ length: mobile ? 150 : 260 }, () => ({ o: r(), s: .05 + r() * .09, w: (r() - .5), z: r() })); },
    draw(k, t, ptr) {
      k.glow(.7, .74, .3, WARM, .95); k.glow(.83, .46, .17, WHITE, .5); k.glow(.3, .5, .3, GOLD, .32);
      const x = k.x;
      for (let i = 0; i < 4; i++) { // ondas sobre la piedra
        const ph = (t * .22 + i / 4) % 1, [cx, cy] = k.P(.27, .565);
        x.strokeStyle = `rgba(${GOLD},${(1 - ph) * .7})`; x.lineWidth = .0035 * k.unit;
        x.beginPath(); x.ellipse(cx, cy, (.03 + ph * .26) * k.unit, (.03 + ph * .26) * k.unit * .2, -.13, 0, TAU); x.stroke();
      }
      const A = [.24, .56], C = [.5, .5], B = [.69, .73];
      for (const q of this.p) {
        const ph = (q.o + t * q.s) % 1; let [u, v] = bez(A, C, B, ph);
        const spread = .012 + ph * ph * .11; u += q.w * spread * 1.5; v += Math.sin(q.z * 40 + t * 1.3) * spread * .32 + (ph > .8 ? (q.z - .5) * .1 : 0);
        if (ptr) { const du = u - ptr[0], dv = v - ptr[1], d = Math.hypot(du, dv * .5); if (d < .14) { const f = (1 - d / .14); u += -dv * f * .22; v += du * f * .12; } }
        k.glow(u, v, .009 + q.z * .01, q.z > .82 ? WHITE : GOLD, Math.min(1, Math.sin(ph * Math.PI) * 1.6));
      }
      if (ptr) k.glow(ptr[0], ptr[1], .09, BLUE, .5);
    },
  },
  { // Sala 2 · cocina virreinal
    src: 'virreinal', ar: 3 / 2, dark: .86,
    t: 'Sala 2 · Muro interactivo',
    d: 'Proyección sobre el muro y el fogón de la cocina virreinal. Una cámara lee el cuerpo: con el brazo llevas los ingredientes del mole hasta la cazuela.',
    labs: [[.2, .16, 'Ingredientes de Mesoamérica', GOLD], [.83, .4, 'Ingredientes que llegaron por mar', BLUE], [.47, .76, 'Fogón con proyección', WARM]],
    init() {
      const r = rng(11), pot = [.455, .655];
      const mk = (a, c, rgb) => ({ a, c, b: pot, rgb, o: r(), s: .09 + r() * .07 });
      this.r = [mk([.0, .14], [.2, .02], GOLD), mk([.0, .46], [.22, .3], GOLD), mk([.12, .0], [.36, .2], GOLD), mk([.03, .8], [.22, .5], GOLD),
        mk([1, .12], [.7, .0], BLUE), mk([1, .5], [.72, .3], BLUE), mk([.84, .0], [.6, .22], BLUE), mk([1, .86], [.7, .56], BLUE)];
    },
    draw(k, t) {
      const x = k.x;
      k.glow(.5, .4, .34, WARM, .3); k.glow(.8, .6, .24, GREEN, .5); k.glow(.05, .41, .13, BLUE, .5); k.glow(.79, .16, .2, WHITE, .42);
      const beat = .75 + .25 * Math.sin(t * 2.2); k.glow(.455, .655, .13, WARM, beat); k.glow(.455, .655, .06, WHITE, .8);
      // talavera generativa
      const [cx, cy] = k.P(.5, .4), R = .15 * k.unit, n = 8;
      x.save(); x.translate(cx, cy); x.rotate(t * .06); x.lineWidth = .0028 * k.unit;
      for (let ring = 0; ring < 3; ring++) {
        const rr = R * (.38 + ring * .31), wob = .32 + .16 * Math.sin(t * .5 + ring * 1.7);
        x.strokeStyle = `rgba(${ring === 1 ? WHITE : BLUE},${.6 - ring * .12})`;
        x.beginPath();
        for (let i = 0; i <= n * 24; i++) { const a = i / (n * 24) * TAU, rad = rr * (1 + wob * Math.cos(a * n + ring * .8 + t * .3)); i ? x.lineTo(Math.cos(a) * rad, Math.sin(a) * rad) : x.moveTo(Math.cos(a) * rad, Math.sin(a) * rad); }
        x.stroke();
      }
      for (let i = 0; i < n; i++) { const a = i / n * TAU; x.drawImage(sprite(BLUE), Math.cos(a) * R * .72 - 9, Math.sin(a) * R * .72 - 9, 18, 18); }
      x.restore();
      for (const q of this.r) { // rutas
        const pts = []; for (let i = 0; i <= 28; i++) pts.push(bez(q.a, q.c, q.b, i / 28));
        k.line(pts, q.rgb, .2, .0022);
        for (let j = 0; j < 4; j++) {
          const ph = (q.o + j / 4 + t * q.s) % 1;
          for (let h = 0; h < 7; h++) { const [u, v] = bez(q.a, q.c, q.b, clamp(ph - h * .012, 0, 1)); k.glow(u, v, .011 - h * .0011, q.rgb, (1 - h / 7) * .95); }
        }
      }
    },
  },
  { // Sala 3 · cocina de 1959
    src: 'moderna', ar: 3 / 2, dark: .86,
    t: 'Sala 3 · Muro de azulejos',
    d: 'Mapping sobre los azulejos de la cocina de 1959. El muro se enciende por décadas y cuenta cómo cambió la despensa mexicana.',
    labs: [[.45, .26, 'Azulejos como muro de luz', TEAL], [.12, .4, 'La despensa, década por década', GOLD], [.9, .6, 'Octubre de 1959', WARM]],
    init() { const r = rng(23); this.n = Array.from({ length: 19 * 10 }, () => r()); },
    draw(k, t) {
      const x = k.x;
      k.glow(.325, .4, .11, WARM, .95); k.glow(.79, .4, .12, WARM, .7); k.glow(.47, .47, .06, WARM, .7); k.glow(.915, .34, .11, WHITE, .75);
      k.glow(.915, .49, .075, GOLD, .65 + .3 * Math.sin(t * 2.4)); k.glow(.64, .58, .1, WHITE, .35);
      // muro de azulejos
      const u0 = .112, v0 = .238, du = .0262, dv = .0372, cols = 19, rows = 10;
      const sweep = (t * .16) % 1.6 - .3;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const n = this.n[j * cols + i], d = i / cols + j * .03 - sweep;
        let a = Math.exp(-d * d * 60) * .9 + Math.max(0, Math.sin(t * (.6 + n * 1.6) + n * 40)) ** 6 * .5;
        if (a < .04) continue;
        const [px, py] = k.P(u0 + i * du, v0 + j * dv), w = du * k.unit * .9, h = dv * k.unit * .9;
        x.fillStyle = `rgba(${n > .8 ? WARM : TEAL},${clamp(a, 0, 1)})`; x.fillRect(px + w * .05, py + h * .05, w, h);
      }
      // arco del plafón
      const [cx, cy] = k.P(.5, .1); x.strokeStyle = `rgba(${TEAL},.55)`; x.lineWidth = .006 * k.unit;
      x.beginPath(); x.ellipse(cx, cy, .43 * k.unit, .06 * k.unit, 0, .12 * Math.PI, .88 * Math.PI); x.stroke();
      // el año, sobre el refrigerador
      const years = [1959, 1969, 1979, 1989, 1999, 2009, 2019, 2026], yi = Math.floor(t / 1.6) % years.length, fade = Math.min(1, ((t / 1.6) % 1) * 4);
      const [fx, fy] = k.P(.105, .64);
      x.fillStyle = `rgba(${GOLD},${fade})`; x.font = `800 ${Math.round(.062 * k.unit)}px Inter, system-ui, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(years[yi]), fx, fy);
      k.glow(.105, .64, .14, GOLD, .35);
    },
  },
  { // Biblioteca
    src: 'biblioteca', ar: 3 / 2, dark: .88,
    t: 'Biblioteca · Mesa de consulta',
    d: 'Proyección desde arriba y búsqueda por voz. Preguntas por un ingrediente y aparecen las recetas del acervo. Los libros no se tocan.',
    labs: [[.12, .22, 'Cada libro, un punto', GOLD], [.52, .13, 'Unidos por ingrediente', WHITE], [.5, .86, 'Pregunta en voz alta', BLUE]],
    init() {
      const r = rng(5), hub = [.555, .4]; this.hub = hub;
      const L = Array.from({ length: 30 }, () => [.01 + r() * .16, .07 + r() * .72]), R = Array.from({ length: 26 }, () => [.865 + r() * .13, .1 + r() * .66]);
      this.nodes = [...L, ...R];
      this.links = this.nodes.map((n, i) => ({ a: n, c: [(n[0] + hub[0]) / 2, Math.min(n[1], hub[1]) - .12 - r() * .14], b: hub, o: r(), s: .06 + r() * .08, rgb: r() > .78 ? RED : (r() > .5 ? WHITE : GOLD), side: i < 30 ? 0 : 1 }));
      this.cross = Array.from({ length: 16 }, () => { const a = L[Math.floor(r() * L.length)], b = R[Math.floor(r() * R.length)]; return { a, b, c: [.5, Math.min(a[1], b[1]) - .2 - r() * .1], o: r(), s: .05 + r() * .05 }; });
    },
    draw(k, t) {
      k.glow(.09, .45, .34, WARM, .42); k.glow(.93, .45, .3, WARM, .4); k.glow(this.hub[0], this.hub[1], .16, WARM, .85); k.glow(.5, .9, .4, BLUE, .22);
      for (const q of this.links) {
        const pts = []; for (let i = 0; i <= 20; i++) pts.push(bez(q.a, q.c, q.b, i / 20));
        k.line(pts, q.rgb, .16, .0016);
        const ph = (q.o + t * q.s) % 1, [u, v] = bez(q.a, q.c, q.b, ph); k.glow(u, v, .009, q.rgb, .95);
        k.glow(q.a[0], q.a[1], .011 + .004 * Math.sin(t * 2 + q.o * 30), q.rgb, .95);
        k.glow(q.a[0], 1.64 - q.a[1], .009, q.rgb, .22); // reflejo en la mesa
      }
      for (const q of this.cross) {
        const pts = []; for (let i = 0; i <= 24; i++) pts.push(bez(q.a, q.c, q.b, i / 24));
        k.line(pts, GOLD, .12, .0014);
        const ph = (q.o + t * q.s) % 1, [u, v] = bez(q.a, q.c, q.b, ph); k.glow(u, v, .008, WHITE, .9);
      }
    },
  },
  {
    src: 'fachada', ar: 3 / 2, dark: 0,
    t: 'Terraza · Mesa proyectada',
    d: 'Proyección desde arriba sobre la mesa de degustación. Cada visitante acerca su boleto con QR y su visita aparece servida en un plato de datos. Es una ilustración: aún no hay foto pública de la terraza. En «La casa hoy» se ve la fachada de Seminario 18.',
    labs: [[.5, .2, 'Proyección sobre la mesa', WHITE], [.82, .66, 'Un plato por visitante', BLUE]],
    init() {}, draw() {},
    // vista desde arriba de la mesa, dibujada en código
    paint(x, W, H, t, p) {
      const u = Math.min(W, H * 1.5) * .92, cx = W / 2, cy = H * .55, tw = u * .8, th = u * .44, COL = ['255,210,63', '226,84,58', '95,211,154', '91,147,245', '255,255,255'];
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.setLineDash([]); x.fillStyle = '#06070b'; x.fillRect(0, 0, W, H);
      const g = x.createRadialGradient(cx, cy, 0, cx, cy, u * .58); g.addColorStop(0, 'rgba(110,135,255,.3)'); g.addColorStop(1, 'rgba(110,135,255,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      const seats = [[-.24, -1], [.24, -1], [-.24, 1], [.24, 1], [-1, 0], [1, 0]].map(([a, b]) => b ? { x: cx + a * u, y: cy + b * th * .27, px: cx + a * u, py: cy + b * (th / 2 + u * .055), kx: cx + a * u * .64, ky: cy + b * th * .27, side: 0 } : { x: cx + a * tw * .39, y: cy, px: cx + a * (tw / 2 + u * .055), py: cy, kx: cx + a * tw * .39, ky: cy + u * .082, side: 1 });
      // visitantes alrededor
      for (const s of seats) { x.fillStyle = '#131722'; x.strokeStyle = 'rgba(255,255,255,.32)'; x.lineWidth = u * .0022; x.beginPath(); x.ellipse(s.px, s.py, u * (s.side ? .028 : .05), u * (s.side ? .05 : .028), 0, 0, TAU); x.fill(); x.stroke(); x.fillStyle = '#1d2230'; x.beginPath(); x.arc(s.px, s.py, u * .021, 0, TAU); x.fill(); x.stroke(); }
      // la mesa
      x.beginPath(); x.roundRect(cx - tw / 2, cy - th / 2, tw, th, th * .3); x.fillStyle = '#0d101a'; x.fill(); x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = u * .003; x.stroke();
      x.save(); x.clip(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
      if (p) { x.globalAlpha = .35; x.drawImage(sprite(WHITE), p[0] - u * .09, p[1] - u * .09, u * .18, u * .18); x.globalAlpha = 1; }
      // plato central: la visita de todos
      for (let k = 0; k < 5; k++) { const r = u * (.03 + .02 * k), n = 8 + k * 4; x.strokeStyle = `rgba(${COL[k]},.9)`; x.lineWidth = u * .0065; for (let i = 0; i < n; i++) { const a = i / n * TAU + t * (k % 2 ? -1 : 1) * (.12 + .03 * k); x.beginPath(); x.arc(cx, cy, r, a, a + TAU / n * .55); x.stroke(); } }
      seats.forEach((s, i) => {
        // un plato por visitante: cinco arcos, uno por espacio
        x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = u * .002; x.beginPath(); x.arc(s.x, s.y, u * .046, 0, TAU); x.stroke();
        for (let k = 0; k < 5; k++) { const f = .3 + .7 * Math.abs(Math.sin(i * 1.7 + k * 2.3 + t * .25)), a0 = k / 5 * TAU - Math.PI / 2 + i; x.strokeStyle = `rgba(${COL[k]},.95)`; x.lineWidth = u * .009; x.beginPath(); x.arc(s.x, s.y, u * .032, a0, a0 + TAU / 5 * .8 * f); x.stroke(); }
        x.fillStyle = '#fff'; x.beginPath(); x.arc(s.x, s.y, u * .006, 0, TAU); x.fill();
        // sus datos viajan al centro
        const dx = cx - s.x, dy = cy - s.y, dd = Math.hypot(dx, dy); x.setLineDash([u * .008, u * .012]); x.lineDashOffset = -t * u * .03; x.strokeStyle = 'rgba(255,255,255,.4)'; x.lineWidth = u * .0025; x.beginPath(); x.moveTo(s.x + dx / dd * u * .056, s.y + dy / dd * u * .056); x.lineTo(cx - dx / dd * u * .125, cy - dy / dd * u * .125); x.stroke(); x.setLineDash([]);
      });
      x.globalCompositeOperation = 'source-over';
      // boletos con QR sobre la mesa
      seats.forEach((s, i) => { const q = u * .036, c = q / 7, x0 = s.kx - q / 2, y0 = s.ky - q / 2; x.fillStyle = '#fff'; x.beginPath(); x.roundRect(x0 - c, y0 - c, q + c * 2, q + c * 2, c); x.fill(); x.fillStyle = '#0c0c0d'; for (let a = 0; a < 7; a++) for (let b = 0; b < 7; b++) { const eye = (a < 2 || a > 4) && b < 2 || a < 2 && b > 4; if (eye || (a * 7 + b * 13 + i * 29 + a * b) % 5 < 2) x.fillRect(x0 + a * c, y0 + b * c, c * .92, c * .92); } });
      x.restore();
      x.fillStyle = 'rgba(255,255,255,.55)'; x.font = `700 ${Math.max(9, u * .0135)}px Inter, system-ui, sans-serif`; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText('VISTA DESDE ARRIBA · ILUSTRACIÓN', W - u * .03, u * .045); x.textAlign = 'left';
    },
  },
];

function compare() {
  const box = $('#cmp'); if (!box) return () => {};
  const img = $('#cmp-img'), cv = $('#cmp-gl'), x = cv.getContext('2d'), line = $('#cmp-line'), labs = $('#cmp-labs');
  const L = document.createElement('canvas'), lx = L.getContext('2d'), M = document.createElement('canvas'), mx = M.getContext('2d');
  watch(box);
  let cur = 0, pos = 1, want = 0, hold = 0, ptr = null, W = 0, H = 0, labEls = [];
  const modeBox = $('#cmp-mode'), setMode = m => { want = m ? 0 : 1; hold = 0; if (modeBox) $$('button', modeBox).forEach(b => b.classList.toggle('on', (+b.dataset.m === 1) === !!m)); };
  if (modeBox) modeBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setMode(+b.dataset.m); });
  const photos = SCENES.map(s => { const i = new Image(); i.decoding = 'async'; i.src = `../media/herdez/${s.src}.webp`; return i; });
  SCENES.forEach(s => s.init());

  function setScene(i) {
    cur = i; const s = SCENES[i];
    img.src = photos[i].src; box.style.aspectRatio = mobile ? '' : String(s.ar);
    $('#cmp-t').textContent = s.t; $('#cmp-d').textContent = s.d;
    $$('#cmp-tabs button').forEach((b, j) => b.classList.toggle('on', j === i));
    labs.innerHTML = ''; labEls = s.labs.map(([u, v, txt, rgb]) => { const e = document.createElement('span'); e.className = 'lab'; e.innerHTML = `<i style="background:rgb(${rgb});box-shadow:0 0 10px rgb(${rgb})"></i>${txt}`; labs.appendChild(e); return e; });
    W = 0; pos = 1; setMode(true); hold = performance.now() + 700; if (modeBox) { modeBox.children[0].textContent = s.paint ? 'La casa hoy' : 'La sala hoy'; modeBox.children[1].textContent = s.paint ? 'Ilustración de la propuesta' : 'Con la propuesta'; }
  }
  let t0 = performance.now();
  $$('#cmp-tabs button').forEach(b => b.addEventListener('click', () => setScene(+b.dataset.s)));

  box.addEventListener('pointermove', e => { const b = box.getBoundingClientRect(); ptr = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; });
  box.addEventListener('pointerleave', () => { ptr = null; });

  setScene(0);
  return (t, dt) => {
    if (!seen.get(box)) return;
    const s = SCENES[cur], ph = photos[cur];
    const d = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.5), w = Math.round(box.clientWidth * d), h = Math.round(box.clientHeight * d);
    if (!w || !h) return;
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; L.width = M.width = Math.ceil(w / 2); L.height = M.height = Math.ceil(h / 2); }
    if (performance.now() > hold) pos += (want - pos) * Math.min(1, (dt || .016) * 3.2); if (Math.abs(want - pos) < .002) pos = want;
    cv.style.clipPath = `inset(0 0 0 ${pos * 100}%)`; cv.style.visibility = pos > .998 ? 'hidden' : '';
    if (s.paint) { s.paint(x, W, H, calm ? 3 : t, ptr && ptr[0] > pos ? [ptr[0] * W, ptr[1] * H] : null); s.labs.forEach(([u, v], i) => { const e = labEls[i]; if (!e) return; e.style.left = u * 100 + '%'; e.style.top = v * 100 + '%'; e.style.opacity = u > pos + .07 ? 1 : 0; }); return; }
    if (!ph.complete || !ph.naturalWidth) return;
    // misma geometría que object-fit:cover
    const sc = Math.max(W / ph.naturalWidth, H / ph.naturalHeight), dw = ph.naturalWidth * sc, dh = ph.naturalHeight * sc, dx = (W - dw) / 2, dy = (H - dh) / 2;
    const map = (u, v) => [(dx + u * dw) / 2, (dy + v * dh) / 2];
    // 1) la luz, a media resolución
    lx.globalCompositeOperation = 'source-over'; lx.fillStyle = '#000'; lx.fillRect(0, 0, L.width, L.height); lx.globalCompositeOperation = 'lighter';
    const p = ptr && ptr[0] > pos ? [(ptr[0] * W - dx) / dw, (ptr[1] * H - dy) / dh] : null;
    s.draw(kit(lx, map, dw / 2), calm ? 3 : t, p);
    // 2) la luz toma el color de la superficie real (luz × foto)
    mx.globalCompositeOperation = 'source-over'; mx.drawImage(L, 0, 0);
    mx.globalCompositeOperation = 'multiply'; mx.drawImage(ph, dx / 2, dy / 2, dw / 2, dh / 2);
    // 3) sala a oscuras + luz proyectada + un poco de bruma
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.drawImage(ph, dx, dy, dw, dh);
    x.fillStyle = `rgba(5,5,10,${s.dark})`; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter'; x.imageSmoothingQuality = 'high';
    x.globalAlpha = 1; x.drawImage(M, 0, 0, W, H); x.globalAlpha = .55; x.drawImage(M, 0, 0, W, H);
    x.globalAlpha = .3; x.drawImage(L, 0, 0, W, H); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    // etiquetas
    s.labs.forEach(([u, v], i) => {
      const px = (dx + u * dw) / W, py = (dy + v * dh) / H, e = labEls[i]; if (!e) return;
      e.style.left = px * 100 + '%'; e.style.top = py * 100 + '%';
      e.style.opacity = px > pos + .07 && px < .93 && py > .08 && py < .95 ? 1 : 0;
    });
  };
}

/* ───────────── 3. MUSEOGRAFÍA: dibujos de línea ───────────── */
function drawings() {
  const S = 60, OX = 215, OY = 178, C30 = Math.cos(Math.PI / 6), S30 = .5;
  const P = (x, y, z = 0) => [OX + (x - y) * C30 * S, OY + (x + y) * S30 * S - z * S];
  const pt = a => a.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
  const INK = '#0c0c0d', LIGHT = '#e0a21a', SENS = '#3f7de0';
  const poly = (pts, o = {}) => `<polygon points="${pt(pts)}" fill="${o.fill || 'none'}" fill-opacity="${o.fo ?? 1}" stroke="${o.stroke || INK}" stroke-width="${o.w || 1.4}" stroke-linejoin="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
  const seg = (a, b, o = {}) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="${o.stroke || INK}" stroke-width="${o.w || 1.4}" stroke-linecap="round" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''}/>`;
  const room = (w = 4, d = 3, h = 2.6) => poly([P(0, 0), P(w, 0), P(w, d), P(0, d)], { fill: '#fff' }) + poly([P(0, 0), P(w, 0), P(w, 0, h), P(0, 0, h)], { fill: '#fff' }) + poly([P(0, 0), P(0, d), P(0, d, h), P(0, 0, h)], { fill: '#fbfaf8' });
  const box = (x, y, z, w, d, h, o = {}) => {
    const f = o.fill || '#fff';
    return poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], { fill: f, ...o }) + poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], { fill: f, ...o }) + poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], { fill: f, ...o });
  };
  const beam = (src, quad, col = LIGHT) => poly(quad, { fill: col, fo: .28, stroke: col, w: 1.2 }) + quad.map(q => seg(src, q, { stroke: col, w: 1, dash: '3 4' })).join('') + box0(src, col);
  const box0 = (s, col) => `<rect x="${(s[0] - 7).toFixed(1)}" y="${(s[1] - 5).toFixed(1)}" width="14" height="9" rx="2" fill="${col}"/>`;
  const sensor = (x, y, z) => { const [a, b] = P(x, y, z); return `<circle cx="${a}" cy="${b}" r="4" fill="${SENS}"/><path d="M${a - 9} ${b + 9}a13 13 0 0 0 18 0M${a - 14} ${b + 14}a20 20 0 0 0 28 0" fill="none" stroke="${SENS}" stroke-width="1.3" stroke-linecap="round"/>`; };
  const person = (x, y) => { const f = P(x, y, 0), s = P(x, y, 1.38), hd = P(x, y, 1.62); return `<path d="M${f[0] - 7} ${f[1]}L${s[0] - 12} ${s[1] + 10}Q${s[0]} ${s[1] - 6} ${s[0] + 12} ${s[1] + 10}L${f[0] + 7} ${f[1]}Z" fill="#fff" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="${hd[0]}" cy="${hd[1]}" r="8" fill="#fff" stroke="${INK}" stroke-width="1.4"/>`; };
  const tag = (p, txt, col = INK, anchor = 'start') => `<text x="${p[0].toFixed(1)}" y="${p[1].toFixed(1)}" font-size="9.5" font-weight="700" letter-spacing="1.3" fill="${col}" text-anchor="${anchor}" font-family="Inter,system-ui,sans-serif">${txt.toUpperCase()}</text>`;
  const wallX = (x0, x1, z0, z1) => [P(x0, 0, z0), P(x1, 0, z0), P(x1, 0, z1), P(x0, 0, z1)];
  const wallY = (y0, y1, z0, z1) => [P(0, y0, z0), P(0, y1, z0), P(0, y1, z1), P(0, y0, z1)];
  const top = (x, y, w, d, z) => [P(x, y, z), P(x + w, y, z), P(x + w, y + d, z), P(x, y + d, z)];

  const D = [
    // 01 metate vivo
    () => room() + beam(P(.0, 1.5, 2.45), wallX(.5, 3.5, .5, 2.2)) + tag(P(2.1, 0, 2.36), 'Muro de milpa', LIGHT)
      + box(1.3, 1.15, 0, 1.7, .9, .78) + box(1.7, 1.35, .78, .9, .45, .12, { fill: '#ddd' })
      + beam(P(2.15, 1.6, 2.55), top(1.3, 1.15, 1.7, .9, .9)) + sensor(2.9, 1.2, 2.2) + person(2.4, 2.55)
      + tag(P(3.2, 2.3, .5), 'Metate real') + tag(P(3.05, 1.2, 2.32), 'Sensor', SENS),
    // 02 la gran mezcla
    () => room() + box(.5, .0, 0, 2.6, .7, .9) + box(.9, .05, .9, .5, .4, .3, { fill: '#ddd' }) + box(1.9, .05, .9, .6, .4, .22, { fill: '#ddd' })
      + beam(P(2.0, 2.9, 2.5), wallX(.4, 3.4, 1.25, 2.35)) + beam(P(2.9, 2.6, 2.5), top(.5, 0, 2.6, .7, .9))
      + sensor(.25, 2.0, 2.2) + person(1.9, 2.2) + tag(P(1.25, 0, 2.48), 'Rutas de ingredientes', LIGHT) + tag(P(3.3, .95, .55), 'Fogón real'),
    // 03 la despensa
    () => room() + box(.0, .0, 0, .8, .75, 1.75) + box(.8, .0, 0, 2.9, .65, .88) + box(.0, .75, 0, .65, 1.6, .88)
      + (() => { let s = ''; for (let i = 0; i <= 10; i++) s += seg(P(.9 + i * .28, 0, 1.0), P(.9 + i * .28, 0, 2.3), { stroke: LIGHT, w: .8 }); for (let j = 0; j <= 5; j++) s += seg(P(.9, 0, 1.0 + j * .26), P(3.7, 0, 1.0 + j * .26), { stroke: LIGHT, w: .8 }); return s; })()
      + beam(P(2.3, 2.95, 2.5), wallX(.9, 3.7, 1.0, 2.3)) + beam(P(1.8, 1.7, 2.55), [P(.8, .1, .3), P(.8, .65, .3), P(.8, .65, 1.6), P(.8, .1, 1.6)])
      + person(2.5, 2.0) + tag(P(1.6, 0, 2.44), 'Azulejos de luz', LIGHT) + tag(P(.02, .0, 1.95), 'Refrigerador', INK),
    // 04 el recetario infinito
    () => room() + box(.0, .3, 0, .35, 2.4, 2.2, { fill: '#f1efea' }) + (() => { let s = ''; for (let j = 1; j < 6; j++) s += seg(P(.35, .3, j * .37), P(.35, 2.7, j * .37), { w: .9 }); return s; })()
      + box(.9, .0, 0, 2.6, .3, 2.2, { fill: '#f1efea' }) + (() => { let s = ''; for (let j = 1; j < 6; j++) s += seg(P(.9, .3, j * .37), P(3.5, .3, j * .37), { w: .9 }); return s; })()
      + box(1.3, 1.2, 0, 1.9, 1.0, .76) + beam(P(2.25, 1.7, 2.55), top(1.3, 1.2, 1.9, 1.0, .76)) + sensor(3.4, 1.7, 1.5) + person(2.6, 2.6)
      + tag(P(3.4, 2.45, .45), 'Mesa de consulta') + tag(P(3.55, 1.7, 1.62), 'Voz', SENS),
    // 05 la mesa (terraza)
    () => {
      const sky = [[40, 150], [40, 96], [58, 96], [58, 62], [66, 44], [74, 62], [74, 96], [120, 96], [120, 80], [150, 62], [180, 80], [180, 96], [226, 96], [226, 62], [234, 44], [242, 62], [242, 96], [262, 96], [262, 150]];
      return `<polyline points="${pt(sky)}" fill="none" stroke="${INK}" stroke-width="1.1" stroke-dasharray="2 4"/>` + tag([150, 36], 'Catedral', INK, 'middle')
        + poly([P(0, 0), P(4, 0), P(4, 3), P(0, 3)], { fill: '#fff' })
        + poly([P(0, 0, .0), P(4, 0, 0), P(4, 0, .85), P(0, 0, .85)], { fill: 'none' }) + poly([P(0, 0, 0), P(0, 3, 0), P(0, 3, .85), P(0, 0, .85)], { fill: 'none' })
        + [1, 2, 3].map(i => seg(P(i, 0, 0), P(i, 0, .85), { w: .9 })).join('') + [1, 2].map(i => seg(P(0, i, 0), P(0, i, .85), { w: .9 })).join('')
        + box(1.0, 1.1, 0, 2.4, .9, .76) + seg(P(2.2, 1.55, .76), P(2.2, 1.55, 2.2), { w: 1.2 }) + beam(P(2.2, 1.55, 2.2), top(1.0, 1.1, 2.4, .9, .76))
        + person(1.5, 2.5) + person(2.9, 2.55) + tag(P(3.6, 2.25, .45), 'Mesa de degustación');
    },
  ];
  $$('[data-draw]').forEach(el => { el.innerHTML = `<svg viewBox="0 0 470 400" role="img" aria-label="Dibujo de intención de la estación">${D[+el.dataset.draw]()}</svg>`; });
}

/* ───────────── 4. DATA ART: una receta como constelación ───────────── */
function mole() {
  const cv = $('#mole'); if (!cv) return () => {};
  const x = cv.getContext('2d'); watch(cv);
  const A = ['Chile ancho', 'Chile mulato', 'Chile pasilla', 'Chipotle', 'Jitomate', 'Tomate verde', 'Cacao', 'Cacahuate', 'Pepita', 'Tortilla'];
  const B = ['Ajonjolí', 'Almendra', 'Pasas', 'Canela', 'Clavo', 'Pimienta', 'Comino', 'Anís', 'Ajo', 'Cebolla', 'Pan', 'Plátano macho'];
  const r = rng(3);
  const nodes = [...A.map((n, i) => ({ n, g: 0, i, k: A.length })), ...B.map((n, i) => ({ n, g: 1, i, k: B.length }))].map(q => ({ ...q, o: r(), s: .08 + r() * .08, j: r() }));
  const dust = Array.from({ length: mobile ? 120 : 260 }, () => ({ a: r() * TAU, rad: r(), s: .3 + r(), g: r() > .5 ? 0 : 1, z: r() }));
  let W = 0, H = 0, d = 1, ptr = null, stir = 0, spin = 0, last = null;
  cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); const p = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; if (last) stir = Math.min(1, stir + Math.hypot(p[0] - last[0], p[1] - last[1]) * 5); last = p; ptr = p; });
  cv.addEventListener('pointerleave', () => { ptr = null; last = null; });
  const COL = [GOLD, BLUE];
  return (t, dt) => {
    if (!seen.get(cv)) return;
    d = Math.min(devicePixelRatio || 1, 1.5); const w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return;
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; }
    const tall = H > W * .9; stir *= .97; spin += dt * (.25 + stir * 2.2);
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#0b0a0e'; x.fillRect(0, 0, W, H);
    const pot = [W / 2, H / 2], R = Math.min(W, H) * (tall ? .17 : .26), fs = Math.max(10.5 * d, Math.min(13.5 * d, W / 80));
    const pos = q => { const f = (q.i + .5) / q.k; return tall ? [W * (.1 + f * .8), q.g ? H * (.76 + (q.i % 2) * .045) : H * (.24 - (q.i % 2) * .045)] : [q.g ? W * (.8 + (q.i % 2) * .07) : W * (.2 - (q.i % 2) * .07), H * (.09 + f * .82)]; };
    let hot = null, best = 1e9;
    if (ptr) nodes.forEach(q => { const p = pos(q), dd = Math.hypot(p[0] - ptr[0] * W, p[1] - ptr[1] * H); if (dd < best && dd < Math.min(W, H) * .12) { best = dd; hot = q; } });
    x.globalCompositeOperation = 'lighter';
    // la olla
    x.drawImage(sprite(WARM), pot[0] - R * 1.9, pot[1] - R * 1.9, R * 3.8, R * 3.8);
    for (const q of dust) { const a = q.a + spin * q.s, rad = R * (.42 + q.rad * .7) * (1 + .06 * Math.sin(t * 2 + q.z * 9)); const s = (2 + q.z * 5) * d; x.globalAlpha = .25 + q.z * .6; x.drawImage(sprite(COL[q.g]), pot[0] + Math.cos(a) * rad - s, pot[1] + Math.sin(a) * rad * (tall ? 1 : .86) - s, s * 2, s * 2); }
    x.globalAlpha = 1;
    // rutas
    for (const q of nodes) {
      const a = pos(q), on = !hot || hot === q, c = tall ? [a[0], (a[1] + pot[1]) / 2] : [(a[0] + pot[0]) / 2, a[1]];
      x.strokeStyle = `rgba(${COL[q.g]},${on ? (hot ? .7 : .2) : .05})`; x.lineWidth = (hot === q ? 1.8 : 1) * d;
      x.beginPath(); x.moveTo(a[0], a[1]); x.quadraticCurveTo(c[0], c[1], pot[0], pot[1]); x.stroke();
      if (on) for (let j = 0; j < 3; j++) { const ph = (q.o + j / 3 + t * q.s * (1 + stir)) % 1, p = bez(a, c, pot, ph), s = (hot === q ? 7 : 4.5) * d; x.globalAlpha = Math.sin(ph * Math.PI); x.drawImage(sprite(COL[q.g]), p[0] - s, p[1] - s, s * 2, s * 2); }
      x.globalAlpha = on ? 1 : .3; const s = (hot === q ? 11 : 7) * d; x.drawImage(sprite(COL[q.g]), a[0] - s, a[1] - s, s * 2, s * 2); x.globalAlpha = 1;
    }
    // textos
    x.globalCompositeOperation = 'source-over'; x.textBaseline = 'middle';
    for (const q of nodes) {
      const a = pos(q), on = !hot || hot === q; x.font = `${hot === q ? 700 : 500} ${fs}px Inter, system-ui, sans-serif`; x.fillStyle = `rgba(255,255,255,${on ? (hot === q ? 1 : .8) : .25})`;
      if (tall) { x.save(); x.translate(a[0], a[1] + (q.g ? 12 : -12) * d); x.rotate(-Math.PI / 2.6); x.textAlign = q.g ? 'right' : 'left'; x.fillText(q.n, 0, 0); x.restore(); }
      else { x.textAlign = q.g ? 'left' : 'right'; x.fillText(q.n, a[0] + (q.g ? 14 : -14) * d, a[1]); }
    }
    x.globalAlpha = .55; x.drawImage(sprite('8,6,10'), pot[0] - R * .62, pot[1] - R * .5, R * 1.24, R * 1.1); x.globalAlpha = 1;
    x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = `800 ${fs * 2.1}px Inter, system-ui, sans-serif`; x.fillText('Mole', pot[0], pot[1] - fs * .2);
    x.font = `600 ${fs * .78}px Inter, system-ui, sans-serif`; x.fillStyle = 'rgba(255,255,255,.6)'; x.fillText(hot ? (hot.g ? 'LLEGÓ POR MAR' : 'MESOAMÉRICA') : '22 INGREDIENTES · 2 MUNDOS', pot[0], pot[1] + fs * 1.5);
    x.font = `700 ${fs * .8}px Inter, system-ui, sans-serif`;
    if (tall) { x.fillStyle = `rgb(${GOLD})`; x.fillText('MESOAMÉRICA', W / 2, H * .035); x.fillStyle = `rgb(${BLUE})`; x.fillText('LLEGARON POR MAR', W / 2, H * .965); }
    else { x.textAlign = 'left'; x.fillStyle = `rgb(${GOLD})`; x.fillText('MESOAMÉRICA', W * .035, H * .93); x.textAlign = 'right'; x.fillStyle = `rgb(${BLUE})`; x.fillText('LLEGARON POR MAR', W * .965, H * .93); }
  };
}

/* ───────────── 5. DATOS DE LA VISITA, ÍNDICE Y APP ───────────── */
function visit() {
  const secs = $$('section[data-k]'), bars = $('#hud-bars'), links = $$('.index a');
  const time = secs.map(() => 0); let total = 0; window.__visit = { t: time };
  bars.innerHTML = secs.map(s => `<div class="hb"><span>${s.dataset.k}</span><i><u></u></i><b>0 s</b></div>`).join('');
  const rows = $$('.hb', bars);
  const fmt = s => s < 60 ? Math.round(s) + ' s' : Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
  let prev = performance.now();
  setInterval(() => {
    const now = performance.now(), dt = Math.min(1, (now - prev) / 1000); prev = now;
    if (document.hidden) return;
    total += dt; const mid = innerHeight / 2; let cur = -1;
    secs.forEach((s, i) => { const b = s.getBoundingClientRect(); if (b.top <= mid && b.bottom > mid) cur = i; });
    if (cur >= 0) time[cur] += dt;
    const max = Math.max(...time, 1), top = time.indexOf(Math.max(...time));
    rows.forEach((r, i) => { $('u', r).style.width = (time[i] / max * 100) + '%'; $('b', r).textContent = fmt(time[i]); r.classList.toggle('top', i === top && time[i] > 0); });
    $('#hud-t').textContent = Math.floor(total / 60) + ':' + String(Math.floor(total % 60)).padStart(2, '0');
    if (time[top] > 0) $('#hud-m').textContent = secs[top].dataset.k;
    const id = cur >= 0 ? secs[cur].id : (scrollY > innerHeight ? 'siguiente' : '');
    links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + id));
  }, 500);
}
function app() {
  const box = $('#app'); if (!box) return;
  const rows = $$('.row', box), all = $('#app-all'), st = $('#app-s');
  const sync = () => { const n = rows.filter(r => r.classList.contains('on')).length; box.classList.toggle('off', n === 0); st.textContent = n === rows.length ? 'Todo en vivo' : n ? `${n} de ${rows.length} en vivo` : 'Museo apagado'; all.textContent = n ? 'Apagar todo' : 'Encender todo'; rows.forEach(r => { $('em', r).textContent = r.classList.contains('on') ? 'En vivo' : 'Apagada'; }); };
  rows.forEach(r => r.addEventListener('click', () => { r.classList.toggle('on'); sync(); }));
  all.addEventListener('click', () => { const any = rows.some(r => r.classList.contains('on')); rows.forEach(r => r.classList.toggle('on', !any)); sync(); });
  const season = ['rosca de Reyes', 'tamales', 'pescados de cuaresma', 'mole', 'pulque y quelites', 'elotes', 'frutas de verano', 'chiles en nogada', 'chiles en nogada', 'mole', 'pan de muerto', 'ponche y romeritos'];
  $('#app-season').textContent = season[new Date().getMonth()];
  const h = new Date().getHours() + new Date().getMinutes() / 60; let n = Math.round(clamp((h - 9) / 8, 0, 1) * 180);
  $('#app-n').textContent = n; setInterval(() => { if (h >= 9 && h < 17 && Math.random() < .3) $('#app-n').textContent = ++n; }, 4000);
}
function lazyVideo() {
  const vo = new IntersectionObserver(es => es.forEach(e => {
    const v = e.target;
    if (e.isIntersecting) { if (!v.dataset.on) { v.dataset.on = 1; $$('source', v).forEach(s => { s.src = s.dataset.src; }); v.load(); } v.play().catch(() => {}); } else v.pause();
  }), { rootMargin: '200px' });
  $$('video[data-lazy]').forEach(v => vo.observe(v));
}

/* ───────────── 6. MUNDO VIVO: un muro de azulejos que se genera en el momento ───────────── */
function vivo() {
  const cv = $('#vivo'); if (!cv) return () => {};
  const x = cv.getContext('2d'); watch(cv);
  const SEAS = [
    { n: 'Rosca de Reyes', c: ['246,239,224', '216,52,58', '47,158,99', '242,193,78'] },
    { n: 'Chiles en nogada', c: ['244,241,230', '63,154,87', '179,32,46', '201,162,90'] },
    { n: 'Pan de muerto', c: ['255,157,46', '224,56,154', '123,63,224', '255,215,106'] },
    { n: 'Ponche', c: ['232,69,91', '242,169,59', '160,60,110', '247,227,176'] },
  ];
  const now = new Date(), mo = now.getMonth();
  const st = { hora: clamp(now.getHours() + now.getMinutes() / 60, 9, 17), sea: mo === 0 ? 0 : mo === 7 || mo === 8 ? 1 : mo === 9 || mo === 10 ? 2 : 3, gente: 8 };
  const elH = $('#vv-hora'), elG = $('#vv-gente'), lbH = $('#vv-h'), lbG = $('#vv-g'), seaBox = $('#vv-sea'), rd = $('#vv-read');
  const hh = v => Math.floor(v) + ':' + String(Math.round((v % 1) * 60)).padStart(2, '0');
  const sync = () => { lbH.textContent = hh(st.hora); lbG.textContent = st.gente; [...seaBox.children].forEach((b, i) => b.classList.toggle('on', i === st.sea)); };
  seaBox.innerHTML = SEAS.map((s, i) => `<button data-i="${i}">${s.n}</button>`).join('');
  seaBox.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { st.sea = +b.dataset.i; sync(); } });
  elH.value = st.hora; elG.value = st.gente;
  elH.addEventListener('input', () => { st.hora = +elH.value; sync(); }); elG.addEventListener('input', () => { st.gente = +elG.value; sync(); }); sync();
  const r = rng(11), H1 = Array.from({ length: 900 }, () => r());
  const ppl = Array.from({ length: 31 }, () => ({ a: r() * TAU, b: r() * TAU, fa: .05 + r() * .09, fb: .04 + r() * .08, on: 0 }));
  let W = 0, H = 0, d = 1, n = 0, ptr = null, mix = SEAS[st.sea].c.map(c => c.split(',').map(Number)), tick = 0;
  cv.addEventListener('pointermove', e => { const b = cv.getBoundingClientRect(); ptr = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; });
  cv.addEventListener('pointerleave', () => { ptr = null; });
  const TINT = [[255, 190, 96], [255, 246, 228], [110, 140, 255]];
  return (t, dt) => {
    if (!seen.get(cv)) return;
    d = Math.min(devicePixelRatio || 1, 1.5); const w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return;
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; }
    n++; const tall = H > W * .8, cols = tall ? 9 : 18, s = W / cols, rows = Math.ceil(H / s), asp = W / H;
    // la paleta cambia poco a poco al cambiar de temporada
    const tg = SEAS[st.sea].c; for (let i = 0; i < 4; i++) { const c = tg[i].split(','); for (let k = 0; k < 3; k++) mix[i][k] += (c[k] - mix[i][k]) * Math.min(1, dt * 3); }
    const col = (i, a) => `rgba(${mix[i][0] | 0},${mix[i][1] | 0},${mix[i][2] | 0},${a})`;
    const day = (st.hora - 9) / 8, sun = .08 + day * .84;
    // quién está en la sala
    const P = []; ppl.forEach((p, i) => { p.on += ((i < st.gente ? 1 : 0) - p.on) * Math.min(1, dt * 3); if (p.on > .02) P.push([.5 + .46 * Math.sin(t * p.fa + p.a), .5 + .42 * Math.sin(t * p.fb + p.b), p.on]); });
    if (ptr) P.push([ptr[0], ptr[1], 1.4]);
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#0a090d'; x.fillRect(0, 0, W, H);
    x.lineCap = 'butt';
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const u = (i + .5) / cols, v = (j + .5) * s / H, id = (i * 31 + j * 57) % 900, h0 = H1[id], h1 = H1[(id + 211) % 900];
      let near = 0; for (const p of P) { const dx = (u - p[0]) * asp, dy = v - p[1], q = Math.exp(-(dx * dx + dy * dy) * 34) * p[2]; if (q > near) near = q; }
      const ph = t * (.07 + h1 * .06) + h0 * 4, fl = Math.floor(ph), fr = ph - fl, e = fr < .82 ? 0 : (fr - .82) / .18, turn = fl + e * e * (3 - 2 * e) + near * 1.0;
      const band = Math.exp(-Math.pow((u - sun) * 2.4 + (v - .5) * .5, 2)), lum = clamp(.42 + .5 * band + near * .9 + .1 * Math.sin(t * .6 + h0 * 9), .2, 1.25), k = Math.floor(h0 * 3), sz = s * (.94 + near * .05);
      x.save(); x.translate((i + .5) * s, (j + .5) * s); x.rotate(turn * Math.PI / 2); x.globalAlpha = Math.min(1, lum);
      x.fillStyle = col((k + 2) % 3 + (h1 > .86 ? 1 : 0), .2 + near * .2); x.fillRect(-sz / 2, -sz / 2, sz, sz);
      x.lineWidth = s * .2; x.strokeStyle = col(k % 3, 1);
      x.beginPath(); x.arc(-sz / 2, -sz / 2, sz / 2, 0, Math.PI / 2); x.stroke(); x.beginPath(); x.arc(sz / 2, sz / 2, sz / 2, Math.PI, Math.PI * 1.5); x.stroke();
      x.lineWidth = s * .05; x.strokeStyle = col(3, .95);
      x.beginPath(); x.arc(-sz / 2, -sz / 2, sz * .22, 0, Math.PI / 2); x.stroke(); x.beginPath(); x.arc(sz / 2, sz / 2, sz * .22, Math.PI, Math.PI * 1.5); x.stroke();
      if (h1 > .55) { x.fillStyle = col((k + 1) % 3, 1); x.beginPath(); x.arc(0, 0, s * .055, 0, TAU); x.fill(); }
      x.restore();
    }
    // la luz de la hora
    x.globalAlpha = 1; const a = day < .5 ? 0 : 1, f = day < .5 ? day * 2 : (day - .5) * 2, tc = [0, 1, 2].map(k => Math.round(TINT[a][k] + (TINT[a + 1][k] - TINT[a][k]) * f));
    x.globalCompositeOperation = 'overlay'; x.fillStyle = `rgba(${tc},${.16 + Math.abs(day - .5) * .34})`; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    for (const p of P) { const R = s * 1.7 * Math.min(1.2, p[2]); x.globalAlpha = .2 * Math.min(1, p[2]); x.drawImage(sprite(WHITE), p[0] * W - R, p[1] * H - R, R * 2, R * 2); }
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    if (rd && ++tick % 6 === 0) rd.textContent = `Cuadro ${n.toLocaleString('es-MX')} · ${hh(st.hora)} h · ${SEAS[st.sea].n.toLowerCase()} · ${st.gente + (ptr ? 1 : 0)} en sala`;
  };
}

/* ───────────── 7. SENSORES DE CUERPO: una persona frente al muro de partículas ───────────── */
function cuerpo() {
  const cv = $('#cuerpo'); if (!cv) return () => {};
  const x = cv.getContext('2d'); watch(cv);
  const G = { mezclar: ['MEZCLAR', 'círculos'], moler: ['MOLER', 'vaivén'], abrir: ['ABRIR', 'un trazo largo'] };
  const PAL = ['255,210,63', '255,110,80', '96,150,255', '196,128,255', '255,255,255'];
  const r = rng(7), COLS = mobile ? 30 : 76, ROWS = 38, P = [];
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const hx = (i + .5) / COLS, hy = (j + .5) / ROWS, band = (hx * 1.6 + hy * .9 + Math.sin(hy * 7 + hx * 3) * .12) % 1; P.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, c: r() < .18 ? Math.floor(r() * 5) : Math.floor(band * 5) % 5, s: .8 + r() * .4, h: 0, ph: r() * TAU }); }
  let W = 0, H = 0, d = 1, ptr = null, lastReal = -9, c = [.5, .3], bx = .5, wR = 1, ges = '', gesT = -9, sT = 0;
  const path = [];
  const setP = e => { const b = cv.getBoundingClientRect(); ptr = [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; lastReal = performance.now() / 1000; };
  cv.addEventListener('pointermove', setP); cv.addEventListener('pointerdown', setP); cv.addEventListener('pointerleave', () => { ptr = null; });
  // sin visitante, la demo ensaya los tres gestos
  const ghost = (t, asp) => { const k = t % 12, ry = .16, rx = ry / asp; if (k < 5) { const a = k * 4.4; return [.6 + rx * Math.cos(a), .3 + ry * Math.sin(a)]; } if (k < 9) return [.6 + rx * 1.5 * Math.sin((k - 5) * 7.4), .32 + .02 * Math.sin(k * 2)]; const f = (k - 9) / 3, e = f * f * (3 - 2 * f); return [.36 + .3 * e, .46 - .3 * e]; };
  function readGesture(t, asp) {
    while (path.length && t - path[0][2] > 1.5) path.shift();
    if (path.length < 8) return '';
    let L = 0, turn = 0, rev = 0, pa = null, sx = 0, x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (let i = 1; i < path.length; i++) {
      const dx = (path[i][0] - path[i - 1][0]) * asp, dy = path[i][1] - path[i - 1][1], l = Math.hypot(dx, dy); L += l;
      x0 = Math.min(x0, path[i][0] * asp); x1 = Math.max(x1, path[i][0] * asp); y0 = Math.min(y0, path[i][1]); y1 = Math.max(y1, path[i][1]);
      if (l < .004) continue;
      const a = Math.atan2(dy, dx); if (pa !== null) { let da = a - pa; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) < 2.2) turn += da; } pa = a;
      if (Math.abs(dx) > .006) { const sg = Math.sign(dx); if (sx && sg !== sx) rev++; sx = sg; }
    }
    const D = Math.hypot((path[path.length - 1][0] - path[0][0]) * asp, path[path.length - 1][1] - path[0][1]);
    if (L < .12) return '';
    if (Math.abs(turn) > Math.PI * 1.5 && D < L * .55) return 'mezclar';
    if (rev >= 2 && (y1 - y0) < (x1 - x0) * .5) return 'moler';
    if (D > L * .82 && L > .34) return 'abrir';
    return '';
  }
  // brazo de dos huesos: hombro, codo, mano
  const arm = (S, T, L1, L2, bend) => { const dx = T[0] - S[0], dy = T[1] - S[1], dd = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 1, L1 + L2 - .5), b = Math.atan2(dy, dx), a = Math.acos(clamp((L1 * L1 + dd * dd - L2 * L2) / (2 * L1 * dd), -1, 1)) * bend; return [[S[0] + Math.cos(b + a) * L1, S[1] + Math.sin(b + a) * L1], [S[0] + Math.cos(b) * dd, S[1] + Math.sin(b) * dd]]; };
  return (t, dt) => {
    if (!seen.get(cv)) return;
    d = Math.min(devicePixelRatio || 1, 1.5); const w = Math.round(cv.clientWidth * d), h = Math.round(cv.clientHeight * d); if (!w || !h) return;
    if (w !== W || h !== H) { W = cv.width = w; H = cv.height = h; }
    const asp = W / H, real = !!ptr && t - lastReal < 2.5, tg = real ? ptr : ghost(t, asp), px = c[0], py = c[1], kk = Math.min(1, dt * (real ? 16 : 9));
    c = [px + (tg[0] - px) * kk, py + (tg[1] - py) * kk];
    const vx = (c[0] - px) * W / Math.max(dt, .001), vy = (c[1] - py) * H / Math.max(dt, .001), sp = Math.hypot(vx, vy);
    if (t - sT > .03) { sT = t; path.push([c[0], c[1], t]); const g = readGesture(t, asp); if (g && (g === ges || t - gesT > .5)) { ges = g; gesT = t; } else if (!g && t - gesT > 1.6) ges = ''; }
    // partículas del muro: vuelven a su sitio y la mano las empuja y las arrastra
    const R = H * .27, cx = c[0] * W, cy = c[1] * H, damp = Math.exp(-3.4 * dt), hfade = Math.pow(.42, dt), cell = W / COLS;
    for (const p of P) {
      const dx = p.x * W - cx, dy = p.y * H - cy, dd = Math.hypot(dx, dy) || 1;
      p.vx += (p.hx - p.x) * dt * 7; p.vy += (p.hy - p.y) * dt * 7;
      if (dd < R) { const f = 1 - dd / R, A = f * (900 + sp * .8); p.vx += (dx / dd * A + vx * f * 2.6) * dt / W; p.vy += (dy / dd * A + vy * f * 2.6) * dt / H; if (f > p.h) p.h = f; }
      p.vx *= damp; p.vy *= damp; p.x += p.vx * dt; p.y += p.vy * dt; p.h *= hfade;
    }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.fillStyle = '#06070b'; x.fillRect(0, 0, W, H);
    x.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) {
      x.fillStyle = `rgb(${PAL[k]})`; x.globalAlpha = .4; x.beginPath();
      for (const p of P) { if (p.c !== k) continue; const rr = cell * .19 * p.s * (1 + .25 * Math.sin(t * 1.3 + p.ph)), qx = p.x * W, qy = p.y * H; x.moveTo(qx + rr, qy); x.arc(qx, qy, rr, 0, TAU); }
      x.fill();
      for (const p of P) { if (p.c !== k || p.h < .03) continue; x.globalAlpha = Math.min(1, p.h * 1.25); x.beginPath(); x.arc(p.x * W, p.y * H, cell * (.2 + .32 * p.h) * p.s, 0, TAU); x.fill(); }
    }
    x.globalAlpha = .3; x.drawImage(sprite(WHITE), cx - R, cy - R, R * 2, R * 2);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    // la persona
    const u = H * .092, bX = (bx += (clamp(c[0] + (c[0] > bx ? -.12 : .12) / asp, .12, .88) - bx) * Math.min(1, dt * 1.6)) * W, hipY = H * .99 - 3.3 * u, shY = hipY - 2.4 * u, sway = Math.sin(t * 1.4) * u * .05;
    const side = cx >= bX; wR += ((side ? 1 : 0) - wR) * Math.min(1, dt * 6);
    const SR = [bX + .95 * u, shY], SL = [bX - .95 * u, shY], restR = [bX + 1.25 * u, shY + 2.7 * u + sway], restL = [bX - 1.25 * u, shY + 2.7 * u - sway];
    const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], T = [cx, cy];
    const [ER, HR] = arm(SR, mix(restR, T, wR), 1.5 * u, 1.45 * u, 1), [EL, HL] = arm(SL, mix(restL, T, 1 - wR), 1.5 * u, 1.45 * u, -1);
    const head = [bX + (side ? .08 : -.08) * u, shY - 1.05 * u], hR = [bX + .5 * u, hipY], hL = [bX - .5 * u, hipY], kR = [bX + .6 * u, hipY + 1.7 * u], kL = [bX - .6 * u, hipY + 1.7 * u], fR = [bX + .68 * u, hipY + 3.3 * u], fL = [bX - .68 * u, hipY + 3.3 * u];
    const limbs = [[SR, ER], [ER, HR], [SL, EL], [EL, HL], [hR, kR], [kR, fR], [hL, kL], [kL, fL]];
    const shape = (lw, col) => { x.strokeStyle = x.fillStyle = col; x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = lw; for (const [a, b] of limbs) { x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); } x.beginPath(); x.moveTo(SL[0], SL[1]); x.lineTo(SR[0], SR[1]); x.lineTo(hR[0], hR[1]); x.lineTo(hL[0], hL[1]); x.closePath(); x.fill(); x.stroke(); x.beginPath(); x.arc(head[0], head[1], .55 * u + (lw - .62 * u) / 2, 0, TAU); x.fill(); };
    shape(.62 * u + 3 * d, 'rgba(150,170,210,.5)'); shape(.62 * u, '#0c0f18');
    const gc = '130,235,220';
    x.strokeStyle = `rgba(${gc},.95)`; x.lineWidth = 1.5 * d;
    for (const [a, b] of [...limbs, [SL, SR], [hL, hR], [[bX, shY], [bX, hipY]], [[bX, shY], head]]) { x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.stroke(); }
    x.fillStyle = '#fff'; for (const j of [head, SR, SL, ER, EL, HR, HL, hR, hL, kR, kL, fR, fL]) { x.beginPath(); x.arc(j[0], j[1], 2.6 * d, 0, TAU); x.fill(); }
    // la mano apunta, el muro responde
    const hand = side ? HR : HL;
    x.setLineDash([4 * d, 5 * d]); x.strokeStyle = 'rgba(255,255,255,.5)'; x.lineWidth = d; x.beginPath(); x.moveTo(hand[0], hand[1]); x.lineTo(cx, cy); x.stroke(); x.setLineDash([]);
    x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 1.3 * d; x.beginPath(); x.arc(cx, cy, R * .42, 0, TAU); x.stroke();
    x.fillStyle = '#fff'; x.beginPath(); x.arc(hand[0], hand[1], 4.4 * d, 0, TAU); x.fill();
    // lo que entiende el sistema
    const fs = Math.max(10 * d, Math.min(12.5 * d, W / 90)), tall = H > W * .7;
    x.fillStyle = 'rgba(6,7,11,.78)'; x.fillRect(0, 0, fs * 27, fs * 9.6); if (!tall) x.fillRect(W - fs * 15, 0, fs * 15, fs * 7.2); else x.fillRect(0, fs * 9.6, fs * 15, fs * 5.6);
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = `600 ${fs}px Inter, system-ui, sans-serif`;
    x.fillStyle = 'rgba(255,255,255,.62)'; x.fillText('SENSOR DE PROFUNDIDAD · 1 CUERPO · 13 PUNTOS', fs * 1.6, fs * 2.2);
    x.fillStyle = `rgb(${gc})`; x.fillText(real ? 'TU MANO' : 'DEMO', Math.min(cx + R * .5, W - fs * 6), clamp(cy - R * .5, fs * 4, H - fs));
    x.fillStyle = 'rgba(255,255,255,.5)'; x.fillText('GESTO LEÍDO', fs * 1.6, fs * 5);
    x.font = `800 ${fs * 2.7}px Inter, system-ui, sans-serif`; x.fillStyle = ges ? '#fff' : 'rgba(255,255,255,.28)'; x.fillText(ges ? G[ges][0] : '…', fs * 1.5, fs * 7.4);
    x.font = `600 ${fs}px Inter, system-ui, sans-serif`; let oy = tall ? fs * 10.4 : fs * 2.2; if (!tall) x.textAlign = 'right';
    for (const k of Object.keys(G)) { x.fillStyle = k === ges ? `rgb(${gc})` : 'rgba(255,255,255,.4)'; x.fillText(`${G[k][0]} · ${G[k][1]}`, tall ? fs * 1.6 : W - fs * 1.6, oy); oy += fs * 1.9; }
  };
}

/* ───────────── 8. BOLETO VIVO: un QR une toda la visita ───────────── */
function boleto() {
  const box = $('#tk'); if (!box) return;
  const qr = $('#tk-qr'), list = $('#tk-st'), cnt = $('#tk-n');
  if (qr) { // dibujo de un código, no un QR real
    const q = qr.getContext('2d'), N = 21, c = qr.width / N, r = rng(1914); q.fillStyle = '#fff'; q.fillRect(0, 0, qr.width, qr.height); q.fillStyle = '#0c0c0d';
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (r() > .52) q.fillRect(i * c, j * c, c + .5, c + .5);
    for (const [a, b] of [[0, 0], [N - 7, 0], [0, N - 7]]) { q.fillStyle = '#fff'; q.fillRect(a * c - c, b * c - c, 9 * c, 9 * c); q.fillStyle = '#0c0c0d'; q.fillRect(a * c, b * c, 7 * c, 7 * c); q.fillStyle = '#fff'; q.fillRect((a + 1) * c, (b + 1) * c, 5 * c, 5 * c); q.fillStyle = '#0c0c0d'; q.fillRect((a + 2) * c, (b + 2) * c, 3 * c, 3 * c); }
  }
  const S = [['1', 'Muro de partículas', 'Sala 1', '#ffd23f'], ['2', 'Mesa interactiva', 'Sala 2', '#e2543a'], ['3', 'Sala de data art', 'Sala 3', '#5fd39a'], ['4', 'Mesa táctil del acervo', 'Biblioteca', '#5b93f5'], ['5', 'Retrato de datos', 'Terraza', '#ffffff']];
  list.innerHTML = S.map(s => `<li style="--c:${s[3]}"><i>${s[0]}</i><span><b>${s[1]}</b><small>${s[2]}</small></span><em>pendiente</em></li>`).join('');
  const rows = $$('li', list), n = v => Math.round(v).toLocaleString('es-MX');
  const up = () => {
    const st = window.__stats || {}, vis = st.vis || [];
    const txt = [st.granos ? `${n(st.granos)} granos` : 'visitada', st.mezcla ? `mole al ${Math.round(st.mezcla * 100)}%` : 'visitada', st.latas ? `${n(st.latas)} latas` : 'visitada', st.libros ? `${n(st.libros)} libros` : 'visitada', st.plato ? 'plato descargado' : 'plato servido'];
    let k = 0; rows.forEach((r, i) => { const on = !!vis[i]; k += on; r.classList.toggle('on', on); $('em', r).textContent = on ? txt[i] : 'pendiente'; });
    cnt.textContent = `${k} de 5 espacios`;
  };
  up(); setInterval(up, 700);
}

/* ───────────── arranque ───────────── */
const safe = f => { try { return f(); } catch (e) { console.error(e); return () => {}; } };
drawings(); safe(visit); safe(app); safe(lazyVideo); safe(boleto);
if (matchMedia('(hover:none)').matches) $$('#tecnologia .demo-h p, #tecnologia .st-txt span, #cmp-d').forEach(e => { e.textContent = e.textContent.replace('Mueve el cursor', 'Desliza el dedo').replace('El cursor también cuenta', 'Tu dedo también cuenta'); });
const heroF = safe(hero), frames = [(t, dt) => { if (!document.body.classList.contains('try-3d')) heroF(t, dt); }, safe(compare), safe(mole), safe(vivo), safe(cuerpo)];
let before = performance.now();
function loop(now) {
  const dt = Math.min(.1, (now - before) / 1000); before = now;
  for (const f of frames) { try { f(now / 1000, dt); } catch (e) { console.error(e); } }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* esculturas 3D: se cargan aparte; si three.js o WebGL fallan, la página sigue con la lista de actos */
if ($('#sc-gl') && (() => { try { return !!document.createElement('canvas').getContext('webgl2'); } catch (e) { return false; } })()) {
  document.body.classList.add('try-3d');
  import('./esculturas.js?v=12').then(m => { if (!m.start()) throw new Error('sin escenario'); }).catch(e => { console.error(e); document.body.classList.remove('has-3d', 'try-3d'); });
}
