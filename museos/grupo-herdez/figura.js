// © 2026 Andata Lab (andatalab.com). Todos los derechos reservados. Prohibida su copia o reutilización sin autorización por escrito.
// Figura humana de escala para los renders: silueta lisa, de proporciones reales, con luz de contorno.
import * as THREE from 'three';

const lathe = (pts, seg = 22) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
// miembro que cuelga de y=0 a y=-len, con los extremos redondeados
const limb = (r0, r1, len) => lathe([[.0005, -len - r1 * .8], [r1 * .6, -len - r1 * .55], [r1 * .96, -len - r1 * .12], [r1, -len], [(r0 + r1) * .52, -len * .5], [r0, 0], [r0 * .96, r0 * .12], [r0 * .6, r0 * .55], [.0005, r0 * .8]], 16);

let G = null, shadowTex = null, seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function geos() {
  if (G) return G;
  G = {
    torso: lathe([[.0005, .79], [.085, .795], [.15, .83], [.172, .91], [.164, .99], [.146, 1.08], [.143, 1.14], [.158, 1.23], [.178, 1.32], [.186, 1.375], [.183, 1.41], [.166, 1.44], [.118, 1.468], [.07, 1.49], [.057, 1.515], [.055, 1.59], [.0005, 1.595]], 32),
    // cabeza: mentón, mandíbula, pómulo, sien y coronilla (proporción real: 1/8 de la altura)
    head: lathe([[.0005, -.118], [.03, -.112], [.052, -.09], [.066, -.05], [.076, 0], [.08, .04], [.076, .078], [.06, .104], [.034, .119], [.0005, .124]], 26),
    thigh: limb(.088, .058, .43),
    shin: lathe([[.0005, -.435], [.024, -.428], [.035, -.41], [.037, -.36], [.047, -.24], [.062, -.13], [.06, -.05], [.056, 0], [.05, .03], [.0005, .046]], 16),
    foot: new THREE.SphereGeometry(.05, 14, 10),
    delt: new THREE.SphereGeometry(.06, 14, 10), upper: limb(.054, .042, .29), fore: limb(.042, .029, .26), hand: new THREE.SphereGeometry(.042, 12, 8),
    shadow: new THREE.CircleGeometry(.62, 28),
  };
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.45, 'rgba(0,0,0,.4)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return G;
}

// rim: color de la luz de contorno · k: su intensidad
export function figures(rim = '#9db4ff', k = .4) {
  const g0 = geos();
  const mat = new THREE.MeshStandardMaterial({ color: '#14151c', roughness: .46, metalness: .35 });
  const rimCol = new THREE.Color(rim).multiplyScalar(k);
  mat.onBeforeCompile = s => {
    s.uniforms.uRim = { value: rimCol };
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform vec3 uRim;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uRim * pow( 1.0 - clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 ), 3.2 );');
  };
  const shMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .8, depthWrite: false });
  const mesh = (geo, x, y, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };

  return function person(h = 1.7) {
    const g = new THREE.Group(), b = new THREE.Group(), w = .93 + rnd() * .13, lean = rnd() < .5 ? -1 : 1; b.scale.set(w, 1, w); g.add(b);
    const torso = mesh(g0.torso, 0, 0); torso.scale.z = .6; b.add(torso);
    const head = mesh(g0.head, 0, 1.672); head.scale.set(.97, 1, 1.18); head.rotation.x = .05; b.add(head);
    for (const s of [-1, 1]) { // una pierna carga el peso, la otra descansa
      const rest = s === lean, leg = new THREE.Group(); leg.position.set(s * .09, .9, 0); leg.rotation.z = s * (rest ? .07 : .03); leg.rotation.x = rest ? -.09 - rnd() * .05 : .02;
      const knee = new THREE.Group(); knee.position.y = -.43; knee.rotation.x = rest ? .16 + rnd() * .06 : 0;
      const foot = mesh(g0.foot, 0, -.425, .055); foot.scale.set(.9, .56, 2.2);
      knee.add(mesh(g0.shin, 0, 0), foot); leg.add(mesh(g0.thigh, 0, 0), knee); b.add(leg);
    }
    const arm = s => {
      const p = new THREE.Group(); p.position.set(s * .207, 1.405, 0); p.rotation.z = s * .1;
      const e = new THREE.Group(); e.position.y = -.29; e.rotation.x = -.16 - rnd() * .22;
      const hand = mesh(g0.hand, 0, -.315); hand.scale.set(.7, 1.3, .46);
      e.add(mesh(g0.fore, 0, 0), hand); p.add(mesh(g0.delt, 0, -.005), mesh(g0.upper, 0, 0), e); b.add(p); p.userData.elbow = e; return p;
    };
    const aL = arm(-1), aR = arm(1);
    const sh = new THREE.Mesh(g0.shadow, shMat); sh.rotation.x = -Math.PI / 2; sh.position.y = .03; sh.renderOrder = 4; g.add(sh);
    g.scale.setScalar(h / 1.8); g.userData = { aL, aR, head };
    return g;
  };
}
