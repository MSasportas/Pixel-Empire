// Turns a still 3D statue (like Matt's Tripo models) into a player that can move.
// How it works, in kid words:
//   1. We know roughly where the statue's joints are (shoulders, elbows, knees...). Those are in RIGS below.
//   2. We take our player's skeleton and stretch and bend every bone so it sits inside the statue.
//   3. Every point of the statue's skin is glued to the bones closest to it (measured along the skin,
//      so a glove touching a leg still sticks to the hand, not the leg).
//   4. Now when the skeleton moves (idle, pitch, run...), the statue's skin moves with it.
import * as THREE from 'three';
import { loadModel } from './models.js';

// Joint spots measured on each statue, in the statue's own units: feet at y=0, top of the head at y=1.
// x: the statue's left is +x. z: the statue faces +z.
export const RIGS = {
  ace: {
    url: 'models/ace-statue.glb.txt', height: 1.95,
    joints: {
      hips: [0.05, 0.50, -0.13], chest: [0.05, 0.72, -0.13], neck: [0.056, 0.82, -0.11], head: [0.05, 0.885, -0.10], top: [0.05, 1.0, -0.09],
      shoulderR: [-0.19, 0.76, -0.12], elbowR: [-0.25, 0.65, -0.01], wristR: [-0.31, 0.70, 0.10], handR: [-0.35, 0.77, 0.16],
      shoulderL: [0.29, 0.74, -0.14], elbowL: [0.39, 0.58, -0.18], wristL: [0.375, 0.50, -0.08], handL: [0.31, 0.36, 0.0],
      hipR: [-0.05, 0.47, -0.13], kneeR: [-0.11, 0.25, -0.15], ankleR: [-0.175, 0.14, -0.19], toeR: [-0.25, 0.05, -0.01],
      hipL: [0.15, 0.47, -0.13], kneeL: [0.175, 0.25, -0.15], ankleL: [0.2, 0.15, -0.19], toeL: [0.25, 0.05, -0.01],
    },
    ball: [-0.331, 0.766, 0.25], // the baseball baked into his hand: we cut it out and the game's real ball takes its place
    cut: [[[-0.331, 0.766, 0.25], [-0.331, 0.766, 0.25], 0.054, 0.054]],
  },
  ray: {
    url: 'models/ray-statue.glb.txt', height: 1.82,
    joints: {
      hips: [0.0, 0.48, 0.03], chest: [0.0, 0.66, 0.02], neck: [0.0, 0.76, 0.03], head: [0.0, 0.81, 0.05], top: [0.0, 1.0, 0.05],
      shoulderR: [-0.18, 0.71, -0.03], elbowR: [-0.27, 0.62, 0.08], wristR: [-0.24, 0.73, 0.18], handR: [-0.22, 0.79, 0.2],
      shoulderL: [0.2, 0.71, -0.03], elbowL: [0.265, 0.55, 0.12], wristL: [0.24, 0.47, 0.18], handL: [0.21, 0.40, 0.2],
      hipR: [-0.07, 0.46, 0.03], kneeR: [-0.12, 0.29, 0.04], ankleR: [-0.14, 0.14, 0.0], toeR: [-0.19, 0.04, 0.15],
      hipL: [0.08, 0.46, 0.03], kneeL: [0.15, 0.29, 0.04], ankleL: [0.15, 0.14, 0.0], toeL: [0.2, 0.04, 0.15],
    },
    // the bat is stuck to his shoulder in the statue: cut it off (thin handle -> fat barrel), the game gives him a real one
    cut: [[[-0.34, 0.742, 0.29], [0.36, 0.95, -0.31], 0.027, 0.068]],
  },
};

const loaded = {};
export async function loadRig(name) {
  const def = RIGS[name];
  loaded[name] = { def, gltf: await loadModel(def.url) };
  return loaded[name];
}
export const rigReady = name => !!(loaded[name] && loaded[name].gltf);

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
function rotateWorldQ(bone, q) {
  bone.parent.getWorldQuaternion(_q2);
  bone.quaternion.premultiply(_q2).premultiply(q).premultiply(_q2.invert());
  bone.updateMatrixWorld(true);
}

