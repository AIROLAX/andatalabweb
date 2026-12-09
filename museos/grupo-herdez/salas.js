// © 2026 Andata Lab (andatalab.com). Todos los derechos reservados. Prohibida su copia o reutilización sin autorización por escrito.
// Cinco salas nuevas, renderizadas en vivo: una tecnología por sala. three.js + bloom.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const $ = (s, r = document) => r.querySelector(s);
const TOUCH = matchMedia('(hover:none)').matches;
const lerp = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const ROOMS = [
  { place: 'Sala 1', name: 'Muro de partículas', tech: ['Cámara de profundidad', 'Simulación de partículas', 'Proyección de muro a muro'],
    es: 'Un muro completo de proyección. Una cámara de profundidad lee el cuerpo de cada visitante y lo convierte en miles de granos de maíz de luz.',
    hace: 'Camina, levanta los brazos, baila: su silueta se forma y se deshace en partículas en tiempo real.',
    hint: 'Mueve el cursor: la persona te sigue y sube el brazo', hintT: 'Desliza el dedo: la persona te sigue',
    labs: [['Cámara de profundidad', [0, 4.42, -3.85]], ['Proyectores', [-3.4, 4.45, 1.4]], ['Muro de partículas', [4.1, 3.5, -4]]] },
  { place: 'Sala 2', name: 'Mesa interactiva', tech: ['Proyección cenital', 'Sensor de manos', 'Sonido espacial'],
    es: 'Una mesa larga donde la imagen se proyecta desde el techo. Un sensor lee las manos de todos al mismo tiempo, sin tocar nada.',
    hace: 'Acerca la mano y los ingredientes se van con ella. Entre varios arman la receta sobre la mesa.',
    hint: 'Mueve el cursor sobre la mesa · haz clic para mezclar', hintT: 'Desliza el dedo sobre la mesa · toca para mezclar',
    labs: [['Proyector cenital', [-1.3, 4.3, 0]], ['Sensor de manos', [1.3, 4.3, 0]], ['Mesa interactiva', [2.9, 1.25, .95]]] },
  { place: 'Sala 3', name: 'Sala de data art', tech: ['Proyección 360° en muros y piso', 'Datos en vivo', 'Sensor de presencia'],
    es: 'Una sala inmersiva: muros y piso son una sola imagen que se genera en el momento a partir de datos del museo.',
    hace: 'Entra y la imagen reacciona a dónde está. Cada cierto tiempo cambia el tema: el maíz, el acervo, la gente de hoy.',
    hint: 'Mueve el cursor: la imagen te sigue · haz clic para cambiar los datos', hintT: 'Desliza el dedo: la imagen te sigue · toca para cambiar los datos',
    labs: [['Proyectores de muro', [-3.6, 4.45, 1.2]], ['Proyección en piso', [2.6, .25, 2.2]], ['Sensor de presencia', [0, 4.45, -1]]] },
  { place: 'Biblioteca', name: 'Mesa táctil del acervo', tech: ['Mesa táctil multiusuario', 'Muro de pantallas táctiles', 'Acervo digitalizado'],
    es: 'Los 7,200 títulos de la biblioteca, digitalizados. Una mesa táctil para varias personas y un muro de pantallas para explorarlos.',
    hace: 'Toca un libro y se abre su ficha. Busca por ingrediente, región o año y manda la receta a su teléfono.',
    hint: 'Pasa el cursor por la mesa · haz clic para abrir un libro', hintT: 'Desliza el dedo por la mesa · toca para abrir un libro',
    labs: [['Pantallas táctiles', [-3.3, 3.35, -3.9]], ['Mesa táctil', [2.6, 1.2, 1.1]], ['Varios usuarios a la vez', [-2.3, 1.95, 1.3]]] },
  { place: 'Terraza', name: 'Retrato de datos', tech: ['Detección de rostro', 'Pantalla LED', 'Boleto con QR'],
    es: 'Una pantalla que detecta el rostro y lo dibuja con puntos de luz. No identifica a nadie ni guarda la imagen.',
    hace: 'Se para frente a la pantalla, mueve la cabeza y su retrato se arma con lo que hizo en el museo. Se lo lleva con un QR.',
    hint: 'Mueve el cursor: el rostro gira contigo', hintT: 'Desliza el dedo: el rostro gira contigo',
    labs: [['Cámara de rostro', [1.3, 4.3, -1.6]], ['Pantalla LED', [2.85, 1.15, -1.5]], ['Vista al Zócalo', [-3.6, 2.6, -6]]] },
];

