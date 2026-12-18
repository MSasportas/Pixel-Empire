// The 3D world: a toy dollhouse studio on a floating island, drawn live with Three.js.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { STAGES, GENRES } from './data.js';
import { coverCanvas, signCanvas } from './art.js';

const FH = 3.4;                // floor height
const LOOKS = [               // floor + wall colors for each studio
  { floor: '#a7adc2', wall: '#f0cfa4', trim: '#7a5c8f', w: 8,  d: 6.2 },
  { floor: '#eab485', wall: '#ffe2bb', trim: '#ff8a5c', w: 9.6, d: 7 },
  { floor: '#c98d5e', wall: '#d3ebff', trim: '#4f8bff', w: 10.4, d: 7.2 },
  { floor: '#9fb3e6', wall: '#eee3ff', trim: '#9b6bff', w: 10.4, d: 7.2 },
  { floor: '#f2d27e', wall: '#fff4dc', trim: '#ffb000', w: 10.4, d: 7.2 },
];
const SKIN = ['#ffdcc2', '#f5c29a', '#d89a6a', '#a86b45', '#7a4a2e'];
const HAIR = ['#2e2018', '#6b3e22', '#f2c84b', '#e2552b', '#1c1c2e', '#ff6fb5', '#4fb7ff'];
const SHIRT = ['#ff4fa3', '#38d9ff', '#5cf2a8', '#ffc93c', '#9b7bff', '#ff8a3d', '#ff5d5d', '#4fd1c5'];