// roughly how thick each body part is (statue units): we measure from the surface of these fat sticks,
// so a skin point on a big chest belongs to the chest and not to the thinner arm next to it
const THICK = { hips: 0.13, spine001: 0.13, spine002: 0.14, spine003: 0.14, neck: 0.05, head: 0.1, shoulder: 0.06, upper_arm: 0.07, forearm: 0.06, hand: 0.06, thigh: 0.09, shin: 0.06, foot: 0.05, toe: 0.04 };
// which bone each bone hangs from
const PARENT = { spine001: 'hips', spine002: 'spine001', spine003: 'spine002', neck: 'spine003', head: 'neck', shoulder: 'spine003', upper_arm: 'shoulder', forearm: 'upper_arm', hand: 'forearm', thigh: 'hips', shin: 'thigh', foot: 'shin', toe: 'foot' };

// [bone, from joint, to joint] in parent-before-child order
function boneList(J) {
  const L = [
    ['hips', J.hips, J.s1], ['spine001', J.s1, J.s2], ['spine002', J.s2, J.chest], ['spine003', J.chest, J.neck],
    ['neck', J.neck, J.head], ['head', J.head, J.top],
  ];
  for (const s of ['L', 'R']) {
    L.push(['shoulder' + s, J['clav' + s], J['shoulder' + s]], ['upper_arm' + s, J['shoulder' + s], J['elbow' + s]],
      ['forearm' + s, J['elbow' + s], J['wrist' + s]], ['hand' + s, J['wrist' + s], J['hand' + s]],
      ['thigh' + s, J['hip' + s], J['knee' + s]], ['shin' + s, J['knee' + s], J['ankle' + s]],
      ['foot' + s, J['ankle' + s], J['toe' + s]], ['toe' + s, J['toe' + s], J['toeTip' + s]]);
  }
  return L;
}

// statue joints -> game metres, centred on the hips, plus the in-between joints we can work out ourselves
function scaledJoints(def, minY, k) {
  const c = def.joints.hips, J = {};
  const P = a => V((a[0] - c[0]) * k, (a[1] - minY) * k, (a[2] - c[2]) * k);
  for (const [n, a] of Object.entries(def.joints)) J[n] = P(a);
  J.s1 = J.hips.clone().lerp(J.chest, 0.34); J.s2 = J.hips.clone().lerp(J.chest, 0.65);
  for (const s of ['L', 'R']) {
    J['clav' + s] = J.neck.clone().lerp(J['shoulder' + s], 0.15).setY(J['shoulder' + s].y - 0.02 * k);
    const f = J['toe' + s].clone().sub(J['ankle' + s]).setY(0).normalize();
    J['toeTip' + s] = J['toe' + s].clone().addScaledVector(f, 0.05 * k);
  }
  if (def.ball) J.ball = P(def.ball);
  return J;
}

