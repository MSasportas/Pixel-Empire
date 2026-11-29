// Chunky cartoon players built from simple shapes (no downloaded models).
import * as THREE from 'three';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0, ...opts }));
  return matCache.get(key);
}
const G = {
  sphere: new THREE.SphereGeometry(1, 24, 18),
  half: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  cap: new THREE.CapsuleGeometry(1, 1, 6, 14),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 20),
  box: new THREE.BoxGeometry(1, 1, 1),
};
function mesh(geo, m, sx, sy, sz, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.scale.set(sx, sy ?? sx, sz ?? sx); o.position.set(x, y, z);
  o.castShadow = true; return o;
}
export function makeBat(color) {
  const g = new THREE.Group();
  const geo = new THREE.CylinderGeometry(0.055, 0.022, 0.86, 16);
  geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.47);
  const b = new THREE.Mesh(geo, mat(color, { roughness: 0.35 })); b.castShadow = true; g.add(b);
  const tip = mesh(G.sphere, mat(color, { roughness: 0.35 }), 0.055, 0.055, 0.03, 0, 0, 0.9); g.add(tip);
  const knob = mesh(G.cyl, mat('#2b2b2b'), 0.035, 0.02, 0.035, 0, 0, 0.03); knob.rotation.x = Math.PI / 2; g.add(knob);
  const grip = mesh(G.cyl, mat('#1f2937'), 0.026, 0.22, 0.026, 0, 0, 0.15); grip.rotation.x = Math.PI / 2; g.add(grip);
  return g;
}

