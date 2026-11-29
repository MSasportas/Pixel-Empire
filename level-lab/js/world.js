// Level Lab 3D world: everything you see. Built only from code (no image files).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { W, H, PHYS, TESTERS } from './data.js';
import { laserOn } from './sim.js';

const geoCache = {};
const G = (key, make) => geoCache[key] || (geoCache[key] = make());
const rbox = (w, h, d, r = 0.1, s = 3) => G(`rb${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, s, r));
const col = c => new THREE.Color(c);

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.45, metalness: o.metal ?? 0.1, emissive: o.emissive ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.opacity, opacity: o.opacity ?? 1 });
}
function glow(color, intensity = 2.2) {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false });
}

// ---------- faces for the robots (drawn on a little screen) ----------
function drawFace(ctx, mood, eyeColor, blink) {
  const w = 128, h = 72;
  ctx.fillStyle = '#0b0f1e'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = eyeColor; ctx.strokeStyle = eyeColor; ctx.lineWidth = 7; ctx.lineCap = 'round';
  const L = 40, R = 88, Y = 34;
  if (mood === 'dead') {
    for (const x of [L, R]) { ctx.beginPath(); ctx.moveTo(x - 10, Y - 10); ctx.lineTo(x + 10, Y + 10); ctx.moveTo(x + 10, Y - 10); ctx.lineTo(x - 10, Y + 10); ctx.stroke(); }
  } else if (mood === 'happy') {
    for (const x of [L, R]) { ctx.beginPath(); ctx.arc(x, Y + 6, 11, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(64, 50, 9, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else if (mood === 'scared') {
    for (const x of [L, R]) { ctx.beginPath(); ctx.arc(x, Y, 12, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(x, Y, 4, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.arc(64, 60, 6, 0, Math.PI * 2); ctx.stroke();
  } else if (mood === 'wait') {
    for (const x of [L, R]) ctx.fillRect(x - 11, Y - 3, 22, 7);
  } else {
    if (blink) for (const x of [L, R]) ctx.fillRect(x - 10, Y - 2, 20, 5);
    else for (const x of [L, R]) { ctx.beginPath(); ctx.roundRect(x - 8, Y - 13, 16, 26, 7); ctx.fill(); }
  }
}

// ---------- mesh makers ----------
export function makeRobot(def) {
  const g = new THREE.Group();
  const holder = new THREE.Group(); holder.scale.setScalar(1.12); g.add(holder);
  const inner = new THREE.Group(); holder.add(inner);
  const c = col(def.color);
  const bodyMat = std(c, { rough: 0.35, metal: 0.25 });
  const light = c.clone().lerp(new THREE.Color(0xffffff), 0.75);
  const headMat = std(light, { rough: 0.3, metal: 0.15 });
  const darkMat = std(0x2a2f45, { rough: 0.6 });
  const body = new THREE.Mesh(rbox(0.54, 0.4, 0.44, 0.12), bodyMat); body.position.y = 0.3; inner.add(body);
  const belly = new THREE.Mesh(G('belly', () => new THREE.CircleGeometry(0.07, 16)), glow(def.color, 2.5)); belly.position.set(0, 0.3, 0.225); inner.add(belly);
  const head = new THREE.Group(); head.position.y = 0.62; inner.add(head);
  head.add(new THREE.Mesh(rbox(0.52, 0.36, 0.44, 0.12), headMat));
  const canvas = document.createElement('canvas'); canvas.width = 128; canvas.height = 72;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
  const eye = '#' + c.clone().lerp(new THREE.Color(0xffffff), 0.35).getHexString();
  drawFace(ctx, 'normal', eye, false); tex.needsUpdate = true;
  const face = new THREE.Mesh(G('face', () => new THREE.PlaneGeometry(0.42, 0.24)), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  face.position.z = 0.222; head.add(face);
  const ant = new THREE.Mesh(G('ant', () => new THREE.CylinderGeometry(0.018, 0.018, 0.18)), darkMat); ant.position.y = 0.26; head.add(ant);
  const bulb = new THREE.Mesh(G('bulb', () => new THREE.SphereGeometry(0.06, 16, 12)), glow(def.color, 3)); bulb.position.y = 0.36; head.add(bulb);
  for (const s of [-1, 1]) { const ear = new THREE.Mesh(G('ear', () => new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16)), darkMat); ear.rotation.z = Math.PI / 2; ear.position.x = s * 0.28; head.add(ear); }
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 0.13, 0.13, 0); inner.add(leg);
    const lm = new THREE.Mesh(rbox(0.13, 0.16, 0.16, 0.04, 2), darkMat); lm.position.y = -0.06; leg.add(lm); legs.push(leg);
    const arm = new THREE.Mesh(G('arm', () => new THREE.SphereGeometry(0.08, 14, 10)), bodyMat); arm.position.set(s * 0.33, 0.3, 0); inner.add(arm); arms.push(arm);
  }
  let shield = null, jet = null, flame = null;
  if (def.armor) {
    shield = new THREE.Mesh(G('shield', () => new THREE.SphereGeometry(0.58, 24, 16)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6fc8ff).multiplyScalar(1.4), transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false }));
    shield.position.y = 0.42; inner.add(shield);
    const plate = new THREE.Mesh(rbox(0.6, 0.12, 0.5, 0.05), std(0x8fa3c4, { metal: 0.7, rough: 0.3 })); plate.position.y = 0.48; inner.add(plate);
  }
  if (def.doubleJump) {
    jet = new THREE.Group(); jet.position.set(0, 0.32, -0.27); inner.add(jet);
    for (const s of [-1, 1]) { const t = new THREE.Mesh(G('jet', () => new THREE.CylinderGeometry(0.07, 0.08, 0.3, 14)), std(0x9aa4b8, { metal: 0.8, rough: 0.25 })); t.position.x = s * 0.1; jet.add(t); }
    flame = new THREE.Mesh(G('flame', () => new THREE.ConeGeometry(0.09, 0.32, 12)), glow(0xff9a2a, 3)); flame.rotation.x = Math.PI; flame.position.set(0, -0.28, 0); flame.visible = false; jet.add(flame);
  }
  g.userData = { inner, head, legs, arms, face, ctx, tex, eye, mood: 'normal', blinkT: 2 + Math.random() * 3, blink: false, shield, flame, bodyMat, walk: Math.random() * 6 };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
export function setMood(g, mood, blink = false) {
  const u = g.userData;
  if (u.mood === mood && u.blink === blink) return;
  u.mood = mood; u.blink = blink;
  drawFace(u.ctx, mood, u.eye, blink); u.tex.needsUpdate = true;
}

function makeChomper(boss) {
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  const s = boss ? 1.75 : 1;
  const bodyMat = std(boss ? 0xd8253a : 0x8a3cff, { rough: 0.35, metal: 0.1 });
  const body = new THREE.Mesh(G('chompBody', () => new THREE.SphereGeometry(0.42, 28, 20)), bodyMat);
  body.scale.set(1, 0.78, 0.9); body.position.y = 0.34; inner.add(body);
  const white = std(0xffffff, { rough: 0.3 }), black = new THREE.MeshBasicMaterial({ color: boss ? 0xff2020 : 0x111111 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(G('chEye', () => new THREE.SphereGeometry(0.11, 16, 12)), white); e.position.set(sx * 0.15, 0.5, 0.3); inner.add(e);
    const p = new THREE.Mesh(G('chPup', () => new THREE.SphereGeometry(0.05, 12, 8)), boss ? glow(0xff3030, 3) : black); p.position.set(sx * 0.15, 0.5, 0.4); inner.add(p);
    const foot = new THREE.Mesh(rbox(0.18, 0.1, 0.22, 0.04, 2), std(boss ? 0x7a0d1a : 0x4b1a9a)); foot.position.set(sx * 0.2, 0.05, 0.05); inner.add(foot);
  }
  const mouth = new THREE.Mesh(G('chMouth', () => new THREE.BoxGeometry(0.42, 0.08, 0.05)), new THREE.MeshBasicMaterial({ color: 0x220011 })); mouth.position.set(0, 0.28, 0.36); inner.add(mouth);
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(G('tooth', () => new THREE.ConeGeometry(0.035, 0.08, 6)), white); t.rotation.x = Math.PI; t.position.set(-0.16 + i * 0.08, 0.3, 0.38); inner.add(t); }
  if (boss) {
    const crownMat = std(0xffc21a, { metal: 0.8, rough: 0.25, emissive: 0x553300 });
    for (let i = 0; i < 5; i++) { const sp = new THREE.Mesh(G('crown', () => new THREE.ConeGeometry(0.06, 0.2, 8)), crownMat); const a = -0.6 + i * 0.3; sp.position.set(Math.sin(a) * 0.3, 0.7, Math.cos(a) * 0.05); inner.add(sp); }
    const band = new THREE.Mesh(G('band', () => new THREE.TorusGeometry(0.28, 0.04, 8, 24)), crownMat); band.rotation.x = Math.PI / 2; band.position.y = 0.62; inner.add(band);
  }
  inner.scale.setScalar(s);
  g.userData = { inner, bodyMat };
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.dpr);
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
    this.insets = { top: 70, bottom: 120 };
    this.shake = 0; this.time = 0;
    this.camTarget = new THREE.Vector3(W / 2, H / 2, 0);
    this.camBase = new THREE.Vector3();
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.88);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.tileGroup = new THREE.Group(); this.scene.add(this.tileGroup);
    this.entityGroup = new THREE.Group(); this.scene.add(this.entityGroup);
    this.tiles = {};       // key -> mesh
    this.anims = [];       // pop animations
    this.robots = new Map();
    this.enemyMeshes = [];
    this.buildLights();
    this.buildParticles();
    this.ghost = new THREE.Mesh(rbox(1, 1, 1, 0.12), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false }));
    this.ghostEdge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.02, 1.02, 1.02)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    this.ghost.add(this.ghostEdge); this.ghost.visible = false; this.scene.add(this.ghost);
    this.hilite = [];
    this.raycaster = new THREE.Raycaster();
    this.plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  buildLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(0xbfd6ff, 0x2a1a40, 1.1); s.add(this.hemi);
    const d = this.sun = new THREE.DirectionalLight(0xffffff, 2.2);
    d.position.set(W / 2 - 6, H + 8, 12); d.target.position.set(W / 2, H / 2 - 2, 0);
    d.castShadow = true; d.shadow.mapSize.set(2048, 1024);
    Object.assign(d.shadow.camera, { left: -14, right: 14, top: 10, bottom: -10, near: 1, far: 40 });
    d.shadow.bias = -0.0015; d.shadow.normalBias = 0.02;
    s.add(d, d.target);
    this.rim = new THREE.PointLight(0xff4fd8, 30, 30, 1.6); this.rim.position.set(W + 2, H, 4); s.add(this.rim);
    this.rim2 = new THREE.PointLight(0x29e3d6, 30, 30, 1.6); this.rim2.position.set(-2, H - 2, 4); s.add(this.rim2);
    // sky dome
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, t: { value: 0 } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 bot; uniform float t; varying vec3 vP; void main(){ float h = clamp(vP.y*0.9+0.45,0.0,1.0); vec3 c = mix(bot, top, h); float band = sin(vP.y*40.0 + t*0.6)*0.5+0.5; c += 0.025*band; gl_FragColor = vec4(c,1.0); }',
    });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), this.skyMat); sky.position.set(W / 2, H / 2, 0); s.add(sky);
    // stars
    const n = 500, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, b = Math.random() * 0.9 + 0.05; pos[i * 3] = W / 2 + Math.cos(a) * 60 * Math.sin(b * 3); pos[i * 3 + 1] = H / 2 + (Math.random() * 2 - 0.6) * 40; pos[i * 3 + 2] = -30 - Math.random() * 40; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.25, transparent: true, opacity: 0.8 })); s.add(this.stars);
    // back panel with the lab grid
    this.backMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: { base: { value: new THREE.Color() }, line: { value: new THREE.Color() }, show: { value: 1 }, t: { value: 0 } },
      vertexShader: `varying vec2 vU; void main(){ vU = position.xy + vec2(${W / 2}.0, ${H / 2}.0); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 base; uniform vec3 line; uniform float show; uniform float t; varying vec2 vU;
        void main(){ vec2 g = abs(fract(vU) - 0.5); float l = smoothstep(0.47, 0.5, max(g.x, g.y));
          vec2 c = vU - vec2(${W / 2}.0, ${H / 2}.0); float vig = 1.0 - smoothstep(6.0, 16.0, length(c*vec2(0.8,1.3)));
          float inside = step(0.0, vU.x) * step(vU.x, ${W}.0) * step(0.0, vU.y) * step(vU.y, ${H}.0);
          float pulse = 0.6 + 0.4*sin(t*1.5 - length(c)*0.5);
          vec3 col = base * (0.55 + 0.45*vig) + line * l * inside * (0.35 + 0.45*show) * pulse;
          gl_FragColor = vec4(col, 0.97); }`,
    });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(W + 30, H + 22), this.backMat);
    back.position.set(W / 2, H / 2, -0.62); back.receiveShadow = false; s.add(back);
    this.backPanel = back;
    // a soft shadow catcher on the back panel
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(W + 4, H + 4), new THREE.ShadowMaterial({ opacity: 0.35 }));
    sh.position.set(W / 2, H / 2, -0.6); sh.receiveShadow = true; s.add(sh);
    // frame around the level
    this.frameMat = glow(0x29e3d6, 1.6);
    const fr = new THREE.Group();
    const bar = (w, h, x, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.12), this.frameMat); m.position.set(x, y, -0.55); fr.add(m); };
    bar(W + 0.2, 0.06, W / 2, -0.03); bar(W + 0.2, 0.06, W / 2, H + 0.03); bar(0.06, H, -0.03, H / 2); bar(0.06, H, W + 0.03, H / 2);
    s.add(fr);
    // floating decorations far behind
    this.deco = [];
    const shapes = [new THREE.IcosahedronGeometry(1, 0), new THREE.TorusGeometry(1, 0.3, 12, 32), new THREE.OctahedronGeometry(1, 0), new THREE.BoxGeometry(1.4, 1.4, 1.4)];
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(shapes[i % shapes.length], new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.6, wireframe: i % 3 === 0 }));
      const side = i % 2 ? 1 : -1;
      m.position.set(W / 2 + side * (12 + Math.random() * 14), -6 + Math.random() * (H + 16), -10 - Math.random() * 22);
      m.scale.setScalar(0.6 + Math.random() * 1.6);
      m.userData = { spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(0.4), bob: Math.random() * 6, y: m.position.y };
      s.add(m); this.deco.push(m);
    }
    // glowing mist under the level
    const mist = new THREE.Mesh(new THREE.PlaneGeometry(W + 30, 6), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(0x29e3d6) } },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 c; varying vec2 vU; void main(){ float a = pow(1.0 - vU.y, 2.0) * 0.3 * (1.0 - pow(abs(vU.x-0.5)*2.0, 3.0)); gl_FragColor = vec4(c, a); }' }));
    mist.position.set(W / 2, -2.6, 0.2); s.add(mist); this.mist = mist;
    // glowing dust floating in the lab
    const dn = 90, dp = new Float32Array(dn * 3);
    for (let i = 0; i < dn; i++) { dp[i * 3] = Math.random() * (W + 6) - 3; dp[i * 3 + 1] = Math.random() * (H + 4) - 2; dp[i * 3 + 2] = -0.4 + Math.random() * 2.2; }
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
    const dc = document.createElement('canvas'); dc.width = dc.height = 32; const dx = dc.getContext('2d');
    const gr = dx.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = gr; dx.fillRect(0, 0, 32, 32);
    this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dc), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, color: 0x9ffcf4 }));
    s.add(this.dust);
  }

  buildParticles() {
    const N = this.pN = 700;
    const m = this.pMesh = new THREE.InstancedMesh(G('pbox', () => new THREE.BoxGeometry(1, 1, 1)), new THREE.MeshBasicMaterial({ toneMapped: false }), N);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, new THREE.Color()); m.frustumCulled = false;
    this.scene.add(m);
    this.parts = [];
    for (let i = 0; i < N; i++) this.parts.push({ life: 0 });
    this.pIdx = 0; this.dummy = new THREE.Object3D();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < N; i++) m.setMatrixAt(i, zero);
  }
  burst(x, y, color, n = 20, o = {}) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const p = this.parts[this.pIdx]; this.pIdx = (this.pIdx + 1) % this.pN;
      const a = Math.random() * Math.PI * 2, sp = (o.speed ?? 4) * (0.4 + Math.random() * 0.8);
      p.x = x; p.y = y; p.z = (Math.random() - 0.5) * 0.4;
      p.vx = Math.cos(a) * sp + (o.vx ?? 0); p.vy = Math.sin(a) * sp * (o.up ?? 1) + (o.vy ?? 2); p.vz = (Math.random() - 0.5) * sp;
      p.life = p.max = (o.life ?? 0.9) * (0.6 + Math.random() * 0.6);
      p.size = (o.size ?? 0.09) * (0.6 + Math.random() * 0.8);
      p.g = o.gravity ?? 12; p.spin = Math.random() * 10;
      const cc = o.rainbow ? new THREE.Color().setHSL(Math.random(), 0.9, 0.6) : c.clone().multiplyScalar(o.bright ?? 2);
      this.pMesh.setColorAt(this.pIdx, cc); p.slot = this.pIdx;
    }
    this.pMesh.instanceColor.needsUpdate = true;
  }
  updateParticles(dt) {
    const d = this.dummy;
    for (let i = 0; i < this.pN; i++) {
      const p = this.parts[i];
      if (p.life <= 0) { if (p.wasLive) { p.wasLive = false; d.scale.setScalar(0); d.updateMatrix(); this.pMesh.setMatrixAt(p.slot, d.matrix); } continue; }
      p.wasLive = true;
      p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const s = p.size * Math.min(1, p.life / p.max * 2);
      d.position.set(p.x, p.y, p.z); d.rotation.set(p.spin * p.life, p.spin * p.life * 0.7, 0); d.scale.setScalar(Math.max(0, s)); d.updateMatrix();
      this.pMesh.setMatrixAt(p.slot, d.matrix);
    }
    this.pMesh.instanceMatrix.needsUpdate = true;
  }

  setTheme(th) {
    this.theme = th;
    this.skyMat.uniforms.top.value.set(th.skyTop); this.skyMat.uniforms.bot.value.set(th.skyBot);
    this.backMat.uniforms.base.value.set(th.back); this.backMat.uniforms.line.value.set(th.line);
    this.frameMat.color.set(th.edge).multiplyScalar(1.6);
    this.mist.material.uniforms.c.value.set(th.deco[0]);
    this.dust.material.color.set(th.deco[0]);
    this.hemi.color.set(th.light);
    this.rim.color.set(th.deco[1]); this.rim2.color.set(th.deco[0]);
    this.deco.forEach((m, i) => { m.material.color.set(th.deco[i % 3]); m.material.emissive.set(th.deco[i % 3]); m.material.emissiveIntensity = th.id === 'candy' ? 0.25 : 0.6; });
    this.stars.material.opacity = th.id === 'candy' ? 0.0 : 0.8;
    this.mats = {
      block: std(th.block, { rough: 0.5, metal: th.id === 'space' ? 0.5 : 0.1 }),
      cap: new THREE.MeshStandardMaterial({ color: th.cap, emissive: th.cap, emissiveIntensity: th.id === 'candy' ? 0.2 : 0.45, roughness: 0.35 }),
      crumble: std(new THREE.Color(th.block).lerp(new THREE.Color(0x8a6a4a), 0.55), { rough: 0.85 }),
    };
  }

  // ---------- tiles ----------
  makeTile(type, x, y) {
    const g = new THREE.Group();
    const th = this.theme, m = this.mats;
    if (type === 'block') {
      const b = new THREE.Mesh(rbox(0.98, 0.98, 0.98, 0.1), m.block); g.add(b);
      const cap = new THREE.Mesh(rbox(1.0, 0.14, 1.0, 0.06), m.cap); cap.position.y = 0.44; g.add(cap);
      const n = (x * 7 + y * 13) % 5;
      if (n === 0) { const dot = new THREE.Mesh(G('bolt', () => new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10)), std(0xffffff, { metal: 0.8, rough: 0.3 })); dot.rotation.x = Math.PI / 2; dot.position.set(-0.3, -0.25, 0.5); g.add(dot); }
    } else if (type === 'spike') {
      const base = new THREE.Mesh(rbox(0.9, 0.1, 0.9, 0.04, 2), std(0x3a3f55, { metal: 0.6 })); base.position.y = -0.45; g.add(base);
      const sm = std(0xd9dde8, { metal: 0.85, rough: 0.2 });
      for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) {
        const s = new THREE.Mesh(G('spk', () => new THREE.ConeGeometry(0.12, 0.42, 4)), sm); s.position.set(-0.28 + i * 0.28, -0.2, -0.18 + k * 0.36); g.add(s);
        const tip = new THREE.Mesh(G('tip', () => new THREE.ConeGeometry(0.035, 0.1, 4)), glow(0xff3355, 3)); tip.position.set(-0.28 + i * 0.28, 0.0, -0.18 + k * 0.36); g.add(tip);
      }
    } else if (type === 'spring') {
      const base = new THREE.Mesh(rbox(0.9, 0.16, 0.9, 0.05), std(0x3a3f55, { metal: 0.5 })); base.position.y = -0.42; g.add(base);
      const coil = new THREE.Group(); coil.position.y = -0.34; g.add(coil);
      for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(G('coil', () => new THREE.TorusGeometry(0.26, 0.045, 8, 24)), std(0xc8ccd8, { metal: 0.9, rough: 0.2 })); t.rotation.x = Math.PI / 2; t.position.y = 0.1 + i * 0.16; coil.add(t); }
      const pad = new THREE.Mesh(rbox(0.94, 0.16, 0.94, 0.06), new THREE.MeshStandardMaterial({ color: 0xffd21a, emissive: 0xffa000, emissiveIntensity: 0.8 })); pad.position.y = 0.42; g.add(pad);
      g.userData.coil = coil; g.userData.pad = pad; g.userData.squish = 0;
    } else if (type === 'crumble') {
      const parts = [];
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) for (let k = 0; k < 2; k++) {
        const b = new THREE.Mesh(rbox(0.47, 0.47, 0.47, 0.06, 2), m.crumble); b.position.set(-0.245 + i * 0.49, -0.245 + j * 0.49, -0.245 + k * 0.49); b.rotation.set((Math.random() - 0.5) * 0.1, (Math.random() - 0.5) * 0.1, 0); g.add(b); parts.push(b);
      }
      const crack = new THREE.Mesh(G('crack', () => new THREE.BoxGeometry(0.06, 0.7, 0.02)), glow(th.cap, 1.2)); crack.position.set(0.05, 0, 0.5); crack.rotation.z = 0.4; g.add(crack);
      g.userData.parts = parts;
    } else if (type === 'laser') {
      const em = std(0x2a2f45, { metal: 0.6 });
      const top = new THREE.Mesh(rbox(0.5, 0.14, 0.5, 0.04, 2), em); top.position.y = 0.43; g.add(top);
      const bot = top.clone(); bot.position.y = -0.43; g.add(bot);
      for (const y of [0.34, -0.34]) { const l = new THREE.Mesh(G('lens', () => new THREE.SphereGeometry(0.07, 12, 8)), glow(0xff2a4a, 3)); l.position.y = y; g.add(l); }
      const beam = new THREE.Mesh(G('beam', () => new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8)), glow(0xff3050, 4)); g.add(beam);
      const halo = new THREE.Mesh(G('halo', () => new THREE.CylinderGeometry(0.13, 0.13, 0.72, 12, 1, true)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2040).multiplyScalar(1.5), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); g.add(halo);
      g.userData.beam = beam; g.userData.halo = halo; g.userData.col = x;
    } else if (type === 'saw') {
      const saw = new THREE.Group(); g.add(saw);
      const disk = new THREE.Mesh(G('disk', () => new THREE.CylinderGeometry(0.3, 0.3, 0.07, 28)), std(0xcfd5e2, { metal: 0.95, rough: 0.18 })); disk.rotation.x = Math.PI / 2; saw.add(disk);
      const hub = new THREE.Mesh(G('hub', () => new THREE.CylinderGeometry(0.08, 0.08, 0.12, 12)), glow(0xff3355, 2.5)); hub.rotation.x = Math.PI / 2; saw.add(hub);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const t = new THREE.Mesh(G('tooth2', () => new THREE.ConeGeometry(0.06, 0.14, 4)), std(0xe8ecf4, { metal: 0.95, rough: 0.15 })); t.position.set(Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0); t.rotation.z = a - Math.PI / 2; saw.add(t); }
      const arm = new THREE.Mesh(G('sawarm', () => new THREE.BoxGeometry(0.08, 0.5, 0.06)), std(0x2a2f45)); arm.position.set(0, 0.25, -0.12); g.add(arm);
      g.userData.saw = saw;
    } else if (type === 'walker' || type === 'boss') {
      const c = makeChomper(type === 'boss'); c.position.y = -0.5; if (type === 'boss') c.position.x = 0.5; g.add(c); g.userData.chomper = c;
    } else if (type === 'start') {
      const pad = new THREE.Mesh(G('padS', () => new THREE.CylinderGeometry(0.45, 0.5, 0.12, 32)), std(0x1f3a2a, { metal: 0.4 })); pad.position.y = -0.44; g.add(pad);
      const ring = new THREE.Mesh(G('ringS', () => new THREE.TorusGeometry(0.4, 0.045, 10, 40)), glow(0x3dff8a, 2.5)); ring.rotation.x = Math.PI / 2; ring.position.y = -0.37; g.add(ring);
      const beam = new THREE.Mesh(G('beamS', () => new THREE.CylinderGeometry(0.4, 0.4, 1, 32, 1, true)), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3dff8a), transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 0.1; g.add(beam);
      g.userData.ring = ring;
    } else if (type === 'goal') {
      const pole = new THREE.Mesh(G('pole', () => new THREE.CylinderGeometry(0.035, 0.035, 0.95, 10)), std(0xe8ecf4, { metal: 0.8, rough: 0.2 })); pole.position.set(-0.15, -0.02, 0); g.add(pole);
      const star = new THREE.Mesh(G('gstar', () => new THREE.OctahedronGeometry(0.09)), glow(0xffd21a, 3)); star.position.set(-0.15, 0.5, 0); g.add(star);
      const fg = new THREE.PlaneGeometry(0.46, 0.3, 10, 4); fg.translate(0.23, 0, 0);
      const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xffc21a, emissive: 0xff9a00, emissiveIntensity: 0.9, side: THREE.DoubleSide })); flag.position.set(-0.13, 0.3, 0); g.add(flag);
      flag.userData.base = Float32Array.from(fg.attributes.position.array);
      const ring = new THREE.Mesh(G('ringG', () => new THREE.TorusGeometry(0.42, 0.04, 10, 40)), glow(0xffd21a, 2.5)); ring.rotation.x = Math.PI / 2; ring.position.y = -0.45; g.add(ring);
      g.userData.flag = flag; g.userData.ring = ring; g.userData.star = star;
    }
    g.position.set(x + 0.5, y + 0.5, 0);
    g.traverse(o => { if (o.isMesh && !o.material.blending) { o.castShadow = true; o.receiveShadow = true; } });
    g.userData.type = type;
    return g;
  }

  clearTiles() { for (const k in this.tiles) this.tileGroup.remove(this.tiles[k]); this.tiles = {}; }
  buildLevel(level) {
    this.clearTiles();
    for (const k in level.grid) { const [x, y] = k.split(',').map(Number); this.addTile(k, level.grid[k], x, y, false); }
    this.setMarker('start', level.start, false); this.setMarker('goal', level.goal, false);
  }
  addTile(k, type, x, y, pop = true) {
    if (this.tiles[k]) this.tileGroup.remove(this.tiles[k]);
    const m = this.makeTile(type, x, y);
    this.tiles[k] = m; this.tileGroup.add(m);
    if (pop) { m.scale.setScalar(0.01); this.anims.push({ m, t: 0, kind: 'pop' }); this.burst(x + 0.5, y + 0.5, this.theme.cap, 8, { speed: 2.5, life: 0.4, size: 0.07, vy: 1 }); }
  }
  removeTile(k, x, y) {
    const m = this.tiles[k]; if (!m) return;
    delete this.tiles[k];
    this.anims.push({ m, t: 0, kind: 'shrink' });
    this.burst(x + 0.5, y + 0.5, 0xffffff, 10, { speed: 3, life: 0.4, size: 0.06 });
  }
  setMarker(which, pos, pop = true) {
    const k = which;
    if (this.tiles[k]) this.tileGroup.remove(this.tiles[k]);
    const m = this.makeTile(which, pos[0], pos[1]);
    this.tiles[k] = m; this.tileGroup.add(m);
    if (pop) { m.scale.setScalar(0.01); this.anims.push({ m, t: 0, kind: 'pop' }); }
  }

  // ---------- testing run ----------
  startRun(sim) {
    this.endRun();
    this.sim = sim;
    for (const r of sim.robots) {
      const g = makeRobot(r.def); g.visible = false; g.position.set(r.x, r.y, 0);
      this.entityGroup.add(g); this.robots.set(r, g);
    }
    // hide editor chompers, make live ones
    for (const k in this.tiles) { const t = this.tiles[k]; if (t.userData.chomper) t.visible = false; }
    for (const e of sim.enemies) { const g = makeChomper(e.kind === 'boss'); this.entityGroup.add(g); this.enemyMeshes.push({ e, g }); }
    this.crumbled = {};
  }
  endRun() {
    for (const g of this.robots.values()) this.entityGroup.remove(g);
    this.robots.clear();
    for (const { g } of this.enemyMeshes) this.entityGroup.remove(g);
    this.enemyMeshes = [];
    for (const k in this.tiles) { const t = this.tiles[k]; t.visible = true; if (t.userData.parts) t.userData.parts.forEach((p, i) => { p.position.set(-0.245 + (i >> 2) * 0.49, -0.245 + ((i >> 1) & 1) * 0.49, -0.245 + (i & 1) * 0.49); p.visible = true; }); t.position.x = Math.round(t.position.x - 0.5) + 0.5; }
    this.sim = null;
  }

  onEvent(e) {
    const r = e.r, th = this.theme;
    const g = r ? this.robots.get(r) : null;
    switch (e.type) {
      case 'spawn': if (g) { g.visible = true; g.scale.setScalar(0.01); this.anims.push({ m: g, t: 0, kind: 'pop' }); this.burst(r.x, r.y + 0.4, 0x3dff8a, 16, { speed: 3, life: 0.6 }); } break;
      case 'jump': this.burst(r.x, r.y + 0.05, 0xffffff, 6, { speed: 1.5, life: 0.35, size: 0.06, vy: 0.5, gravity: 2 }); break;
      case 'land': this.burst(r.x, r.y + 0.05, 0xffffff, 5, { speed: 1.8, life: 0.3, size: 0.05, vy: 0.3, gravity: 1 }); break;
      case 'jet': this.burst(r.x, r.y + 0.2, 0xff9a2a, 18, { speed: 2, life: 0.5, vy: -3, size: 0.08 }); if (g?.userData.flame) { g.userData.flame.visible = true; g.userData.jetT = 0.5; } break;
      case 'die': {
        const c = r.def.color;
        this.burst(r.x, r.y + 0.4, c, 34, { speed: 6, life: 1.1, size: 0.12 });
        this.burst(r.x, r.y + 0.4, 0xffe27a, 24, { speed: 8, life: 0.5, size: 0.06, bright: 3 });
        this.shake = Math.max(this.shake, e.cause === 'pit' ? 0.12 : 0.3);
        if (g) { setMood(g, e.cause === 'pit' ? 'scared' : 'dead'); g.userData.dieT = 0; g.userData.dieCause = e.cause; }
        break;
      }
      case 'win':
        this.burst(r.x, r.y + 0.6, 0xffffff, 50, { rainbow: true, speed: 6, life: 1.6, size: 0.1, gravity: 6, vy: 4 });
        if (g) { setMood(g, 'happy'); g.userData.winT = 0; }
        break;
      case 'armor': this.burst(r.x, r.y + 0.4, 0x6fc8ff, 26, { speed: 5, life: 0.7 }); this.shake = Math.max(this.shake, 0.15); if (g?.userData.shield) g.userData.shield.visible = false; break;
      case 'spring': { const t = this.tiles[e.key]; if (t) t.userData.squish = 1; this.burst(e.x + 0.5, e.y + 1, 0xffd21a, 12, { speed: 3, life: 0.5 }); break; }
      case 'crumbleShake': { const t = this.tiles[e.key]; if (t) t.userData.shakeT = 0.45; break; }
      case 'crumbleFall': { const t = this.tiles[e.key]; if (t) { t.userData.fallT = 0; t.userData.parts.forEach(p => p.userData.v = new THREE.Vector3((Math.random() - 0.5) * 2, Math.random() * 2, (Math.random() - 0.5) * 2)); } this.burst(e.x + 0.5, e.y + 0.5, 0xb08a60, 20, { speed: 3, life: 0.8 }); break; }
      case 'stomp': this.burst(e.e.x, e.e.y + 0.3, 0xb48cff, 30, { speed: 5, life: 0.8 }); this.shake = Math.max(this.shake, 0.12); break;
      case 'enemyBack': this.burst(e.e.x, e.e.y + 0.3, 0xb48cff, 12, { speed: 2, life: 0.5 }); break;
      case 'bossHit': this.burst(e.e.x, e.e.y + 0.8, 0xffc21a, 30, { speed: 6, life: 0.8 }); this.shake = Math.max(this.shake, 0.3); break;
      case 'bossDie': this.burst(e.e.x, e.e.y + 0.8, 0xff3030, 80, { speed: 9, life: 1.5, size: 0.14 }); this.burst(e.e.x, e.e.y + 0.8, 0xffffff, 60, { rainbow: true, speed: 7, life: 1.8 }); this.shake = 0.6; break;
      case 'bossLand': this.shake = Math.max(this.shake, 0.18); this.burst(e.e.x, e.e.y, 0xffffff, 14, { speed: 3, life: 0.4, vy: 0.5 }); break;
    }
  }

  // ---------- each frame ----------
  update(dt, mode) {
    this.time += dt;
    const t = this.time;
    this.skyMat.uniforms.t.value = t; this.backMat.uniforms.t.value = t;
    this.backMat.uniforms.show.value += ((mode === 'build' ? 1 : 0.25) - this.backMat.uniforms.show.value) * Math.min(1, dt * 4);
    { const a = this.dust.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.array[i * 3 + 1] + dt * (0.15 + (i % 5) * 0.05); if (y > H + 2) y = -2; a.array[i * 3 + 1] = y; a.array[i * 3] += Math.sin(t + i) * dt * 0.1; } a.needsUpdate = true; }
    for (const m of this.deco) { m.rotation.x += m.userData.spin.x * dt; m.rotation.y += m.userData.spin.y * dt; m.position.y = m.userData.y + Math.sin(t * 0.4 + m.userData.bob) * 0.8; }
    // pop animations
    for (let i = this.anims.length - 1; i >= 0; i--) {
      const a = this.anims[i]; a.t += dt;
      if (a.kind === 'pop') { const k = Math.min(1, a.t / 0.28); const s = 1 + Math.sin(k * Math.PI) * 0.25 * (1 - k); a.m.scale.setScalar(Math.max(0.01, k < 1 ? (1 - Math.pow(1 - k, 3)) * s : 1)); if (k >= 1) { a.m.scale.setScalar(1); this.anims.splice(i, 1); } }
      else { const k = Math.min(1, a.t / 0.18); a.m.scale.setScalar(1 - k); if (k >= 1) { this.tileGroup.remove(a.m); this.anims.splice(i, 1); } }
    }
    const simT = this.sim ? this.sim.t : t;
    for (const k in this.tiles) {
      const m = this.tiles[k], u = m.userData;
      if (u.type === 'laser') { const on = laserOn(u.col, simT); u.beam.visible = on; u.halo.visible = on; if (on) { u.halo.scale.x = u.halo.scale.z = 1 + Math.sin(t * 40) * 0.15; } }
      else if (u.type === 'saw') u.saw.rotation.z -= dt * 9;
      else if (u.type === 'spring') { u.squish = Math.max(0, u.squish - dt * 3); const s = u.squish > 0 ? 1 - Math.sin(u.squish * Math.PI) * 0.5 : 1; u.coil.scale.y = s; u.pad.position.y = -0.34 + 0.76 * s; }
      else if (u.type === 'start') { u.ring.scale.setScalar(1 + Math.sin(t * 3) * 0.06); }
      else if (u.type === 'goal') {
        u.ring.rotation.z += dt * 1.5; u.star.rotation.y += dt * 3; u.star.position.y = 0.52 + Math.sin(t * 3) * 0.03;
        const pa = u.flag.geometry.attributes.position, b = u.flag.userData.base;
        for (let i = 0; i < pa.count; i++) { const x = b[i * 3]; pa.array[i * 3 + 2] = Math.sin(x * 9 - t * 6) * 0.06 * x * 2; }
        pa.needsUpdate = true;
      } else if (u.chomper) { const ci = u.chomper.userData.inner; ci.position.y = Math.abs(Math.sin(t * 4 + m.position.x)) * 0.06; ci.rotation.y = Math.sin(t * 1.5 + m.position.x) * 0.4; }
      if (u.parts) {
        if (u.shakeT > 0) { u.shakeT -= dt; m.position.x = Math.round(m.position.x - 0.5) + 0.5 + Math.sin(t * 80) * 0.04; }
        if (u.fallT !== undefined && u.fallT !== null && this.sim) {
          u.fallT += dt;
          for (const p of u.parts) { if (!p.userData.v) continue; p.userData.v.y -= 20 * dt; p.position.addScaledVector(p.userData.v, dt); p.rotation.x += dt * 4; p.visible = p.position.y > -12; }
        } else if (!this.sim) u.fallT = null;
      }
    }
    // robots
    if (this.sim) {
      for (const [r, g] of this.robots) this.updateRobot(r, g, dt, t);
      for (const { e, g } of this.enemyMeshes) {
        const u = g.userData;
        if (!e.alive) {
          if (!u.deadT) u.deadT = 0.001;
          u.deadT += dt; g.scale.set(1 + u.deadT * 3, Math.max(0.05, 1 - u.deadT * 6), 1);
          if (e.kind === 'boss' || u.deadT > 0.4) g.visible = false;
          continue;
        }
        if (u.deadT) { u.deadT = 0; g.visible = true; g.scale.setScalar(1); }
        g.position.set(e.x, e.y, 0.05);
        g.rotation.y = e.dir * 0.6;
        u.inner.position.y = e.grounded ? Math.abs(Math.sin(t * 10)) * 0.06 : 0;
        u.bodyMat.emissive.set(e.inv > 0 && Math.sin(t * 50) > 0 ? 0xffffff : 0x000000);
      }
    }
    this.updateParticles(dt);
    // camera
    this.shake *= Math.pow(0.02, dt);
    const sx = (Math.random() - 0.5) * this.shake, sy = (Math.random() - 0.5) * this.shake;
    // on tall phones, zoom in and follow the robots while they test
    let fx = W / 2, fy = this.baseTy, fd = this.baseDist;
    if (this.portrait && this.sim && mode === 'run') {
      const live = [...this.robots.keys()].filter(r => r.state === 'run');
      if (live.length) {
        const zoom = 1.9; fd = this.baseDist / zoom;
        const halfW = fd * Math.tan(this.camera.fov * Math.PI / 360) * this.camera.aspect;
        const ax = live.reduce((a, r) => a + r.x, 0) / live.length;
        fx = Math.max(halfW - 0.4, Math.min(W + 0.4 - halfW, ax));
        const ay = live.reduce((a, r) => a + r.y, 0) / live.length;
        fy = Math.max(2.5, Math.min(H - 2.5, ay + 0.8));
      } else if (this.camT) { fx = this.camT.x; fy = this.camT.y; fd = this.camT.z; }
    }
    this.camT.x += (fx - this.camT.x) * Math.min(1, dt * 3); this.camT.y += (fy - this.camT.y) * Math.min(1, dt * 3); this.camT.z += (fd - this.camT.z) * Math.min(1, dt * 3);
    this.camera.position.set(this.camT.x + sx + Math.sin(t * 0.25) * 0.25, this.camT.y + this.camT.z * 0.12 + sy, this.camT.z);
    this.camera.lookAt(this.camT.x + sx * 0.5, this.camT.y + sy * 0.5, 0);
    this.composer.render(dt);
  }

  updateRobot(r, g, dt, t) {
    const u = g.userData;
    if (r.state === 'waiting') return;
    if (r.state === 'dead') {
      u.dieT += dt;
      if (u.dieCause === 'pit') { g.position.y -= dt * 4; g.rotation.z += dt * 6; }
      else { g.visible = u.dieT < 0.05; }
      if (u.dieT > 1) g.visible = false;
      return;
    }
    if (r.state === 'won') {
      u.winT += dt;
      g.position.y = r.y + Math.abs(Math.sin(u.winT * 9)) * 0.35 + u.winT * u.winT * 2;
      g.rotation.y += dt * 12;
      g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, u.winT - 0.7) * 2));
      if (u.winT > 1.2) g.visible = false;
      return;
    }
    if (r.state === 'gaveup') { setMood(g, 'wait'); u.inner.rotation.z = Math.sin(t * 2) * 0.1; u.gaveT = (u.gaveT || 0) + dt; if (u.gaveT > 1.5) { g.scale.setScalar(Math.max(0.01, 1 - (u.gaveT - 1.5) * 2)); } return; }
    g.position.set(r.x, r.y, 0);
    const face = r.dir * 0.75;
    g.rotation.y += (face - g.rotation.y) * Math.min(1, dt * 12);
    // walk cycle
    const moving = r.moving && r.grounded;
    if (moving) u.walk += dt * r.def.speed * 4.2;
    const sw = moving ? Math.sin(u.walk) * 0.7 : 0;
    u.legs[0].rotation.x = sw; u.legs[1].rotation.x = -sw;
    u.arms[0].position.z = sw * 0.12; u.arms[1].position.z = -sw * 0.12;
    u.inner.position.y = moving ? Math.abs(Math.cos(u.walk)) * 0.05 : 0;
    // squash & stretch
    const sq = r.squash;
    const sy = 1 + (sq > 0 ? sq * 0.25 : sq * 0.3), sxz = 1 - (sq > 0 ? sq * 0.12 : sq * 0.2);
    u.inner.scale.set(sxz, sy, sxz);
    if (!r.grounded) { u.legs[0].rotation.x = -0.6; u.legs[1].rotation.x = 0.4; }
    // face
    u.blinkT -= dt;
    let mood = 'normal';
    if (!r.moving && r.grounded) mood = 'wait';
    if (!r.grounded && r.vy < -6) mood = 'scared';
    if (r.invuln > 0 && Math.sin(t * 40) > 0) u.bodyMat.emissive.set(0x4466ff); else u.bodyMat.emissive.set(0);
    if (u.blinkT < 0) { if (u.blinkT < -0.12) u.blinkT = 2 + Math.random() * 3; setMood(g, mood, mood === 'normal'); }
    else setMood(g, mood, false);
    if (u.flame && u.jetT > 0) { u.jetT -= dt; u.flame.scale.y = 0.8 + Math.random() * 0.6; if (u.jetT <= 0) u.flame.visible = false; }
    if (u.shield) u.shield.visible = r.armor > 0;
  }

  // ---------- camera & picking ----------
  setInsets(top, bottom) { this.insets = { top, bottom }; this.resize(); }
  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    const cam = this.camera; cam.aspect = w / h;
    const f = Math.max(0.3, (h - this.insets.top - this.insets.bottom) / h);
    const fov = cam.fov * Math.PI / 180;
    const needH = (H + 0.9) / f, needW = (W + 0.9) / cam.aspect;
    const vh = Math.max(needH, needW);
    const dist = vh / (2 * Math.tan(fov / 2));
    const ty = H / 2 + (this.insets.bottom - this.insets.top) / (2 * h) * vh * -1;
    this.camTarget.set(W / 2, ty, 0);
    this.camBase.set(W / 2, ty + dist * 0.12, dist);
    this.baseDist = dist; this.baseTy = ty; this.portrait = cam.aspect < 0.85;
    this.camT = this.camT || new THREE.Vector3(W / 2, ty, dist);
    cam.updateProjectionMatrix();
    this.camera.position.copy(this.camBase); this.camera.lookAt(this.camTarget);
    this.camera.updateMatrixWorld();
  }
  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const nd = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.camera.position.copy(this.camBase); this.camera.lookAt(this.camTarget); this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(nd, this.camera);
    const p = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, p)) return null;
    const x = Math.floor(p.x), y = Math.floor(p.y);
    if (x < 0 || x >= W || y < 0 || y >= H) return null;
    return [x, y];
  }
  toScreen(x, y, z = 0) {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight];
  }
  cellRect(x, y) {
    const [x0, y0] = this.toScreen(x, y + 1, 0.5), [x1, y1] = this.toScreen(x + 1, y, 0.5);
    return { left: x0, top: y0, width: x1 - x0, height: y1 - y0 };
  }
  showGhost(cell, color) {
    if (!cell) { this.ghost.visible = false; return; }
    this.ghost.visible = true; this.ghost.position.set(cell[0] + 0.5, cell[1] + 0.5, 0);
    this.ghost.material.color.set(color); this.ghostEdge.material.color.set(color);
  }
  setHilites(cells) {
    for (const m of this.hilite) this.scene.remove(m);
    this.hilite = [];
    for (const [x, y] of cells) {
      const m = new THREE.Mesh(rbox(1, 1, 1, 0.12), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe23a).multiplyScalar(2), transparent: true, opacity: 0.35, depthWrite: false, toneMapped: false }));
      m.position.set(x + 0.5, y + 0.5, 0); m.userData.hl = true; this.scene.add(m); this.hilite.push(m);
    }
  }
  pulseHilites() { for (const m of this.hilite) { m.material.opacity = 0.25 + 0.2 * Math.sin(this.time * 6); m.scale.setScalar(1 + 0.05 * Math.sin(this.time * 6)); } }

  // ---------- little pictures for the buttons ----------
  renderIcons(theme, tools) {
    const out = {};
    const size = 128;
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    r.setSize(size, size); r.setPixelRatio(1);
    r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x404060, 2));
    const dl = new THREE.DirectionalLight(0xffffff, 2.5); dl.position.set(-2, 4, 5); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    const prevTheme = this.theme; this.setTheme(theme);
    for (const id of tools) {
      let obj;
      if (id.startsWith('robot:')) { const rid = id.slice(6); obj = makeRobot(TESTERS.find(t => t.id === rid) || { id: rid, color: 0xffd21a, armor: 0 }); obj.position.y = -0.42; obj.rotation.y = 0.35; cam.position.set(0, 0.25, 2.2); cam.lookAt(0, 0.0, 0); }
      else { obj = this.makeTile(id, 0, 0); obj.position.set(0, 0, 0); if (id === 'boss') { obj.scale.setScalar(0.6); obj.position.x = -0.3; } cam.position.set(1.2, 1.0, 2.6); cam.lookAt(0, 0, 0); obj.rotation.y = -0.35; }
      sc.add(obj);
      if (id === 'laser') { obj.userData.beam.visible = true; }
      r.render(sc, cam);
      out[id] = r.domElement.toDataURL();
      sc.remove(obj);
    }
    if (prevTheme) this.setTheme(prevTheme);
    r.dispose(); r.forceContextLoss();
    return out;
  }
}
