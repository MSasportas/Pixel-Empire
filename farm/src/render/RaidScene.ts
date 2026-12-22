import Phaser from 'phaser';
import { depthOf, gridToWorld, worldToGrid, type Point } from '../domain/iso';
import { stackR, type Panel } from '../domain/raid/rival';
import { DEFENSES, F0, F1, KINDS, MAP } from '../domain/raid/rules';
import type { LiveDefense, RaidAnimal, RaidSim } from '../domain/raid/sim';
import type { RaidController } from '../ui/raid';
import { turnedFrame, type SpriteManifest } from './manifest';

const ATLAS = 'farm';
/** Raid units per farm cell. */
const U = 20;
const MIN_ZOOM = 0.4;
const MAX_ZOOM = 2.2;
const DEPTH_GROUND = 0;
const DEPTH_MARK = 2;
const DEPTH_UPRIGHT = 10;
const DEPTH_FX = 100000;

export interface RaidSceneDeps {
  sim: RaidSim;
  raid: RaidController;
  manifest: SpriteManifest;
  dpr: number;
  reducedMotion: boolean;
}

/** Raid units to world pixels. */
function W(x: number, y: number): Point {
  return gridToWorld(x / U, y / U);
}

/** Pictures used for each defense. Strength shows in the looks (owner): bigger and fancier at higher levels. */
function defenseFrame(d: LiveDefense): string {
  switch (d.type) {
    case 'farmer': return 'avatar.farmer';
    case 'catapult': return `defense.catapult.${d.lv}`;
    case 'sprinkler': return `defense.sprinkler.${d.lv}`;
    case 'goose': return 'defense.goose';
    case 'bull': return 'animal.bull#0';
    case 'bees': return 'defense.beehive';
    default: return 'decor.hay_roll';
  }
}
const FALLBACK: Record<string, string> = { 'defense.goose': 'animal.duck', 'animal.bull#0': 'animal.cow', 'defense.beehive': 'decor.crate' };

/**
 * The raid on screen: a computer farm drawn with the farm's own art, the animals you drop and the defenses.
 * The RaidSim decides everything; this scene only draws it and turns taps into drops.
 */
export class RaidScene extends Phaser.Scene {
  private deps!: RaidSceneDeps;
  private stackImgs: Phaser.GameObjects.Image[] = [];
  private fenceImgs = new Map<Panel, Phaser.GameObjects.Image[]>();
  private fenceVersion = -1;
  private defImgs: Phaser.GameObjects.Image[] = [];
  private animalImgs = new Map<number, { img: Phaser.GameObjects.Image; stars?: Phaser.GameObjects.Text }>();
  private gfx!: Phaser.GameObjects.Graphics;
  private ranges!: Phaser.GameObjects.Graphics;
  private noDrop!: Phaser.GameObjects.Graphics;
  private splats: { x: number; y: number; t: number }[] = [];
  private peek: { d: LiveDefense; t: number } | null = null;
  private userZoom = 1;
  private down: { x: number; y: number; sx: number; sy: number; t: number; moved: boolean; lastDrop: number } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;

  constructor(key = 'raid') {
    super(key);
  }

  init(deps: RaidSceneDeps): void {
    this.deps = deps;
    this.stackImgs = [];
    this.fenceImgs = new Map();
    this.fenceVersion = -1;
    this.defImgs = [];
    this.animalImgs = new Map();
    this.splats = [];
    this.peek = null;
  }

  private frame(key: string): string {
    if (this.deps.manifest.sprites[key]) return key;
    return FALLBACK[key] && this.deps.manifest.sprites[FALLBACK[key]!] ? FALLBACK[key]! : 'decor.scarecrow';
  }

  /** Stand a picture with its footprint centred on (x, y) raid units, scaled by k. */
  private stand(img: Phaser.GameObjects.Image, key: string, x: number, y: number, k = 1, flip = false): void {
    const t = turnedFrame(this.deps.manifest, this.frame(key), flip);
    const info = this.deps.manifest.sprites[t.frame];
    if (!info) return;
    const fw = info.footprint.w * k, fh = info.footprint.h * k;
    const gx = x / U, gy = y / U;
    const at = info.pivotMode === 'center' ? gridToWorld(gx, gy) : gridToWorld(gx + fw / 2, gy + fh / 2);
    img.setFrame(t.frame).setFlipX(t.flip).setOrigin(t.flip ? 1 - info.pivot.x : info.pivot.x, info.pivot.y).setScale(k / info.scale).setPosition(at.x, at.y);
    img.setDepth(DEPTH_UPRIGHT + depthOf(gx - fw / 2, gy - fh / 2, fw, fh));
  }

