// The 3D ballpark: field, crowd, players, ball, camera and effects.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { makeBat, mat, blob } from './characters.js';
import { Player } from './players.js';
import { loadModel } from './models.js';
import { TIMING } from './data.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const WALL_R = 104, WALL_H = 3.4;
const MOUND = V(0, 0.25, -18.4);
const BATTER_POS = V(-0.82, 0, 0.12);
// Matt's Tripo pitcher, shown on the mound in the menu
const G = 9.81, DRAG = 0.0058; // gravity and air drag on a baseball
const HIT_SPEED = 1.35;          // hit balls play a bit faster than real time
// critically damped spring: smooth, no overshoot, no snapping
// critically damped spring, solved implicitly so it stays smooth and stable even when a frame is slow
function springTo(x, v, target, w, dt) {
  const f = 1 + 2 * dt * w, oo = w * w, hoo = dt * oo, hhoo = dt * hoo, det = 1 / (f + hhoo);
  const nx = x.clone().multiplyScalar(f).addScaledVector(v, dt).addScaledVector(target, hhoo).multiplyScalar(det);
  const nv = v.clone().addScaledVector(target.clone().sub(x), hoo).multiplyScalar(det);
  x.copy(nx); v.copy(nv);
}
function turnToward(obj, target, k) {
  const want = Math.atan2(target.x - obj.position.x, target.z - obj.position.z);
  let d = want - obj.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
  obj.rotation.y += d * Math.min(1, k);
}