// ---------- skin weights (done once per statue, shared by every copy) ----------
function bakeSkin(geo, segs, boneIndex, margin) {
  const pos = geo.attributes.position, n = pos.count;
  // weld: points that sit in the same spot are one point (the model is split where its texture is cut)
  const id = new Int32Array(n), key = new Map(), wp = [];
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 2e3)},${Math.round(pos.getY(i) * 2e3)},${Math.round(pos.getZ(i) * 2e3)}`;
    let w = key.get(k); if (w === undefined) { w = wp.length / 3; key.set(k, w); wp.push(pos.getX(i), pos.getY(i), pos.getZ(i)); }
    id[i] = w;
  }
  const N = wp.length / 3;
  // neighbours along the skin
  const adj = Array.from({ length: N }, () => []);
  const idx = geo.index.array;
  const dist = (a, b) => Math.hypot(wp[a * 3] - wp[b * 3], wp[a * 3 + 1] - wp[b * 3 + 1], wp[a * 3 + 2] - wp[b * 3 + 2]);
  for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) {
    const a = id[idx[t + e]], b = id[idx[t + (e + 1) % 3]]; if (a === b) continue;
    const d = dist(a, b); adj[a].push(b, d); adj[b].push(a, d);
  }
  // straight-line distance to every bone
  const B = segs.length, nd = new Float32Array(N * B), p = V(0, 0, 0), ab = V(0, 0, 0), ap = V(0, 0, 0);
  for (let v = 0; v < N; v++) {
    p.set(wp[v * 3], wp[v * 3 + 1], wp[v * 3 + 2]);
    for (let b = 0; b < B; b++) {
      const s = segs[b];
      // left bones only reach the left side and right bones the right side
      if (s.side && Math.sign(p.x) !== s.side && Math.abs(p.x) > s.sideMargin) { nd[v * B + b] = 99; continue; }
      ab.subVectors(s.b, s.a); ap.subVectors(p, s.a);
      const t = Math.min(1, Math.max(0, ap.dot(ab) / ab.lengthSq()));
      nd[v * B + b] = ap.addScaledVector(ab, -t).length() - s.r;
    }
  }
  // seeds: skin points that clearly belong to one bone (a bone's own neighbours in the chain don't count as rivals,
  // the joint between them gets blended later anyway)
  const near = segs.map((s, i) => segs.map((o, j) => i === j || o.parent === s.name || s.parent === o.name));
  const g = new Float64Array(N * B).fill(Infinity);
  for (let v = 0; v < N; v++) {
    let b1 = -1, d1 = Infinity;
    for (let b = 0; b < B; b++) { const d = nd[v * B + b]; if (d < d1) { d1 = d; b1 = b; } }
    let d2 = Infinity;
    for (let b = 0; b < B; b++) if (!near[b1][b] && nd[v * B + b] < d2) d2 = nd[v * B + b];
    if (d2 - d1 > margin) g[v * B + b1] = 0;
  }
  // grow each bone's patch along the skin (Dijkstra), so we measure distance over the body, not through the air
  const heap = new Heap();
  for (let b = 0; b < B; b++) {
    heap.clear();
    for (let v = 0; v < N; v++) if (g[v * B + b] === 0) heap.push(v, 0);
    while (heap.size) {
      const [v, d] = heap.pop(); if (d > g[v * B + b]) continue;
      const a = adj[v];
      for (let i = 0; i < a.length; i += 2) { const u = a[i], nd2 = d + a[i + 1]; if (nd2 < g[u * B + b]) { g[u * B + b] = nd2; heap.push(u, nd2); } }
    }
  }
  // weights: the nearest patches along the skin, fading over a few centimetres around each joint
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), sigma = 0.035;
  const ws = new Float32Array(N * 4), is = new Uint16Array(N * 4);
  for (let v = 0; v < N; v++) {
    const top = [];
    for (let b = 0; b < B; b++) { const d = g[v * B + b]; if (d < Infinity) top.push([d, b]); }
    top.sort((x, y) => x[0] - y[0]);
    if (!top.length) top.push([0, 0]);
    const base = top[0][0]; let sum = 0;
    const k = Math.min(4, top.length), w = [];
    for (let i = 0; i < k; i++) { const ww = Math.exp(-(top[i][0] - base) / sigma); w.push(ww < 0.03 ? 0 : ww); sum += w[i]; }
    for (let i = 0; i < k; i++) { is[v * 4 + i] = boneIndex[segs[top[i][1]].name]; ws[v * 4 + i] = w[i] / sum; }
  }
  for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { si[i * 4 + c] = is[id[i] * 4 + c]; sw[i * 4 + c] = ws[id[i] * 4 + c]; }
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
}

class Heap { // tiny min-heap of [item, priority]
  constructor() { this.v = []; this.p = []; }
  get size() { return this.v.length; }
  clear() { this.v.length = 0; this.p.length = 0; }
  push(x, pr) { const v = this.v, p = this.p; let i = v.length; v.push(x); p.push(pr); while (i) { const j = (i - 1) >> 1; if (p[j] <= pr) break; v[i] = v[j]; p[i] = p[j]; i = j; } v[i] = x; p[i] = pr; }
  pop() {
    const v = this.v, p = this.p, top = [v[0], p[0]], x = v.pop(), pr = p.pop(), n = v.length;
    if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && p[c + 1] < p[c]) c++; if (p[c] >= pr) break; v[i] = v[c]; p[i] = p[c]; i = c; } v[i] = x; p[i] = pr; }
    return top;
  }
}

// Cut away props that are glued to a statue (a ball in the hand, a bat on the shoulder): every bit of skin
// inside the prop's shape goes. The hand around it is outside the shape, so it stays.
function cutProps(geo, cuts) {
  const pos = geo.attributes.position, idx = geo.index.array, keep = [], p = V(0, 0, 0), ab = V(0, 0, 0), ap = V(0, 0, 0);
  const inside = (c) => {
    ab.subVectors(c.b, c.a); ap.subVectors(p, c.a);
    const L = ab.lengthSq(), t = L ? Math.min(1, Math.max(0, ap.dot(ab) / L)) : 0;
    const r = c.ra + (c.rb - c.ra) * Math.min(1, Math.max(0, (t - 0.3) / 0.45));
    return ap.addScaledVector(ab, -t).length() < r;
  };
  for (let t = 0; t < idx.length; t += 3) {
    let all = false;
    for (const c of cuts) {
      let n = 0;
      for (let e = 0; e < 3; e++) { p.fromBufferAttribute(pos, idx[t + e]); if (inside(c)) n++; }
      if (n === 3) { all = true; break; }
    }
    if (!all) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  geo.setIndex(keep);
}

// Build the shared, ready-to-skin copy of the statue (once)
function prepare(name, boneNames) {
  const R = loaded[name];
  if (R.geo) return R;
  const { def, gltf } = R;
  let src = null; gltf.scene.traverse(o => { if (o.isMesh && !src) src = o; });
  gltf.scene.updateMatrixWorld(true);
  const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld);
  geo.computeBoundingBox();
  const bb = geo.boundingBox, k = def.height / (bb.max.y - bb.min.y), c = def.joints.hips;
  geo.translate(-c[0], -bb.min.y, -c[2]); geo.scale(k, k, k);
  const J = scaledJoints(def, bb.min.y, k);
  const segs = boneList(J).map(([nm, a, b]) => {
    const part = nm.replace(/[LR]$/, ''), side = /L$/.test(nm) ? 1 : /R$/.test(nm) ? -1 : 0;
    return { name: nm, a, b, side, r: THICK[part] * k, parent: PARENT[part] && (PARENT[part] + (/^(hips|spine|neck)/.test(PARENT[part]) ? '' : nm.slice(-1))), sideMargin: (part === 'thigh' || part === 'shin' || part === 'foot' || part === 'toe' ? 0.02 : 0.06) * k };
  });
  const boneIndex = {}; boneNames.forEach((n, i) => { boneIndex[n] = i; });
  if (def.cut) {
    const P = a => V((a[0] - c[0]) * k, (a[1] - bb.min.y) * k, (a[2] - c[2]) * k);
    cutProps(geo, def.cut.map(([a, b, ra, rb]) => ({ a: P(a), b: P(b), ra: ra * k, rb: rb * k })));
  }
  bakeSkin(geo, segs, boneIndex, 0.035 * k);
  geo.computeBoundingSphere();
  const mat = src.material;
  Object.assign(R, { geo, mat, J, list: boneList(J) });
  return R;
}

// Fit a player's skeleton inside the statue and give it the statue's skin. Returns info the player needs.
export function rigPlayer(name, model, bones) {
  const old = []; model.traverse(o => { if (o.isSkinnedMesh) old.push(o); });
  const skeletonBones = old[0].skeleton.bones;
  const R = prepare(name, skeletonBones.map(b => b.name.replace('DEF-', '')));
  model.updateMatrixWorld(true);
  const up = V(0, 1, 0), cur = V(0, 0, 0), wq = new THREE.Quaternion();
  for (const [nm, a, b] of R.list) {
    const bone = bones[nm];
    bone.parent.updateMatrixWorld(true);
    bone.position.copy(bone.parent.worldToLocal(a.clone()));
    bone.updateMatrixWorld(true);
    // bones point along their own +Y: turn it to point at the next joint
    bone.getWorldQuaternion(wq); cur.copy(up).applyQuaternion(wq);
    rotateWorldQ(bone, new THREE.Quaternion().setFromUnitVectors(cur, b.clone().sub(a).normalize()));
  }
  model.updateMatrixWorld(true);
  for (const m of old) m.parent.remove(m);
  const mesh = new THREE.SkinnedMesh(R.geo, R.mat);
  mesh.castShadow = true; mesh.frustumCulled = false;
  model.add(mesh);
  mesh.bind(new THREE.Skeleton(skeletonBones), mesh.matrixWorld);
  const out = { mesh };
  if (R.J.ball) out.ballLocal = bones.handR.worldToLocal(R.J.ball.clone());
  return out;
}