// Build a player. look: { skin, shirt, trim, pants, cap, hair, size, ponytail, beard, robot }
export function makePlayer(look, { number = '', glove = false } = {}) {
  const L = look;
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  const s = L.size || 1;
  root.scale.setScalar(s);
  const skin = L.robot ? mat(L.skin, { metalness: 0.7, roughness: 0.3 }) : mat(L.skin, { roughness: 0.7 });
  const shirt = mat(L.shirt, L.robot ? { metalness: 0.5, roughness: 0.35 } : {});
  const trim = mat(L.trim, L.robot ? { emissive: L.trim, emissiveIntensity: 1.2 } : {});
  const pants = mat(L.pants, L.robot ? { metalness: 0.6, roughness: 0.3 } : {});
  const capM = mat(L.cap, { roughness: 0.45 });
  const dark = mat('#1f2937');

  // legs (pivot at hip so they can swing)
  const legs = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.11, 0.52, 0); body.add(hip);
    hip.add(mesh(G.sphere, pants, 0.11, 0.2, 0.11, 0, -0.17, 0));
    hip.add(mesh(G.sphere, mat(L.trim === '#ffffff' ? '#e5e7eb' : L.shirt), 0.085, 0.13, 0.09, 0, -0.38, 0)); // sock
    const shoe = mesh(G.sphere, dark, 0.1, 0.07, 0.15, 0, -0.48, 0.04); hip.add(shoe);
    legs.push(hip);
  }
  // torso
  const torso = new THREE.Group(); torso.position.y = 0.62; body.add(torso);
  torso.add(mesh(G.sphere, shirt, 0.25, 0.27, 0.2, 0, 0.2, 0));
  torso.add(mesh(G.sphere, pants, 0.235, 0.12, 0.19, 0, 0.0, 0));
  torso.add(mesh(G.cyl, dark, 0.225, 0.04, 0.18, 0, 0.06, 0)); // belt
  const stripe = mesh(G.box, trim, 0.04, 0.32, 0.02, 0, 0.2, 0.195); torso.add(stripe);
  // number on the back
  if (number !== '') {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = L.trim; x.font = '900 92px "Lilita One", Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.lineWidth = 10; x.strokeStyle = 'rgba(0,0,0,.35)'; x.strokeText(number, 64, 70); x.fillText(number, 64, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.26), new THREE.MeshBasicMaterial({ map: t, transparent: true }));
    p.position.set(0, 0.24, -0.205); p.rotation.y = Math.PI; torso.add(p);
  }
  // head
  const head = new THREE.Group(); head.position.y = 0.66; torso.add(head);
  if (L.robot) {
    head.add(mesh(G.box, skin, 0.42, 0.36, 0.38, 0, 0.18, 0));
    const visor = mesh(G.box, mat('#0b1220', { emissive: '#22d3ee', emissiveIntensity: 0.15, roughness: 0.2 }), 0.36, 0.12, 0.05, 0, 0.2, 0.19); head.add(visor);
    for (const side of [-1, 1]) head.add(mesh(G.sphere, mat('#67e8f9', { emissive: '#22d3ee', emissiveIntensity: 2.5 }), 0.045, 0.045, 0.02, side * 0.09, 0.2, 0.215));
    const ant = mesh(G.cyl, skin, 0.012, 0.16, 0.012, 0.12, 0.44, 0); head.add(ant);
    head.add(mesh(G.sphere, mat('#f43f5e', { emissive: '#f43f5e', emissiveIntensity: 2 }), 0.03, 0.03, 0.03, 0.12, 0.53, 0));
  } else {
    head.add(mesh(G.sphere, skin, 0.27, 0.27, 0.26, 0, 0.18, 0));
    for (const side of [-1, 1]) {
      head.add(mesh(G.sphere, mat('#ffffff', { roughness: 0.3 }), 0.06, 0.07, 0.03, side * 0.095, 0.2, 0.235));
      head.add(mesh(G.sphere, mat('#111827', { roughness: 0.2 }), 0.035, 0.045, 0.03, side * 0.095, 0.195, 0.255));
      head.add(mesh(G.sphere, mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }), 0.011, 0.011, 0.01, side * 0.095 + 0.012, 0.215, 0.282));
      head.add(mesh(G.sphere, mat('#ff8a8a', { roughness: 0.9, transparent: true, opacity: 0.45 }), 0.05, 0.03, 0.02, side * 0.17, 0.11, 0.2));
      head.add(mesh(G.sphere, skin, 0.05, 0.065, 0.04, side * 0.265, 0.17, 0)); // ears
    }
    head.add(mesh(G.sphere, mat('#7c2d12', { roughness: 0.6 }), 0.07, 0.025, 0.02, 0, 0.08, 0.245)); // smile
    head.add(mesh(G.sphere, skin, 0.04, 0.035, 0.04, 0, 0.15, 0.27)); // nose
    if (L.hair) {
      const hair = mat(L.hair, { roughness: 0.8 });
      head.add(mesh(G.sphere, hair, 0.26, 0.2, 0.24, 0, 0.17, -0.06));
      if (L.ponytail) { const p = mesh(G.sphere, hair, 0.08, 0.17, 0.08, 0, 0.12, -0.3); p.rotation.x = 0.5; head.add(p); }
      if (L.beard) head.add(mesh(G.sphere, hair, 0.2, 0.12, 0.14, 0, 0.0, 0.14));
    }
    // cap
    head.add(mesh(G.half, capM, 0.285, 0.24, 0.28, 0, 0.24, 0));
    const brim = mesh(G.cyl, capM, 0.2, 0.02, 0.16, 0, 0.255, 0.25); head.add(brim);
    head.add(mesh(G.sphere, trim, 0.035, 0.035, 0.02, 0, 0.36, 0.25));
  }
  // arms (pivot at shoulder)
  const arms = [];
  for (const side of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(side * 0.27, 0.36, 0); torso.add(sh);
    sh.add(mesh(G.sphere, shirt, 0.085, 0.13, 0.085, 0, -0.07, 0));
    sh.add(mesh(G.sphere, L.robot ? skin : skin, 0.065, 0.12, 0.065, 0, -0.22, 0));
    const hand = mesh(G.sphere, glove && side === 1 ? mat('#8b5a2b') : skin, glove && side === 1 ? 0.1 : 0.065, undefined, undefined, 0, -0.34, 0.02); sh.add(hand);
    arms.push(sh);
  }
  root.userData = { body, torso, head, legs, arms, size: s };
  return root;
}

// blob shadow under a player or ball
let blobTex = null;
export function blob(r = 0.5, op = 0.35) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: op, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.03; m.renderOrder = 1;
  return m;
}
