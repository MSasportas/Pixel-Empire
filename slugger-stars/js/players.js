// Real rigged 3D players (free CC0 model + animations by Quaternius), dressed as baseball players.
// Body motion comes from two layers that blend smoothly:
//   1. motion-captured style clips (idle, run, dance...) played by an AnimationMixer with cross-fades
//   2. hand-made baseball moves (swing, pitch, catch) that turn the spine and move the hands with IK
import * as THREE from 'three';
import { loadModel } from './models.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { rigPlayer, rigReady, RIGS } from './rig.js';

let base = null;
const _wv = new THREE.Vector4(), _jv = new THREE.Vector4();
export async function loadPlayerModel(url = 'models/player.glb.txt') {
  const g = await loadModel(url);
  base = g;
  // remember each vertex's body part (by its strongest bone and where it sits in the T-pose)
  // so we can paint uniforms on it and pump up muscles
  const skinned = [];
  g.scene.traverse(o => { if (o.isSkinnedMesh) skinned.push(o); });
  let chestZ = 0, beltZ = 0;
  for (const m of skinned) {
    const bones = m.skeleton.bones.map(b => b.name);
    const j = m.geometry.attributes.skinIndex, w = m.geometry.attributes.skinWeight, pos = m.geometry.attributes.position;
    const region = new Uint8Array(j.count), stripe = new Float32Array(j.count), inflate = new Float32Array(j.count);
    const v = new THREE.Vector3();
    m.skeleton.pose(); m.updateMatrixWorld(true);
    for (let i = 0; i < j.count; i++) {
      let best = 0, bw = -1;
      _wv.fromBufferAttribute(w, i); _jv.fromBufferAttribute(j, i);
      for (let k = 0; k < 4; k++) { const ww = _wv.getComponent(k); if (ww > bw) { bw = ww; best = _jv.getComponent(k); } }
      const n = (bones[best] || '').replace('DEF-', '');
      v.fromBufferAttribute(pos, i); v.applyMatrix4(m.matrixWorld);
      region[i] = regionOf(n, v);
      if (m.material.name === 'M_Joints' && region[i] === 6 && v.y < 0.94) region[i] = 3; // hip joints are pants, not belt
      stripe[i] = region[i] === 1 || region[i] === 3 ? 1 : 0;
      inflate[i] = inflateAt(v);
      if (Math.abs(v.x) < 0.1 && v.y > 1.22 && v.y < 1.36) chestZ = Math.max(chestZ, v.z);
      if (Math.abs(v.x) < 0.05 && v.y > 0.9 && v.y < 0.96) beltZ = Math.max(beltZ, v.z);
    }
    Object.assign(m.geometry.userData, { region, stripe, inflate, isJoint: m.material.name === 'M_Joints' });
  }
  // one shared, smooth push direction for every point (seams have split normals that would tear open)
  const key = v => `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
  const sum = new Map(), tmp = new THREE.Vector3(), nrm = new THREE.Vector3();
  const nm = new THREE.Matrix3();
  for (const m of skinned) {
    const pos = m.geometry.attributes.position, nr = m.geometry.attributes.normal; nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld); nrm.fromBufferAttribute(nr, i).applyMatrix3(nm);
      const k = key(tmp); const e = sum.get(k); if (e) e.add(nrm); else sum.set(k, nrm.clone());
    }
  }
  for (const m of skinned) {
    const pos = m.geometry.attributes.position, dir = new Float32Array(pos.count * 3);
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), invN = new THREE.Matrix3().getNormalMatrix(inv);
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      nrm.copy(sum.get(key(tmp))).normalize().applyMatrix3(invN).normalize();
      dir[i * 3] = nrm.x; dir[i * 3 + 1] = nrm.y; dir[i * 3 + 2] = nrm.z;
    }
    m.geometry.userData.pushDir = dir;
  }
  g.userData.chestZ = chestZ; g.userData.beltZ = beltZ;
  return g;
}

// 0 skin, 1 jersey, 2 trim (sleeve ends, collar, wristbands), 3 pants, 4 socks, 5 shoes, 6 belt, 7 batting gloves
// The model stands in a T-pose: arms along x (shoulder 0.19, elbow 0.47, wrist 0.74), knee at y 0.53.
function regionOf(n, v) {
  const ax = Math.abs(v.x), y = v.y;
  if (/hand|f_|thumb|palm/.test(n)) return 7;
  if (/upper_arm|forearm/.test(n) || (ax > 0.2 && y > 1.3)) {
    if (ax < 0.36) return 1; if (ax < 0.405) return 2; if (ax < 0.665) return 0; if (ax < 0.74) return 2; return 7;
  }
  if (/head/.test(n)) return 0;
  if (/neck/.test(n)) return y < 1.475 ? 2 : 0;
  if (/shoulder|spine00[23]/.test(n)) return 1;
  if (/spine001/.test(n)) return y > 0.965 ? 1 : y > 0.915 ? 6 : 3;
  if (/hips/.test(n)) return y > 0.965 ? 1 : y > 0.915 ? 6 : 3;
  if (/thigh/.test(n)) return 3;
  if (/shin/.test(n)) return y > 0.43 ? 3 : (y > 0.25 && y < 0.29) ? 3 : 4;
  if (/foot|toe/.test(n)) return y < 0.03 ? 3 : 5;
  return 1;
}
// how far the skin puffs out for a muscular hero build (metres at muscle = 1).
// It depends only on where a point is (not which bone it follows) so neighbouring pieces move together and no gaps open.
const bump = (x, c, w) => Math.max(0, 1 - ((x - c) / w) ** 2);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function inflateAt(v) {
  const ax = Math.abs(v.x), y = v.y;
  if (y > 1.33 && ax > 0.17) { // arms (T-pose)
    const a = 0.012 + 0.018 * bump(ax, 0.21, 0.09) + 0.016 * bump(ax, 0.33, 0.12) + 0.02 * bump(ax, 0.56, 0.14);
    return a * (1 - sstep(0.7, 0.76, ax));
  }
  if (y > 0.92) { // body, neck and head
    const torso = 0.008 + 0.02 * sstep(1.02, 1.25, y) + 0.014 * sstep(-0.02, 0.06, v.z) * bump(y, 1.3, 0.13);
    return torso * (1 - sstep(1.47, 1.56, y)) + 0.012 * bump(y, 1.5, 0.05);
  }
  const leg = 0.018 * sstep(0.45, 0.6, y) + (0.008 + 0.014 * bump(y, 0.4, 0.12)) * (1 - sstep(0.45, 0.6, y));
  return (leg * (1 - sstep(0.85, 0.92, y)) + 0.008 * sstep(0.85, 0.92, y)) * sstep(0.08, 0.14, y);
}

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
// rotate a bone around an axis given in WORLD space
function rotateWorld(bone, axis, angle) {
  if (!angle) return;
  bone.parent.getWorldQuaternion(_q2);
  _q.setFromAxisAngle(axis, angle);
  // local' = parentInv * R * parent * local
  const pInv = _q2.clone().invert();
  bone.quaternion.premultiply(_q2).premultiply(_q).premultiply(pInv);
  bone.updateMatrixWorld(true);
}
function rotateWorldQ(bone, q) {
  bone.parent.getWorldQuaternion(_q2);
  const pInv = _q2.clone().invert();
  bone.quaternion.premultiply(_q2).premultiply(q).premultiply(pInv);
  bone.updateMatrixWorld(true);
}
// two-bone IK: move `end` (hand/foot) to target, bending toward pole
function ik(upper, lower, end, target, pole, weight = 1) {
  if (weight <= 0.001) return;
  const A = upper.getWorldPosition(new THREE.Vector3()), B = lower.getWorldPosition(new THREE.Vector3()), C = end.getWorldPosition(new THREE.Vector3());
  const a = A.distanceTo(B), b = B.distanceTo(C);
  const T = A.clone().lerp(target, 1).sub(A);
  // blend target toward current end for partial weights
  const cur = C.clone().sub(A);
  T.lerp(cur, 1 - weight);
  let d = T.length(); d = Math.min(Math.max(d, Math.abs(a - b) + 1e-3), a + b - 1e-3);
  const dir = T.clone().normalize();
  const toPole = pole.clone().sub(A); const n = new THREE.Vector3().crossVectors(dir, toPole).normalize();
  if (n.lengthSq() < 1e-6) n.set(1, 0, 0);
  const perp = new THREE.Vector3().crossVectors(n, dir).normalize();
  const alpha = Math.acos(Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))));
  const Bn = A.clone().addScaledVector(dir, Math.cos(alpha) * a).addScaledVector(perp, Math.sin(alpha) * a);
  _q.setFromUnitVectors(B.clone().sub(A).normalize(), Bn.clone().sub(A).normalize());
  rotateWorldQ(upper, _q.clone());
  const B2 = lower.getWorldPosition(new THREE.Vector3()), C2 = end.getWorldPosition(new THREE.Vector3());
  const goal = A.clone().addScaledVector(dir, d);
  _q.setFromUnitVectors(C2.clone().sub(B2).normalize(), goal.sub(B2).normalize());
  rotateWorldQ(lower, _q.clone());
}

const smooth = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
function keyed(keys, s) { // keys: [[t, value(Vector3|number)], ...] -> smooth interpolation
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (s <= t1) {
      const k = smooth((s - t0) / (t1 - t0));
      if (typeof v0 === 'number') return lerp(v0, v1, k);
      // Catmull-Rom through neighbours for nice arcs
      const p0 = (keys[i - 1] || keys[i])[1], p3 = (keys[i + 2] || keys[i + 1])[1];
      const u = (s - t0) / (t1 - t0);
      return catmull(p0, v0, v1, p3, u);
    }
  }
  return keys[keys.length - 1][1];
}
function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return new THREE.Vector3(
    0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
    0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
    0.5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3));
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- the batting swing, in the batter's own space (+z = toward the plate, +x = toward the pitcher) ----
// s = seconds since the tap. Contact happens at s = 0.10.
const SWING = {
  hands: [[-0.2, V(-0.16, 1.36, 0.02)], [0, V(-0.17, 1.3, 0.0)], [0.05, V(-0.08, 1.12, 0.2)], [0.10, V(0.06, 1.0, 0.34)], [0.17, V(0.24, 1.08, 0.26)], [0.26, V(0.24, 1.32, 0.0)], [0.42, V(0.12, 1.42, -0.12)]],
  // bat direction (from hands toward the barrel)
  dir: [[-0.2, V(-0.35, 0.85, -0.38)], [0, V(-0.45, 0.8, -0.3)], [0.05, V(-0.7, 0.1, 0.7)], [0.10, V(0.05, -0.08, 1)], [0.17, V(0.9, 0.05, 0.4)], [0.26, V(0.5, 0.3, -0.8)], [0.42, V(-0.4, 0.55, -0.75)]],
  twist: [[-0.2, -0.45], [0, -0.55], [0.06, 0.1], [0.10, 0.45], [0.2, 1.0], [0.42, 1.25]],
  hip: [[-0.2, -0.2], [0, -0.28], [0.06, 0.25], [0.10, 0.5], [0.22, 0.85], [0.42, 0.95]],
  stride: [[-0.2, 0], [-0.05, 0.35], [0.04, 0], [0.42, 0]], // front knee lift (timing step)
};
const STANCE_T = -0.2;
const pitchOffset = t => V(0, -keyed(PITCH.stride, t) * 0.13, keyed(PITCH.drive, t) * 0.55);

// ---- the pitch, in the pitcher's own space (+z = toward home plate, -x = throwing (right) side) ----
// t = seconds relative to release (windup starts at -0.95)
const PITCH = {
  hand: [[-1.2, V(-0.05, 1.2, 0.28)], [-0.95, V(-0.05, 1.2, 0.28)], [-0.55, V(-0.05, 1.28, 0.22)], [-0.35, V(-0.5, 1.2, -0.42)], [-0.15, V(-0.45, 1.72, -0.32)], [0, V(-0.18, 1.78, 0.42)], [0.15, V(0.18, 1.0, 0.5)], [0.45, V(0.2, 0.85, 0.35)], [0.9, V(-0.05, 1.2, 0.28)]],
  glove: [[-1.2, V(0.02, 1.2, 0.3)], [-0.95, V(0.02, 1.2, 0.3)], [-0.55, V(0.02, 1.28, 0.24)], [-0.3, V(0.42, 1.38, 0.42)], [0, V(0.28, 1.1, 0.12)], [0.45, V(0.25, 1.05, 0.2)], [0.9, V(0.02, 1.2, 0.3)]],
  twist: [[-1.2, 0], [-0.95, 0], [-0.55, -0.7], [-0.3, -0.6], [-0.1, -0.1], [0.05, 0.45], [0.4, 0.35], [0.9, 0]],
  lean: [[-1.2, 0], [-0.55, -0.12], [-0.25, -0.05], [0.05, 0.6], [0.35, 0.55], [0.9, 0]],
  knee: [[-1.2, 0], [-0.95, 0], [-0.55, 1.25], [-0.35, 1.1], [-0.12, 0.15], [0, 0], [0.9, 0]],
  // front leg reaches toward the plate, body drops and drives forward, then recovers
  stride: [[-1.2, 0], [-0.35, 0], [-0.12, 0.75], [0, 0.85], [0.3, 0.7], [0.9, 0]],
  drive: [[-1.2, 0], [-0.3, 0], [0, 0.32], [0.3, 0.45], [0.9, 0]],
};

// thin vertical pinstripes on the jersey and pants, drawn by the GPU from each point's T-pose position
function addPinstripes(m, col) {
  m.onBeforeCompile = sh => {
    sh.uniforms.stripeCol = { value: col };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float stripe;\nvarying float vStripe;\nvarying vec3 vBind;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvStripe = stripe; vBind = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 stripeCol;\nvarying float vStripe;\nvarying vec3 vBind;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vStripe > 0.5) {
          float u = abs(vBind.x) > 0.2 && vBind.y > 1.3 ? (vBind.y + vBind.z) : (vBind.x + vBind.z * 0.35);
          float d = abs(fract(u * 26.0) - 0.5);
          float w = fwidth(u * 26.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, stripeCol, smoothstep(0.43 - w, 0.43 + w, 0.5 - d) * 0.9);
        }`);
  };
  m.customProgramCacheKey = () => 'pinstripe';
}

