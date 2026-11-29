// Takes a "photo" of each hero with a tiny 3D camera, for the cards.
import * as THREE from 'three';
import { makePlayer, makeBat } from './characters.js';

export function makePortraits(heroes) {
  const out = {};
  let r;
  try {
    r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  } catch (e) { return out; }
  r.setSize(256, 256, false); r.setPixelRatio(1);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#64748b', 1.4));
  const d = new THREE.DirectionalLight('#ffffff', 2.4); d.position.set(2, 3, 4); scene.add(d);
  const rim = new THREE.DirectionalLight('#93c5fd', 1.6); rim.position.set(-3, 2, -2); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  for (const h of heroes) {
    const p = makePlayer(h.look, {});
    const s = h.look.size || 1;
    const u = p.userData;
    u.arms[0].rotation.set(-2.4, 0, 0.3);
    const bat = makeBat(h.look.bat); bat.position.set(-0.05, -0.32, 0.02); bat.rotation.set(-1.9, 0, 0.0); u.arms[0].add(bat);
    p.rotation.y = 0.35; u.head.rotation.y = -0.15;
    scene.add(p);
    cam.position.set(0.3 * s, 1.42 * s, 2.15 * s); cam.lookAt(0, 1.2 * s, 0);
    r.render(scene, cam);
    out[h.id] = r.domElement.toDataURL('image/png');
    scene.remove(p);
  }
  r.dispose();
  try { r.forceContextLoss(); } catch (e) { }
  return out;
}