export class World {
  constructor(host) {
    this.host = host;
    this.mobile = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 600;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, this.mobile ? 1.75 : 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
    r.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(r.domElement);

    const scene = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(new RoomEnvironment(r), 0.04).texture;
        this.cam = new THREE.PerspectiveCamera(34, 1, 0.1, 400);
    this.cam.position.set(16, 12, 22);

    this.controls = new OrbitControls(this.cam, r.domElement);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: 0.08, enablePan: false, rotateSpeed: 0.6, zoomSpeed: 0.7,
      minPolarAngle: 0.55, maxPolarAngle: 1.42, minAzimuthAngle: -0.25, maxAzimuthAngle: 1.75 });
    this.controls.addEventListener('start', () => { this.userMoved = true; this.onUserMove?.(); });

    this.makeSky(); this.makeLights(); this.makeIsland();
    this.building = new THREE.Group(); scene.add(this.building);
    this.fx = new THREE.Group(); scene.add(this.fx);
    this.desks = []; this.workers = []; this.particles = []; this.pops = [];
    this.genreColor = new THREE.Color('#38d9ff');
    this.working = false; this.t = 0; this.camGoal = null;

    // post-processing: soft glow on screens and signs
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.mobile ? 2 : 4 });
    this.composer = new EffectComposer(r, rt);
    this.composer.addPass(new RenderPass(scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.35, 0.4, 1.1);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.ray = new THREE.Raycaster(); this.ptr = new THREE.Vector2();
    let down = null;
    r.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    r.domElement.addEventListener('pointerup', e => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      if (moved < 10 && performance.now() - down.t < 500) this.tap(e.clientX, e.clientY);
      down = null;
    });
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  // ---------- materials and shapes ----------
  mat(color, o = {}) {
    const key = color + JSON.stringify(o);
    this._m = this._m || new Map();
    if (!this._m.has(key)) this._m.set(key, new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.6, metalness: o.m ?? 0,
      emissive: o.e || '#000000', emissiveIntensity: o.ei ?? 0, transparent: !!o.op, opacity: o.op ?? 1, envMapIntensity: 0.35 }));
    return this._m.get(key);
  }
  rbox(w, h, d, r, material, cast = true) {
    const key = [w, h, d, r].join(',');
    this._g = this._g || new Map();
    if (!this._g.has(key)) this._g.set(key, new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)));
    const m = new THREE.Mesh(this._g.get(key), material);
    m.castShadow = cast; m.receiveShadow = true; return m;
  }
  mesh(geo, material, cast = true) { const m = new THREE.Mesh(geo, material); m.castShadow = cast; m.receiveShadow = true; return m; }

  // ---------- sky, light, island ----------
  makeSky() {
    const g = new THREE.SphereGeometry(200, 32, 16);
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vP; uniform float uT;
        void main(){ float h = vP.y;
          vec3 top = vec3(.16,.45,1.), mid = vec3(.45,.72,1.), low = vec3(1.,.78,.86);
          vec3 c = mix(low, mid, smoothstep(-.15,.25,h)); c = mix(c, top, smoothstep(.25,.9,h));
          float sun = pow(max(dot(vP, normalize(vec3(.4,.35,-.6))),0.), 40.);
          c += vec3(1.,.9,.7)*sun*.4;
          gl_FragColor = vec4(c,1.); }` });
    this.sky = new THREE.Mesh(g, m); this.scene.add(this.sky);
    this.scene.fog = new THREE.Fog('#ffc9e2', 80, 200);
    // clouds
    this.clouds = new THREE.Group();
    const cm = this.mat('#ffffff', { r: 0.95 });
    const sg = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Group();
      const n = 3 + (i % 3);
      for (let j = 0; j < n; j++) { const s = new THREE.Mesh(sg, cm); const k = 1.4 + Math.random() * 1.6; s.scale.set(k, k * 0.8, k); s.position.set(j * 1.7 - n * 0.8, Math.random() * 0.6, Math.random() * 1.2); c.add(s); }
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3, rad = 34 + Math.random() * 28;
      c.position.set(Math.cos(a) * rad, -6 + Math.random() * 22, Math.sin(a) * rad);
      c.userData = { a, rad, sp: 0.004 + Math.random() * 0.006 };
      this.clouds.add(c);
    }
    this.scene.add(this.clouds);
  }
  makeLights() {
    this.scene.add(new THREE.HemisphereLight('#cfe6ff', '#8a6a5a', 0.9));
    const s = this.sun = new THREE.DirectionalLight('#fff0dc', 2.3);
    s.position.set(14, 26, 12); s.castShadow = true;
    const sz = this.mobile ? 1024 : 2048; s.shadow.mapSize.set(sz, sz);
    s.shadow.bias = -0.0004; s.shadow.normalBias = 0.03; s.shadow.radius = 4;
    this.scene.add(s); this.scene.add(s.target);
    const fill = new THREE.DirectionalLight('#ffd1f0', 0.5); fill.position.set(-12, 8, 16); this.scene.add(fill);
  }
  fitShadow(h) {
    const c = this.sun.shadow.camera, e = Math.max(12, h * 0.9 + 6);
    c.left = -e; c.right = e; c.top = e; c.bottom = -e; c.near = 1; c.far = 90; c.updateProjectionMatrix();
    this.sun.target.position.set(0, h / 2, 0); this.sun.position.set(14, h / 2 + 26, 12);
  }
  makeIsland() {
    const isl = this.island = new THREE.Group();
    const top = this.mesh(new THREE.CylinderGeometry(15, 15, 1.2, 64), this.mat('#7ad66a', { r: 0.85 }));
    top.position.y = -0.6; isl.add(top);
    const lip = this.mesh(new THREE.TorusGeometry(15, 0.6, 12, 64), this.mat('#68c25a', { r: 0.85 }));
    lip.rotation.x = Math.PI / 2; lip.position.y = -0.05; lip.scale.z = 0.9; isl.add(lip);
    const dirt = this.mesh(new THREE.ConeGeometry(15.2, 9, 48, 3), this.mat('#b07a52', { r: 0.95 }), false);
    dirt.rotation.x = Math.PI; dirt.position.y = -5.7; isl.add(dirt);
    const rock = this.mesh(new THREE.ConeGeometry(9, 6, 24, 2), this.mat('#8d5f3f', { r: 1 }), false);
    rock.rotation.x = Math.PI; rock.position.y = -11; isl.add(rock);
    // path to the door
    const path = this.mesh(new THREE.BoxGeometry(2.4, 0.06, 8), this.mat('#f4e3c3', { r: 0.9 }), false);
    path.position.set(0, 0.03, 10.5); isl.add(path);
    for (let i = 0; i < 6; i++) { const st = this.mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.08, 16), this.mat('#e6d2ad')); st.position.set((i % 2 ? 0.4 : -0.4), 0.07, 7.2 + i * 1.3); isl.add(st); }
    // trees, bushes, flowers
    const spots = [[-12, -6], [-11, 3], [-8, 10], [11.5, -7], [12, 2], [9, 9.5], [-4, -12], [5, -12.5], [-12.5, -1]];
    spots.forEach(([x, z], i) => isl.add(i % 3 === 2 ? this.bush(x, z) : this.tree(x, z, i)));
    const fc = ['#ff6fb5', '#ffd34d', '#ffffff', '#9b7bff'];
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, rr = 9 + Math.random() * 5.2;
      const f = this.mesh(new THREE.SphereGeometry(0.13, 8, 6), this.mat(fc[i % 4], { r: 0.5 }), false);
      f.position.set(Math.cos(a) * rr, 0.12, Math.sin(a) * rr); isl.add(f);
    }
    // mailbox (fan mail arrives here)
    const mb = new THREE.Group();
    const post = this.mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 8), this.mat('#6b4a3a')); post.position.y = 0.55; mb.add(post);
    const box = this.rbox(0.55, 0.45, 0.8, 0.2, this.mat('#4f8bff', { r: 0.4 })); box.position.y = 1.25; mb.add(box);
    const flag = this.mesh(new THREE.BoxGeometry(0.05, 0.35, 0.12), this.mat('#ff4f5e')); flag.position.set(0.3, 1.45, 0.1); mb.add(flag);
    mb.position.set(2.1, 0, 12.5); isl.add(mb); this.mailFlag = flag;
    // lamp posts
    for (const x of [-1.9, 1.9]) {
      const lp = new THREE.Group();
      const p = this.mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 8), this.mat('#3b3566')); p.position.y = 1.2; lp.add(p);
      const b = this.mesh(new THREE.SphereGeometry(0.28, 16, 12), this.mat('#fff4c2', { e: '#ffd76a', ei: 1.6 })); b.position.y = 2.5; lp.add(b);
      lp.position.set(x, 0, 8.4); isl.add(lp);
    }
    this.scene.add(isl);
    // the studio cat wanders around
    this.cat = this.makeCat(); this.cat.position.set(5, 0, 7); this.scene.add(this.cat);
  }
  tree(x, z, i) {
    const t = new THREE.Group();
    const trunk = this.mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 8), this.mat('#8b5a3c')); trunk.position.y = 0.8; t.add(trunk);
    const greens = ['#4cc46a', '#3fb25e', '#69d77a'];
    if (i % 2) {
      for (let k = 0; k < 3; k++) { const c = this.mesh(new THREE.ConeGeometry(1.5 - k * 0.35, 1.6, 10), this.mat(greens[k], { r: 0.8 })); c.position.y = 1.9 + k * 0.85; t.add(c); }
    } else {
      const b = this.mesh(new THREE.IcosahedronGeometry(1.4, 1), this.mat(greens[i % 3], { r: 0.8 })); b.position.y = 2.6; t.add(b);
      const b2 = this.mesh(new THREE.IcosahedronGeometry(0.9, 1), this.mat(greens[(i + 1) % 3], { r: 0.8 })); b2.position.set(0.7, 3.2, 0.3); t.add(b2);
    }
    t.position.set(x, 0, z); t.rotation.y = i; t.userData.sway = i; this.trees = this.trees || []; this.trees.push(t);
    return t;
  }
  bush(x, z) {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) { const b = this.mesh(new THREE.IcosahedronGeometry(0.7 - k * 0.12, 1), this.mat('#56c96d', { r: 0.85 })); b.position.set(k * 0.6 - 0.6, 0.5, (k % 2) * 0.3); g.add(b); }
    g.position.set(x, 0, z); return g;
  }
  makeCat() {
    const c = new THREE.Group(), fur = this.mat('#ff9b4a', { r: 0.7 }), dark = this.mat('#2a1d3a');
    const body = this.rbox(0.9, 0.5, 0.45, 0.2, fur); body.position.y = 0.4; c.add(body);
    const head = this.mesh(new THREE.SphereGeometry(0.32, 16, 12), fur); head.position.set(0.55, 0.72, 0); c.add(head);
    for (const z of [-0.15, 0.15]) {
      const ear = this.mesh(new THREE.ConeGeometry(0.1, 0.22, 4), fur); ear.position.set(0.55, 1.02, z); c.add(ear);
      const eye = this.mesh(new THREE.SphereGeometry(0.05, 8, 6), dark); eye.position.set(0.82, 0.76, z * 0.8); c.add(eye);
    }
    const tail = this.mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8), fur); tail.position.set(-0.55, 0.75, 0); tail.rotation.z = 0.6; c.add(tail);
    c.userData = { tail, goal: new THREE.Vector3(5, 0, 7), wait: 2 };
    c.scale.setScalar(0.9);
    return c;
  }

  // ---------- the building ----------
  setStudio(stage, name, animate) {
    this.stage = stage; this.studioName = name;
    const b = this.building;
    while (b.children.length) b.remove(b.children[0]);
    this.desks = []; this.workers = []; this.screens = []; this.posterSlots = []; this.extras = {};
    const L = LOOKS[stage], st = STAGES[stage];
    this.look = L;
    const W = L.w, D = L.d;
    for (let f = 0; f < st.floors; f++) this.makeFloor(f, stage, W, D);
    const H = st.floors * FH;
    // roof slab and sign
    const capM = this.mat(L.trim, { r: 0.5 });
    const cap1 = this.rbox(W + 0.5, 0.3, 0.6, 0.12, capM); cap1.position.set(0, H + 0.05, -D / 2 + 0.1); b.add(cap1);
    const cap2 = this.rbox(0.6, 0.3, D + 0.5, 0.12, capM); cap2.position.set(-W / 2 + 0.1, H + 0.05, 0); b.add(cap2);
    const sign = this.makeSign(name, stage); sign.position.set(0, H + 1.35, -D / 2 + 0.6); b.add(sign);
    this.signMesh = sign;
    if (stage === 4) {   // golden crown on top of the Empire
      const crown = new THREE.Group();
      const ring = this.mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.6, 24, 1, true), this.mat('#ffc93c', { m: 0.6, r: 0.25, e: '#ff9a00', ei: 0.25 })); crown.add(ring);
      for (let i = 0; i < 6; i++) { const sp = this.mesh(new THREE.ConeGeometry(0.22, 0.7, 8), ring.material); const a = i / 6 * Math.PI * 2; sp.position.set(Math.cos(a) * 1.3, 0.6, Math.sin(a) * 1.3); crown.add(sp); }
      crown.position.set(-W / 2 + 1.2, H + 0.6, -D / 2 + 1.2); b.add(crown); this.extras.crown = crown;
    }
    this.H = H;
    this.fitShadow(H);
    this.frame(animate);
    if (animate) { b.scale.set(0.2, 0.2, 0.2); this.pops.push({ obj: b, t: 0, dur: 0.9 }); this.puff(new THREE.Vector3(0, 0.3, 0), 40, 6); }
  }

  makeFloor(f, stage, W, D) {
    const L = LOOKS[stage], b = this.building, y = f * FH;
    const g = new THREE.Group(); g.position.y = y; b.add(g);
    const slab = this.rbox(W + 0.5, 0.4, D + 0.5, 0.16, this.mat(L.trim, { r: 0.5 })); slab.position.y = -0.2; g.add(slab);
    const floor = this.rbox(W, 0.1, D, 0.04, this.mat(L.floor, { r: stage === 4 ? 0.3 : 0.75, m: stage === 4 ? 0.2 : 0 })); floor.position.y = 0.05; g.add(floor);
    if (stage >= 2) {   // floor planks / tiles pattern
      const n = stage === 2 ? 8 : 6;
      for (let i = 1; i < n; i++) { const line = this.mesh(new THREE.BoxGeometry(0.03, 0.02, D - 0.2), this.mat('#000', { op: 0.12 }), false); line.position.set(-W / 2 + i * W / n, 0.11, 0); g.add(line); }
    }
    const wallM = this.mat(L.wall, { r: 0.9 });
    const back = this.rbox(W, FH - 0.2, 0.3, 0.08, wallM); back.position.set(0, FH / 2 - 0.05, -D / 2 + 0.15); g.add(back);
    const left = this.rbox(0.3, FH - 0.2, D, 0.08, wallM); left.position.set(-W / 2 + 0.15, FH / 2 - 0.05, 0); g.add(left);
    const base = this.mat(L.trim, { r: 0.6 });
    const sk1 = this.mesh(new THREE.BoxGeometry(W - 0.3, 0.18, 0.05), base, false); sk1.position.set(0.15, 0.19, -D / 2 + 0.31); g.add(sk1);
    const sk2 = this.mesh(new THREE.BoxGeometry(0.05, 0.18, D - 0.3), base, false); sk2.position.set(-W / 2 + 0.31, 0.19, 0.15); g.add(sk2);
    // corner pillar on the open corner holds the floor above
    if (f < STAGES[stage].floors - 1 || true) {
      const pil = this.rbox(0.35, FH, 0.35, 0.1, this.mat(L.trim, { r: 0.5 })); pil.position.set(W / 2 - 0.05, FH / 2, D / 2 - 0.05); g.add(pil);
    }
    if (stage === 0 && f === 0) {
      // garage door on the back wall
      const door = new THREE.Group();
      for (let i = 0; i < 6; i++) { const slat = this.rbox(3.6, 0.36, 0.08, 0.04, this.mat(i % 2 ? '#dfe4f2' : '#cdd3e6', { r: 0.5, m: 0.2 })); slat.position.y = 0.3 + i * 0.38; door.add(slat); }
      door.position.set(1.2, 0, -D / 2 + 0.34); g.add(door);
      // boxes and a toolbox
      [[-W / 2 + 0.9, D / 2 - 1.1, 0.8], [-W / 2 + 1.0, D / 2 - 1.9, 0.6], [-W / 2 + 0.95, D / 2 - 1.15, 0.5]].forEach(([x, z, s], i) => {
        const bx = this.rbox(s, s, s, 0.05, this.mat('#d4a46a', { r: 0.9 })); bx.position.set(x, i === 2 ? 0.8 + 0.25 : s / 2 + 0.1, z); bx.rotation.y = i * 0.4; g.add(bx);
      });
      const tb = this.rbox(0.9, 0.4, 0.4, 0.08, this.mat('#ff4f5e', { r: 0.4 })); tb.position.set(W / 2 - 1.2, 0.3, -D / 2 + 0.8); g.add(tb);
    } else {
      // windows with a sunny view
      const nw = W > 9 ? 2 : 1;
      for (let i = 0; i < nw; i++) {
        const wx = nw === 1 ? W / 4 : (i === 0 ? 0.2 : W / 2 - 1.6);
        const frame = this.rbox(1.9, 1.4, 0.12, 0.06, this.mat('#ffffff', { r: 0.4 })); frame.position.set(wx, 2.0, -D / 2 + 0.33); g.add(frame);
        const glass = this.mesh(new THREE.PlaneGeometry(1.65, 1.15), this.mat('#9fdcff', { e: '#7fcaff', ei: 0.55, r: 0.1 }), false); glass.position.set(wx, 2.0, -D / 2 + 0.4); g.add(glass);
        const bar = this.mesh(new THREE.BoxGeometry(0.06, 1.15, 0.04), this.mat('#ffffff')); bar.position.set(wx, 2.0, -D / 2 + 0.42); g.add(bar);
      }
      // a plant
      const pot = this.mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.5, 16), this.mat('#ff8a5c', { r: 0.5 })); pot.position.set(-W / 2 + 0.75, 0.35, -D / 2 + 0.75); g.add(pot);
      const leaves = this.mesh(new THREE.IcosahedronGeometry(0.55, 1), this.mat('#43c167', { r: 0.8 })); leaves.position.set(-W / 2 + 0.75, 1.05, -D / 2 + 0.75); g.add(leaves);
      // rug
      const rug = this.mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.03, 40), this.mat(['#9b7bff', '#ff8ac6', '#5cf2a8', '#ffc93c'][(stage + f) % 4], { r: 1 }), false);
      rug.position.set(W / 2 - 1.8, 0.12, D / 2 - 1.5); g.add(rug);
    }
    // poster spots on the left wall
    for (let i = 0; i < 2; i++) this.posterSlots.push({ g, pos: new THREE.Vector3(-W / 2 + 0.33, 1.8, -D / 2 + 1.9 + i * 1.6), rotY: Math.PI / 2 });
    g.userData.floor = f;
    this.floors = this.floors || []; this.floors[f] = g;
  }
  makeSign(name, stage) {
    const tex = new THREE.CanvasTexture(signCanvas(name, LOOKS[stage].trim)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const g = new THREE.Group();
    const board = this.rbox(5.6, 1.25, 0.25, 0.12, this.mat('#1c1940', { r: 0.4 })); g.add(board);
    const face = this.mesh(new THREE.PlaneGeometry(5.3, 1.0), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.9, roughness: 0.4 }), false);
    face.position.z = 0.14; g.add(face);
    for (const x of [-2.2, 2.2]) { const leg = this.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.8, 8), this.mat('#3b3566')); leg.position.set(x, -0.75, 0); g.add(leg); }
    return g;
  }
  deskSlot(i) {
    const W = this.look.w, D = this.look.d;
    const f = Math.floor(i / 4), k = i % 4;
    const cols = this.stage === 0 ? 2 : 2;
    const c = k % cols, r = Math.floor(k / cols);
    const x = -W / 2 + 2.5 + c * 3.3 + (this.stage === 0 ? 0.2 : 0);
    const z = -D / 2 + 2.0 + r * 2.7;
    return { f, pos: new THREE.Vector3(x, f * FH, z) };
  }

  setWorkers(n, gear, animate) {
    while (this.desks.length < n) this.addDesk(this.desks.length, gear, animate);
    this.desks.forEach(d => this.dressDesk(d, gear));
  }
  addDesk(i, gear, animate) {
    const slot = this.deskSlot(i);
    const g = new THREE.Group(); g.position.copy(slot.pos);
    const top = this.rbox(2.0, 0.14, 1.0, 0.06, this.mat('#fff6e8', { r: 0.45 })); top.position.y = 0.9; g.add(top);
    const legM = this.mat('#5b4a7a', { r: 0.5 });
    for (const [x, z] of [[-0.88, -0.38], [0.88, -0.38], [-0.88, 0.38], [0.88, 0.38]]) { const l = this.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 8), legM); l.position.set(x, 0.45, z); g.add(l); }
    const drawer = this.rbox(0.55, 0.5, 0.8, 0.06, this.mat('#ffb36b', { r: 0.5 })); drawer.position.set(0.6, 0.55, 0); g.add(drawer);
    // laptop facing the worker; its glowing back faces you
    const lap = new THREE.Group();
    const lbase = this.rbox(0.8, 0.05, 0.55, 0.02, this.mat('#d9dcef', { r: 0.3, m: 0.4 })); lap.add(lbase);
    const lid = new THREE.Group(); lid.position.set(0, 0.02, 0.27); lid.rotation.x = 0.25;
    const lidM = this.rbox(0.8, 0.55, 0.04, 0.02, this.mat('#c8cce2', { r: 0.3, m: 0.5 })); lidM.position.y = 0.28; lid.add(lidM);
    const logo = this.mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshStandardMaterial({ color: '#38d9ff', emissive: '#38d9ff', emissiveIntensity: 2 }), false);
    logo.position.set(0, 0.3, 0.025); lid.add(logo);
    const scr = this.mesh(new THREE.PlaneGeometry(0.72, 0.46), new THREE.MeshStandardMaterial({ color: '#38d9ff', emissive: '#38d9ff', emissiveIntensity: 1.4 }), false);
    scr.position.set(0, 0.28, -0.025); scr.rotation.y = Math.PI; lid.add(scr);
    lap.add(lid); lap.position.set(-0.05, 0.99, 0.05); g.add(lap);
    // a little screen glow on the face (only a few, so phones stay fast)
    const glow = new THREE.PointLight('#38d9ff', 2.2, 2.4, 2); glow.position.set(-0.2, 1.4, -0.4);
    if (!this.mobile && i < 6) g.add(glow);
    // mug
    const mug = this.mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.2, 12), this.mat(SHIRT[i % SHIRT.length], { r: 0.4 })); mug.position.set(0.7, 1.07, 0.15); g.add(mug);
    // chair
    const chair = new THREE.Group();
    const seat = this.rbox(0.75, 0.16, 0.7, 0.07, this.mat('#4a3f8f', { r: 0.6 })); seat.position.y = 0.55; chair.add(seat);
    const backr = this.rbox(0.75, 0.75, 0.14, 0.07, this.mat('#4a3f8f', { r: 0.6 })); backr.position.set(0, 1.0, -0.33); chair.add(backr);
    const stem = this.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), this.mat('#2b2550')); stem.position.y = 0.27; chair.add(stem);
    const foot = this.mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 5), this.mat('#2b2550')); foot.position.y = 0.05; chair.add(foot);
    chair.position.set(-0.2, 0, -0.95); g.add(chair);
    const w = this.makeWorker(i); w.position.set(-0.2, 0.62, -0.95); g.add(w);
    this.building.add(g);
    const d = { g, scr, logo, glow, lap, lid, worker: w, extra: null, i };
    this.desks.push(d); this.workers.push(w); this.screens.push(scr);
    if (animate) {
      g.scale.setScalar(0.01); this.pops.push({ obj: g, t: 0, dur: 0.6 });
      const p = new THREE.Vector3(); g.getWorldPosition(p); this.puff(p.add(new THREE.Vector3(0, 0.5, 0)), 16, 2);
    }
    this.applyGenre(d);
  }
  dressDesk(d, gear) {
    const want = gear >= 7 ? 2 : gear >= 3 ? 1 : 0;
    if (d.level === want) return;
    if (d.extra) d.g.remove(d.extra);
    d.level = want; d.extra = null;
    if (!want) return;
    const e = new THREE.Group();
    const mk = (x, ry) => {
      const m = new THREE.Group();
      const stand = this.mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.4, 8), this.mat('#2b2550')); stand.position.y = 0.2; m.add(stand);
      const body = this.rbox(1.0, 0.62, 0.07, 0.03, this.mat('#2b2550', { r: 0.4 })); body.position.y = 0.62; m.add(body);
      const s = this.mesh(new THREE.PlaneGeometry(0.9, 0.52), new THREE.MeshStandardMaterial({ color: '#38d9ff', emissive: '#38d9ff', emissiveIntensity: 1.3 }), false);
      s.position.set(0, 0.62, 0.04); m.add(s); this.screens.push(s); d.extraScr = d.extraScr || []; d.extraScr.push(s);
      m.position.set(x, 0.97, -0.05); m.rotation.y = ry; return m;
    };
    e.add(mk(-0.95, 0.6));
    if (want === 2) { const strip = this.mesh(new THREE.BoxGeometry(2.0, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: '#ff4fa3', emissive: '#ff4fa3', emissiveIntensity: 2.5 }), false); strip.position.set(0, 0.83, 0.5); e.add(strip); d.strip = strip; }
    d.g.add(e); d.extra = e;
    this.applyGenre(d);
  }
  makeWorker(i) {
    const g = new THREE.Group();
    const skin = this.mat(SKIN[(i * 3 + 1) % SKIN.length], { r: 0.55 });
    const shirt = this.mat(SHIRT[(i * 5 + 2) % SHIRT.length], { r: 0.55 });
    const hairM = this.mat(HAIR[(i * 2 + (i > 2 ? 3 : 0)) % HAIR.length], { r: 0.6 });
    const body = this.mesh(new THREE.CapsuleGeometry(0.3, 0.32, 6, 14), shirt); body.position.y = 0.42; g.add(body);
    const headG = new THREE.Group(); headG.position.y = 1.15; g.add(headG);
    const head = this.mesh(new THREE.SphereGeometry(0.42, 28, 20), skin); headG.add(head);
    // hair styles
    const style = i % 4;
    const cap = this.mesh(new THREE.SphereGeometry(0.445, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52), hairM); cap.rotation.x = -0.25; headG.add(cap);
    if (style === 1) { const bun = this.mesh(new THREE.SphereGeometry(0.2, 16, 12), hairM); bun.position.set(0, 0.42, -0.15); headG.add(bun); }
    if (style === 2) for (let k = 0; k < 5; k++) { const sp = this.mesh(new THREE.ConeGeometry(0.1, 0.3, 8), hairM); const a = (k - 2) * 0.35; sp.position.set(Math.sin(a) * 0.25, 0.42, Math.cos(a) * 0.05 - 0.05); sp.rotation.z = -a; headG.add(sp); }
    if (style === 3) { const pony = this.mesh(new THREE.CapsuleGeometry(0.1, 0.3, 4, 8), hairM); pony.position.set(0, 0.05, -0.45); pony.rotation.x = 0.5; headG.add(pony); }
    if (i === 0) {   // the founder wears a cap
      const brim = this.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20), this.mat('#ff4f5e', { r: 0.5 })); brim.position.set(0, 0.3, 0.32); brim.scale.z = 1.1; headG.add(brim);
      const capTop = this.mesh(new THREE.SphereGeometry(0.45, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), this.mat('#ff4f5e', { r: 0.5 })); capTop.position.y = 0.04; headG.add(capTop);
    }
    // face (looks toward +z, at you)
    const eyeM = this.mat('#1c1530', { r: 0.2 }), shineM = this.mat('#ffffff', { e: '#ffffff', ei: 0.6 });
    for (const x of [-0.15, 0.15]) {
      const e = this.mesh(new THREE.SphereGeometry(0.07, 12, 10), eyeM, false); e.position.set(x, 0.02, 0.38); e.scale.z = 0.6; headG.add(e);
      const s = this.mesh(new THREE.SphereGeometry(0.022, 8, 6), shineM, false); s.position.set(x + 0.025, 0.05, 0.43); headG.add(s);
      const blush = this.mesh(new THREE.CircleGeometry(0.06, 14), this.mat('#ff8fb1', { op: 0.6 }), false); blush.position.set(x * 1.65, -0.09, 0.37); blush.lookAt(x * 4, -0.2, 2); headG.add(blush);
    }
    const mouth = this.mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 14, Math.PI), eyeM, false); mouth.position.set(0, -0.12, 0.4); mouth.rotation.z = Math.PI; headG.add(mouth);
    // arms
    const arms = [];
    for (const x of [-0.36, 0.36]) {
      const a = new THREE.Group(); a.position.set(x, 0.62, 0);
      const arm = this.mesh(new THREE.CapsuleGeometry(0.09, 0.32, 4, 8), shirt); arm.position.y = -0.2; a.add(arm);
      const hand = this.mesh(new THREE.SphereGeometry(0.1, 10, 8), skin); hand.position.y = -0.42; a.add(hand);
      a.rotation.x = -1.1; g.add(a); arms.push(a);
    }
    g.userData = { headG, arms, body, phase: i * 1.37, cheer: 0, jump: 0, look: 0 };
    g.traverse(o => { o.userData.worker = g; });
    return g;
  }

  applyGenre(d) {
    const c = this.genreColor;
    d.scr.material.color.copy(c); d.scr.material.emissive.copy(c);
    d.logo.material.color.copy(c); d.logo.material.emissive.copy(c);
    d.glow.color.copy(c);
    (d.extraScr || []).forEach(s => { s.material.color.copy(c); s.material.emissive.copy(c); });
  }
  setProject(p) {
    this.working = !!p && p.phase < 3;
    const hex = p ? GENRES.find(g => g.id === p.genre).color : '#7d86b8';
    this.genreColor.set(hex);
    this.desks.forEach(d => this.applyGenre(d));
  }

  setExtras(up, games) {
    const D = this.look.d, W = this.look.w, b = this.building;
    // snack bar
    if (up.comfy > 0 && !this.extras.snack) {
      const s = new THREE.Group();
      const counter = this.rbox(1.8, 1.0, 0.8, 0.12, this.mat('#ff8a5c', { r: 0.5 })); counter.position.y = 0.6; s.add(counter);
      const topc = this.rbox(1.95, 0.1, 0.9, 0.04, this.mat('#fff6e8', { r: 0.3 })); topc.position.y = 1.15; s.add(topc);
      const fridge = this.rbox(0.8, 1.9, 0.75, 0.14, this.mat('#e9f3ff', { r: 0.3, m: 0.2 })); fridge.position.set(1.4, 1.05, 0); s.add(fridge);
      const handle = this.mesh(new THREE.BoxGeometry(0.05, 0.6, 0.05), this.mat('#9aa3c7')); handle.position.set(1.1, 1.3, 0.4); s.add(handle);
      const cols = ['#ff4f5e', '#5cf2a8', '#ffc93c', '#38d9ff'];
      for (let k = 0; k < 4; k++) { const j = this.rbox(0.18, 0.28, 0.12, 0.03, this.mat(cols[k], { r: 0.4 })); j.position.set(-0.6 + k * 0.35, 1.35, 0); s.add(j); }
      const machine = this.rbox(0.4, 0.5, 0.35, 0.06, this.mat('#2b2550', { r: 0.4 })); machine.position.set(0.65, 1.45, 0); s.add(machine);
      s.position.set(W / 2 - 2.2, 0, -D / 2 + 0.85);
      if (this.stage === 0) s.position.set(W / 2 - 1.5, 0, D / 2 - 0.9), s.rotation.y = Math.PI;
      b.add(s); this.extras.snack = s; this.extras.steamAt = new THREE.Vector3().copy(s.position).add(new THREE.Vector3(this.stage === 0 ? -0.65 : 0.65, 1.8, 0));
      this.popIn(s);
    }
    // billboard on the roof shows your newest game
    if (up.hype > 0) {
      if (!this.extras.bill) {
        const bb = new THREE.Group();
        const frame = this.rbox(2.4, 3.0, 0.2, 0.1, this.mat('#2b2550', { r: 0.4 })); frame.position.y = 3.6; bb.add(frame);
        const face = this.mesh(new THREE.PlaneGeometry(2.1, 2.7), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6 }), false);
        face.position.set(0, 3.6, 0.11); bb.add(face);
        for (const x of [-0.8, 0.8]) { const pole = this.mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8), this.mat('#3b3566')); pole.position.set(x, 1.1, 0); bb.add(pole); }
        bb.position.set(W / 2 + 2.8, 0, -D / 2 + 1.0); bb.rotation.y = -0.35;
        b.add(bb); this.extras.bill = bb; this.extras.billFace = face; this.popIn(bb);
      }
      const latest = games[games.length - 1];
      if (latest && this.extras.billGame !== latest.name) {
        const t = new THREE.CanvasTexture(coverCanvas(latest, 256)); t.colorSpace = THREE.SRGBColorSpace;
        this.extras.billFace.material.map = t; this.extras.billFace.material.emissiveMap = t; this.extras.billFace.material.needsUpdate = true;
        this.extras.billGame = latest.name;
      }
    }
    this.setPosters(games);
    this.setTrophies(games);
  }
  popIn(o) { o.scale.setScalar(0.01); this.pops.push({ obj: o, t: 0, dur: 0.6 }); const p = new THREE.Vector3(); o.getWorldPosition(p); this.puff(p.add(new THREE.Vector3(0, 0.8, 0)), 14, 1.6); }

  setPosters(games) {
    const list = games.slice(-this.posterSlots.length).reverse();
    this.posterMeshes = this.posterMeshes || [];
    const sig = list.map(g => g.name).join('|') + this.stage;
    if (this.posterSig === sig) return; this.posterSig = sig;
    this.posterMeshes.forEach(m => m.parent && m.parent.remove(m)); this.posterMeshes = [];
    list.forEach((game, i) => {
      const s = this.posterSlots[i];
      const t = new THREE.CanvasTexture(coverCanvas(game, 256)); t.colorSpace = THREE.SRGBColorSpace;
      const m = this.mesh(new THREE.PlaneGeometry(1.0, 1.33), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.15 }), false);
      m.position.copy(s.pos); m.rotation.y = s.rotY; s.g.add(m); this.posterMeshes.push(m);
    });
  }
  setTrophies(games) {
    const good = games.filter(g => g.stars >= 4).slice(-8);
    const sig = good.length + ':' + this.stage;
    if (this.trophySig === sig) return; this.trophySig = sig;
    if (this.extras.shelf) this.building.remove(this.extras.shelf);
    if (!good.length) return;
    const W = this.look.w, D = this.look.d;
    const sh = new THREE.Group();
    const board = this.rbox(0.45, 0.1, 3.2, 0.04, this.mat('#fff6e8')); sh.add(board);
    good.forEach((g, i) => {
      const m = g.stars === 5 ? this.mat('#ffc93c', { m: 0.7, r: 0.25, e: '#ff9a00', ei: 0.2 }) : this.mat('#dfe6f5', { m: 0.7, r: 0.25 });
      const t = new THREE.Group();
      const cup = this.mesh(new THREE.CylinderGeometry(0.13, 0.06, 0.22, 14), m); cup.position.y = 0.25; t.add(cup);
      const stem = this.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.1, 8), m); stem.position.y = 0.1; t.add(stem);
      const foot = this.mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12), m); foot.position.y = 0.05; t.add(foot);
      t.position.set(0, 0.05, -1.4 + i * 0.4); sh.add(t);
    });
    sh.position.set(-W / 2 + 0.5, 2.78, 0.6);
    this.building.add(sh); this.extras.shelf = sh;
  }

  // ---------- camera ----------
  frame(animate) {
    const st = STAGES[this.stage];
    const h = st.floors * FH + 2.5;
    const aspect = this.cam.aspect;
    const vfov = THREE.MathUtils.degToRad(this.cam.fov);
    const needH = h + (aspect < 1 ? 9 : 4), needW = aspect < 1 ? this.look.w * 1.2 + 1 : this.look.w + 9;
    const distV = needH / 2 / Math.tan(vfov / 2);
    const distW = needW / 2 / (Math.tan(vfov / 2) * aspect);
    const dist = Math.max(distV, distW) * 1.05 + 4;
    const target = new THREE.Vector3(0.6, h * 0.42, 0);
    const dir = new THREE.Vector3(0.62, st.floors > 1 ? 0.3 : 0.5, 0.9).normalize();
    this.home = { target, pos: target.clone().add(dir.multiplyScalar(dist)), dist };
    this.controls.minDistance = dist * 0.45; this.controls.maxDistance = dist * 1.5;
    if (animate === 'now' || !this.camInit) { this.controls.target.copy(target); this.cam.position.copy(this.home.pos); this.camInit = true; }
    else this.camGoal = { ...this.home, t: 0 };
  }
  focusDesk(i) {
    const d = this.desks[i]; if (!d) return;
    const p = new THREE.Vector3(); d.g.getWorldPosition(p); p.y += 1.2;
    const dir = new THREE.Vector3(0.5, 0.45, 1).normalize();
    this.camGoal = { target: p, pos: p.clone().add(dir.multiplyScalar(9)), t: 0 };
  }
  goHome() { this.camGoal = { ...this.home, t: 0 }; }
  resize() {
    const w = this.host.clientWidth || innerWidth, h = this.host.clientHeight || innerHeight;
    this.renderer.setSize(w, h); this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    if (this.stage != null) { const keep = this.userMoved; this.frame(keep ? false : 'now'); if (keep) this.camGoal = null; }
  }

  // ---------- taps and effects ----------
  tap(x, y) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.ptr.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(this.ptr, this.cam);
    const hits = this.ray.intersectObjects(this.workers, true);
    if (hits.length) {
      const w = hits[0].object.userData.worker;
      if (w) { w.userData.jump = 1; const p = new THREE.Vector3(); w.getWorldPosition(p); this.onTapWorker?.(w, p); return; }
    }
    const cat = this.ray.intersectObject(this.cat, true);
    if (cat.length) { this.cat.userData.hop = 1; this.onTapCat?.(); }
  }
  toScreen(v) {
    const p = v.clone().project(this.cam), rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + (p.x + 1) / 2 * rect.width, y: rect.top + (1 - p.y) / 2 * rect.height };
  }
  workerScreen(i) { const w = this.workers[i]; if (!w) return null; const p = new THREE.Vector3(); w.getWorldPosition(p); p.y += 1.3; return this.toScreen(p); }
  puff(at, n = 12, spread = 1.5) {
    const m = this.mat('#ffffff', { op: 0.85, r: 1 });
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(this._puffG || (this._puffG = new THREE.IcosahedronGeometry(0.25, 1)), m);
      s.position.copy(at).add(new THREE.Vector3((Math.random() - 0.5) * spread, Math.random() * 0.4, (Math.random() - 0.5) * spread));
      const v = new THREE.Vector3((Math.random() - 0.5) * 3, 1 + Math.random() * 2, (Math.random() - 0.5) * 3);
      this.fx.add(s); this.particles.push({ o: s, v, life: 0, max: 0.7 + Math.random() * 0.4, kind: 'puff', s0: 0.6 + Math.random() * 0.8 });
    }
  }
  confetti(n = 120) {
    const cols = ['#ff4fa3', '#38d9ff', '#5cf2a8', '#ffc93c', '#9b7bff', '#ffffff'];
    const g = this._confG || (this._confG = new THREE.PlaneGeometry(0.18, 0.28));
    for (let i = 0; i < n; i++) {
      const m = this.mat(cols[i % cols.length], { r: 0.5, e: cols[i % cols.length], ei: 0.3 });
      const s = new THREE.Mesh(g, m); m.side = THREE.DoubleSide;
      s.position.set((Math.random() - 0.5) * 6, this.H + 1 + Math.random(), (Math.random() - 0.5) * 4);
      const v = new THREE.Vector3((Math.random() - 0.5) * 10, 6 + Math.random() * 7, (Math.random() - 0.5) * 10);
      this.fx.add(s); this.particles.push({ o: s, v, life: 0, max: 3 + Math.random(), kind: 'conf', spin: new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8) });
    }
  }
  coinFrom(p) {
    const g = this._coinG || (this._coinG = new THREE.CylinderGeometry(0.2, 0.2, 0.06, 20));
    const m = this.mat('#ffc93c', { m: 0.8, r: 0.25, e: '#ffae00', ei: 0.4 });
    const c = new THREE.Mesh(g, m); c.rotation.x = Math.PI / 2; c.position.copy(p); this.fx.add(c);
    this.particles.push({ o: c, v: new THREE.Vector3((Math.random() - 0.5) * 1.2, 3.2, (Math.random() - 0.5) * 1.2), life: 0, max: 1, kind: 'coin' });
  }
  cheer() { this.workers.forEach((w, i) => { w.userData.cheer = 2.5 + i * 0.05; }); this.cat.userData.hop = 1; }
  steam() {
    if (!this.extras.steamAt) return;
    const m = this.mat('#ffffff', { op: 0.5, r: 1 });
    const s = new THREE.Mesh(this._puffG || (this._puffG = new THREE.IcosahedronGeometry(0.25, 1)), m);
    s.position.copy(this.extras.steamAt); s.scale.setScalar(0.3); this.fx.add(s);
    this.particles.push({ o: s, v: new THREE.Vector3(0, 0.6, 0), life: 0, max: 1.6, kind: 'steam' });
  }

  // ---------- every frame ----------
  update(dt) {
    this.t += dt; const t = this.t;
    this.sky.rotation.y = t * 0.002;
    this.clouds.children.forEach(c => { c.userData.a += c.userData.sp * dt; c.position.x = Math.cos(c.userData.a) * c.userData.rad; c.position.z = Math.sin(c.userData.a) * c.userData.rad; });
    (this.trees || []).forEach(tr => { tr.rotation.z = Math.sin(t * 1.2 + tr.userData.sway) * 0.025; });
    this.island.position.y = Math.sin(t * 0.6) * 0.12; this.building.position.y = this.island.position.y; this.cat.position.y = this.island.position.y;
    // workers
    this.workers.forEach((w, i) => {
      const u = w.userData; const ph = t + u.phase;
      let armA = -1.1, armB = -1.1, headY = 1.15, headRot = 0, y = 0.62;
      if (u.cheer > 0) {
        u.cheer -= dt;
        const j = Math.abs(Math.sin(ph * 9)); y = 0.62 + j * 0.45; armA = armB = -2.9 + Math.sin(ph * 18) * 0.3; headRot = Math.sin(ph * 9) * 0.2;
      } else if (this.working) {
        armA = -1.15 + Math.sin(ph * 22) * 0.18; armB = -1.15 + Math.sin(ph * 22 + 2) * 0.18;
        headY = 1.15 + Math.abs(Math.sin(ph * 5)) * 0.03; headRot = Math.sin(ph * 1.3) * 0.08;
      } else {
        headRot = Math.sin(ph * 0.7) * 0.5; headY = 1.15 + Math.sin(ph * 2) * 0.02;
        armA = -0.3 + Math.sin(ph * 1.5) * 0.05; armB = -0.3;
      }
      if (u.jump > 0) { u.jump = Math.max(0, u.jump - dt * 2.5); y += Math.sin(u.jump * Math.PI) * 0.7; w.rotation.y = (1 - u.jump) * Math.PI * 2; }
      else w.rotation.y = 0;
      w.position.y = y; u.headG.position.y = headY; u.headG.rotation.y = headRot;
      u.arms[0].rotation.x = armA; u.arms[1].rotation.x = armB;
      u.body.scale.y = 1 + Math.sin(ph * 3) * 0.02;
    });
    // screens flicker while building
    this.desks.forEach((d, i) => {
      const k = this.working ? 1.2 + Math.sin(t * 11 + i * 1.7) * 0.35 + (Math.random() < 0.05 ? 0.5 : 0) : 0.55;
      d.scr.material.emissiveIntensity = k; d.logo.material.emissiveIntensity = this.working ? 2.2 : 1.0; d.glow.intensity = this.working ? 2.4 : 0.8;
      if (d.strip) d.strip.material.emissive.setHSL((t * 0.2 + i * 0.1) % 1, 1, 0.55);
    });
    // cat wanders
    const cu = this.cat.userData; cu.tail.rotation.x = Math.sin(t * 3) * 0.4;
    const pos = this.cat.position, goal = cu.goal;
    const dx = goal.x - pos.x, dz = goal.z - pos.z, dd = Math.hypot(dx, dz);
    if (dd > 0.2) { const sp = 1.3 * dt; pos.x += dx / dd * sp; pos.z += dz / dd * sp; this.cat.rotation.y = Math.atan2(-dz, dx); this.cat.children[0].position.y = 0.4 + Math.abs(Math.sin(t * 10)) * 0.05; }
    else if ((cu.wait -= dt) < 0) {
      cu.wait = 2 + Math.random() * 4;
      const a = Math.random() * Math.PI * 2, r = 9 + Math.random() * 4; goal.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      if (goal.z < -6 && Math.abs(goal.x) < 7) goal.z = 8;
    }
    if (cu.hop > 0) { cu.hop = Math.max(0, cu.hop - dt * 2); this.cat.position.y += Math.sin(cu.hop * Math.PI) * 0.8; }
    // mailbox flag waves when there is mail
    if (this.mailFlag) this.mailFlag.rotation.z = this.hasMail ? Math.sin(t * 6) * 0.3 : -1.2;
    if (this.extras.crown) this.extras.crown.rotation.y = t * 0.4;
    if (this.extras.snack && Math.random() < dt * 2) this.steam();
    // bouncy pop-ins
    this.pops = this.pops.filter(p => {
      p.t += dt; const k = Math.min(1, p.t / p.dur);
      const e = 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2);   // back-out ease
      p.obj.scale.setScalar(Math.max(0.01, e)); return k < 1;
    });
    // particles
    this.particles = this.particles.filter(p => {
      p.life += dt; const k = p.life / p.max;
      if (p.kind === 'puff') { p.o.position.addScaledVector(p.v, dt); p.v.multiplyScalar(0.92); p.o.scale.setScalar(p.s0 * (1 - k * 0.7)); p.o.material.opacity = 0.85 * (1 - k); }
      else if (p.kind === 'conf') { p.v.y -= 9 * dt; p.v.multiplyScalar(0.985); p.o.position.addScaledVector(p.v, dt); p.o.rotation.x += p.spin.x * dt; p.o.rotation.y += p.spin.y * dt; if (p.o.position.y < 0.1) { p.o.position.y = 0.1; p.v.set(0, 0, 0); } }
      else if (p.kind === 'coin') { p.v.y -= 6 * dt; p.o.position.addScaledVector(p.v, dt); p.o.rotation.z += dt * 12; p.o.scale.setScalar(k < 0.1 ? k * 10 : 1 - Math.max(0, k - 0.8) * 5); }
      else if (p.kind === 'steam') { p.o.position.addScaledVector(p.v, dt); p.o.position.x += Math.sin(p.life * 4) * 0.004; p.o.scale.setScalar(0.3 + k * 0.6); }
      if (k >= 1) { this.fx.remove(p.o); return false; }
      return true;
    });
    // smooth camera moves
    if (this.camGoal) {
      const g = this.camGoal; g.t += dt;
      const a = 1 - Math.pow(0.02, dt);
      this.controls.target.lerp(g.target, a); this.cam.position.lerp(g.pos, a);
      if (g.t > 2.5 || this.cam.position.distanceTo(g.pos) < 0.05) this.camGoal = null;
    } else if (!this.userMoved && !this.camGoal && this.idleSpin) {
      const off = this.cam.position.clone().sub(this.controls.target);
      off.applyAxisAngle(new THREE.Vector3(0, 1, 0), dt * 0.05 * Math.sin(t * 0.1));
      this.cam.position.copy(this.controls.target).add(off);
    }
    this.controls.update();
    this.composer.render(dt);
  }
}
