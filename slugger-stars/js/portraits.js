// Takes a "photo" of each hero with a tiny 3D camera, for the cards.
import * as THREE from 'three';
import { makeBat } from './characters.js';
import { Player } from './players.js';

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
    if (h.look.art) { out[h.id] = h.look.art; continue; }
    const p = new Player(h.look, { role: 'batter', bat: makeBat(h.look.bat) });
    p.carryBat = true; p.batW = 1; p.showcase = true; p.setHelmet(false); p.play('Idle_Loop', 0);
    const s = h.look.size || 1;
    p.root.rotation.y = 0.3;
    scene.add(p.root);
    p.root.updateMatrixWorld(true);
    for (let i = 0; i < 3; i++) { p.update(0.016); p.root.updateMatrixWorld(true); }
    cam.position.set(0.2 * s, 1.55 * s, 2.75 * s); cam.lookAt(0, 1.32 * s, 0);
    r.render(scene, cam);
    out[h.id] = r.domElement.toDataURL('image/png');
    scene.remove(p.root); p.dispose();
  }
  r.dispose();
  try { r.forceContextLoss(); } catch (e) { }
  return out;
}