let _turnOnly = null;
function turnOnlyClips() {
  return _turnOnly || (_turnOnly = base.animations.map(c => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter(t => t.name.endsWith('.quaternion')))));
}
export class Player {
  constructor(look, { role = 'fielder', bat = null, glove = false } = {}) {
    this.look = look; this.role = role;
    const root = this.root = new THREE.Group();
    const model = this.model = SkeletonUtils.clone(base.scene);
    root.add(model);
    this.rigged = !!(look.rig && rigReady(look.rig));
    const s = this.rigged ? 0.97 * RIGS[look.rig].height / 1.85 : (look.size || 1) * 0.97;
    if (!this.rigged) model.scale.setScalar(s);
    this.size = s;
    this.bones = {};
    model.traverse(o => { if (o.isBone) this.bones[o.name.replace('DEF-', '')] = o; if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    this.hairParts = [];
    if (this.rigged) {
      // one of Matt's statues, brought to life: our skeleton is fitted inside it (see rig.js)
      this.rig = rigPlayer(look.rig, model, this.bones);
    } else {
      this.paint(look);
      this.dress(look, glove);
      this.setHelmet(true);
      this.proportions();
    }
    // animation (a fitted statue keeps its own bone lengths, so it only takes the turning part of each clip)
    this.mixer = new THREE.AnimationMixer(model);
    this.actions = {};
    for (const c of this.rigged ? turnOnlyClips() : base.animations) this.actions[c.name] = this.mixer.clipAction(c);
    this.current = null;
    this.play(role === 'batter' ? 'Sword_Idle' : 'Idle_Loop', 0);
    this.mixer.update(Math.random() * 2);
    // procedural layers
    this.swingT = null; this.swingW = 0; this.batW = 0;
    this.pitchT = null; this.pitchW = 0;
    this.reach = null; this.reachW = 0;
    this.lookAt = null; this.lookW = 0;
    this.bat = bat; this.carryBat = false;
    if (bat) root.add(bat);
  }

  paint(L) {
    const cols = [L.skin, L.shirt, L.sleeve || L.trim, L.pants, L.socks || L.shirt, L.shoes || '#1f2937', L.belt || '#1f2937', L.glove || '#f1f5f9'].map(c => new THREE.Color(c));
    const muscle = L.muscle ?? 0.55;
    const stripeCol = L.stripe ? new THREE.Color(L.stripe) : null;
    this.model.traverse(o => {
      if (!o.isSkinnedMesh) return;
      const { region: reg, stripe, inflate, pushDir, isJoint: joint } = o.geometry.userData;
      const g = o.geometry.clone(); o.geometry = g;
      const n = g.attributes.position.count, arr = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const c = cols[reg[i]] || cols[1];
        const k = joint ? 0.9 : 1;
        arr[i * 3] = c.r * k; arr[i * 3 + 1] = c.g * k; arr[i * 3 + 2] = c.b * k;
      }
      g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
      // muscles: push the skin out along its normals (bigger chest, shoulders, arms and calves)
      if (muscle > 0) {
        const p = g.attributes.position, nd = pushDir;
        const pa = new Float32Array(n * 3); // (the attributes may be interleaved, so read them one by one)
        for (let i = 0; i < n; i++) {
          const k = inflate[i] * muscle;
          pa[i * 3] = p.getX(i) + nd[i * 3] * k; pa[i * 3 + 1] = p.getY(i) + nd[i * 3 + 1] * k; pa[i * 3 + 2] = p.getZ(i) + nd[i * 3 + 2] * k;
        }
        g.setAttribute('position', new THREE.BufferAttribute(pa, 3));
        g.computeBoundingSphere();
      }
      g.setAttribute('stripe', new THREE.BufferAttribute(stripe, 1));
      o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.6); // fixed size, no need to measure the posed skin
      const m = o.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: L.robot ? 0.3 : 0.6, metalness: L.robot ? 0.55 : 0.02 });
      if (stripeCol) addPinstripes(m, stripeCol);
    });
  }

  // cap, face, hair and glove, fixed to the bones
  dress(L, glove) {
    const head = this.bones.head;
    this.model.updateMatrixWorld(true);
    const hw = head.getWorldPosition(new THREE.Vector3());
    // offsets are given in head-bone space (times the model scale s), so the face follows the head exactly
    const put = (obj, x, y, z) => { const k = 1 / this.model.scale.x; obj.position.set(x * k, y * k, z * k); obj.scale.multiplyScalar(k); head.add(obj); };
    const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, ...o });
    const S = (r, m) => new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m);
    const s = this.model.scale.x;
    // A round cartoon head is fitted over the mannequin's head (which spans x ±0.087, y -0.02..0.26, z -0.12..0.11).
    // All numbers below are in head space, in metres, before the head is scaled up.
    const HC = 0.1, R = 0.155;
    const skinM = L.robot ? M(L.skin, { metalness: 0.6, roughness: 0.3 }) : M(L.skin, { roughness: 0.62 });
    const ball = S(R * s, skinM); ball.scale.set(0.95, 1, 1); put(ball, 0, HC * s, 0);
    for (const side of [-1, 1]) { const ear = S(0.03 * s, skinM); ear.scale.set(0.5, 1, 0.8); put(ear, side * 0.148 * s, (HC - 0.005) * s, -0.005 * s); }
    if (L.robot) {
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.055 * s, 0.05 * s), M('#0b1220', { emissive: '#22d3ee', emissiveIntensity: 1.6 }));
      put(visor, 0, (HC + 0.01) * s, 0.14 * s);
    } else {
      for (const side of [-1, 1]) {
        const w = S(0.026 * s, M('#ffffff', { roughness: 0.3 })); w.scale.set(0.95, L.spiky ? 0.85 : 1.15, 0.45);
        put(w, side * 0.05 * s, (HC + 0.01) * s, 0.137 * s);
        const e = S(0.017 * s, M('#3b2414', { roughness: 0.15 })); e.scale.set(1, L.spiky ? 1.0 : 1.2, 0.5);
        put(e, side * 0.048 * s, (HC + 0.006) * s, 0.147 * s);
        const hl = S(0.005 * s, M('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }));
        put(hl, side * 0.048 * s + 0.006 * s, (HC + 0.014) * s, 0.154 * s);
      }
      const hero = !!L.spiky;
      const brow = new THREE.Mesh(new THREE.BoxGeometry((hero ? 0.05 : 0.04) * s, (hero ? 0.015 : 0.011) * s, 0.012 * s), M(L.hair || '#3b2414'));
      for (const side of [-1, 1]) { const b = brow.clone(); b.rotation.z = side * (hero ? 0.26 : -0.18); put(b, side * 0.05 * s, (HC + (hero ? 0.04 : 0.05)) * s, 0.14 * s); }
      if (L.eyeBlack) for (const side of [-1, 1]) { const eb = new THREE.Mesh(new THREE.BoxGeometry(0.036 * s, 0.012 * s, 0.008 * s), M('#111111', { roughness: 0.9 })); eb.rotation.z = side * -0.12; put(eb, side * 0.052 * s, (HC - 0.024) * s, 0.143 * s); }
      if (L.jaw) { const jw = S(0.1 * s, skinM); jw.scale.set(1.22, 0.6, 0.95); put(jw, 0, (HC - 0.078) * s, 0.032 * s); }
      const nose = S(0.016 * s, skinM); nose.scale.set(1, 0.85, 0.8); put(nose, 0, (HC - 0.018) * s, 0.153 * s);
      const mouth = new THREE.Mesh(new THREE.TorusGeometry((L.jaw ? 0.03 : 0.022) * s, 0.005 * s, 6, 16, Math.PI), M('#7c2d12'));
      mouth.rotation.z = Math.PI; put(mouth, 0, (HC - 0.045) * s, 0.143 * s);
      if (L.jaw) { const teeth = new THREE.Mesh(new THREE.CircleGeometry(0.029 * s, 20, Math.PI, Math.PI), M('#ffffff', { roughness: 0.3 })); put(teeth, 0, (HC - 0.045) * s, 0.141 * s); }
      if (L.hair) {
        const hm = M(L.hair, { roughness: 0.85 });
        const back = S(0.152 * s, hm); back.scale.set(1.0, 0.82, 0.88); put(back, 0, (HC + 0.015) * s, -0.03 * s);
        if (L.spiky) {
          // swept-up spiky hair, only seen when the helmet or cap is off
          const top = S(0.158 * s, hm); top.scale.set(1.0, 0.7, 1.0); put(top, 0, (HC + 0.045) * s, -0.012 * s); this.hairParts.push(top);
          const cone = new THREE.ConeGeometry(0.048 * s, 0.075 * s, 6);
          const spots = [[0, 0.13, 0.105], [-0.055, 0.125, 0.095], [0.055, 0.125, 0.095], [-0.03, 0.15, 0.04], [0.03, 0.15, 0.04], [-0.08, 0.13, -0.01], [0.08, 0.13, -0.01], [0, 0.15, -0.05], [-0.05, 0.12, -0.1], [0.05, 0.12, -0.1]];
          for (const [x, y, z] of spots) {
            const sp = new THREE.Mesh(cone, hm);
            const dir = V(x, y - 0.03, z).normalize().add(V(0, 0.35, -0.9)).normalize();
            sp.quaternion.setFromUnitVectors(V(0, 1, 0), dir);
            put(sp, (x + dir.x * 0.03) * s, (HC - 0.03 + y + dir.y * 0.03) * s, (z + dir.z * 0.03) * s); this.hairParts.push(sp);
          }
          for (const side of [-1, 1]) { const sb = new THREE.Mesh(new THREE.BoxGeometry(0.012 * s, 0.05 * s, 0.03 * s), hm); put(sb, side * 0.146 * s, (HC + 0.03) * s, 0.02 * s); }
        }
        if (L.ponytail) { const p = S(0.045 * s, hm); p.scale.set(1, 2, 1); p.rotation.x = 0.5; put(p, 0, HC * s, -0.16 * s); }
        if (L.beard) { const bd = S(0.12 * s, hm); bd.scale.set(1, 0.6, 0.72); put(bd, 0, (HC - 0.07) * s, 0.05 * s); }
      }
    }
    // cap (batters wear a shiny helmet with an ear flap)
    const helmet = this.role === 'batter';
    const before = new Set(head.children);
    const capM = M(L.cap, { roughness: helmet ? 0.22 : 0.55, metalness: helmet ? 0.15 : 0 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.163 * s, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), capM);
    dome.scale.set(0.98, helmet ? 0.92 : 0.82, 0.98); put(dome, 0, (HC + 0.035) * s, -0.008 * s);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.1 * s, 0.012 * s, 28, 1, false, -Math.PI / 2, Math.PI), capM);
    brim.scale.set(1, 1, helmet ? 0.75 : 1.0); brim.rotation.x = 0.14; put(brim, 0, (HC + 0.05) * s, 0.115 * s);
    if (helmet) { const flap = S(0.075 * s, capM); flap.scale.set(0.5, 0.95, 0.95); put(flap, 0.135 * s, (HC + 0.0) * s, -0.01 * s); }
    const logo = S(0.022 * s, M(L.trim)); logo.scale.set(1, 1, 0.3); logo.rotation.x = -0.6; put(logo, 0, (HC + 0.105) * s, 0.112 * s);
    this.capParts = head.children.filter(c => !before.has(c));
    // jersey letter and number on the chest, and a shiny belt buckle
    const muscle = L.muscle ?? 0.55;
    const onBone = (bone, obj, x, y, z) => { obj.position.set(x, y, z); this.model.add(obj); obj.updateMatrixWorld(); bone.attach(obj); };
    if (L.letter || L.number) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
      const txt = (t, y, size) => { x.font = `900 ${size}px Georgia, 'Times New Roman', serif`; x.lineWidth = size * 0.12; x.strokeStyle = '#7f1d1d'; x.strokeText(t, 128, y); x.fillStyle = L.trim; x.fillText(t, 128, y); };
      if (L.letter) txt(L.letter, 82, 130);
      if (L.number) txt(L.number, 196, 96);
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      const decal = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.24), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
      decal.rotation.y = 0.12;
      onBone(this.bones.spine003, decal, 0.055, 1.29, base.userData.chestZ + 0.04 * muscle + 0.03);
    }
    if (L.buckle) {
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.034, 0.012), new THREE.MeshStandardMaterial({ color: L.buckle, metalness: 0.8, roughness: 0.25 }));
      onBone(this.bones.hips, bk, 0, 0.93, base.userData.beltZ + 0.008 * muscle + 0.004);
    }
    // glove on the left hand
    if (glove) {
      const hand = this.bones.handL;
      const gw = hand.getWorldPosition(new THREE.Vector3());
      const gl = S(0.075 * s, M('#8b5a2b', { roughness: 0.8 })); gl.scale.set(1, 1.2, 0.55);
      gl.position.copy(gw).add(V(0.02 * s, -0.06 * s, 0.02 * s)); this.model.add(gl); gl.updateMatrixWorld(); hand.attach(gl);
      this.gloveMesh = gl;
    }
  }

  // cartoon proportions: a big round head and big hands (accessories grow with them).
  // The animation clips reset bone scale, so this runs after every mixer update.
  proportions() {
    if (this.rigged) return;
    const B = this.bones;
    B.head.scale.setScalar(this.look.head || 1.22);
    B.handL.scale.setScalar(1.15); B.handR.scale.setScalar(1.15);
  }

  // batters take the helmet off in the lobby so you can see their hair
  setHelmet(on) {
    if (!this.hairParts.length) on = true; // only heroes with styled hair go bare-headed
    for (const c of this.capParts || []) c.visible = on;
    for (const c of this.hairParts) c.visible = !on;
  }

  play(name, fade = 0.3, speed = 1) {
    const a = this.actions[name]; if (!a) return;
    a.timeScale = speed;
    if (this.current === a) return;
    a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.play();
    if (name === 'Jump_Start' || name === 'Hit_Chest') { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
    if (this.current && fade > 0) this.current.crossFadeTo(a, fade, true); else if (this.current) this.current.stop();
    this.current = a; this.currentName = name;
  }

  swing() { this.swingT = 0; }
  startPitch() { this.pitchT = -1.2; }

  // where the ball leaves the hand (world), used to aim the pitch
  releasePoint(out = new THREE.Vector3()) {
    this.root.updateMatrixWorld(true);
    return out.copy(keyed(PITCH.hand, 0)).multiplyScalar(this.size / 0.97).applyMatrix4(this.root.matrixWorld).add(pitchOffset(0).applyQuaternion(this.root.quaternion));
  }
  // where is the right hand (for the ball release)
  handWorld(side = 'R', out = new THREE.Vector3()) {
    if (side === 'R' && this.rig && this.rig.ballLocal) return this.bones.handR.localToWorld(out.copy(this.rig.ballLocal));
    return this.bones['hand' + side].getWorldPosition(out);
  }

  update(dt) {
    // Three's mixer only writes a bone when its animated value changes. Our baseball moves are added on top of
    // the bones every frame, so on a still pose they would pile up and the player would spin. So first we put
    // back the clean animated pose from last frame, then let the mixer move on, then remember the new clean pose.
    if (this._pose) for (const [b, q] of this._pose) b.quaternion.copy(q);
    this.mixer.update(dt);
    if (!this._pose) { this._pose = []; this.model.traverse(o => { if (o.isBone) this._pose.push([o, o.quaternion.clone()]); }); }
    else for (const [b, q] of this._pose) q.copy(b.quaternion);
    this.proportions();
    this.model.updateMatrixWorld(true);
    const root = this.root;
    const up = V(0, 1, 0).applyQuaternion(root.quaternion);
    const toW = v => v.clone().multiplyScalar(this.size / 0.97).applyMatrix4(root.matrixWorld);
    const B = this.bones;

    // ----- batter -----
    // ----- lobby / hero card: bat resting on the shoulder, eyes on you -----
    if (this.role === 'batter' && this.bat && this.showcase && this.carryBat) {
      this.batW = 1;
      const breathe = Math.sin(performance.now() / 1000 * 1.6) * 0.008;
      const hand = toW(V(-0.3, 1.47 + breathe, 0.06));
      const dirW = V(0.8, 0.42, -0.3).normalize().applyQuaternion(root.quaternion);
      this.bat.visible = true;
      this.batWorld(hand.clone().addScaledVector(dirW, -0.08), dirW);
      const out = V(-1, -1.4, -0.2).applyQuaternion(root.quaternion);
      ik(B.upper_armR, B.forearmR, B.handR, hand, B.upper_armR.getWorldPosition(new THREE.Vector3()).add(out), 1);
      rotateWorld(B.spine003, up, -0.12);
      this.headLook(V(0.1, 0.02, 1).applyQuaternion(root.quaternion), 0.7);
    } else if (this.role === 'batter' && this.bat) {
      const target = this.carryBat ? 1 : 0;
      this.batW += (target - this.batW) * Math.min(1, dt * 8);
      let s = STANCE_T;
      if (this.swingT !== null) {
        this.swingT += dt; s = this.swingT;
        if (this.swingT > 1.25) this.swingT = null;
      }
      // after the swing, smoothly come back to the stance
      let k = 1;
      if (s > 0.42) { k = 1 - smooth(Math.min(1, (s - 0.42) / 0.8)); s = 0.42; }
      const idle = Math.sin(performance.now() / 1000 * 2.2) * 0.012;
      const hands = keyed(SWING.hands, s).clone().lerp(keyed(SWING.hands, STANCE_T), 1 - k);
      hands.y += idle;
      const dirA = keyed(SWING.dir, s).clone().normalize(), dirB = keyed(SWING.dir, STANCE_T).clone().normalize();
      const dir = dirA.lerp(dirB, 1 - k).normalize();
      const twist = lerp(keyed(SWING.twist, STANCE_T), keyed(SWING.twist, s), k);
      const hip = lerp(keyed(SWING.hip, STANCE_T), keyed(SWING.hip, s), k);
      const stride = keyed(SWING.stride, s) * k;
      const w = this.batW;
      if (w > 0.01) {
        // turn hips and spine (around the body's up axis)
        rotateWorld(B.hips, up, hip * w);
        // the legs are children of the hips: turn them back so the feet stay planted and only the body turns
        rotateWorld(B.thighL, up, -hip * w * 0.85); rotateWorld(B.thighR, up, -hip * w);
        const t3 = (twist - hip) / 3 * w;
        rotateWorld(B.spine001, up, t3); rotateWorld(B.spine002, up, t3); rotateWorld(B.spine003, up, t3);
        // front knee lift (timing step)
        if (stride) { const side = V(1, 0, 0).applyQuaternion(root.quaternion); rotateWorld(B.thighL, side, -stride * w); rotateWorld(B.shinL, side, stride * 1.4 * w); }
        // bat: knob at the hands, pointing along dir
        const hW = toW(hands), dW = dir.clone().applyQuaternion(root.quaternion);
        this.bat.visible = true;
        this.batWorld(hW, dW);
        // hands on the handle: left hand at the knob, right hand just above
        const gL = hW.clone().addScaledVector(dW, 0.02), gR = hW.clone().addScaledVector(dW, 0.11);
        const elbowOut = V(0, -1.2, 0).applyQuaternion(root.quaternion);
        ik(B.upper_armL, B.forearmL, B.handL, gL, B.upper_armL.getWorldPosition(new THREE.Vector3()).add(elbowOut).add(V(0.4, 0, 0).applyQuaternion(root.quaternion)), w);
        ik(B.upper_armR, B.forearmR, B.handR, gR, B.upper_armR.getWorldPosition(new THREE.Vector3()).add(elbowOut).add(V(-0.4, 0, -0.3).applyQuaternion(root.quaternion)), w);
        // eyes on the pitcher
        this.headLook(V(1, -0.05, 0.15).applyQuaternion(root.quaternion), 0.85 * w);
      } else if (this.bat) this.bat.visible = false;
    }

    // ----- pitcher -----
    if (this.role === 'pitcher') {
      let t = this.pitchT;
      if (t !== null) { this.pitchT += dt; t = this.pitchT; if (t > 0.9) { this.pitchT = null; t = 0.9; } }
      else t = -1.2;
      const breathe = Math.sin(performance.now() / 1000 * 1.8) * 0.01;
      const side = V(1, 0, 0).applyQuaternion(root.quaternion);
      rotateWorld(B.hips, up, keyed(PITCH.twist, t) * 0.5);
      rotateWorld(B.thighL, up, -keyed(PITCH.twist, t) * 0.5); rotateWorld(B.thighR, up, -keyed(PITCH.twist, t) * 0.5);
      const tw = keyed(PITCH.twist, t) * 0.5 / 3;
      for (const b of [B.spine001, B.spine002, B.spine003]) { rotateWorld(b, up, tw); rotateWorld(b, side, keyed(PITCH.lean, t) / 3); }
      const knee = keyed(PITCH.knee, t), stride = keyed(PITCH.stride, t), drive = keyed(PITCH.drive, t);
      if (knee) { rotateWorld(B.thighL, side, -knee); rotateWorld(B.shinL, side, knee * 1.3); }
      if (stride) { rotateWorld(B.thighL, side, -stride * 0.8); rotateWorld(B.shinL, side, stride * 0.35); rotateWorld(B.thighR, side, stride * 0.45); rotateWorld(B.shinR, side, stride * 0.5); }
      const off = pitchOffset(t); this.model.position.copy(off);
      this.model.updateMatrixWorld(true);
      const offW = off.clone().applyQuaternion(root.quaternion);
      const hand = toW(keyed(PITCH.hand, t).clone().setY(keyed(PITCH.hand, t).y + breathe)).add(offW);
      const gk = keyed(PITCH.glove, t).clone();
      if (this.rigged) gk.y -= 0.2; // a statue's big glove sticks up past the wrist: hold it lower so it doesn't hide his face
      const glove = toW(gk).add(offW);
      const back = V(0, -1, -0.6).applyQuaternion(root.quaternion);
      ik(B.upper_armR, B.forearmR, B.handR, hand, B.upper_armR.getWorldPosition(new THREE.Vector3()).add(back).add(side.clone().multiplyScalar(-0.5)), 1);
      ik(B.upper_armL, B.forearmL, B.handL, glove, B.upper_armL.getWorldPosition(new THREE.Vector3()).add(V(0, -1, 0)).add(side.clone().multiplyScalar(0.6)), 1);
      this.headLook(V(0, -0.05, 1).applyQuaternion(root.quaternion), 0.8);
    }

    // ----- fielders: reach for the ball with the glove -----
    if (this.reach || this.reachW > 0.01) {
      const target = this.reach ? 1 : 0;
      this.reachW += (target - this.reachW) * Math.min(1, dt * 10);
      if (this.reach) this.reachPos = this.reach.clone();
      if (this.reachPos) ik(B.upper_armL, B.forearmL, B.handL, this.reachPos, B.upper_armL.getWorldPosition(new THREE.Vector3()).add(V(0, -1, 0)), this.reachW);
    }
    if (this.lookAt) this.headLook(this.lookAt.clone().sub(this.bones.head.getWorldPosition(new THREE.Vector3())).normalize(), 0.7);
  }

  headLook(dirW, w) {
    const h = this.bones.head;
    const q = new THREE.Quaternion(); h.getWorldQuaternion(q);
    const f = V(0, 0, 1).applyQuaternion(q).normalize();
    // keep the head's own tilt: aim only partway
    const d = dirW.clone().normalize();
    const r = new THREE.Quaternion().setFromUnitVectors(f, d);
    const id = new THREE.Quaternion();
    id.slerp(r, w);
    rotateWorldQ(h, id);
  }

  // place the bat so its knob is at `knob` pointing along `dir` (world)
  batWorld(knob, dir) {
    const bat = this.bat;
    const parentInv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const p = knob.clone().applyMatrix4(parentInv);
    const d = dir.clone().transformDirection(parentInv);
    bat.position.copy(p);
    bat.quaternion.setFromUnitVectors(V(0, 0, 1), d.normalize());
    bat.scale.setScalar(1 / (this.root.scale.x || 1));
  }
  // world position of the bat's sweet spot (for contact sparks)
  sweetSpot(out = new THREE.Vector3()) { return this.bat ? this.bat.localToWorld(out.set(0, 0, 0.7)) : out; }

  dispose() { this.mixer.stopAllAction(); }
}