  create(): void {
    const { sim } = this.deps;
    this.cameras.main.setBackgroundColor('#4a9440');
    this.drawGround();
    this.ranges = this.add.graphics().setDepth(DEPTH_MARK);
    this.noDrop = this.add.graphics().setDepth(DEPTH_MARK + 1).setAlpha(0);
    this.gfx = this.add.graphics().setDepth(DEPTH_FX - 10);
    this.drawNoDrop();
    for (let i = 0; i < sim.stacks.length; i++) this.stackImgs.push(this.add.image(0, 0, ATLAS, 'decor.haystack.l'));
    for (const d of sim.defenses) this.defImgs.push(this.add.image(0, 0, ATLAS, this.frame(defenseFrame(d))));
    this.syncFences();
    this.sync();
    this.fit();
    this.bindInput();
    this.deps.raid.tick();
    if (import.meta.env.MODE === 'e2e') {
      (window as unknown as Record<string, unknown>).__raidTest = {
        sim: () => this.deps.sim,
        /** Where raid point (x, y) is on screen, in CSS pixels. */
        toScreen: (x: number, y: number) => {
          const w = W(x, y);
          const cam = this.cameras.main;
          return { x: ((w.x - cam.worldView.x) * cam.zoom) / this.deps.dpr, y: ((w.y - cam.worldView.y) * cam.zoom) / this.deps.dpr };
        },
      };
    }
  }