const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 h22(vec2 p){ float n=h21(p); return vec2(n,h21(p+n+17.1)); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*vn(p); p=p*2.03+vec2(1.7,9.2); a*=.5; } return s; }
float sdSeg(vec2 p,vec2 a,vec2 b){ vec2 pa=p-a,ba=b-a; float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.); return length(pa-ba*h); }
`;
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }';
const T = { value: 0 };
const sm = (fs, uniforms = {}, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 vUv; uniform float uT;' + NOISE + fs, uniforms: { uT: T, ...uniforms }, toneMapped: false, side: THREE.DoubleSide, ...extra });

// ---------- sala 1: muro de partículas ----------
const FS_PART = `
uniform vec4 uSeg[7]; uniform float uRad[7]; uniform float uA;
float body(vec2 p){ float d=1e3; for(int i=0;i<7;i++){ d=min(d,sdSeg(p,uSeg[i].xy,uSeg[i].zw)-uRad[i]); } return d; }
vec3 layer(vec2 p,float n,float seed){
  vec2 g=p*n, id=floor(g), f=fract(g)-.5;
  vec2 o=(h22(id+seed)-.5)*.42+.1*vec2(sin(uT*1.3+h21(id)*6.28),cos(uT*1.1+h21(id+3.)*6.28));
  vec2 c=(id+.5+o)/n; float d=body(c);
  float ins=smoothstep(.015,-.03,d), edge=exp(-abs(d)*16.);
  o+=normalize(vec2(vn(c*9.+uT*.6)-.5,vn(c*9.-uT*.6+4.)-.5)+1e-3)*edge*.12;
  float r=length(f-o), size=mix(.12,.24,ins)+edge*.08;
  float dotv=smoothstep(size,size*.3,r);
  float tw=.5+.5*sin(uT*2.+h21(id+7.)*6.28);
  vec3 cold=mix(vec3(.10,.17,.6),vec3(.42,.12,.62),h21(id+1.))*(.6+.9*tw)*(.35+.9*fbm(c*3.+uT*.08));
  vec3 warm=mix(vec3(1.,.74,.14),vec3(1.,.95,.82),h21(id+2.))*(1.5+.6*tw);
  if(h21(id+5.)>.86) warm=vec3(.75,.2,.85)*1.6;
  return (mix(cold,warm,ins)+vec3(1.,.45,.12)*edge*.8)*dotv;
}
void main(){
  vec2 p=vec2(vUv.x*uA,vUv.y);
  vec3 c=layer(p,36.,0.)+layer(p+.013,61.,9.)*.75;
  float d=body(p); c+=vec3(1.,.62,.15)*exp(-max(d,0.)*8.)*.07;
  c*=smoothstep(0.,.06,vUv.y)*smoothstep(1.,.93,vUv.y);
  gl_FragColor=vec4(c,1.);
}`;
// ---------- sala 2: mesa interactiva ----------
const FS_MESA = `
uniform vec2 uHand; uniform float uHit; uniform float uA;
void main(){
  vec2 p=vec2(vUv.x*uA,vUv.y), hp=vec2(uHand.x*uA,uHand.y);
  vec3 c=vec3(.012,.016,.04)+.035*fbm(p*3.+uT*.05);
  float dh=length(p-hp);
  for(int i=0;i<10;i++){
    float fi=float(i);
    vec2 q=vec2(.27+fi*.242+.05*sin(uT*.4+fi),.5+.3*sin(fi*2.4+uT*.3));
    vec2 toH=hp-q; float pull=exp(-length(toH)*2.1); q+=toH*pull*.6;
    float d=length(p-q);
    vec3 k=mod(fi,2.)<1.?vec3(1.,.74,.16):vec3(.25,.5,1.); if(mod(fi,5.)>3.5) k=vec3(1.,.25,.2);
    c+=k*(smoothstep(.1,.085,d)*.5+smoothstep(.012,0.,abs(d-.125))*.9+exp(-d*9.)*.22);
    c+=k*exp(-sdSeg(p,q,hp)*95.)*pull*1.3;
  }
  c+=vec3(1.)*smoothstep(.014,0.,abs(dh-.09-.02*sin(uT*4.)))*1.5+vec3(1.,.9,.7)*exp(-dh*14.)*.6;
  c+=vec3(1.,.8,.4)*smoothstep(.025,0.,abs(dh-uHit*1.3))*max(0.,1.-uHit)*1.8;
  vec2 g=p*42.; float tw=h21(floor(g)); c+=vec3(.5,.62,1.)*smoothstep(.14,0.,length(fract(g)-.5))*step(.78,tw)*(.14+.7*exp(-dh*4.));
  c*=smoothstep(0.,.03,vUv.x)*smoothstep(1.,.97,vUv.x)*smoothstep(0.,.06,vUv.y)*smoothstep(1.,.94,vUv.y);
  gl_FragColor=vec4(c,1.);
}`;
const FS_AMB = `
uniform vec3 uC; uniform float uK;
void main(){ float f=fbm(vUv*vec2(4.,1.6)+vec2(uT*.03,0.)); vec2 g=vUv*vec2(120.,44.); float d=step(.9,h21(floor(g)))*smoothstep(.3,0.,length(fract(g)-.5));
  vec3 c=uC*(smoothstep(.3,.8,f)*.85+d*1.1)*uK*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.8,vUv.y); gl_FragColor=vec4(c,1.); }`;
// ---------- sala 3: data art ----------
const FS_DATA = `
uniform vec2 uP; uniform float uSet; uniform vec2 uS; uniform vec2 uO; uniform float uK;
vec3 pal(float t){ vec3 d=uSet<.5?vec3(0.,.1,.22):(uSet<1.5?vec3(.56,.44,.3):vec3(.28,0.,.5)); return .5+.5*cos(6.2831*(t+d)); }
void main(){
  vec2 p=vUv*uS+uO; float t=uT*.11;
  vec2 w=vec2(fbm(p*1.1+t),fbm(p*1.1-t+4.));
  vec2 dp=p-uP; w+=.5*exp(-dot(dp,dp)*1.2)*vec2(-dp.y,dp.x);
  vec2 w2=vec2(fbm(p*1.5+w*2.3+vec2(1.7,9.2)+t*.7),fbm(p*1.5+w*2.3+vec2(8.3,2.8)-t*.6));
  float f=fbm(p*1.3+w2*2.7);
  vec3 c=pal(f*1.3+w2.y*.5); c=mix(vec3(dot(c,vec3(.33))),c,1.5); c=max(c,0.)*(.06+1.3*smoothstep(.3,.8,f));
  c+=pal(f+.3)*pow(1.-abs(sin(f*26.+w.x*9.)),16.)*.8;
  vec2 g=p*70.+w2*6.; c+=c*step(.84,h21(floor(g)))*smoothstep(.32,0.,length(fract(g)-.5))*2.6;
  c+=vec3(1.)*exp(-dot(dp,dp)*5.)*.12;
  gl_FragColor=vec4(c*uK,1.);
}`;
// ---------- biblioteca: muro de pantallas ----------
const FS_COVERS = `
uniform float uO;
void main(){ vec2 g=vec2(vUv.x*3.,vUv.y*6.+uT*.06*(mod(uO,2.)<1.?1.:-1.)+uO*3.); vec2 id=floor(g), f=fract(g);
  float h=h21(id+uO*7.); vec3 k=h<.3?vec3(1.,.74,.16):(h<.5?vec3(.9,.25,.2):(h<.75?vec3(.25,.45,1.):(h<.9?vec3(.3,.8,.55):vec3(.92,.9,.85))));
  float card=step(.07,f.x)*step(f.x,.93)*step(.05,f.y)*step(f.y,.95);
  float lines=step(.62,f.y)*step(f.y,.66)*step(.18,f.x)*step(f.x,.7)+step(.52,f.y)*step(f.y,.55)*step(.18,f.x)*step(f.x,.55);
  float on=.35+.65*step(.82,h21(id+floor(uT*.5)));
  vec3 c=k*card*(.32*on)+vec3(1.)*lines*card*.5*on; c*=smoothstep(0.,.02,vUv.x)*smoothstep(1.,.98,vUv.x);
  gl_FragColor=vec4(c,1.); }`;
const FS_SKY = `
void main(){ float y=vUv.y; vec3 c=mix(vec3(.5,.22,.16),vec3(.05,.07,.2),smoothstep(.12,.6,y)); c=mix(c,vec3(.01,.012,.04),smoothstep(.5,1.,y));
  c+=vec3(1.,.55,.25)*exp(-abs(y-.14)*9.)*.25; vec2 g=vUv*vec2(420.,160.); c+=vec3(.8,.85,1.)*step(.988,h21(floor(g)))*smoothstep(.45,0.,length(fract(g)-.5))*smoothstep(.5,.95,y)*1.2;
  gl_FragColor=vec4(c*.55,1.); }`;

function boot(cfg) {
  const box = $(cfg.box), cv = $(cfg.cv); if (!box || !cv) return;
  const ui = !!cfg.ui, labBox = ui ? $('#sv-labs') : null, tabs = ui ? [...document.querySelectorAll('#sv-tabs button')] : [], capEl = ui ? null : $('#hero-cap');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { box.classList.add('no-gl'); return; }
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setClearColor('#04050a');
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1.6, .1, 80);
  const composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .7, .82);
  composer.addPass(new RenderPass(scene, cam)); composer.addPass(bloom); composer.addPass(new OutputPass());
  scene.add(new THREE.HemisphereLight('#aab6ff', '#05060a', .5));

  const RW = 12, RH = 4.6, RD = 8;
  const dark = new THREE.MeshStandardMaterial({ color: '#0b0c12', roughness: .85 });
  const pmat = new THREE.MeshStandardMaterial({ color: '#2a2d3b', roughness: .55 });
  const metal = new THREE.MeshStandardMaterial({ color: '#23252e', roughness: .4, metalness: .6 });
  const lens = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10);
  function person(h = 1.7) {
    const g = new THREE.Group(), add = (geo, x, y, sz = 1) => { const m = new THREE.Mesh(geo, pmat); m.position.set(x, y, 0); m.scale.z = sz; g.add(m); return m; };
    add(cap(.17, .42), 0, 1.18, .62); add(cap(.16, .1), 0, .9, .65);
    const head = add(new THREE.SphereGeometry(.115, 16, 12), 0, 1.61); head.scale.y = 1.15;
    add(cap(.075, .72), -.09, .43); add(cap(.075, .72), .09, .43);
    const arm = x => { const p = new THREE.Group(); p.position.set(x, 1.42, 0); const u = new THREE.Mesh(cap(.05, .52), pmat); u.position.y = -.31; p.add(u); g.add(p); return p; };
    const aL = arm(-.25), aR = arm(.25); aL.rotation.z = -.12; aR.rotation.z = .12;
    const sh = new THREE.Mesh(new THREE.CircleGeometry(.42, 20), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .55, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.renderOrder = 4; g.add(sh);
    g.scale.setScalar(h / 1.7); g.userData = { aL, aR, head }; return g;
  }
  const put = (g, x, z, ry = 0, h = 1.7) => { const p = person(h); p.position.set(x, 0, z); p.rotation.y = ry; g.add(p); return p; };
  function shell(g, { floorOp = .8, walls = true } = {}) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(RW + 8, RD + 10), new THREE.MeshStandardMaterial({ color: '#0a0b11', roughness: .78, metalness: 0, transparent: floorOp < 1, opacity: floorOp }));
    f.rotation.x = -Math.PI / 2; f.position.z = 1; f.renderOrder = 2; g.add(f);
    if (!walls) return;
    const mk = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dark); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
    mk(RW, RH, 0, RH / 2, -RD / 2 - .02, 0); mk(RD, RH, -RW / 2 - .02, RH / 2, 0, Math.PI / 2); mk(RD, RH, RW / 2 + .02, RH / 2, 0, -Math.PI / 2);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), dark); c.rotation.x = Math.PI / 2; c.position.y = RH; g.add(c);
  }
  // superficie con imagen + su reflejo en el piso
  function surf(g, mat, w, h, x, y, z, ry = 0, mirror = true) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m);
    if (mirror) { const r = m.clone(); r.position.y = -y; r.scale.y = -1; g.add(r); }
    return m;
  }
  function projector(g, x, y, z, tx, ty, tz, col = '#ffffff', spread = 1.1, op = .05) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .2, .42), metal); b.position.set(x, y, z); g.add(b);
    const l = new THREE.Mesh(new THREE.SphereGeometry(.055, 10, 8), lens); l.position.set(x, y - .1, z); g.add(l);
    const a = new THREE.Vector3(x, y - .1, z), t = new THREE.Vector3(tx, ty, tz), len = a.distanceTo(t);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(spread, len, 28, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.position.copy(a).lerp(t, .5); cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), t.clone().sub(a).normalize()); g.add(cone);
  }
  function sensor(g, x, y, z, w = .7) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, .09, .1), metal); b.position.set(x, y, z); g.add(b);
    for (const dx of [-.22, 0, .22]) { const d = new THREE.Mesh(new THREE.SphereGeometry(.026, 8, 6), new THREE.MeshBasicMaterial({ color: dx ? '#ff4030' : '#ffffff' })); d.position.set(x + dx * w / .7, y, z + .055); g.add(d); }
  }
  const light = (g, col, x, y, z, i = 26, d = 14) => { const l = new THREE.PointLight(col, i, d, 1.6); l.position.set(x, y, z); g.add(l); return l; };

  const ptr = { x: .5, y: .5, t: -9, hit: 9, click: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3();
  const onPlane = (y, out) => { ndc.set(ptr.x * 2 - 1, -(ptr.y * 2 - 1)); ray.setFromCamera(ndc, cam); const k = (y - ray.ray.origin.y) / ray.ray.direction.y; return k > 0 ? out.copy(ray.ray.direction).multiplyScalar(k).add(ray.ray.origin) : null; };

  const builders = [
    // 1 · muro de partículas
    g => {
      shell(g);
      const WW = 11.4, WH = 4.2, Y0 = .15;
      const seg = Array.from({ length: 7 }, () => new THREE.Vector4()), rad = new Float32Array(7);
      const mat = sm(FS_PART, { uSeg: { value: seg }, uRad: { value: rad }, uA: { value: WW / WH } });
      surf(g, mat, WW, WH, 0, Y0 + WH / 2, -RD / 2);
      surf(g, sm(FS_AMB, { uC: { value: new THREE.Color('#3d4bff') }, uK: { value: .9 } }), RD - .6, WH, -RW / 2, Y0 + WH / 2, 0, Math.PI / 2);
      surf(g, sm(FS_AMB, { uC: { value: new THREE.Color('#7a3dff') }, uK: { value: .9 } }), RD - .6, WH, RW / 2, Y0 + WH / 2, 0, -Math.PI / 2);
      sensor(g, 0, 4.42, -3.9, 1); projector(g, -3.2, 4.4, 1.6, -3, 2.3, -4, '#8fa0ff', 1.9, .01); projector(g, 3.2, 4.4, 1.6, 3, 2.3, -4, '#8fa0ff', 1.9, .01);
      const me = put(g, 0, .2, Math.PI), a = put(g, -4.2, 1.6, Math.PI + .25, 1.62), b = put(g, 4.4, 2.1, Math.PI - .3, 1.76), kid = put(g, 3.5, 1.5, Math.PI - .2, 1.2);
      const L = light(g, '#ffc24a', 0, 2.4, -2.6, 30, 12); light(g, '#4a5cff', 0, 3, 2, 10, 16);
      let px = 0, raise = 0; const K = 2, k = K / WH;
      const P = (bx, by) => [(px + bx * K + WW / 2) / WH, (.12 + by * K) / WH];
      const S = (i, a0, b0, r) => { const A = P(a0[0], a0[1]), B = P(b0[0], b0[1]); seg[i].set(A[0], A[1], B[0], B[1]); rad[i] = r * k; };
      return (t, dt, tx, ty) => {
        px = lerp(px, clamp((tx - .5) * 9.5, -4, 4), 1 - Math.pow(.02, dt)); raise = lerp(raise, clamp(1.25 - ty * 1.5, 0, 1), 1 - Math.pow(.01, dt));
        const sway = Math.sin(t * 1.1) * .04, aR = .14 + 2.45 * raise, aL = .14 + 1.6 * raise * (.55 + .45 * Math.sin(t * .9));
        me.position.x = px; me.userData.aR.rotation.z = aL; me.userData.aL.rotation.z = -aR; // de espaldas: su derecha es nuestra izquierda
        S(0, [sway, 1.61], [sway, 1.63], .13); S(1, [sway * .6, 1.36], [0, .93], .17); S(2, [-.22, 1.42], [.22, 1.42], .07);
        S(3, [.25, 1.42], [.25 + .62 * Math.sin(aR), 1.42 - .62 * Math.cos(aR)], .055); S(4, [-.25, 1.42], [-.25 - .62 * Math.sin(aL), 1.42 - .62 * Math.cos(aL)], .055);
        S(5, [.09, .86], [.12, .04], .08); S(6, [-.09, .86], [-.12, .04], .08);
        L.position.x = px; kid.userData.aL.rotation.z = -1.9 - .4 * Math.sin(t * 2.2); a.rotation.y = Math.PI + .25 + .05 * Math.sin(t * .6); b.userData.head.rotation.y = .3 * Math.sin(t * .5);
      };
    },
    // 2 · mesa interactiva
    g => {
      shell(g, { floorOp: 1 });
      const TW = 6, TD = 2.2, TY = .96, hand = new THREE.Vector2(.5, .5), hit = { value: 9 };
      const body = new THREE.Mesh(new THREE.BoxGeometry(TW + .12, .12, TD + .12), metal); body.position.y = TY - .07; g.add(body);
      const base = new THREE.Mesh(new THREE.BoxGeometry(TW - 1.2, TY - .14, .7), dark); base.position.y = (TY - .14) / 2; g.add(base);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), sm(FS_MESA, { uHand: { value: hand }, uHit: hit, uA: { value: TW / TD } })); top.rotation.x = -Math.PI / 2; top.position.y = TY; g.add(top);
      for (const [mat, x, ry, w] of [[sm(FS_AMB, { uC: { value: new THREE.Color('#ff7a2a') }, uK: { value: .8 } }), 0, 0, RW - .6]]) surf(g, mat, w, 4.2, x, 2.25, -RD / 2, ry, false);
      surf(g, sm(FS_AMB, { uC: { value: new THREE.Color('#2a55ff') }, uK: { value: .7 } }), RD - .6, 4.2, -RW / 2, 2.25, 0, Math.PI / 2, false);
      surf(g, sm(FS_AMB, { uC: { value: new THREE.Color('#ffb02a') }, uK: { value: .7 } }), RD - .6, 4.2, RW / 2, 2.25, 0, -Math.PI / 2, false);
      projector(g, -1.5, 4.45, 0, -1.5, TY, 0, '#ffe2b0', 1.6, .028); projector(g, 1.5, 4.45, 0, 1.5, TY, 0, '#ffe2b0', 1.6, .028); sensor(g, 0, 4.5, 0, .9);
      const L = light(g, '#ffb040', 0, 1.9, 0, 22, 9); light(g, '#3a4cff', 0, 3.4, 3, 8, 14);
      const ppl = [put(g, -2.45, 1.62, Math.PI), put(g, 2.2, 1.65, Math.PI, 1.6), put(g, -.5, -1.62, 0, 1.75), put(g, 1.5, -1.58, 0, 1.25), put(g, -3.6, .1, Math.PI / 2, 1.68)];
      return (t, dt, tx, ty, clicked) => {
        const p = onPlane(TY, tmp); let hx = .5 + .34 * Math.sin(t * .5), hy = .5 + .3 * Math.sin(t * .83);
        if (p && Math.abs(p.x) < TW / 2 + .6 && Math.abs(p.z) < TD / 2 + .6 && tx > -1) { hx = clamp(p.x / TW + .5, .03, .97); hy = clamp(-p.z / TD + .5, .05, .95); }
        hand.x = lerp(hand.x, hx, 1 - Math.pow(.004, dt)); hand.y = lerp(hand.y, hy, 1 - Math.pow(.004, dt));
        if (clicked) hit.value = 0; hit.value += dt * .9;
        const wx = (hand.x - .5) * TW, wz = -(hand.y - .5) * TD; L.position.set(wx, 1.7, wz);
        ppl.forEach((q, i) => { const d = Math.hypot(q.position.x - wx, q.position.z - wz), reach = clamp(1.9 - d * .7, 0, 1.25); q.userData.aR.rotation.x = -reach * (i === 4 ? .5 : 1); q.userData.aL.rotation.x = -.25 - .2 * Math.sin(t + i); });
      };
    },
    // 3 · sala de data art
    g => {
      shell(g, { floorOp: 1 });
      const P = new THREE.Vector2(6, 2), set = { value: 0 }, mk = (sx, sy, ox, oy, k) => sm(FS_DATA, { uP: { value: P }, uSet: set, uS: { value: new THREE.Vector2(sx, sy) }, uO: { value: new THREE.Vector2(ox, oy) }, uK: { value: k } });
      surf(g, mk(12, 4.6, 0, 0, .5), RW, RH, 0, RH / 2, -RD / 2, 0, false);
      surf(g, mk(8, 4.6, -8, 0, .44), RD, RH, -RW / 2, RH / 2, 0, Math.PI / 2, false);
      surf(g, mk(8, 4.6, 12, 0, .44), RD, RH, RW / 2, RH / 2, 0, -Math.PI / 2, false);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD + 3), mk(12, 11, 0, -11, .26)); fl.rotation.x = -Math.PI / 2; fl.position.set(0, .02, 1.5); fl.renderOrder = 3; g.add(fl);
      projector(g, -3.6, 4.45, 1.4, -3.6, 2.3, -4, '#ffffff', 2, .006); projector(g, 3.6, 4.45, 1.4, 3.6, 2.3, -4, '#ffffff', 2, .006); sensor(g, 0, 4.52, -1, .8);
      const L = light(g, '#ff9a3a', 0, 2.4, -2.4, 26, 13), L2 = light(g, '#6a6cff', 0, 1.2, 2.5, 10, 12);
      const ppl = [put(g, -1.2, .4, Math.PI), put(g, -.55, .55, Math.PI + .2, 1.58), put(g, 3.3, -1.2, Math.PI - .4, 1.74), put(g, -4.1, 1.6, Math.PI / 2 + .5, 1.66), put(g, 1.6, 2.2, Math.PI, 1.22)];
      const cols = ['#ff9a3a', '#6aa0ff', '#4affb0'];
      return (t, dt, tx, ty, clicked) => {
        if (clicked) { set.value = (set.value + 1) % 3; L.color.set(cols[set.value]); }
        P.x = lerp(P.x, tx * 12, 1 - Math.pow(.02, dt)); P.y = lerp(P.y, (1 - ty) * 4.6, 1 - Math.pow(.02, dt));
        L.intensity = 24 + 5 * Math.sin(t * .7); L2.intensity = 9 + 3 * Math.sin(t * .45 + 1);
        ppl[0].userData.aR.rotation.z = 1.2 + .5 * Math.sin(t * .8); ppl[4].userData.aL.rotation.z = -2 - .3 * Math.sin(t * 1.7); ppl[2].userData.head.rotation.y = .4 * Math.sin(t * .4);
        return ['Datos: maíz · 64 razas', 'Datos: acervo · 7,200 títulos', 'Datos: visitantes de hoy'][set.value];
      };
    },
    // 4 · mesa táctil del acervo
    g => {
      shell(g, { floorOp: .86 });
      const TW = 4.6, TD = 2.2, TY = .92, CW = 1024, CH = 490, COLS = 12, ROWS = 5;
      const c2 = document.createElement('canvas'); c2.width = CW; c2.height = CH; const x = c2.getContext('2d');
      const tex = new THREE.CanvasTexture(c2); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(TW + .16, .1, TD + .16), metal); frame.position.y = TY - .055; g.add(frame);
      for (const sx of [-1.5, 1.5]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(.5, TY - .1, 1.2), dark); leg.position.set(sx, (TY - .1) / 2, 0); g.add(leg); }
      const top = new THREE.Mesh(new THREE.PlaneGeometry(TW, TD), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); top.rotation.x = -Math.PI / 2; top.position.y = TY; g.add(top);
      for (let i = 0; i < 5; i++) { const sx = (i - 2) * 1.75; surf(g, sm(FS_COVERS, { uO: { value: i } }), 1.35, 2.9, sx, 2.1, -RD / 2 + .05); const fr = new THREE.Mesh(new THREE.BoxGeometry(1.45, 3, .06), metal); fr.position.set(sx, 2.1, -RD / 2 + .01); g.add(fr); }
      const L = light(g, '#8fb0ff', 0, 2, .2, 16, 8); light(g, '#ffd27a', 0, 2.6, -2.8, 14, 10);
      const ppl = [put(g, -1.3, 1.6, Math.PI), put(g, 1.5, 1.62, Math.PI, 1.6), put(g, .3, -1.6, 0, 1.72), put(g, -2.9, -3.1, Math.PI + .2, 1.66), put(g, 3.5, -3.05, Math.PI, 1.28)];
      ppl[3].userData.aL.rotation.x = -1.5; ppl[4].userData.aR.rotation.x = -2;
      const PAL = ['#ffbd29', '#e2543a', '#3f73ff', '#4fcf8f', '#ebe6d9'], hash = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
      const CATS = ['Recetarios', 'Ingredientes', 'Regiones', 'Historia', 'Bebidas'];
      let hov = -1, open = 17, last = -1, lastOpen = -1, tick = 0;
      const cell = i => { const gx = 26, gy = 64, cw = (CW - gx * 2) / COLS, ch = (CH - gy - 22) / ROWS; return [gx + (i % COLS) * cw, gy + Math.floor(i / COLS) * ch, cw, ch]; };
      function paint(t) {
        x.fillStyle = '#060810'; x.fillRect(0, 0, CW, CH);
        x.font = '700 22px Inter, system-ui, sans-serif'; x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.fillText('ACERVO DIGITAL · 7,200 TÍTULOS', 28, 33);
        x.font = '600 14px Inter, system-ui, sans-serif'; let cx = 450; CATS.forEach((c, i) => { const w = x.measureText(c).width + 26; x.fillStyle = i === Math.floor(t / 4) % 5 ? '#ffbd29' : 'rgba(255,255,255,.14)'; x.beginPath(); x.roundRect(cx, 18, w, 28, 14); x.fill(); x.fillStyle = i === Math.floor(t / 4) % 5 ? '#0b0c10' : '#fff'; x.fillText(c, cx + 13, 33); cx += w + 8; });
        for (let i = 0; i < COLS * ROWS; i++) {
          const [a, b, w, h] = cell(i), on = i === hov, k = on ? 3 : 7, col = i === 17 ? '#ffbd29' : PAL[Math.floor(hash(i) * 5)];
          x.globalAlpha = open >= 0 && i !== open ? .28 : (on ? 1 : .78); x.fillStyle = col; x.beginPath(); x.roundRect(a + k, b + k, w - k * 2, h - k * 2, 6); x.fill();
          x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(a + k + 8, b + h * .56, (w - k * 2 - 16) * (.5 + .4 * hash(i + 9)), 4); x.fillRect(a + k + 8, b + h * .56 + 9, (w - k * 2 - 16) * (.3 + .3 * hash(i + 4)), 3);
          if (on) { x.globalAlpha = 1; x.strokeStyle = '#fff'; x.lineWidth = 3; x.beginPath(); x.roundRect(a + 1.5, b + 1.5, w - 3, h - 3, 8); x.stroke(); }
        }
        x.globalAlpha = 1;
        if (open >= 0) {
          const [a, b, w] = cell(open), right = a < CW / 2, px = right ? a + w + 10 : a - 330, py = clamp(b - 30, 60, CH - 230), col = open === 17 ? '#ffbd29' : PAL[Math.floor(hash(open) * 5)];
          x.fillStyle = 'rgba(10,12,22,.96)'; x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 2; x.beginPath(); x.roundRect(px, py, 320, 212, 14); x.fill(); x.stroke();
          x.fillStyle = col; x.beginPath(); x.roundRect(px + 16, py + 16, 104, 150, 6); x.fill();
          x.fillStyle = 'rgba(255,255,255,.55)'; x.font = '700 11px Inter, system-ui, sans-serif'; x.fillText('FICHA DIGITAL', px + 136, py + 28);
          x.fillStyle = '#fff'; x.font = '700 19px Inter, system-ui, sans-serif'; x.fillText(open === 17 ? 'Recetario de 1831' : 'Título del acervo', px + 136, py + 56);
          x.font = '500 13px Inter, system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.7)'; x.fillText(open === 17 ? 'El más antiguo del acervo' : 'N.º ' + (1000 + Math.floor(hash(open) * 6200)), px + 136, py + 80);
          x.fillStyle = 'rgba(255,255,255,.18)'; for (let l = 0; l < 4; l++) x.fillRect(px + 136, py + 104 + l * 14, 160 - l * 22, 5);
          x.fillStyle = '#fff'; x.beginPath(); x.roundRect(px + 16, py + 176, 288, 24, 12); x.fill(); x.fillStyle = '#0b0c10'; x.font = '700 12px Inter, system-ui, sans-serif'; x.fillText('Enviar receta a mi teléfono  →', px + 30, py + 189);
        }
        // otros usuarios tocando la mesa
        for (const [ux, uy, ph] of [[.8, .72, 0], [.36, .2, 2]]) { const r = 14 + 10 * (.5 + .5 * Math.sin(t * 2.4 + ph)); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2.5; x.beginPath(); x.arc(ux * CW + 30 * Math.sin(t * .4 + ph), uy * CH, r, 0, 7); x.stroke(); }
        tex.needsUpdate = true;
      }
      return (t, dt, tx, ty, clicked) => {
        const p = onPlane(TY, tmp); hov = -1;
        if (tx > -1 && p && Math.abs(p.x) < TW / 2 && Math.abs(p.z) < TD / 2) { const u = (p.x / TW + .5) * CW, v = (p.z / TD + .5) * CH; for (let i = 0; i < COLS * ROWS; i++) { const [a, b, w, h] = cell(i); if (u >= a && u < a + w && v >= b && v < b + h) { hov = i; break; } } }
        else if (tx <= -1) { hov = Math.floor(t / 1.6) * 7 % (COLS * ROWS); if (Math.floor(t / 1.6) % 3 === 0 && hov !== last) open = hov; }
        if (clicked) open = hov >= 0 ? (open === hov ? -1 : hov) : -1;
        if ((tick += dt) > .07 || hov !== last || open !== lastOpen) { tick = 0; last = hov; lastOpen = open; paint(t); }
        if (hov >= 0) { const [a, b, w, h] = cell(hov); L.position.set(((a + w / 2) / CW - .5) * TW, 1.7, ((b + h / 2) / CH - .5) * TD); }
        ppl[0].userData.aR.rotation.x = -1.15 - .15 * Math.sin(t * 1.3); ppl[1].userData.aL.rotation.x = -1.05 - .2 * Math.sin(t * .9 + 1); ppl[2].userData.aR.rotation.x = -1.1;
        return open >= 0 ? (open === 17 ? 'Abierto: Recetario de 1831' : 'Abierta la ficha de un título') : '';
      };
    },
    // 5 · retrato de datos
    g => {
      shell(g, { floorOp: .88, walls: false });
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(60, 22), sm(FS_SKY)); sky.position.set(0, 8, -26); g.add(sky);
      const city = new THREE.MeshBasicMaterial({ color: '#03040a' }), win = new THREE.MeshBasicMaterial({ color: '#ffb45a' });
      for (let i = 0; i < 26; i++) { const w = 1.2 + (i * 7 % 5) * .7, h = 1 + (i * 13 % 7) * .55, b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1), city); b.position.set(-24 + i * 1.9, h / 2 - .2, -18 - (i % 3)); g.add(b); if (i % 2) { const d = new THREE.Mesh(new THREE.PlaneGeometry(.12, .12), win); d.position.set(-24 + i * 1.9 + .2, h * .5, -17.4 - (i % 3)); g.add(d); } }
      for (const sx of [-2.2, 2.2]) { const tw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.5, 1.1), city); tw.position.set(sx - 6, 3, -19); g.add(tw); const tp = new THREE.Mesh(new THREE.ConeGeometry(.7, 1.4, 8), city); tp.position.set(sx - 6, 6.9, -19); g.add(tp); }
      const nave = new THREE.Mesh(new THREE.BoxGeometry(5.5, 4, 2), city); nave.position.set(-6, 1.8, -19.5); g.add(nave);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(22, .9, .25), dark); rail.position.set(0, .45, -5.2); g.add(rail);
      const SW = 2.3, SH = 3.5, SX = 1.3, SZ = -1.6, SY = .35 + SH / 2;
      const fr = new THREE.Mesh(new THREE.BoxGeometry(SW + .14, SH + .14, .16), metal); fr.position.set(SX, SY, SZ - .09); g.add(fr);
      const base = new THREE.Mesh(new THREE.BoxGeometry(SW + .5, .35, .8), metal); base.position.set(SX, .175, SZ - .1); g.add(base);
      const c2 = document.createElement('canvas'); c2.width = 420; c2.height = 686; const x = c2.getContext('2d');
      const tex = new THREE.CanvasTexture(c2); tex.colorSpace = THREE.SRGBColorSpace;
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); scr.position.set(SX, SY, SZ); g.add(scr);
      sensor(g, SX, SY + SH / 2 + .13, SZ, .6);
      // rostro de puntos
      const face = new THREE.Group(); face.position.set(SX, SY + .5, SZ + .06); face.scale.setScalar(1.25); g.add(face);
      const pts = [], cols = [], A = .5, B = .66, C = .34, Y = new THREE.Color('#ffd23f'), W = new THREE.Color('#ffffff'), Bl = new THREE.Color('#5b93f5');
      const zOf = (px, py) => C * Math.sqrt(Math.max(0, 1 - (px * px) / (A * A) - (py * py) / (B * B)));
      const add = (px, py, c, dz = 0) => { pts.push(px, py, zOf(px, py) + dz); cols.push(c.r, c.g, c.b); };
      for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; add(Math.cos(a) * A * .97, Math.sin(a) * B * .97, W); }
      for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; add(s * .19 + Math.cos(a) * .085, .12 + Math.sin(a) * .04, Y, .03); } for (let i = 0; i < 7; i++) add(s * (.1 + i * .03), .24 + .025 * Math.sin(i / 6 * Math.PI), W, .03); add(s * .19, .12, W, .04); }
      for (let i = 0; i < 7; i++) add(0, .1 - i * .04, W, .06 + i * .012); for (let i = 0; i < 5; i++) add((i - 2) * .035, -.19, W, .06);
      for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; add(Math.cos(a) * .15, -.36 + Math.sin(a) * .04, Y, .03); }
      const NL = pts.length / 3;
      for (let i = 0; i < 900; i++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * .96, px = Math.cos(a) * A * r, py = Math.sin(a) * B * r; add(px, py, Math.random() < .25 ? Y : Bl); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      const big = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts.slice(0, NL * 3), 3)), new THREE.PointsMaterial({ size: .07, color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      const cloud = new THREE.Points(geo, new THREE.PointsMaterial({ size: .03, vertexColors: true, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false }));
      face.add(cloud, big);
      const me = put(g, SX - 1.55, .9, Math.PI - .55), others = [put(g, -1.9, -.7, Math.PI - .3, 1.62), put(g, -2.6, -1, Math.PI + .5, 1.75), put(g, -5.5, -4.2, Math.PI, 1.7), put(g, 5.2, -4.3, Math.PI + .2, 1.6)];
      const tbl = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .06, 24), metal); tbl.position.set(-2.25, 1.05, -1.7); g.add(tbl); const tl = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1.05, 8), metal); tl.position.set(-2.25, .52, -1.7); g.add(tl);
      light(g, '#ffd27a', SX, 2.2, .2, 14, 8); light(g, '#ff8a4a', -3, 3, -3, 9, 14);
      let yaw = 0, pit = 0, tick = 9, prog = 0;
      function paint(t) {
        x.fillStyle = '#05070f'; x.fillRect(0, 0, 420, 686); const gr = x.createRadialGradient(210, 250, 20, 210, 250, 300); gr.addColorStop(0, 'rgba(60,90,220,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 420, 686);
        x.textBaseline = 'middle'; x.fillStyle = '#ffd23f'; x.font = '700 25px Inter, system-ui, sans-serif'; x.fillText('● ROSTRO DETECTADO', 22, 34);
        x.fillStyle = 'rgba(255,255,255,.7)'; x.font = '600 17px Inter, system-ui, sans-serif'; x.fillText(NL + ' puntos · sin identidad', 22, 64);
        x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; const bx = 62 + yaw * 40, by = 96 - pit * 30; for (const [cx, cy, sx, sy] of [[bx, by, 1, 1], [bx + 296, by, -1, 1], [bx, by + 350, 1, -1], [bx + 296, by + 350, -1, -1]]) { x.beginPath(); x.moveTo(cx, cy + sy * 30); x.lineTo(cx, cy); x.lineTo(cx + sx * 30, cy); x.stroke(); }
        x.font = '600 21px Inter, system-ui, sans-serif';
        const rows = [['Giro de cabeza', Math.round(yaw * 58) + '°'], ['Atención', Math.round(78 + 14 * Math.sin(t * .7)) + ' %']];
        rows.forEach((r, i) => { x.fillStyle = 'rgba(255,255,255,.65)'; x.fillText(r[0], 22, 486 + i * 32); x.fillStyle = '#fff'; x.textAlign = 'right'; x.fillText(r[1], 398, 486 + i * 32); x.textAlign = 'left'; });
        const RC = ['#ffd23f', '#e2543a', '#5fd39a', '#5b93f5', '#ffffff']; x.lineWidth = 7; x.lineCap = 'round';
        RC.forEach((c, i) => { const r = 16 + i * 11, k = clamp(prog - i * .12, 0, 1) * (.55 + .4 * ((i * 37 % 10) / 10)); x.strokeStyle = 'rgba(255,255,255,.1)'; x.beginPath(); x.arc(84, 612, r, 0, 7); x.stroke(); x.strokeStyle = c; x.beginPath(); x.arc(84, 612, r, -1.57, -1.57 + 6.283 * k); x.stroke(); });
        x.fillStyle = '#fff'; x.font = '700 25px Inter, system-ui, sans-serif'; x.fillText('Tu retrato', 166, 590); x.fillText('de datos', 166, 620); x.font = '600 15px Inter, system-ui, sans-serif'; x.fillStyle = 'rgba(255,255,255,.65)'; x.fillText('Un anillo por sala', 166, 650);
        tex.needsUpdate = true;
      }
      return (t, dt, tx, ty) => {
        yaw = lerp(yaw, (tx - .5) * 1.5, 1 - Math.pow(.01, dt)); pit = lerp(pit, (ty - .5) * .7, 1 - Math.pow(.01, dt));
        face.rotation.set(pit, yaw, .06 * Math.sin(t * .8)); me.userData.head.rotation.y = -yaw * .8; prog = (t * .12) % 1.6;
        cloud.material.opacity = .6 + .25 * Math.sin(t * 3); big.material.size = .066 + .014 * Math.sin(t * 2.2);
        others[0].userData.aR.rotation.x = -1 - .2 * Math.sin(t); others[1].userData.head.rotation.y = .4 * Math.sin(t * .5);
        if ((tick += dt) > .09) { tick = 0; paint(t); }
      };
    },
  ];

  const CAMS = [[0, 1.95, 6.3, 0, 2.2, -4, 46], [0, 3.3, 6.6, 0, .8, -.1, 42], [0, 1.85, 6.6, 0, 2.15, -4, 50], [0, 3.5, 6, 0, 1.25, -.9, 42], [.3, 2, 5.7, 1, 2, -1.6, 40]];
  const rooms = ROOMS.map(() => null); let cur = -1, upd = null, labEls = [];
  const kEl = $('#sv-k'), tEl = $('#sv-t'), chips = $('#sv-chips'), esEl = $('#sv-es'), haceEl = $('#sv-hace'), hint = $('#sv-hint'), read = $('#sv-read');
  function show(i) {
    if (i === cur) return; const R = ROOMS[i];
    if (cur >= 0 && rooms[cur]) rooms[cur].g.visible = false;
    if (!rooms[i]) { const g = new THREE.Group(); scene.add(g); rooms[i] = { g, up: builders[i](g) }; }
    rooms[i].g.visible = true; upd = rooms[i].up; cur = i; ptr.t = -9;
    if (!ui) { if (capEl) capEl.textContent = R.place + ' · ' + R.name; cv.style.opacity = 0; requestAnimationFrame(() => requestAnimationFrame(() => { cv.style.opacity = 1; })); return; }
    tabs.forEach((b, j) => b.classList.toggle('on', j === i));
    kEl.textContent = R.place; tEl.textContent = R.name; esEl.textContent = R.es; haceEl.textContent = R.hace; hint.textContent = TOUCH ? R.hintT : R.hint; read.textContent = '';
    chips.innerHTML = R.tech.map(t => `<span>${t}</span>`).join('');
    labBox.innerHTML = R.labs.map(l => `<span class="svl"><i></i>${l[0]}</span>`).join(''); labEls = [...labBox.children];
    cv.style.opacity = 0; requestAnimationFrame(() => requestAnimationFrame(() => { cv.style.opacity = 1; }));
  }
  tabs.forEach(b => b.addEventListener('click', () => show(+b.dataset.s)));

  let W = 0, H = 0, vis = false, clicked = false;
  function size() {
    const r = box.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height;
    const dpr = Math.min(devicePixelRatio || 1, W < 700 ? 1.5 : 1.75);
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer.setPixelRatio(dpr); composer.setSize(W, H);
    if (!ui && W / H > 1.2) { cam.aspect = W * 1.3 / H; cam.setViewOffset(W * 1.3, H, 0, 0, W, H); } else { cam.clearViewOffset(); cam.aspect = W / H; }
    cam.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(box); size();
  new IntersectionObserver(e => { vis = e[0].isIntersecting; }, { rootMargin: '120px' }).observe(box);
  const setPtr = e => { const r = box.getBoundingClientRect(); ptr.x = clamp((e.clientX - r.left) / r.width, 0, 1); ptr.y = clamp((e.clientY - r.top) / r.height, 0, 1); ptr.t = performance.now() / 1000; };
  if (ui) { box.addEventListener('pointermove', setPtr); box.addEventListener('pointerdown', setPtr); box.addEventListener('click', e => { setPtr(e); clicked = true; }); box.addEventListener('pointerleave', () => { ptr.t = -9; }); }
  else { addEventListener('pointermove', e => { if (vis && scrollY < innerHeight * .7) setPtr(e); }); addEventListener('click', e => { if (vis && scrollY < innerHeight * .5 && !(e.target.closest && e.target.closest('a,button,nav,header'))) { setPtr(e); clicked = true; } }); }

  const v3 = new THREE.Vector3(), ORDER = [2, 0, 1, 3, 4]; let last = performance.now(), camX = 0, camY = 0, oi = 0, swap = performance.now() / 1000;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!vis || document.hidden || cur < 0 || !W) return;
    const t = now / 1000; T.value = t;
    const live = t - ptr.t < 3.5; let tx = ptr.x, ty = ptr.y;
    if (!live) { tx = .5 + .36 * Math.sin(t * .42); ty = .5 + .34 * Math.sin(t * .31 + 1); }
    const c = CAMS[cur], far = cam.aspect > 1.2 ? 1 : 1.08, fov = Math.min(84, c[6] * (cam.aspect > 1.2 ? 1 : cam.aspect > .9 ? 1.28 : 1.62)); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
    camX = lerp(camX, (tx - .5) * 1.1, 1 - Math.pow(.05, dt)); camY = lerp(camY, (.5 - ty) * .35, 1 - Math.pow(.05, dt));
    cam.position.set(c[0] + camX, c[1] + camY, c[2] * far); cam.lookAt(c[3], c[4], c[5]); cam.updateMatrixWorld();
    const msg = upd(t, dt, live || cur === 0 || cur === 2 || cur === 4 ? tx : -2, ty, clicked); clicked = false;
    if (ui && msg !== undefined && read.textContent !== msg) read.textContent = msg;
    if (!ui && t - swap > 7.5) { swap = t; show(ORDER[++oi % ORDER.length]); }
    const L = ROOMS[cur].labs;
    for (let i = 0; i < labEls.length; i++) { v3.fromArray(L[i][1]).project(cam); const sx = (v3.x * .5 + .5) * W, sy = (-v3.y * .5 + .5) * H, ok = v3.z < 1 && sx > 70 && sx < W - 70 && sy > 44 && sy < H - 40; labEls[i].style.opacity = ok ? 1 : 0; labEls[i].style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-50%)`; }
    composer.render();
  }
  show(ui ? 0 : 2); requestAnimationFrame(frame);
  if (ui) window.__salas = { show, get cur() { return cur; } }; else window.__heroSalas = { show };
}
boot({ box: '#sv', cv: '#sv-gl', ui: true });
boot({ box: '#top', cv: '#hero-sv' });