export class World {
  constructor(canvas) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.5, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.time = 0;
    this.shake = 0;
    this.camMode = 'lobby';
    this.camPos = V(0, 2, 6); this.camLook = V(0, 1, -10); this.camVel = V(); this.lookVel = V();
    this.followLook = V(); this.followPos = V();
    this.excite = 0;
    this.arenaGroup = null;
    this.particles = new Particles(this.scene, 900);
    this.trail = new Trail(this.scene, this.particles.mat);
    this.lights();
    this.buildBall();
    this.buildZone();
    this.pitch = null; this.flight = null; this.swingT = -1;
    this.fielders = [];
    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.composer.setSize(w, h);
    this.bloom.resolution.set(w / 2, h / 2);
    this.camera.aspect = w / h;
    this.portrait = w / h < 0.85;
    this.camera.fov = this.portrait ? 64 : 46;
    this.camera.updateProjectionMatrix();
    if (this.batterPose === 'lobby') this.poseBatter('lobby');
  }

  lights() {
    this.hemi = new THREE.HemisphereLight('#dbeafe', '#3f6212', 0.9); this.scene.add(this.hemi);
    const d = this.sun = new THREE.DirectionalLight('#fff3d6', 2.2);
    d.position.set(-30, 60, 30); d.castShadow = true;
    d.shadow.mapSize.set(2048, 2048);
    const c = d.shadow.camera; c.left = -24; c.right = 24; c.top = 24; c.bottom = -24; c.near = 10; c.far = 160;
    d.shadow.bias = -0.0004; d.shadow.normalBias = 0.02;
    d.target.position.set(0, 0, -10); this.scene.add(d); this.scene.add(d.target);
  }

  // ---------------- the ballpark ----------------
  setArena(A) {
    this.A = A;
    if (this.arenaGroup) { this.scene.remove(this.arenaGroup); disposeTree(this.arenaGroup); }
    const g = this.arenaGroup = new THREE.Group(); this.scene.add(g);
    const night = A.night;
    this.scene.fog = new THREE.Fog(A.fog, 160, 520);
    this.hemi.color.set(night ? '#a5b4fc' : '#e0f2fe'); this.hemi.groundColor.set(night ? '#1e1b4b' : '#4d7c0f');
    this.hemi.intensity = night ? 0.75 : 0.95;
    this.sun.color.set(night ? '#c7d2fe' : (A.sun || '#ffffff')); this.sun.intensity = night ? 1.6 : 2.3;
    this.bloom.strength = night ? 0.85 : 0.32; this.bloom.threshold = night ? 0.62 : 0.86;
    this.renderer.toneMappingExposure = night ? 1.15 : 1.0;

    g.add(this.sky(A));
    g.add(this.field(A));
    g.add(this.wallAndStands(A));
    g.add(this.scenery(A));
    this.board = this.scoreboard(A); g.add(this.board.mesh);
    this.towers(A, g);
    this.weather = null;
    if (A.particles) { this.weather = new Weather(A.particles); g.add(this.weather.points); }
    this.buildPitcher(this.rivalLook || { skin: '#e0ac69', shirt: '#16a34a', trim: '#facc15', pants: '#f8fafc', cap: '#15803d', hair: '#3b2414', size: 1.05 });
    this.buildFielders(this.rivalLook);
  }

  sky(A) {
    const geo = new THREE.SphereGeometry(600, 32, 16);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: new THREE.Color(A.sky[0]) }, mid: { value: new THREE.Color(A.sky[1]) }, bot: { value: new THREE.Color(A.sky[2]) } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP;
        void main(){ float h = vP.y; vec3 c = h > 0.12 ? mix(mid, top, smoothstep(0.12, 0.7, h)) : mix(bot, mid, smoothstep(-0.05, 0.12, h));
        gl_FragColor = vec4(c, 1.); }`,
    });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, m));
    if (A.sun) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: A.sun, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      s.position.set(-160, 120, -420); s.scale.set(160, 160, 1); g.add(s);
      // fluffy clouds
      for (let i = 0; i < 14; i++) {
        const c = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex(), color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, fog: false }));
        const a = (i / 14) * Math.PI * 1.4 - Math.PI * 1.2;
        c.position.set(Math.cos(a) * 420, 70 + Math.random() * 90, Math.sin(a) * 420);
        const sc = 90 + Math.random() * 80; c.scale.set(sc * 2, sc, 1); g.add(c);
      }
    }
    if (A.night) {
      const n = 1400, p = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const th = Math.random() * Math.PI * 2, ph = Math.random() * 1.3; const r = 560; p[i * 3] = Math.cos(th) * Math.sin(ph) * r; p[i * 3 + 1] = Math.cos(ph) * r * 0.9 + 30; p[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * r; }
      const geo2 = new THREE.BufferGeometry(); geo2.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.add(new THREE.Points(geo2, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9 })));
      if (A.id === 'space') {
        const planet = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 32), new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#7e22ce', emissiveIntensity: 0.5, roughness: 0.8, fog: false }));
        planet.position.set(180, 160, -430); g.add(planet);
        const ring = new THREE.Mesh(new THREE.RingGeometry(80, 115, 64), new THREE.MeshBasicMaterial({ color: '#fde68a', side: THREE.DoubleSide, transparent: true, opacity: 0.55, fog: false }));
        ring.position.copy(planet.position); ring.rotation.set(1.2, 0.3, 0.2); g.add(ring);
        const moon = new THREE.Mesh(new THREE.SphereGeometry(18, 32, 24), new THREE.MeshStandardMaterial({ color: '#93c5fd', emissive: '#1d4ed8', emissiveIntensity: 0.4, fog: false }));
        moon.position.set(-220, 210, -380); g.add(moon);
      } else {
        const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#e9d5ff', transparent: true, blending: THREE.AdditiveBlending, fog: false }));
        moon.position.set(150, 170, -420); moon.scale.set(90, 90, 1); g.add(moon);
      }
    }
    return g;
  }

  field(A) {
    const g = new THREE.Group();
    // grass with mowing stripes
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? A.grass[0] : A.grass[1]; x.fillRect(0, i * 64, 512, 64); }
    for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,40,0'},${Math.random() * 0.05})`; x.fillRect(Math.random() * 512, Math.random() * 512, 2, 3); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(10, 10); tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(WALL_R + 2, 96), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.rotation.z = Math.PI / 4; ground.receiveShadow = true; g.add(ground);
    const outer = new THREE.Mesh(new THREE.RingGeometry(WALL_R + 2, 900, 64), new THREE.MeshStandardMaterial({ color: A.night ? '#14532d' : A.grass[1], roughness: 1 }));
    outer.rotation.x = -Math.PI / 2; outer.position.y = -0.05; g.add(outer);
    // dirt
    const dirtTex = noiseTex(A.dirt, 40);
    const dirt = new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const flat = (geo, y, m) => { const o = new THREE.Mesh(geo, m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; g.add(o); return o; };
    // big infield dirt arc around the mound
    const arc = flat(new THREE.CircleGeometry(29, 80, Math.PI * 0.25 - 0.18, Math.PI * 0.5 + 0.36), 0.02, dirt);
    arc.position.z = MOUND.z;
    // diamond (square) of dirt around base paths
    const sq = flat(new THREE.PlaneGeometry(30.5, 30.5), 0.021, dirt); sq.rotation.z = Math.PI / 4; sq.position.z = -19.4;
    // infield grass
    const ig = flat(new THREE.PlaneGeometry(24.2, 24.2), 0.04, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    ig.rotation.z = Math.PI / 4; ig.position.z = -19.4;
    // circles: home, mound, bases
    flat(new THREE.CircleGeometry(4.2, 48), 0.05, dirt);
    const mound = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.8, 0.26, 40), dirt); mound.position.copy(MOUND).setY(0.12); mound.receiveShadow = true; g.add(mound);
    const rubber = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.05, 0.15), mat('#ffffff')); rubber.position.set(0, 0.27, MOUND.z); g.add(rubber);
    const bases = [V(19.4, 0, -19.4), V(0, 0, -38.8), V(-19.4, 0, -19.4)];
    for (const b of bases) { flat(new THREE.CircleGeometry(2.6, 32), 0.05, dirt).position.set(b.x, 0.05, b.z); const bag = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.1, 0.42), mat('#ffffff')); bag.position.set(b.x, 0.08, b.z); bag.rotation.y = Math.PI / 4; bag.castShadow = true; g.add(bag); }
    // home plate
    const sh = new THREE.Shape(); sh.moveTo(-0.22, 0); sh.lineTo(0.22, 0); sh.lineTo(0.22, -0.22); sh.lineTo(0, -0.43); sh.lineTo(-0.22, -0.22); sh.closePath();
    flat(new THREE.ShapeGeometry(sh), 0.07, mat('#ffffff'));
    // chalk lines
    const chalk = mat('#ffffff', { roughness: 0.8 });
    for (const s of [-1, 1]) {
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.02, WALL_R), chalk); l.position.set(s * WALL_R / 2 * Math.SQRT1_2, 0.07, -WALL_R / 2 * Math.SQRT1_2); l.rotation.y = -s * Math.PI / 4; g.add(l);
      // batter's boxes
      for (const [w, d, ox, oz] of [[0.08, 1.8, s * 0.38, 0], [0.08, 1.8, s * 1.38, 0], [1.08, 0.08, s * 0.88, 0.9], [1.08, 0.08, s * 0.88, -0.9]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), chalk); b.position.set(ox, 0.075, oz); g.add(b);
      }
    }
    // warning track
    flat(new THREE.RingGeometry(WALL_R - 4.5, WALL_R + 0.5, 96, 1, Math.PI * 0.25 - 0.3, Math.PI * 0.5 + 0.6), 0.03, new THREE.MeshStandardMaterial({ map: noiseTex(shade(A.dirt, -0.12), 30), roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }));
    return g;
  }

  wallAndStands(A) {
    const g = new THREE.Group();
    const p0 = Math.PI * 0.75 - 0.42, len = Math.PI * 0.5 + 0.84; // lathe angles (phi from +z)
    // padded outfield wall
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R, WALL_R, WALL_H, 120, 1, true, p0, len), new THREE.MeshStandardMaterial({ color: A.wall, roughness: 0.6, side: THREE.DoubleSide }));
    wall.position.y = WALL_H / 2; wall.receiveShadow = true; g.add(wall);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R + 0.05, WALL_R + 0.05, 0.35, 120, 1, true, p0, len), mat('#fde047', { emissive: '#facc15', emissiveIntensity: A.night ? 0.8 : 0.15, side: THREE.DoubleSide }));
    cap.position.y = WALL_H; g.add(cap);
    // ad boards on the wall (canvas texture)
    const ads = document.createElement('canvas'); ads.width = 2048; ads.height = 128; const x = ads.getContext('2d');
    x.fillStyle = A.wall; x.fillRect(0, 0, 2048, 128);
    const words = ['SLUGGER STARS', 'HOME RUN!', 'GO TEAM!', 'POW!', 'SUPER SWING', 'BIG HITS', 'WOW!'];
    x.font = '900 70px "Lilita One", Arial Black, sans-serif'; x.textBaseline = 'middle';
    let px = 30; let i = 0;
    while (px < 2048) { const w = words[i++ % words.length]; x.fillStyle = i % 2 ? '#ffffff' : '#fde047'; x.fillText(w, px, 68); px += x.measureText(w).width + 90; }
    const at = new THREE.CanvasTexture(ads); at.colorSpace = THREE.SRGBColorSpace; at.wrapS = THREE.RepeatWrapping; at.repeat.set(-3, 1);
    const adMesh = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R - 0.05, WALL_R - 0.05, 1.5, 120, 1, true, p0, len), new THREE.MeshStandardMaterial({ map: at, side: THREE.BackSide, roughness: 0.6, emissive: '#ffffff', emissiveMap: at, emissiveIntensity: A.night ? 0.35 : 0.05 }));
    adMesh.position.y = 1.7; g.add(adMesh);
    // stands (lathe)
    const prof = [V(WALL_R + 0.3, 0, 0), V(WALL_R + 0.3, WALL_H + 0.6, 0), V(WALL_R + 3, WALL_H + 1.2, 0), V(WALL_R + 36, 26, 0), V(WALL_R + 38, 27, 0), V(WALL_R + 38, 34, 0)].map(v => new THREE.Vector2(v.x, v.y));
    const stands = new THREE.Mesh(new THREE.LatheGeometry(prof, 120, p0 - 0.15, len + 0.3), new THREE.MeshStandardMaterial({ color: A.stands, roughness: 0.85, side: THREE.DoubleSide }));
    stands.receiveShadow = true; g.add(stands);
    // roof rim lights
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(WALL_R + 37.9, WALL_R + 37.9, 1, 120, 1, true, p0 - 0.15, len + 0.3), mat(A.night ? '#f0abfc' : '#ffffff', { emissive: A.night ? '#e879f9' : '#ffffff', emissiveIntensity: A.night ? 2 : 0.2, side: THREE.DoubleSide }));
    rim.position.y = 34; g.add(rim);
    // crowd
    g.add(this.crowd(A, p0, len));
    return g;
  }

  crowd(A, p0, len) {
    const rows = 22, per = 150, n = rows * per;
    const geo = new THREE.BoxGeometry(0.75, 1.1, 0.5); geo.translate(0, 0.55, 0);
    const m = new THREE.MeshStandardMaterial({ roughness: 0.8 });
    const uni = this.crowdUni = { uTime: { value: 0 }, uJump: { value: 0 } };
    m.onBeforeCompile = sh => {
      sh.uniforms.uTime = uni.uTime; sh.uniforms.uJump = uni.uJump;
      sh.vertexShader = 'uniform float uTime; uniform float uJump; attribute float aPhase;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         float bob = sin(uTime*2.0 + aPhase*6.28)*0.06 + abs(sin(uTime*9.0 + aPhase*20.0))*uJump*(0.6+fract(aPhase*7.0)*0.8);
         transformed.y += bob;`);
    };
    const mesh = new THREE.InstancedMesh(geo, m, n);
    const phase = new Float32Array(n);
    const pal = A.night ? ['#f472b6', '#60a5fa', '#facc15', '#a78bfa', '#34d399', '#fb7185', '#e2e8f0'] : ['#ef4444', '#3b82f6', '#facc15', '#ffffff', '#22c55e', '#f97316', '#a855f7', '#ec4899', '#0ea5e9'];
    const col = new THREE.Color(), d = new THREE.Object3D();
    let k = 0;
    for (let r = 0; r < rows; r++) {
      const rad = WALL_R + 4 + r * 1.55, y = WALL_H + 1.3 + r * 1.02 * (22.5 / 22);
      for (let i = 0; i < per; i++) {
        const phi = p0 + (i + (r % 2) * 0.5) / per * len;
        d.position.set(Math.sin(phi) * rad, y, Math.cos(phi) * rad);
        d.rotation.set(0, phi + Math.PI, 0);
        const s = 0.85 + Math.random() * 0.4; d.scale.set(s, s * (0.9 + Math.random() * 0.3), s);
        d.updateMatrix(); mesh.setMatrixAt(k, d.matrix);
        col.set(pal[(Math.random() * pal.length) | 0]); col.offsetHSL(0, 0, (Math.random() - 0.5) * 0.1); mesh.setColorAt(k, col);
        phase[k] = Math.random(); k++;
      }
    }
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
  }

  towers(A, g) {
    const night = A.night;
    for (const a of [-0.62, -0.25, 0.25, 0.62]) {
      const phi = Math.PI + a * 1.15, r = WALL_R + 41;
      const x = Math.sin(phi) * r, z = Math.cos(phi) * r;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 52, 10), mat('#94a3b8', { metalness: 0.6, roughness: 0.4 })); pole.position.set(x, 26, z); g.add(pole);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(12, 6, 1), mat('#e2e8f0', { emissive: '#ffffff', emissiveIntensity: night ? 3 : 0.6 }));
      panel.position.set(x, 54, z); panel.lookAt(0, 20, -20); g.add(panel);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: night ? '#fef9c3' : '#ffffff', transparent: true, opacity: night ? 0.9 : 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.position.set(x, 54, z); glow.scale.set(night ? 46 : 26, night ? 46 : 26, 1); g.add(glow);
    }
  }

  scenery(A) {
    const g = new THREE.Group();
    const R = (a, b) => a + Math.random() * (b - a);
    const ring = (fn, n, r0, r1) => { for (let i = 0; i < n; i++) { const phi = Math.PI + R(-1.5, 1.5); const r = R(r0, r1); const o = fn(i); o.position.x = Math.sin(phi) * r; o.position.z = Math.cos(phi) * r; g.add(o); } };
    if (A.id === 'sandlot' || A.id === 'legend') {
      ring(() => { const s = R(40, 90); const m = new THREE.Mesh(new THREE.SphereGeometry(s, 20, 12), mat(A.id === 'legend' ? '#b45309' : '#16a34a', { roughness: 1 })); m.scale.y = 0.35; return m; }, 14, 230, 330);
      ring(() => { const t = new THREE.Group(); const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.2, 8), mat('#78350f')); tr.position.y = 4; t.add(tr); const top = new THREE.Mesh(new THREE.SphereGeometry(R(5, 8), 12, 10), mat(A.id === 'legend' ? '#facc15' : '#22c55e', { roughness: 0.9 })); top.position.y = 12; t.add(top); return t; }, 40, 160, 230);
    }
    if (A.id === 'beach') {
      const sea = new THREE.Mesh(new THREE.CircleGeometry(700, 64), new THREE.MeshStandardMaterial({ color: '#0ea5e9', roughness: 0.15, metalness: 0.2 }));
      sea.rotation.x = -Math.PI / 2; sea.position.y = -0.3; g.add(sea);
      const sand = new THREE.Mesh(new THREE.RingGeometry(150, 200, 64), mat('#fde68a')); sand.rotation.x = -Math.PI / 2; sand.position.y = -0.1; g.add(sand);
      ring(() => {
        const t = new THREE.Group(); const h = R(10, 18);
        const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, h, 8), mat('#a16207')); tr.position.y = h / 2; tr.rotation.z = R(-0.2, 0.2); t.add(tr);
        for (let k = 0; k < 6; k++) { const l = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 6), mat('#16a34a')); l.scale.set(1.4, 0.15, 0.4); l.position.set(Math.cos(k) * 3, h, Math.sin(k) * 3); l.rotation.y = -k; l.rotation.z = -0.3; t.add(l); }
        return t;
      }, 34, 152, 190);
    }
    if (A.id === 'neon' || A.id === 'space') {
      const winTex = windowsTex(A.id === 'neon');
      ring(() => {
        const h = R(40, 160), w = R(16, 34);
        const tex = winTex.clone(); tex.needsUpdate = true; tex.repeat.set(w / 10, h / 10);
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshStandardMaterial({ color: '#0f0a2a', emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: A.id === 'neon' ? 1.2 : 0.7, roughness: 0.6 }));
        b.position.y = h / 2; return b;
      }, A.id === 'neon' ? 46 : 22, 200, 330);
    }
    if (A.id === 'frost') {
      ring(() => {
        const h = R(80, 170), m = new THREE.Group();
        const c = new THREE.Mesh(new THREE.ConeGeometry(h * 0.8, h, 7), mat('#64748b', { roughness: 0.9, flatShading: true })); c.position.y = h / 2; m.add(c);
        const s = new THREE.Mesh(new THREE.ConeGeometry(h * 0.33, h * 0.42, 7), mat('#ffffff', { roughness: 0.6, flatShading: true })); s.position.y = h * 0.79; m.add(s);
        return m;
      }, 16, 260, 360);
      ring(() => { const t = new THREE.Group(); for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(4 - k, 6, 8), mat(k === 2 ? '#f8fafc' : '#166534')); c.position.y = 4 + k * 3; t.add(c); } return t; }, 40, 160, 230);
    }
    return g;
  }

  scoreboard(A) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 400;
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(44, 17), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const g = new THREE.Group(); g.add(m);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(47, 20, 1.5), mat('#1e293b', { roughness: 0.5 })); frame.position.z = -0.9; g.add(frame);
    const legs = new THREE.Mesh(new THREE.BoxGeometry(3, 30, 3), mat('#334155')); legs.position.set(0, -22, -1); g.add(legs);
    g.position.set(0, 46, -WALL_R - 46); g.lookAt(0, 10, 0);
    const draw = (big, small = '', color = '#fde047') => {
      const x = c.getContext('2d');
      const gr = x.createLinearGradient(0, 0, 0, 400); gr.addColorStop(0, '#0b1229'); gr.addColorStop(1, '#111c3d');
      x.fillStyle = gr; x.fillRect(0, 0, 1024, 400);
      x.fillStyle = 'rgba(255,255,255,0.04)'; for (let i = 0; i < 1024; i += 8) x.fillRect(i, 0, 3, 400);
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = '900 150px "Lilita One", Arial Black, sans-serif'; x.fillStyle = color; x.shadowColor = color; x.shadowBlur = 30;
      x.fillText(big, 512, small ? 165 : 200, 980);
      x.shadowBlur = 0; x.font = '700 68px "Lilita One", Arial Black, sans-serif'; x.fillStyle = '#e2e8f0'; if (small) x.fillText(small, 512, 315, 980);
      tex.needsUpdate = true;
    };
    draw('SLUGGER STARS', A.name.toUpperCase(), '#fde047');
    return { mesh: g, draw };
  }

  // ---------------- players (real rigged models) ----------------
  setHero(hero) {
    if (this.batter) { this.scene.remove(this.batter.root); this.batter.dispose(); }
    const look = { socks: hero.look.shirt, sleeve: hero.look.trim === '#ffffff' ? hero.look.shirt : hero.look.trim, ...hero.look };
    const b = this.batter = new Player(look, { role: 'batter', bat: makeBat(hero.look.bat) });
    b.carryBat = true; b.batW = 1;
    b.root.add(blob(0.7, 0.3));
    this.scene.add(b.root);
    this.heroLook = hero.look;
    this.poseBatter(this.camMode === 'lobby' ? 'lobby' : 'stance');
  }
  poseBatter(p) {
    const b = this.batter; if (!b) return;
    if (p === 'lobby') { b.root.position.set(this.portrait ? -0.8 : -1.0, 0, -4.4); b.root.rotation.set(0, this.portrait ? 0.2 : 0.1, 0); }
    else { b.root.position.copy(BATTER_POS); b.root.rotation.set(0, Math.PI / 2, 0); }
    b.carryBat = true; b.running = null;
    b.setHelmet(p !== 'lobby');
    b.showcase = p === 'lobby';
    b.play(p === 'lobby' ? 'Idle_Loop' : 'Sword_Idle', 0.35);
    this.batterPose = p;
    this.syncStatue();
  }
  // Some heroes have a detailed hand-made 3D statue (like Ray's, made from Matt's art).
  // It stands in for the animated player on the menu screen; at the plate the animated player bats.
  syncStatue() {
    this.statues = this.statues || {};
    const lobby = this.batterPose === 'lobby';
    // [model, show it now?, the animated player it stands in for, height in metres]
    const slots = [
      [this.heroLook && !(this.batter && this.batter.rigged) && this.heroLook.statue, lobby, this.batter, 1.82],
    ];
    const shown = new Set();
    for (const [url, want, pl, h] of slots) {
      if (!url || !pl) continue;
      const st = want ? this.getStatue(url, h) : null;
      if (st) { st.position.copy(pl.root.position); st.userData.baseRot = pl.root.rotation.y; st.rotation.y = st.userData.baseRot; shown.add(st); }
      pl.root.visible = !st;
    }
    for (const h of Object.values(this.statues)) if (typeof h !== 'string') h.visible = shown.has(h);
    this.shownStatues = [...shown];
  }
  getStatue(url, height) {
    const h = this.statues[url];
    if (h && typeof h !== 'string') return h;
    if (!h) {
      this.statues[url] = 'loading';
      loadModel(url).then(g => {
        const holder = new THREE.Group(), m = g.scene;
        const box = new THREE.Box3().setFromObject(m);
        m.scale.setScalar(height / (box.max.y - box.min.y)); m.position.y = -box.min.y * m.scale.x;
        m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        holder.add(m); holder.add(blob(0.75, 0.3)); holder.visible = false;
        this.scene.add(holder); this.statues[url] = holder; this.syncStatue();
      }).catch(e => { console.warn('statue', url, e); this.statues[url] = 'failed'; });
    }
    return null;
  }
  buildPitcher(look) {
    if (this.pitcher) { this.scene.remove(this.pitcher.root); this.pitcher.dispose(); }
    // Ace, Matt's lightning pitcher, pitches for every team
    const p = this.pitcher = new Player({ ...look, size: 1.08, rig: 'ace' }, { role: 'pitcher', glove: true });
    p.root.position.copy(MOUND).setY(0.26);
    p.root.add(blob(0.7, 0.3));
    this.scene.add(p.root);
    this.syncStatue && this.batterPose && this.syncStatue();
  }
  setRival(team) {
    this.rivalLook = { skin: ['#f1c27d', '#c68642', '#8d5524', '#ffdbac', '#e0ac69'][(Math.random() * 5) | 0], shirt: team.color, trim: team.trim, pants: '#f1f5f9', cap: shade(team.color, -0.15), hair: ['#2b1a0e', '#111827', '#7c4a1e', '#d4a017'][(Math.random() * 4) | 0], size: 1.0 };
    this.buildPitcher(this.rivalLook);
    this.buildFielders(this.rivalLook);
  }
  buildFielders(look) {
    for (const f of this.fielders) { this.scene.remove(f.obj); f.pl.dispose(); }
    this.fielders = [];
    look = look || { skin: '#e0ac69', shirt: '#16a34a', trim: '#facc15', pants: '#f8fafc', cap: '#15803d', hair: '#3b2414' };
    const skins = ['#f1c27d', '#c68642', '#8d5524', '#ffdbac', '#e0ac69'];
    const spots = [[17, -24], [7, -33], [-7, -33], [-17, -24], [-30, -70], [0, -80], [30, -70]];
    for (const [x, z] of spots) {
      const pl = new Player({ ...look, skin: skins[(Math.random() * skins.length) | 0], size: 0.95 + Math.random() * 0.12 }, { role: 'fielder', glove: true });
      const o = pl.root; o.position.set(x, 0, z); o.lookAt(0, 0, 0);
      o.add(blob(0.7, 0.25));
      pl.play('Idle_Loop', 0);
      this.scene.add(o);
      this.fielders.push({ obj: o, pl, home: V(x, 0, z), target: null, speed: 0, vel: 0, maxSpeed: 8.5 });
    }
  }

  // ---------------- ball, zone, ring ----------------
  buildBall() {
    const tex = (() => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
      x.fillStyle = '#fbfaf5'; x.fillRect(0, 0, 256, 128);
      x.strokeStyle = '#dc2626'; x.lineWidth = 5;
      for (const off of [0, 128]) { x.beginPath(); for (let i = 0; i <= 128; i++) { const y = 64 + Math.sin(i / 128 * Math.PI * 2) * 34; i ? x.lineTo(off + i, y) : x.moveTo(off + i, y); } x.stroke(); }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.15 }));
    this.ball.castShadow = true; this.ball.visible = false; this.scene.add(this.ball);
    this.ballGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: '#ffffff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.ballGlow.scale.set(0.5, 0.5, 1); this.ball.add(this.ballGlow);
    this.ballShadow = blob(0.35, 0.45); this.ballShadow.visible = false; this.scene.add(this.ballShadow);
  }
  buildZone() {
    const g = this.zone = new THREE.Group(); g.position.set(0, 0, 0.0);
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
    const w = 0.5, h = 0.6, cy = 0.85, t = 0.018;
    for (const [sx, sy, x, y] of [[w + t, t, 0, cy + h / 2], [w + t, t, 0, cy - h / 2], [t, h, -w / 2, cy], [t, h, w / 2, cy]]) {
      const b = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), m); b.position.set(x, y, 0); g.add(b);
    }
    const fill = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.06, depthWrite: false }));
    fill.position.y = cy; g.add(fill);
    this.zoneMat = m;
    g.visible = false; this.scene.add(g);
    // timing ring + target dot
    const ringM = this.ringMat = new THREE.MeshBasicMaterial({ color: '#4ade80', transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false });
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.085, 0.11, 48), ringM);
    this.ring.renderOrder = 5; this.ring.visible = false; this.scene.add(this.ring);
    this.dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false });
    this.dot = new THREE.Mesh(new THREE.RingGeometry(0.075, 0.09, 40), this.dotMat); this.dot.renderOrder = 5; this.dot.visible = false; this.scene.add(this.dot);
    this.laser = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 8), new THREE.MeshBasicMaterial({ color: '#22d3ee', transparent: true, opacity: 0.8, toneMapped: false }));
    this.laser.visible = false; this.scene.add(this.laser);
  }

  // ---------------- real ball physics ----------------
  // A pitch is solved with gravity, air drag and spin (Magnus force) at real big-league speed,
  // then played back a little slower so it's hittable. The SHAPE of the path is real.
  solvePitch(p) {
    const R = this.pitcher ? this.pitcher.releasePoint() : V(-0.32, 1.9, -17.2);
    const E = V(p.tx, p.ty, 0);
    const mph = p.mph, speed = mph * 0.447;
    const Treal = R.distanceTo(E) / (speed * 0.93);
    // spin acceleration (m/s^2): fastball backspin lifts, curve dives, slider sweeps
    const S = { fast: [0, 5.5], curve: [3.2, -9], change: [-1.5, -2.5], slider: [-7.5, -2.5], knuckle: [0, 0], rocket: [0, 7] }[p.type] || [0, 0];
    const spin = V(S[0] * p.curveSign, S[1], 0);
    const N = 60, dt = Treal / N;
    const sim = (v0, record) => {
      const pos = R.clone(), v = v0.clone(), out = record ? [pos.clone()] : null;
      for (let i = 0; i < N; i++) {
        const sp = v.length();
        const a = V(0, -G, 0).addScaledVector(v, -DRAG * sp).add(spin);
        if (p.def.wobble) { const ph = i * 0.35 + p.seed; a.x += Math.sin(ph) * 6; a.y += Math.cos(ph * 1.3) * 5; }
        v.addScaledVector(a, dt); pos.addScaledVector(v, dt);
        if (record) out.push(pos.clone());
      }
      return record ? { pts: out, v } : pos;
    };
    let v0 = E.clone().sub(R).divideScalar(Treal);
    for (let k = 0; k < 6; k++) { const end = sim(v0, false); v0.addScaledVector(E.clone().sub(end), 1 / Treal); }
    const res = sim(v0, true);
    p.path = res.pts; p.endVel = res.v; p.Treal = Treal; p.release = R;
  }

  // ball position along a pitch at time t (game seconds after release)
  pitchPos(p, t, out = V()) {
    if (!p.path) this.solvePitch(p);
    const u = t / p.flight;
    if (u <= 0) return out.copy(p.path[0]);
    if (u >= 1) return out.copy(p.path[p.path.length - 1]).addScaledVector(p.endVel, (u - 1) * p.Treal);
    const f = u * (p.path.length - 1), i = Math.floor(f);
    return out.lerpVectors(p.path[i], p.path[i + 1], f - i);
  }

  // Start the windup. Calls onRelease when the ball leaves the hand.
  startPitch(p, onRelease) {
    this.pitch = { p, t: -1.2, released: false, onRelease, done: false, swung: false, caught: false };
    this.flight = null;
    this.ball.visible = false; this.trail.clear();
    this.zone.visible = true;
    this.dot.position.set(p.tx, p.ty, 0.02); this.dot.visible = true;
    this.dotMat.color.set(p.isStrike ? '#ffffff' : '#fca5a5');
    this.ringMat.color.set(p.isStrike ? '#4ade80' : '#f87171');
    this.pitcher.startPitch();
    p.path = null; this.solvePitch(p);
  }
  pitchTime() { return this.pitch ? this.pitch.t : -9; }

  swing() {
    if (this.swingT >= 0 && this.swingT < 0.4) return false;
    this.swingT = 0; this.batter.swing(); return true;
  }

  // Launch the ball after a hit, with real physics (gravity + drag), solved to land where the result says.
  hitBall(o, from, onDone) {
    const g = G * (this.A.gravity || 1);
    const ang = o.angle * Math.PI / 180;
    const dir = V(Math.sin(ang), 0, -Math.cos(ang));
    const P0 = from.clone();
    const r = Math.random();
    const launch = { hr: 27 + r * 8, triple: 17 + r * 5, double: 14 + r * 8, single: o.height < 2.5 ? 4 + r * 6 : 10 + r * 6, flyout: 42 + r * 14, groundout: -8 + r * 4, foul: 25 + r * 35 }[o.kind] * Math.PI / 180;
    const carry = (spd) => { // how far it flies before landing
      const pos = P0.clone(), v = dir.clone().multiplyScalar(Math.cos(launch) * spd).setY(Math.sin(launch) * spd);
      for (let i = 0; i < 2000; i++) { const s = v.length(); v.y -= g * 0.01; v.addScaledVector(v, -DRAG * s * 0.01); pos.addScaledVector(v, 0.01); if (pos.y <= 0) break; }
      return Math.hypot(pos.x - P0.x, pos.z - P0.z);
    };
    let spd;
    if (o.kind === 'groundout') spd = 30 + r * 6;
    else { let lo = 5, hi = 80; for (let k = 0; k < 22; k++) { const m = (lo + hi) / 2; if (carry(m) < o.dist) lo = m; else hi = m; } spd = (lo + hi) / 2; }
    const vel = dir.clone().multiplyScalar(Math.cos(launch) * spd).setY(Math.sin(launch) * spd);
    this.ball.visible = true;
    // predict the landing spot (and when) for the fielders
    let land = P0.clone(), T = 0;
    { const pos = P0.clone(), v = vel.clone(); for (let i = 0; i < 2000; i++) { const s = v.length(); v.y -= g * 0.01; v.addScaledVector(v, -DRAG * s * 0.01); pos.addScaledVector(v, 0.01); T += 0.01; if (pos.y <= 0) break; } land = pos.setY(0); }
    if (o.kind === 'groundout') { land = P0.clone().addScaledVector(dir, o.dist).setY(0); T = o.dist / (spd * 0.8); }
    const playback = HIT_SPEED;
    this.flight = { o, pos: P0, vel, g, t: 0, T: T / playback, dir, done: false, onDone, landed: false, over: false, caught: false, holdT: 0, bounces: 0, fireTrail: o.kind === 'hr', land };
    let best = null, bd = 1e9;
    for (const f of this.fielders) { const d = f.obj.position.distanceTo(land); if (d < bd) { bd = d; best = f; } }
    if (o.kind === 'flyout' || o.kind === 'groundout') {
      best.target = land.clone().addScaledVector(dir, o.kind === 'groundout' ? 0 : -0.4); best.maxSpeed = Math.min(11, bd / Math.max(0.4, T / playback * 0.85) + 1);
      this.flight.catcher = best;
    } else if (o.kind !== 'foul') {
      best.target = land.clone(); best.maxSpeed = 8;
      const second = this.fielders.filter(f => f !== best).sort((a, b) => a.obj.position.distanceTo(land) - b.obj.position.distanceTo(land))[0];
      second.target = land.clone().lerp(best.obj.position, 0.5); second.maxSpeed = 6.5;
    }
    // the batter drops the bat and runs to first on a fair ball
    if (o.kind !== 'foul') setTimeout(() => { if (this.flight && this.flight.o === o) this.batterRun(); }, 380);
    this.camMode = o.kind === 'groundout' || (o.kind === 'single' && launch < 0.2) ? 'followLow' : 'follow';
    this.followT = 0;
  }

  batterRun() {
    const b = this.batter; if (!b || this.batterPose !== 'stance') return;
    b.carryBat = false;
    // toss the bat: it falls and bounces on the dirt
    const bat = b.bat; const wp = bat.getWorldPosition(V()), wq = bat.getWorldQuaternion(new THREE.Quaternion());
    this.scene.attach(bat); bat.position.copy(wp); bat.quaternion.copy(wq);
    this.tossedBat = { obj: bat, v: V(1.5, 2.5, -1.2), spin: V(6, 2, 4) };
    b.running = { to: V(19.4, 0, -19.4) };
    b.play('Sprint_Loop', 0.25, 0.95);
  }

  resetFielders() {
    for (const f of this.fielders) { f.target = f.home.clone(); f.maxSpeed = 5; f.pl.reach = null; f.pl.lookAt = null; }
  }

  endPlay() {
    this.flight = null; this.pitch = null;
    this.ball.visible = false; this.ballShadow.visible = false;
    this.ring.visible = false; this.dot.visible = false; this.laser.visible = false;
    this.trail.clear();
    if (this.camMode !== 'lobby' && this.camMode !== 'rival') this.camMode = 'bat';
    this.resetFielders();
    this.swingT = -1;
    // batter walks back into the box (smoothly)
    const b = this.batter;
    if (b && this.batterPose === 'stance' && (b.running || !b.carryBat)) {
      if (this.tossedBat) { b.root.attach(this.tossedBat.obj); this.tossedBat = null; }
      b.running = null; b.root.position.copy(BATTER_POS); b.root.rotation.set(0, Math.PI / 2, 0);
      b.play('Sword_Idle', 0.3); b.carryBat = true; b.batW = 0;
    }
  }

  // world position -> screen pixels
  toScreen(v) {
    const p = v.clone().project(this.camera);
    return { x: (p.x + 1) / 2 * window.innerWidth, y: (1 - p.y) / 2 * window.innerHeight, behind: p.z > 1 };
  }

  fireworks(pos, n = 5) {
    const cols = ['#f43f5e', '#facc15', '#38bdf8', '#a3e635', '#e879f9', '#fb923c'];
    for (let i = 0; i < n; i++) {
      setTimeout(() => {
        const p = pos.clone().add(V((Math.random() - 0.5) * 60, 30 + Math.random() * 35, (Math.random() - 0.5) * 30));
        this.particles.burst(p, 90, [cols[(Math.random() * cols.length) | 0], '#ffffff'], 16, 1.6, 6, 3.2, true);
      }, i * 260);
    }
  }

  // ---------------- every frame ----------------
  update(dt, realDt) {
    this.time += dt;
    const t = this.time;
    if (this.crowdUni) { this.crowdUni.uTime.value = t; this.excite = Math.max(0, this.excite - realDt * 0.35); this.crowdUni.uJump.value = this.excite; }
    if (this.weather) this.weather.update(dt);
    this.particles.update(dt);
    this.updatePitch(dt);
    this.updateFlight(dt);
    this.animPlayers(dt);
    this.updateCamera(realDt, dt);
  }

  animPlayers(dt) {
    // statues breathe and sway a little so they feel alive
    (this.shownStatues || []).forEach((st, i) => { const t = this.time + i * 1.3; const m = st.children[0]; m.scale.y = m.scale.x * (1 + Math.sin(t * 1.7) * 0.006); st.rotation.y = st.userData.baseRot + Math.sin(t * 0.5) * 0.06; });
    const b = this.batter;
    if (this.swingT >= 0) this.swingT += dt;
    if (b) {
      if (b.running) {
        const d = V().subVectors(b.running.to, b.root.position).setY(0);
        if (d.length() > 0.5) { b.root.position.addScaledVector(d.normalize(), Math.min(d.length(), 7.5 * dt)); turnToward(b.root, b.running.to, dt * 8); }
      }
      b.update(dt);
    }
    if (this.tossedBat) {
      const tb = this.tossedBat; tb.v.y -= G * dt; tb.obj.position.addScaledVector(tb.v, dt);
      tb.obj.rotation.x += tb.spin.x * dt; tb.obj.rotation.z += tb.spin.z * dt;
      if (tb.obj.position.y < 0.05) { tb.obj.position.y = 0.05; tb.v.y = Math.abs(tb.v.y) * 0.3; tb.v.x *= 0.5; tb.v.z *= 0.5; tb.spin.multiplyScalar(0.5); }
    }
    if (this.pitcher) this.pitcher.update(dt);
    for (const f of this.fielders) {
      const o = f.obj, pl = f.pl;
      let want = 0;
      if (f.target) {
        const d = V().subVectors(f.target, o.position).setY(0); const len = d.length();
        if (len > 0.3) { want = Math.min(f.maxSpeed, len * 2.2); turnToward(o, f.target, dt * 7); }
        f.vel += (want - f.vel) * Math.min(1, dt * 4); // accelerate / slow down smoothly
        if (len > 0.05) o.position.addScaledVector(d.normalize(), Math.min(len, f.vel * dt));
        if (len <= 0.3 && f.target.distanceTo(f.home) < 0.5) { f.target = null; }
      } else { f.vel += (0 - f.vel) * Math.min(1, dt * 5); }
      if (!f.target || f.vel < 0.6) { const look = this.ball.visible ? this.ball.position : V(0, 0, 0); turnToward(o, look, dt * 4); }
      const anim = f.vel > 5.5 ? 'Sprint_Loop' : f.vel > 1.2 ? 'Jog_Fwd_Loop' : (this.pitch ? 'Crouch_Idle_Loop' : 'Idle_Loop');
      pl.play(anim, 0.3, anim === 'Sprint_Loop' ? f.vel / 7.5 : anim === 'Jog_Fwd_Loop' ? f.vel / 3.2 : 1);
      pl.lookAt = this.ball.visible ? this.ball.position.clone() : null;
      pl.update(dt);
    }
  }

  updatePitch(dt) {
    const P = this.pitch; if (!P || this.flight) return;
    P.t += dt;
    const p = P.p;
    // ball sits in the pitcher's hand during the windup
    if (!P.released && (P.t > -0.6 || this.pitcher.rigged)) { this.ball.visible = true; this.pitcher.handWorld('R', this.ball.position); this.ballShadow.visible = false; }
    if (!P.released && P.t >= 0) { P.released = true; this.ball.visible = true; P.onRelease && P.onRelease(); }
    if (!P.released) return;
    const pos = this.pitchPos(p, P.t, this.ball.position);
    this.ball.rotation.x -= dt * 40;
    this.ballShadow.visible = true; this.ballShadow.position.set(pos.x, 0.06, pos.z);
    this.trail.push(pos, p.def.color, 0.1);
    // timing ring: smallest at the perfect moment to tap
    const ideal = p.flight - TIMING.swingLead;
    const show = ideal * p.ring;
    const k = (ideal - P.t) / Math.max(0.05, show);
    if (k <= 1 && k > -0.25 && !P.swung && !(k < (p.ringHide || 0))) {
      this.ring.visible = true;
      const sc = 1 + Math.max(0, k) * 3.2;
      this.ring.scale.setScalar(sc);
      this.ring.position.set(p.tx, p.ty, 0.03);
      this.ringMat.opacity = k < 0 ? 0.95 * (1 + k * 4) : Math.min(0.95, (1 - k) * 4);
    } else this.ring.visible = false;
    this.ring.lookAt(this.camera.position); this.dot.lookAt(this.camera.position);
    if (p.laser && !P.swung) {
      this.laser.visible = true;
      const a = pos.clone(), b = V(p.tx, p.ty, 0);
      this.laser.position.lerpVectors(a, b, 0.5); this.laser.scale.set(1, Math.max(0.01, a.distanceTo(b)), 1);
      this.laser.lookAt(b); this.laser.rotateX(Math.PI / 2);
      this.laser.material.color.set(Math.abs(k) < 0.12 ? '#fde047' : '#22d3ee');
    } else this.laser.visible = false;
    // missed: ball goes into the catcher's mitt
    if (P.t > p.flight * 1.2 && !P.caught) {
      P.caught = true; this.ball.visible = false; this.ballShadow.visible = false; this.trail.clear();
      this.ring.visible = false; this.laser.visible = false;
      this.onMitt && this.onMitt();
    }
  }

  updateFlight(dt) {
    const F = this.flight; if (!F) return;
    const b = this.ball;
    if (F.caught) {
      F.holdT += dt; const c = F.catcher.pl; c.handWorld('L', b.position);
      if (F.holdT > 0.7 && !F.done) { F.done = true; F.onDone && F.onDone('caught'); }
      return;
    }
    // physics, in small steps, a bit faster than real time so plays don't drag
    const steps = 4, h = dt * HIT_SPEED / steps;
    for (let s = 0; s < steps; s++) {
      F.t += h / HIT_SPEED;
      if (F.g > 0) {
        const sp = F.vel.length();
        F.vel.y -= F.g * h;
        F.vel.addScaledVector(F.vel, -DRAG * sp * h);
      }
      b.position.addScaledVector(F.vel, h);
      const r = Math.hypot(b.position.x, b.position.z);
      // the glove reaches out as the ball arrives
      if (F.catcher && !F.caught) {
        const c = F.catcher.obj.position; const d = Math.hypot(b.position.x - c.x, b.position.z - c.z);
        if (d < 6 && (F.o.kind === 'groundout' || b.position.y < 4)) F.catcher.pl.reach = b.position.clone();
        if ((F.o.kind === 'flyout' && b.position.y < 2.0 && F.vel.y < 0 && d < 2.6) || (F.o.kind === 'groundout' && d < 1.4)) {
          F.caught = true; this.particles.burst(b.position.clone(), 12, ['#ffffff'], 3, 0.4, 2, 0.5);
          this.onCatch && this.onCatch(F.o);
          return;
        }
      }
      if (!F.over && r > WALL_R && b.position.y > WALL_H) { F.over = true; this.onOverWall && this.onOverWall(F.o, b.position.clone()); }
      if (r > WALL_R + 2 && F.over) {
        const hgt = WALL_H + 1.2 + (r - WALL_R - 3) * (24.8 / 33);
        if ((b.position.y < hgt || r > WALL_R + 40) && !F.landed) {
          F.landed = true; this.particles.burst(b.position.clone(), 40, ['#fde047', '#ffffff'], 8, 0.9, 6, 1.6, true); this.excite = 1.3;
          F.vel.set(0, 0, 0); F.g = 0; b.visible = false; this.trail.clear();
          setTimeout(() => { if (this.flight === F && !F.done) { F.done = true; F.onDone && F.onDone('hr'); } }, 1100);
        }
      }
      if (!F.over && r > WALL_R - 0.3 && b.position.y < WALL_H) {
        const n = V(b.position.x, 0, b.position.z).normalize(); const vn = F.vel.dot(n);
        if (vn > 0) { F.vel.addScaledVector(n, -1.5 * vn); F.vel.multiplyScalar(0.6); }
      }
      if (b.position.y < 0.04 && F.g > 0) {
        b.position.y = 0.04;
        if (F.vel.y < -1.2) { F.vel.y = -F.vel.y * 0.4; F.vel.x *= 0.7; F.vel.z *= 0.7; F.bounces++; this.particles.burst(b.position.clone(), 8, [this.A.night ? '#a3a3a3' : '#d6b48a'], 2.5, 0.5, 3, 0.5); }
        else { F.vel.y = 0; const fr = Math.pow(0.4, h); F.vel.x *= fr; F.vel.z *= fr; }
        if (!F.landed) { F.landed = true; this.onLand && this.onLand(F.o); }
      }
    }
    b.rotation.x -= dt * 25;
    const r = Math.hypot(b.position.x, b.position.z);
    this.ballShadow.visible = b.visible && r < WALL_R; this.ballShadow.position.set(b.position.x, 0.05, b.position.z);
    const sz = clamp(1 + b.position.y * 0.02, 1, 2.2); this.ballShadow.scale.set(sz, sz, 1);
    const far = r > 8;
    if (b.visible && far) this.trail.push(b.position, F.fireTrail ? '#fb923c' : '#ffffff', F.fireTrail ? 0.45 : 0.25);
    if (F.fireTrail && b.visible && far && Math.random() < 0.7) this.particles.burst(b.position.clone(), 2, ['#f97316', '#fde047'], 1.2, 0.5, -1, 0.9, true);
    const limit = { foul: 1.6, single: 2.4, double: 2.8, triple: 3.0 }[F.o.kind];
    if (limit && F.t > limit && !F.done) { F.done = true; F.onDone && F.onDone('hit'); }
    if (F.t > 8 && !F.done) { F.done = true; F.onDone && F.onDone('timeout'); }
  }

  // smooth camera: every move eases with a spring, nothing snaps
  updateCamera(realDt, dt) {
    const cam = this.camera;
    let pos, look, stiff = 3.2;
    const portrait = this.portrait;
    const batPos = portrait ? V(0.3, 1.72, 4.2) : V(0.45, 1.6, 3.5);
    const batLook = portrait ? V(-0.05, 1.3, -12) : V(0, 1.12, -12);
    if (this.camMode === 'lobby') {
      const t = this.time * 0.12;
      const hx = this.batter ? this.batter.root.position.x : 0;
      pos = V(hx * (portrait ? 0.3 : 1) + Math.sin(t) * 0.5 + (portrait ? 0 : 1.0), 1.5, -4.4 + (portrait ? 4.2 : 3.4));
      look = V(portrait ? 0 : 1.0, portrait ? 1.3 : 1.05, -12);
      stiff = 2.2;
    } else if (this.camMode === 'bat') { pos = batPos; look = batLook; stiff = 4; }
    else if (this.camMode === 'follow' || this.camMode === 'followLow') {
      this.followT = (this.followT || 0) + realDt;
      const b = this.ball.position;
      const low = this.camMode === 'followLow';
      const k = clamp(this.followT * 0.9, 0, 1);
      const tgtPos = V(b.x * 0.25, low ? 5 : 3 + Math.min(18, b.y * 0.45 + 4), b.z * 0.25 + (low ? 10 : 9));
      pos = batPos.clone().lerp(tgtPos, ease(k));
      look = V(b.x, Math.max(0.5, b.y * 0.85), b.z);
      stiff = 4.5;
    } else if (this.camMode === 'rival') {
      const t = this.time * 0.25;
      pos = V(Math.sin(t) * 30, 22, 12 + Math.cos(t) * 6); look = V(0, 0, -40); stiff = 1.6;
    }
    if (!pos) return;
    if (this.snapCam) { this.camPos.copy(pos); this.camLook.copy(look); this.camVel.set(0, 0, 0); this.lookVel.set(0, 0, 0); this.snapCam = false; }
    else { springTo(this.camPos, this.camVel, pos, stiff, realDt); springTo(this.camLook, this.lookVel, look, stiff * 1.6, realDt); }
    if (this.camPos.y < 0.4) { this.camPos.y = 0.4; this.camVel.y = Math.max(0, this.camVel.y); }
    cam.position.copy(this.camPos);
    if (this.shake > 0) { const s = this.shake; cam.position.x += Math.sin(this.time * 90) * s * 0.5; cam.position.y += Math.cos(this.time * 77) * s * 0.5; this.shake = Math.max(0, this.shake - realDt * 1.4); }
    cam.lookAt(this.camLook);
  }

  render() { this.composer.render(); }
}

// ---------------- helpers ----------------
function disposeTree(o) { o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) { const m = Array.isArray(c.material) ? c.material : [c.material]; m.forEach(x => { if (x.map) x.map.dispose(); x.dispose(); }); } }); }
function shade(hex, amt) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, amt); return '#' + c.getHexString(); }
let _glow = null;
export function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); _glow = new THREE.CanvasTexture(c); return _glow;
}
let _cloud = null;
function cloudTex() {
  if (_cloud) return _cloud;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 18; i++) { const cx = 40 + Math.random() * 176, cy = 60 + Math.random() * 30, r = 22 + Math.random() * 26; const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }
  _cloud = new THREE.CanvasTexture(c); return _cloud;
}
function noiseTex(base, amt) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) { const v = (Math.random() - 0.5) * amt; x.fillStyle = v > 0 ? `rgba(255,255,255,${v / 255})` : `rgba(0,0,0,${-v / 255})`; x.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function windowsTex(neon) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, 64, 64);
  const cols = neon ? ['#f0abfc', '#67e8f9', '#fde047', '#f9a8d4'] : ['#a5b4fc', '#fef3c7'];
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (Math.random() < 0.6) { x.fillStyle = cols[(Math.random() * cols.length) | 0]; x.fillRect(i * 16 + 4, j * 16 + 4, 8, 9); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}

// glowing particles (sparks, dust, fireworks)
class Particles {
  constructor(scene, n) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n); this.alpha = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.grav = new Float32Array(n); this.s0 = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { tex: { value: glowTex() }, scale: { value: window.innerHeight / 2 } },
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float scale;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = size*scale/ -mv.z; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D tex; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(tex, gl_PointCoord); gl_FragColor = vec4(vC*1.6, t.a*vA); }`,
    });
    this.mat = m;
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 10; scene.add(p);
    window.addEventListener('resize', () => { m.uniforms.scale.value = window.innerHeight / 2; });
  }
  burst(at, count, colors, speed, life, grav, size, sphere = false) {
    const c = new THREE.Color();
    for (let k = 0; k < count; k++) {
      const i = this.i; this.i = (this.i + 1) % this.n;
      this.pos[i * 3] = at.x; this.pos[i * 3 + 1] = at.y; this.pos[i * 3 + 2] = at.z;
      let vx = Math.random() * 2 - 1, vy = Math.random() * 2 - 1, vz = Math.random() * 2 - 1;
      const l = Math.hypot(vx, vy, vz) || 1; const sp = speed * (sphere ? 0.75 + Math.random() * 0.25 : Math.random());
      this.vel[i * 3] = vx / l * sp; this.vel[i * 3 + 1] = vy / l * sp + (sphere ? 0 : speed * 0.4); this.vel[i * 3 + 2] = vz / l * sp;
      c.set(colors[k % colors.length]); this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      this.life[i] = this.max[i] = life * (0.6 + Math.random() * 0.6); this.grav[i] = grav; this.s0[i] = size * (0.6 + Math.random() * 0.6);
    }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const d = Math.pow(0.4, dt);
      this.vel[i * 3] *= d; this.vel[i * 3 + 2] *= d; this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * d - this.grav[i] * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      this.alpha[i] = k; this.size[i] = this.s0[i] * (0.4 + 0.6 * k);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.alpha.needsUpdate = true; this.geo.attributes.size.needsUpdate = true; this.geo.attributes.color.needsUpdate = true;
  }
}