  // ------------------------------------------------------------------ ground
  private drawGround(): void {
    const n = MAP / U;
    const corners = (a: number, b: number) => [gridToWorld(a, a), gridToWorld(b, a), gridToWorld(b, b), gridToWorld(a, b)];
    const outer = corners(-30, n + 30);
    const minX = outer[3]!.x, maxX = outer[1]!.x, minY = outer[0]!.y, maxY = outer[2]!.y;
    const scale = 1 / (this.deps.manifest.grass?.scale ?? 2);
    this.add.tileSprite(minX, minY, maxX - minX, maxY - minY, 'grass').setOrigin(0).setTileScale(scale).setTint(0xc4dab4).setDepth(DEPTH_GROUND - 3);
    const inner = corners(0, n);
    const shape = this.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillPoints(inner, true);
    const ix = inner[3]!.x, ax = inner[1]!.x, iy = inner[0]!.y, ay = inner[2]!.y;
    this.add.tileSprite(ix, iy, ax - ix, ay - iy, 'grass').setOrigin(0).setTileScale(scale).setDepth(DEPTH_GROUND - 2).setMask(shape.createGeometryMask());
    const g = this.add.graphics().setDepth(DEPTH_GROUND - 1);
    // the farmyard inside the fence, a little worn
    g.fillStyle(0xd9c48a, 0.16).fillPoints([W(F0, F0), W(F1, F0), W(F1, F1), W(F0, F1)], true);
    // the drop zone edge: animals go down on the grass outside this line
    g.lineStyle(2, 0xffffff, 0.45);
    const e0 = F0 - 10, e1 = F1 + 10;
    const edge = [W(e0, e0), W(e1, e0), W(e1, e1), W(e0, e1)];
    for (let i = 0; i < 4; i++) {
      const a = edge[i]!, b = edge[(i + 1) % 4]!;
      const len = Math.hypot(b.x - a.x, b.y - a.y), dash = 10;
      for (let s = 0; s < len; s += dash * 2) {
        const t0 = s / len, t1 = Math.min(1, (s + dash) / len);
        g.lineBetween(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
      }
    }
    // pen floor and mud
    const p = this.deps.sim.farm.pen;
    g.fillStyle(0x9a7550, 0.45).fillPoints([W(p.x, p.y), W(p.x + p.w, p.y), W(p.x + p.w, p.y + p.h), W(p.x, p.y + p.h)], true);
    for (const m of this.deps.sim.farm.mud) {
      g.fillStyle(0x6b4a2c, 0.75).fillPoints(this.circle(m.x, m.y, m.r), true);
      g.fillStyle(0x8a6440, 0.6).fillPoints(this.circle(m.x - 6, m.y - 4, m.r * 0.5), true);
    }
  }

  private circle(x: number, y: number, r: number, n = 28): Point[] {
    const pts: Point[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      pts.push(W(x + Math.cos(a) * r, y + Math.sin(a) * r));
    }
    return pts;
  }

  private drawNoDrop(): void {
    const e0 = F0 - 10, e1 = F1 + 10;
    this.noDrop.clear().fillStyle(0xd84a3a, 0.28).fillPoints([W(e0, e0), W(e1, e0), W(e1, e1), W(e0, e1)], true);
  }

  // ------------------------------------------------------------------ fences
  private syncFences(): void {
    const sim = this.deps.sim;
    if (sim.fenceVersion === this.fenceVersion) return;
    this.fenceVersion = sim.fenceVersion;
    if (!this.fenceImgs.size) {
      for (const pn of sim.fences) {
        const [x1, y1, x2, y2] = pn;
        const horiz = Math.abs(y2 - y1) < Math.abs(x2 - x1);
        const key = horiz ? 'decor.wood_fence.0' : 'decor.wood_fence.1';
        const len = Math.hypot(x2 - x1, y2 - y1), pieces = Math.max(1, Math.round(len / U));
        const imgs: Phaser.GameObjects.Image[] = [];
        for (let i = 0; i < pieces; i++) {
          const t = (i + 0.5) / pieces;
          const img = this.add.image(0, 0, ATLAS, this.frame(key));
          this.stand(img, key, x1 + (x2 - x1) * t, y1 + (y2 - y1) * t);
          imgs.push(img);
        }
        this.fenceImgs.set(pn, imgs);
      }
    }
    for (const pn of sim.broken) {
      const imgs = this.fenceImgs.get(pn);
      if (!imgs) continue;
      this.fenceImgs.delete(pn);
      for (const img of imgs) {
        if (this.deps.reducedMotion) { img.destroy(); continue; }
        this.tweens.add({ targets: img, alpha: 0, y: img.y + 6, angle: 25, duration: 350, onComplete: () => img.destroy() });
      }
    }
    // shoved fences lean as they wear down
    for (const [pn, imgs] of this.fenceImgs) {
      const worn = 1 - pn[4] / pn[5];
      for (const img of imgs) img.setAngle(worn > 0.05 ? worn * 14 : 0).setTint(worn > 0.5 ? 0xd8c8b0 : 0xffffff);
    }
  }

  // ------------------------------------------------------------------ every frame
  update(_time: number, delta: number): void {
    const sim = this.deps.sim;
    if (sim.phase === 'raid') sim.advance(delta / 1000);
    this.sync();
    this.deps.raid.tick();
  }

  private sync(): void {
    const sim = this.deps.sim;
    const now = this.time.now;
    const reduced = this.deps.reducedMotion;
    this.gfx.clear();
    this.syncFences();
    // haystacks shrink as they are eaten
    sim.stacks.forEach((s, i) => {
      const img = this.stackImgs[i]!;
      const share = s.hay / s.hay0;
      const key = share > 0.66 ? 'decor.haystack.l' : share > 0.33 ? 'decor.haystack.m' : 'decor.haystack.s';
      const k = Math.max(0.45, Math.min(1.15, stackR(s) / 40));
      this.stand(img, key, s.x, s.y, k);
      img.setAlpha(s.hay <= 0 ? 0.35 : 1);
    });
    // defenses
    sim.defenses.forEach((d, i) => {
      const img = this.defImgs[i]!;
      if (d.hidden || (d.type === 'bale' && d.used && !d.rolling)) { img.setVisible(false); return; }
      img.setVisible(true);
      const scale = d.type === 'farmer' || d.type === 'goose' || d.type === 'bull' ? 1 + (d.lv - 1) * 0.12 : 1;
      const face = d.type === 'farmer' || d.type === 'goose' || d.type === 'bull' ? d.face > 0 : false;
      let key = defenseFrame(d);
      if (d.type === 'bull' && d.mode === 'charge' && !reduced) key = `animal.bull#${Math.floor(now / 90) % 4}`;
      const bob = d.type === 'bale' && d.rolling ? Math.abs(Math.sin(now / 60)) * 3 : 0;
      this.stand(img, key, d.x, d.y, scale, face);
      img.y -= bob;
      img.setTint(d.fire > 0 && d.type !== 'farmer' ? 0xffe0c0 : 0xffffff);
      if (d.type === 'farmer' && d.lv >= 2) img.setTint(d.lv === 3 ? 0xffe6a8 : 0xf2f0ff);
    });
    // animals
    const seen = new Set<number>();
    for (const a of sim.animals) {
      seen.add(a.id);
      let v = this.animalImgs.get(a.id);
      if (!v) {
        v = { img: this.add.image(0, 0, ATLAS, this.frame(`animal.${a.kind}`)) };
        this.animalImgs.set(a.id, v);
        if (!reduced) { v.img.setAlpha(0); this.tweens.add({ targets: v.img, alpha: 1, duration: 200 }); }
      }
      this.drawAnimal(a, v, now, reduced);
    }
    for (const [id, v] of this.animalImgs) if (!seen.has(id)) { v.img.destroy(); v.stars?.destroy(); this.animalImgs.delete(id); }
    // shots, jets, bees, splats, range rings
    this.drawShots(now);
    this.drawRanges();
    for (const f of sim.drainFx()) this.showFx(f.kind, f.x, f.y, f.text);
  }

  private drawAnimal(a: RaidAnimal, v: { img: Phaser.GameObjects.Image; stars?: Phaser.GameObjects.Text }, now: number, reduced: boolean): void {
    const base = `animal.${a.kind}`;
    const info = this.deps.manifest.sprites[base];
    const anim = info?.anim;
    const moving = a.st === 'walk' || a.st === 'eat' || a.st === 'bash';
    let key = base;
    if (anim && moving && !reduced) key = anim.frames[anim.seq[Math.floor((now + a.id * 137) / (1000 / (anim.fps * 2))) % anim.seq.length] ?? 0] ?? base;
    // face the way it is going: screen-right uses the turned picture
    const sx = Math.cos(a.dir) - Math.sin(a.dir);
    this.stand(v.img, key, a.x, a.y, 1, sx > 0);
    const gone = a.st === 'gone';
    if (gone) {
      if (v.img.alpha > 0.99 && !reduced) this.tweens.add({ targets: v.img, alpha: 0, duration: 500 });
      else if (reduced) v.img.setAlpha(0);
    }
    v.img.setTint(a.hit > 0 ? 0xff8a7a : a.st === 'asleep' ? 0xb8c0d8 : a.st === 'caught' ? 0xd0d0d0 : 0xffffff);
    if (a.st === 'ko' && !reduced) v.img.setAngle(Math.sin(now / 50) * 20);
    else v.img.setAngle(a.st === 'asleep' ? 80 : 0);
    // a little health bar once hurt
    const hp = a.hp / (KINDS[a.kind]?.hp ?? 100);
    if (hp < 1 && (a.st === 'walk' || a.st === 'eat' || a.st === 'bash' || a.st === 'idle')) {
      const p = W(a.x, a.y);
      this.gfx.fillStyle(0x3a2a14, 0.8).fillRect(p.x - 11, p.y - 34, 22, 5);
      this.gfx.fillStyle(hp > 0.5 ? 0x7ed957 : hp > 0.25 ? 0xf2c14a : 0xe5533d, 1).fillRect(p.x - 10, p.y - 33, 20 * Math.max(0, hp), 3);
    }
    if (a.st === 'ko' && !v.stars) {
      const p = W(a.x, a.y);
      v.stars = this.add.text(p.x, p.y - 30, '★ ★', { fontFamily: 'Fredoka, Nunito, sans-serif', fontSize: '20px', color: '#ffd24a', stroke: '#3a2a14', strokeThickness: 4 }).setOrigin(0.5).setScale(0.5).setDepth(DEPTH_FX);
      this.time.delayedCall(900, () => v.stars?.destroy());
    }
  }

  private drawShots(now: number): void {
    const g = this.gfx;
    const sim = this.deps.sim;
    // tomato splats fade on the ground
    this.splats = this.splats.filter((s) => now - s.t < 3000);
    for (const s of this.splats) {
      const a = 1 - (now - s.t) / 3000;
      g.fillStyle(0xd93a2e, 0.55 * a).fillPoints(this.circle(s.x, s.y, 22, 14), true);
    }
    for (const s of sim.shots) {
      if (s.k === 'net') {
        const p = W(s.x, s.y);
        g.lineStyle(1.5, 0xffffff, 0.95).strokeCircle(p.x, p.y - 12, 6);
        g.lineBetween(p.x - 5, p.y - 12, p.x + 5, p.y - 12).lineBetween(p.x, p.y - 17, p.x, p.y - 7);
      } else {
        const t = s.t / s.T;
        const x = s.x0 + (s.tx - s.x0) * t, y = s.y0 + (s.ty - s.y0) * t;
        const p = W(x, y);
        const h = Math.sin(Math.PI * t) * 70 + 14;
        g.fillStyle(0x000000, 0.18).fillEllipse(p.x, p.y, 10, 5);
        g.fillStyle(0xd93a2e, 1).fillCircle(p.x, p.y - h, 5);
        g.fillStyle(0x4f8a3a, 1).fillCircle(p.x + 1, p.y - h - 4, 1.6);
      }
    }
    for (const d of sim.defenses) {
      const D = DEFENSES[d.type]!;
      if (d.type === 'sprinkler' && d.act > 0) {
        const R = D.range[d.lv]!;
        const a = W(d.x, d.y), b = W(d.x + Math.cos(d.ang) * R, d.y + Math.sin(d.ang) * R);
        g.lineStyle(7, 0x7fc4e8, 0.45).lineBetween(a.x, a.y - 14, b.x, b.y - 4);
        g.lineStyle(3, 0xe6f6ff, 0.8).lineBetween(a.x, a.y - 14, b.x, b.y - 4);
      }
      if (d.type === 'bees' && d.used && d.act > 0) {
        const R = D.range[d.lv]!;
        for (let i = 0; i < 14; i++) {
          const ang = now / 300 + i * 2.1, rr = R * (0.3 + ((i * 37) % 10) / 14);
          const p = W(d.x + Math.cos(ang * (1 + (i % 3) * 0.3)) * rr, d.y + Math.sin(ang) * rr);
          g.fillStyle(0x2a2016, 1).fillCircle(p.x, p.y - 10 - (i % 4) * 3, 2.2);
          g.fillStyle(0xf2c230, 1).fillCircle(p.x + 1, p.y - 10 - (i % 4) * 3, 1.6);
        }
      }
    }
  }

  private drawRanges(): void {
    const g = this.ranges;
    g.clear();
    const sim = this.deps.sim;
    const showAll = sim.phase === 'scout';
    if (this.peek && this.time.now > this.peek.t) this.peek = null;
    for (const d of sim.defenses) {
      if (d.hidden) continue;
      if (!showAll && this.peek?.d !== d) continue;
      const D = DEFENSES[d.type]!;
      const R = D.range[d.lv]!;
      g.fillStyle(0xffffff, 0.08).fillPoints(this.circle(d.hx, d.hy, R), true);
      g.lineStyle(1.5, 0xffffff, 0.5).strokePoints(this.circle(d.hx, d.hy, R), true);
      if (D.min) g.lineStyle(1, 0xffd0c0, 0.45).strokePoints(this.circle(d.hx, d.hy, D.min), true);
    }
  }

  private showFx(kind: string, x: number, y: number, text: string): void {
    if (kind === 'splat') { this.splats.push({ x, y, t: this.time.now }); return; }
    const p = W(x, y);
    const big = kind === 'needle';
    const color = kind === 'needle' ? '#ffffff' : kind === 'warm' ? '#ffb03a' : kind === 'cold' ? '#9fd8ff' : kind === 'crash' ? '#ffd24a' : '#ffffff';
    const label = this.add.text(p.x, p.y - 20, big ? `🪡 ${text}` : text, {
      fontFamily: 'Fredoka, Nunito, system-ui, sans-serif', fontSize: big ? '30px' : '22px', fontStyle: 'bold', color,
      stroke: big ? '#b8860b' : '#3a2a14', strokeThickness: big ? 6 : 5,
    }).setOrigin(0.5).setScale(0.5).setDepth(DEPTH_FX);
    const rm = this.deps.reducedMotion;
    this.tweens.add({ targets: label, y: label.y - (rm ? 0 : big ? 34 : 20), alpha: { from: 1, to: 0 }, duration: big ? 1600 : 900, delay: big ? 500 : 150, ease: 'Cubic.out', onComplete: () => label.destroy() });
    if (big && !rm) this.cameras.main.shake(180, 0.004);
  }

  // ------------------------------------------------------------------ camera
  private applyZoom(): void {
    this.cameras.main.setZoom(this.userZoom * this.deps.dpr);
  }

  fit(): void {
    const left = gridToWorld(0, MAP / U).x, right = gridToWorld(MAP / U, 0).x, top = gridToWorld(0, 0).y, bottom = gridToWorld(MAP / U, MAP / U).y;
    const vw = this.scale.width / this.deps.dpr, vh = this.scale.height / this.deps.dpr;
    // room for the raid bar (top) and the animal tray (bottom)
    this.userZoom = Phaser.Math.Clamp(Math.min(vw / (right - left), (vh - 190) / (bottom - top)) * 1.02, MIN_ZOOM, MAX_ZOOM);
    this.applyZoom();
    this.cameras.main.centerOn((left + right) / 2, (top + bottom) / 2 + 10 / this.userZoom);
  }

  zoomBy(f: number): void {
    this.zoomAt(this.userZoom * f, this.scale.width / 2, this.scale.height / 2);
  }

  private zoomAt(z: number, sx: number, sy: number): void {
    const cam = this.cameras.main;
    const before = cam.getWorldPoint(sx, sy);
    this.userZoom = Phaser.Math.Clamp(z, MIN_ZOOM, MAX_ZOOM);
    this.applyZoom();
    cam.preRender();
    const after = cam.getWorldPoint(sx, sy);
    cam.scrollX += before.x - after.x;
    cam.scrollY += before.y - after.y;
  }

  // ------------------------------------------------------------------ input
  private toRaid(p: Phaser.Input.Pointer): Point {
    const wp = this.cameras.main.getWorldPoint(p.x, p.y);
    const g = worldToGrid(wp.x, wp.y);
    return { x: g.x * U, y: g.y * U };
  }

  private tryDrop(p: Phaser.Input.Pointer): void {
    const r = this.toRaid(p);
    if (this.deps.raid.drop(r.x, r.y)) return;
    // a tap inside the fence: show a defense's range, or the no-drop zone
    const sim = this.deps.sim;
    if (sim.phase === 'over') return;
    const near = sim.defenses.filter((d) => !d.hidden).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0];
    if (near && Math.hypot(near.x - r.x, near.y - r.y) < 30) { this.peek = { d: near, t: this.time.now + 2500 }; return; }
    if (r.x > F0 - 10 && r.x < F1 + 10 && r.y > F0 - 10 && r.y < F1 + 10) {
      this.tweens.killTweensOf(this.noDrop);
      this.noDrop.setAlpha(1);
      this.tweens.add({ targets: this.noDrop, alpha: 0, duration: 900, delay: 300 });
    }
  }

