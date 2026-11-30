// Small shared 3D pieces: the bat, materials, and soft round shadows. (The players themselves are in players.js.)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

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
// the bat model (from models/bat.json); it stands along +y from the knob, so we lay it along +z
let batGeo = null;
export async function loadBatModel(url = 'models/bat.json') {
  const g = await new GLTFLoader().loadAsync(url);
  g.scene.traverse(o => { if (o.isMesh && !batGeo) { batGeo = o.geometry.clone(); batGeo.rotateX(Math.PI / 2); batGeo.computeVertexNormals(); } });
}
export function makeBat(color) {
  const g = new THREE.Group();
  if (batGeo) {
    const b = new THREE.Mesh(batGeo, mat(color, { roughness: 0.4 })); b.castShadow = true; b.position.z = 0.02; g.add(b);
  } else {
    const geo = new THREE.CylinderGeometry(0.055, 0.022, 0.86, 16);
    geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.47);
    const b = new THREE.Mesh(geo, mat(color, { roughness: 0.35 })); b.castShadow = true; g.add(b);
    const tip = mesh(G.sphere, mat(color, { roughness: 0.35 }), 0.055, 0.055, 0.03, 0, 0, 0.9); g.add(tip);
  }
  const knob = mesh(G.cyl, mat('#2b2b2b'), 0.035, 0.02, 0.035, 0, 0, 0.03); knob.rotation.x = Math.PI / 2; g.add(knob);
  const grip = mesh(G.cyl, mat('#1f2937'), 0.026, 0.22, 0.026, 0, 0, 0.15); grip.rotation.x = Math.PI / 2; g.add(grip);
  return g;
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