// the streak behind the ball
class Trail {
  constructor(scene, material) {
    this.n = 18; this.pts = [];
    this.pos = new Float32Array(this.n * 3); this.col = new Float32Array(this.n * 3); this.size = new Float32Array(this.n); this.alpha = new Float32Array(this.n);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1)); g.setAttribute('alpha', new THREE.BufferAttribute(this.alpha, 1));
    this.points = new THREE.Points(g, material); this.points.frustumCulled = false; this.points.renderOrder = 9; scene.add(this.points);
  }
  push(p, color, size) {
    this.pts.unshift({ x: p.x, y: p.y, z: p.z }); if (this.pts.length > this.n) this.pts.pop();
    const c = new THREE.Color(color);
    for (let i = 0; i < this.n; i++) {
      const q = this.pts[i];
      if (!q) { this.alpha[i] = 0; continue; }
      this.pos[i * 3] = q.x; this.pos[i * 3 + 1] = q.y; this.pos[i * 3 + 2] = q.z;
      this.col[i * 3] = c.r; this.col[i * 3 + 1] = c.g; this.col[i * 3 + 2] = c.b;
      const k = 1 - i / this.n; this.alpha[i] = k * 0.55; this.size[i] = size * (0.3 + 0.7 * k);
    }
    for (const a of ['position', 'color', 'size', 'alpha']) this.geo.attributes[a].needsUpdate = true;
  }
  clear() { this.pts = []; this.alpha.fill(0); this.geo.attributes.alpha.needsUpdate = true; }
}

// snow, stars or gold sparkles drifting around
class Weather {
  constructor(kind) {
    this.kind = kind; const n = kind === 'snow' ? 1500 : 500;
    this.n = n; this.p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.p[i * 3] = (Math.random() - 0.5) * 80; this.p[i * 3 + 1] = Math.random() * 40; this.p[i * 3 + 2] = 10 - Math.random() * 120; }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    const color = kind === 'snow' ? '#ffffff' : kind === 'gold' ? '#fde047' : '#c4b5fd';
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ color, size: kind === 'snow' ? 0.22 : 0.18, map: glowTex(), transparent: true, depthWrite: false, opacity: 0.9, blending: kind === 'snow' ? THREE.NormalBlending : THREE.AdditiveBlending }));
    this.points.frustumCulled = false;
  }
  update(dt) {
    const fall = this.kind === 'snow' ? 2.2 : 0.5;
    for (let i = 0; i < this.n; i++) {
      this.p[i * 3 + 1] -= fall * dt; this.p[i * 3] += Math.sin(i + this.p[i * 3 + 1] * 0.3) * dt * 0.5;
      if (this.p[i * 3 + 1] < 0) this.p[i * 3 + 1] = 40;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}