  private bindInput(): void {
    const cam = this.cameras.main;
    this.input.addPointer(1);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) {
        this.down = null;
        const a = this.input.pointer1, b = this.input.pointer2;
        this.pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom: this.userZoom };
        return;
      }
      this.down = { x: p.x, y: p.y, sx: cam.scrollX, sy: cam.scrollY, t: this.time.now, moved: false, lastDrop: 0 };
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.pinch && this.input.pointer1.isDown && this.input.pointer2.isDown) {
        const a = this.input.pointer1, b = this.input.pointer2;
        this.zoomAt(this.pinch.zoom * (Math.hypot(a.x - b.x, a.y - b.y) / this.pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
        return;
      }
      const d = this.down;
      if (!d || !p.isDown) return;
      if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) > 10 * this.deps.dpr && !d.lastDrop) d.moved = true;
      if (d.moved) {
        cam.scrollX = d.sx - (p.x - d.x) / cam.zoom;
        cam.scrollY = d.sy - (p.y - d.y) / cam.zoom;
      }
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const d = this.down;
      this.down = null;
      if (this.pinch) { if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) this.pinch = null; return; }
      if (d && !d.moved && !d.lastDrop) this.tryDrop(p);
    });
    // hold a finger on the grass to keep dropping the picked animal (like Clash of Clans)
    this.time.addEvent({
      delay: 120, loop: true, callback: () => {
        const d = this.down, p = this.input.activePointer;
        if (!d || d.moved || !p.isDown || this.time.now - d.t < 380) return;
        const r = this.toRaid(p);
        if (this.deps.raid.drop(r.x + (Math.random() - 0.5) * 10, r.y + (Math.random() - 0.5) * 10)) d.lastDrop = this.time.now;
      },
    });
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.zoomAt(this.userZoom * (dy > 0 ? 0.9 : 1.1), p.x, p.y));
  }
}
