import Phaser from 'phaser';
import type { GameEvent } from '../application/commands';
import type { GameStore } from '../application/store';
import { footprintOf } from '../application/world';
import { cropStage, plotPhase, witherWarning } from '../domain/crops';
import type { Rect } from '../domain/footprint';
import { depthOf, gridToWorld, worldToCell } from '../domain/iso';
import { producerIsReady } from '../domain/producers';
import { pendingCoins } from '../domain/kitchen';
import type { Entity, FarmState } from '../domain/state';
import type { GameController, WorkKind } from '../ui/controller';
import { turnedFrame, type SpriteManifest } from './manifest';

const STAGE_NAMES = ['seeded', 'early', 'mid', 'late', 'ripe', 'withered'] as const;
const ATLAS = 'farm';
const MIN_ZOOM = 0.35;
const MAX_ZOOM = 2;
/** Depth bands so layers never interleave: ground < upright (sorted) < fx. */
const DEPTH_GROUND = 0;
const DEPTH_GHOST = 5;
const DEPTH_UPRIGHT = 10;
const DEPTH_FX = 100000;

interface EntityView {
  ground?: Phaser.GameObjects.Image;
  upright?: Phaser.GameObjects.Image;
  badge?: Phaser.GameObjects.Image;
  look: string;
  /** Idle animation of the upright picture (animals), if its art has one. */
  anim?: { base: string; flip: boolean; fp: Rect; phase: number; shown: string };
}

export interface SceneDeps {
  store: GameStore;
  controller: GameController;
  manifest: SpriteManifest;
  dpr: number;
}

/** How long a finger rests before a drag farms instead of moving the camera. */
const HOLD_MS = 260;

export class FarmScene extends Phaser.Scene {
  private deps!: SceneDeps;
  private views = new Map<string, EntityView>();
  private avatar?: Phaser.GameObjects.Image;
  /** Where the farmer is drawn (grid units). Visual only; never saved. */
  private avatarPos = { x: 0, y: 0 };
  private arrow?: Phaser.GameObjects.Image;
  private queuedGfx!: Phaser.GameObjects.Graphics;
  private ghost!: Phaser.GameObjects.Graphics;
  private ghostImg?: Phaser.GameObjects.Image;
  private fadedId: string | null = null;
  private userZoom = 1;
  private dragStart: { x: number; y: number; scrollX: number; scrollY: number } | null = null;
  private dragged = false;
  private pinch: { dist: number; zoom: number } | null = null;
  /** Press-and-hold timer that turns a held finger into a farming swipe. */
  private holdTimer: Phaser.Time.TimerEvent | null = null;
  /** The farming swipe in progress: last screen point and cell it touched, and whether it did anything. */
  private painting: { x: number; y: number; cell: string; did: boolean } | null = null;
  private unsubs: (() => void)[] = [];

  constructor() {
    super('farm');
  }

  init(deps: SceneDeps): void {
    this.deps = deps;
  }

  preload(): void {
    const { atlas, grass } = this.deps.manifest;
    if (atlas) this.load.multiatlas(ATLAS, atlas.json, atlas.path);
    else this.load.atlas(ATLAS, 'assets/atlas/farm.png', 'assets/atlas/farm.json');
    this.load.image('grass', grass?.url ?? 'assets/terrain/grass.png');
  }

  /** Ground texture scale: textures are drawn at `grass.scale` pixels per world pixel. */
  private get grassTile(): number {
    return 1 / (this.deps.manifest.grass?.scale ?? 2);
  }

  create(): void {
    const { store, controller } = this.deps;
    this.cameras.main.setBackgroundColor('#4a9440');
    this.drawGround(store.state);
    this.ghost = this.add.graphics().setDepth(DEPTH_GHOST);
    this.queuedGfx = this.add.graphics().setDepth(DEPTH_GHOST + 1);
    this.avatarPos = { x: store.state.avatar.x + 0.5, y: store.state.avatar.y + 0.5 };
    controller.actor = { walkTo: (r) => this.walkTo(r), work: (k, r) => this.work(k, r) };
    this.syncEntities(store.state);
    this.fit();

    controller.camera = {
      zoomBy: (f) => this.zoomAt(this.userZoom * f, this.scale.width / 2, this.scale.height / 2),
      fit: () => this.fit(),
      pan: (dx, dy) => {
        const cam = this.cameras.main;
        cam.scrollX += dx / cam.zoom;
        cam.scrollY += dy / cam.zoom;
        this.clampCamera();
      },
    };

    this.unsubs.push(store.subscribe((snap) => {
      // Buying land makes the farm bigger: redraw the ground and let the camera reach the new edges.
      if (`${snap.state.width}x${snap.state.height}` !== this.groundSize) { this.drawGround(snap.state); this.clampCamera(); }
      this.syncEntities(snap.state);
    }));
    this.unsubs.push(store.onEvents((events) => this.playEvents(events)));
    this.unsubs.push(controller.subscribe(() => this.refreshGhost()));
    this.events.once('shutdown', () => this.unsubs.forEach((u) => u()));

    // Idle animations (grazing cows, pecking hens): purely visual, frame chosen from the clock.
    this.time.addEvent({ delay: 100, loop: true, callback: () => this.animate() });
    // Growth stages are derived from timestamps; re-check them once a second.
    this.time.addEvent({ delay: 1000, loop: true, callback: () => this.syncEntities(store.state) });
    this.bindInput();
    if (import.meta.env.MODE === 'e2e') {
      // Test-only hook: where a grid point is on screen, in CSS pixels.
      (window as unknown as Record<string, unknown>).__farmTest = {
        // Test-only: change the farm directly (e.g. give coins) through the normal save path.
        patch: (p: Partial<FarmState>) => store.replaceFarm({ ...store.state, ...p }),
        state: () => store.state,
        // Test-only: resolves once the farmer has done every queued job.
        idle: () => controller.idle(),
        toScreen: (gx: number, gy: number) => {
          const w = gridToWorld(gx, gy);
          const cam = this.cameras.main;
          return { x: (w.x - cam.worldView.x) * cam.zoom / this.deps.dpr, y: (w.y - cam.worldView.y) * cam.zoom / this.deps.dpr };
        },
      };
    }
  }

  // ------------------------------------------------------------------ ground
  private groundParts: Phaser.GameObjects.GameObject[] = [];
  private groundSize = '';
  private drawGround(s: FarmState): void {
    this.groundSize = `${s.width}x${s.height}`;
    this.groundParts.forEach((g) => g.destroy());
    const corners = (m: number) => [
      gridToWorld(-m, -m), gridToWorld(s.width + m, -m), gridToWorld(s.width + m, s.height + m), gridToWorld(-m, s.height + m),
    ];
    const outer = corners(40);
    const minX = outer[3]!.x, maxX = outer[1]!.x, minY = outer[0]!.y, maxY = outer[2]!.y;
    // surrounding meadow (darker, same texture)
    const meadow = this.add.tileSprite(minX, minY, maxX - minX, maxY - minY, 'grass').setOrigin(0).setTileScale(this.grassTile).setTint(this.deps.manifest.artSet === 'lowpoly' ? 0xc4dab4 : 0xb9d6a8).setDepth(DEPTH_GROUND - 3);
    // farm land: masked texture inside the farm diamond, with a 1-cell decorative margin
    const inner = corners(1);
    const shape = this.make.graphics({}, false);
    shape.fillStyle(0xffffff).fillPoints(inner, true);
    const ix = inner[3]!.x, ax = inner[1]!.x, iy = inner[0]!.y, ay = inner[2]!.y;
    const land = this.add.tileSprite(ix, iy, ax - ix, ay - iy, 'grass').setOrigin(0).setTileScale(this.grassTile).setDepth(DEPTH_GROUND - 2);
    land.setMask(shape.createGeometryMask());
    const edge = this.add.graphics().setDepth(DEPTH_GROUND - 1);
    edge.lineStyle(3, 0x3f7f35, 0.55).strokePoints(inner, true);
    edge.lineStyle(1.5, 0x8fd06a, 0.35).strokePoints(corners(0.6), true);
    this.groundParts = [meadow, shape, land, edge];
  }

  // ------------------------------------------------------------------ entities
  private frameFor(e: Entity, now: number): { ground?: string; upright?: string; ready?: boolean; flip?: boolean; warn?: boolean; badge?: string } {
    const { catalog } = this.deps.store;
    if (e.type === 'plot') {
      const ph = plotPhase(e, now);
      const ground = ph === 'withered' ? 'plot.withered' : ph === 'fallow' ? 'plot.fallow' : 'plot.plowed';
      if (!e.crop) return { ground };
      const def = catalog.crops[e.crop.cropId];
      const stage = cropStage(e.crop, now, catalog.balance.stageThresholds);
      const art = def ? def.art : `crop.${e.crop.cropId}`;
      return { ground, upright: `${art}.${STAGE_NAMES[stage]}`, warn: ph === 'ripe' && witherWarning(e.crop, now) };
    }
    if (e.type === 'producer') {
      const def = catalog.producers[e.defId];
      const ready = !!def && producerIsReady(e, def, now);
      if (def?.kind === 'tree') return { upright: `${def.art}.${ready ? 'ready' : 'growing'}`, ready };
      return { upright: def?.art ?? 'animal.cow', ready, flip: e.facing === 1 };
    }
    const def = catalog.objects[e.defId];
    const art = this.deps.controller.artFor(e, e.rot) ?? { frame: 'decor.hay_bale', flip: false };
    if (def?.layer === 'ground') return { ground: art.frame, flip: art.flip };
    // Unfinished buildings show their building site (spec 9.4).
    if (e.build && def && this.deps.manifest.sprites[`${def.art}.foundation`]) return { upright: `${def.art}.foundation`, flip: art.flip };
    // Restaurant: a gold coin bubble once it has coins to collect.
    if (def?.restaurantTier !== undefined) {
      const biz = this.deps.store.state.farmBiz;
      const coins = biz ? pendingCoins(biz, catalog.balance.farmBiz, now) : 0;
      return { upright: art.frame, flip: art.flip, ready: coins >= catalog.balance.farmBiz.bubbleCoins, badge: 'fx.coinbubble' };
    }
    // County Board: a gold coin bubble when a filled order waits to be claimed.
    if (def?.contractBoard) {
      const slots = this.deps.store.state.contracts?.slots;
      const ready = !!slots && Object.values(slots).some((o) => !!o && o.items.every((it) => it.have >= it.need));
      return { upright: art.frame, flip: art.flip, ready, badge: 'fx.coinbubble' };
    }
    // Housing with something ready, or a finished crafting job, gets the ready badge.
    const ready = !e.build && (
      (!!def?.housing && (e.occupants ?? []).some((o) => { const d = catalog.producers[o.defId]; return !!d && producerIsReady(o, d, now); }))
      || (!!e.craft && now >= e.craft.readyAt));
    return { upright: art.frame, flip: art.flip, ready };
  }

  /** Put a picture on its footprint. Mirrored pictures keep the same front corner. */
  private placeAt(img: Phaser.GameObjects.Image, frameIn: string, fp: Rect, flipIn = false): void {
    const { frame, flip } = turnedFrame(this.deps.manifest, frameIn, flipIn);
    const info = this.deps.manifest.sprites[frame];
    if (!info) return;
    const at = info.pivotMode === 'center' ? gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2) : gridToWorld(fp.x + fp.w, fp.y + fp.h);
    img.setFrame(frame).setFlipX(flip).setOrigin(flip ? 1 - info.pivot.x : info.pivot.x, info.pivot.y).setScale(1 / info.scale).setPosition(at.x, at.y);
  }

  private place(img: Phaser.GameObjects.Image, frame: string, e: Entity, flip = false): void {
    this.placeAt(img, frame, footprintOf(e, this.deps.store.catalog), flip);
  }

  private syncEntities(s: FarmState): void {
    const now = this.deps.store.clock.now();
    const seen = new Set<string>();
    for (const e of s.entities) {
      seen.add(e.id);
      const f = this.frameFor(e, now);
      const look = `${f.ground}|${f.upright}|${f.ready}|${f.flip}|${f.warn}`;
      let v = this.views.get(e.id);
      if (v && v.look === look) continue;
      if (!v) {
        v = { look: '' };
        this.views.set(e.id, v);
      }
      v.look = look;
      const fp = footprintOf(e, this.deps.store.catalog);
      const depth = DEPTH_UPRIGHT + depthOf(fp.x, fp.y, fp.w, fp.h) + Number(e.id.slice(1)) * 1e-7;
      if (f.ground) {
        if (!v.ground) {
          v.ground = this.add.image(0, 0, ATLAS, f.ground);
          if (e.type === 'object') v.ground.setData('entityId', e.id);
        }
        this.place(v.ground, f.ground, e, !!f.flip && !f.upright);
        v.ground.setDepth(DEPTH_GROUND + depthOf(fp.x, fp.y, fp.w, fp.h) * 1e-4);
      } else if (v.ground) {
        v.ground.destroy();
        v.ground = undefined;
      }
      if (f.upright) {
        if (!v.upright) {
          v.upright = this.add.image(0, 0, ATLAS, f.upright);
          if (e.type !== 'plot') v.upright.setInteractive({ pixelPerfect: true, alphaTolerance: 40, useHandCursor: false });
          v.upright.setData('entityId', e.id);
        }
        this.place(v.upright, f.upright, e, !!f.flip);
        v.upright.setDepth(depth);
        const turned = turnedFrame(this.deps.manifest, f.upright, !!f.flip);
        v.anim = this.deps.manifest.sprites[turned.frame]?.anim
          ? { base: f.upright, flip: !!f.flip, fp, phase: (Number(e.id.slice(1)) * 7919) % 9973, shown: turned.frame }
          : undefined;
      } else if (v.upright) {
        v.upright.destroy();
        v.upright = undefined;
      }
      if ((f.ready || f.warn) && v.upright) {
        const top = f.warn ? { x: gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2).x, y: gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2).y - 16 } : v.upright.getTopCenter();
        const badgeFrame = f.warn ? 'fx.warn' : (f.badge ?? 'fx.ready');
        if (v.badge && v.badge.frame.name !== badgeFrame) {
          (v.badge.getData('tween') as Phaser.Tweens.Tween | undefined)?.remove();
          v.badge.destroy();
          v.badge = undefined;
        }
        v.badge ??= this.add.image(0, 0, ATLAS, badgeFrame).setScale(f.warn ? 0.45 : f.badge ? 0.5 : 0.36).setAlpha(0.95).setDepth(DEPTH_FX - 1);
        v.badge.setPosition(top.x ?? 0, (top.y ?? 0) + 2);
        if (!this.deps.store.state.settings.reducedMotion && !v.badge.getData('tween')) {
          v.badge.setData('tween', this.tweens.add({ targets: v.badge, y: (top.y ?? 0) - 2, yoyo: true, repeat: -1, duration: 700, ease: 'Sine.inOut' }));
        }
      } else if (v.badge) {
        (v.badge.getData('tween') as Phaser.Tweens.Tween | undefined)?.remove();
        v.badge.destroy();
        v.badge = undefined;
      }
    }
    for (const [id, v] of this.views) {
      if (seen.has(id)) continue;
      v.ground?.destroy();
      v.upright?.destroy();
      v.badge?.destroy();
      this.views.delete(id);
    }
    if (!this.avatar) {
      const info = this.deps.manifest.sprites['avatar.farmer']!;
      this.avatar = this.add.image(0, 0, ATLAS, 'avatar.farmer').setOrigin(info.pivot.x, info.pivot.y).setScale(1 / info.scale);
      this.placeAvatar();
    }
    this.syncTutorialArrow();
  }

  private animate(): void {
    const reduced = this.deps.store.state.settings.reducedMotion;
    const t = this.time.now;
    for (const v of this.views.values()) {
      if (!v.anim || !v.upright) continue;
      const turned = turnedFrame(this.deps.manifest, v.anim.base, v.anim.flip);
      const a = this.deps.manifest.sprites[turned.frame]?.anim;
      if (!a) continue;
      const step = reduced ? 0 : Math.floor((t + v.anim.phase * 97) / (1000 / a.fps)) % a.seq.length;
      const frame = a.frames[a.seq[step] ?? 0] ?? turned.frame;
      if (frame === v.anim.shown) continue;
      v.anim.shown = frame;
      const info = this.deps.manifest.sprites[frame];
      if (!info) continue;
      const fp = v.anim.fp;
      const at = info.pivotMode === 'center' ? gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2) : gridToWorld(fp.x + fp.w, fp.y + fp.h);
      v.upright.setFrame(frame).setOrigin(info.pivot.x, info.pivot.y).setPosition(at.x, at.y);
    }
  }

  // ------------------------------------------------------------------ farmer
  /** The farmer's feet are at avatarPos; the sprite pivot is the front corner of a 1x1 cell. */
  private placeAvatar(): void {
    const { x, y } = this.avatarPos;
    const p = gridToWorld(x + 0.5, y + 0.5);
    this.avatar?.setPosition(p.x, p.y).setDepth(DEPTH_UPRIGHT + depthOf(x - 0.5, y - 0.5, 1, 1) + 0.01);
  }

  private walkTo(r: Rect): Promise<void> {
    const target = { x: r.x + r.w / 2, y: r.y + r.h + 0.4 };
    const dist = Math.hypot(target.x - this.avatarPos.x, target.y - this.avatarPos.y);
    const reduced = this.deps.store.state.settings.reducedMotion;
    if (!this.avatar || dist < 0.3) return Promise.resolve();
    const from = gridToWorld(this.avatarPos.x, this.avatarPos.y), to = gridToWorld(target.x, target.y);
    this.avatar.setFlipX(to.x > from.x);
    if (reduced) {
      this.avatarPos = target;
      this.placeAvatar();
      return Promise.resolve();
    }
    const duration = Math.min(520, 90 + dist * 28);
    const start = { ...this.avatarPos };
    return new Promise((resolve) => {
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration,
        ease: 'Sine.inOut',
        onUpdate: (tw) => {
          const t = tw.getValue() ?? 0;
          this.avatarPos = { x: start.x + (target.x - start.x) * t, y: start.y + (target.y - start.y) * t };
          this.placeAvatar();
          this.avatar!.y -= Math.abs(Math.sin(t * Math.PI * Math.max(2, Math.round(dist / 3)))) * 2.5;
        },
        onComplete: () => resolve(),
      });
    });
  }

  private work(kind: WorkKind, r: Rect): Promise<void> {
    if (!this.avatar || this.deps.store.state.settings.reducedMotion) return Promise.resolve();
    const c = gridToWorld(r.x + r.w / 2, r.y + r.h / 2);
    if (kind === 'plow' || kind === 'plant') {
      for (let i = 0; i < 5; i++) {
        const d = this.add.image(c.x + (i - 2) * 9, c.y + ((i * 7) % 5) - 2, ATLAS, 'fx.dust').setScale(0.4).setDepth(DEPTH_FX - 2);
        this.tweens.add({ targets: d, y: d.y - 8, alpha: 0, scale: 0.7, duration: 420, delay: i * 40, onComplete: () => d.destroy() });
      }
    }
    const base = this.avatar.scaleY;
    return new Promise((resolve) => {
      this.tweens.add({
        targets: this.avatar,
        scaleY: base * 0.86,
        scaleX: this.avatar!.scaleX * 1.08,
        duration: 90,
        yoyo: true,
        repeat: kind === 'plow' ? 2 : 1,
        onComplete: () => {
          this.avatar!.setScale(base);
          resolve();
        },
      });
    });
  }

  private syncTutorialArrow(): void {
    const id = this.deps.controller.tutorialTarget();
    const e = id ? this.deps.store.state.entities.find((x) => x.id === id) : undefined;
    if (!e) {
      this.arrow?.setVisible(false);
      return;
    }
    const fp = footprintOf(e, this.deps.store.catalog);
    const p = gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2);
    if (!this.arrow) {
      this.arrow = this.add.image(p.x, p.y - 14, ATLAS, 'fx.arrow').setOrigin(0.5, 1).setScale(0.6).setDepth(DEPTH_FX + 1);
      this.tweens.add({ targets: this.arrow, scaleY: 0.52, yoyo: true, repeat: -1, duration: 420, ease: 'Sine.inOut' });
    }
    this.arrow.setVisible(true).setPosition(p.x, p.y - 14);
  }

  // ------------------------------------------------------------------ fx
  private playEvents(events: GameEvent[]): void {
    let offset = 0;
    for (const ev of events) {
      if (ev.type === 'vehicle') { this.driveVehicle(ev); continue; }
      if (ev.type === 'removed' || ev.type === 'placed') {
        const at = ev.type === 'removed' ? ev.at : (() => {
          const e = this.deps.store.state.entities.find((x) => x.id === ev.entityId);
          if (!e) return null;
          const fp = footprintOf(e, this.deps.store.catalog);
          return { x: fp.x + fp.w / 2, y: fp.y + fp.h / 2 };
        })();
        if (!at) continue;
        const p = gridToWorld(at.x, at.y);
        this.puff(p.x, p.y);
        if (ev.type === 'removed' && ev.coins > 0) this.floatLabel(p.x, p.y - 18, 'fx.coin', `+${ev.coins}`, '#ffe27a');
        continue;
      }
      if (ev.type === 'stocked') {
        // A crate of the crop floats up with where it went.
        const plot = this.deps.store.state.entities.find((x) => x.id === ev.entityId);
        if (!plot) continue;
        const fp = footprintOf(plot, this.deps.store.catalog);
        const p = gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2);
        this.floatLabel(p.x, p.y - 18 - offset, `icon.bushel.${ev.cropId}`, 'Restaurant', '#ffe27a', 0.22);
        offset += 12;
        continue;
      }
      if (ev.type !== 'coins' && ev.type !== 'xp') continue;
      const e = this.deps.store.state.entities.find((x) => x.id === ev.at.entityId);
      if (!e) continue;
      const fp = footprintOf(e, this.deps.store.catalog);
      const p = gridToWorld(fp.x + fp.w / 2, fp.y + fp.h / 2);
      const icon = ev.type === 'coins' ? 'fx.coin' : 'fx.xp';
      const sign = ev.amount > 0 ? '+' : '';
      const color = ev.type === 'coins' ? (ev.amount > 0 ? '#ffe27a' : '#ffffff') : '#bff0ff';
      const c = this.add.container(p.x, p.y - 18 - offset).setDepth(DEPTH_FX);
      c.add(this.add.image(-8, 0, ATLAS, icon).setScale(0.5));
      c.add(this.add.text(0, 0, `${sign}${ev.amount}`, { fontFamily: 'Fredoka, Nunito, system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color, stroke: '#3a2a14', strokeThickness: 5 }).setOrigin(0, 0.5).setScale(0.5));
      offset += 12;
      const rm = this.deps.store.state.settings.reducedMotion;
      this.tweens.add({ targets: c, y: c.y - (rm ? 0 : 22), alpha: { from: 1, to: 0 }, duration: 900, delay: 150, ease: 'Cubic.out', onComplete: () => c.destroy() });
    }
  }

  /** A vehicle drives over the plots it just worked, leaving dust behind. */
  private driveVehicle(ev: Extract<GameEvent, { type: 'vehicle' }>): void {
    const s = this.deps.store.state;
    const cat = this.deps.store.catalog;
    const def = Object.values(cat.objects).find((o) => o.vehicleAction === ev.action);
    const stops = ev.done
      .map((id) => s.entities.find((e) => e.id === id))
      .filter((e): e is Entity => !!e)
      .map((e) => { const r = footprintOf(e, cat); return gridToWorld(r.x + r.w / 2, r.y + r.h / 2); });
    if (!def || !stops.length) return;
    const rm = s.settings.reducedMotion;
    const first = stops[0]!;
    const img = this.add.image(first.x, first.y, ATLAS, `vehicle.${def.id}`).setOrigin(0.5, 0.8).setScale(0.8).setDepth(DEPTH_FX - 1);
    if (rm) { this.tweens.add({ targets: img, alpha: 0, delay: 500, duration: 300, onComplete: () => img.destroy() }); return; }
    const chain = stops.slice(1).map((p) => ({ x: p.x, y: p.y, duration: 260, ease: 'Sine.inOut', onStart: () => img.setFlipX(p.x < img.x), onComplete: () => this.puff(p.x, p.y) }));
    this.puff(first.x, first.y);
    this.tweens.chain({ targets: img, tweens: [...chain, { alpha: 0, duration: 250, delay: 150 }], onComplete: () => img.destroy() });
  }

  private puff(x: number, y: number): void {
    if (this.deps.store.state.settings.reducedMotion) return;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const d = this.add.image(x + Math.cos(a) * 8, y + Math.sin(a) * 4, ATLAS, 'fx.dust').setScale(0.4).setDepth(DEPTH_FX - 2);
      this.tweens.add({ targets: d, x: d.x + Math.cos(a) * 8, y: d.y + Math.sin(a) * 4 - 4, alpha: 0, scale: 0.75, duration: 450, onComplete: () => d.destroy() });
    }
  }

  private floatLabel(x: number, y: number, icon: string, text: string, color: string, iconScale = 0.5): void {
    const c = this.add.container(x, y).setDepth(DEPTH_FX);
    c.add(this.add.image(-8, 0, ATLAS, icon).setScale(iconScale));
    c.add(this.add.text(0, 0, text, { fontFamily: 'Fredoka, Nunito, system-ui, sans-serif', fontSize: '22px', fontStyle: 'bold', color, stroke: '#3a2a14', strokeThickness: 5 }).setOrigin(0, 0.5).setScale(0.5));
    const rm = this.deps.store.state.settings.reducedMotion;
    this.tweens.add({ targets: c, y: c.y - (rm ? 0 : 22), alpha: { from: 1, to: 0 }, duration: 900, delay: 150, ease: 'Cubic.out', onComplete: () => c.destroy() });
  }

  // ------------------------------------------------------------------ camera
  private applyZoom(): void {
    this.cameras.main.setZoom(this.userZoom * this.deps.dpr);
    this.deps.controller.setZoomPercent(Math.round(this.userZoom * 100));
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
    this.clampCamera();
  }

  /** Frame the part of the farm that is in use (plus a margin), so phones open close enough to tap. */
  fit(): void {
    const s = this.deps.store.state;
    const cat = this.deps.store.catalog;
    let x0 = s.avatar.x, y0 = s.avatar.y, x1 = s.avatar.x + 1, y1 = s.avatar.y + 1;
    for (const e of s.entities) {
      const r = footprintOf(e, cat);
      x0 = Math.min(x0, r.x); y0 = Math.min(y0, r.y); x1 = Math.max(x1, r.x + r.w); y1 = Math.max(y1, r.y + r.h);
    }
    const m = 6;
    x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(s.width, x1 + m); y1 = Math.min(s.height, y1 + m);
    const left = gridToWorld(x0, y1).x, right = gridToWorld(x1, y0).x, top = gridToWorld(x0, y0).y, bottom = gridToWorld(x1, y1).y;
    const w = right - left, h = bottom - top + 120;
    const vw = this.scale.width / this.deps.dpr, vh = this.scale.height / this.deps.dpr;
    // leave room for the HUD (top) and the toolbar (bottom)
    this.userZoom = Phaser.Math.Clamp(Math.min(vw / w, (vh - 150) / h) * 0.98, MIN_ZOOM, MAX_ZOOM);
    this.applyZoom();
    this.cameras.main.centerOn((left + right) / 2, (top + bottom) / 2 - 20 / this.userZoom);
  }

  private clampCamera(): void {
    const s = this.deps.store.state;
    const cam = this.cameras.main;
    const c = cam.midPoint;
    const l = gridToWorld(0, s.height).x, r = gridToWorld(s.width, 0).x, t = gridToWorld(0, 0).y - 200, b = gridToWorld(s.width, s.height).y;
    const nx = Phaser.Math.Clamp(c.x, l, r), ny = Phaser.Math.Clamp(c.y, t, b);
    if (nx !== c.x || ny !== c.y) cam.centerOn(nx, ny);
  }

  // ------------------------------------------------------------------ input
  private pickAt(pointer: Phaser.Input.Pointer): { cell: { x: number; y: number }; entityId: string | null } {
    const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const cell = worldToCell(wp.x, wp.y);
    const s = this.deps.store.state;
    // Ground targets first when planting or plowing (spec 4.3); tall sprites first otherwise.
    const preferGround = this.deps.controller.state.tool !== 'multi';
    const groundId = this.groundEntityAt(cell.x, cell.y, s);
    if (preferGround && groundId) return { cell, entityId: groundId };
    const hits = this.input.hitTestPointer(pointer) as Phaser.GameObjects.GameObject[];
    const top = hits
      .filter((g) => g.getData('entityId'))
      .sort((a, b) => (b as unknown as { depth: number }).depth - (a as unknown as { depth: number }).depth)[0];
    if (top) return { cell, entityId: top.getData('entityId') as string };
    return { cell, entityId: groundId };
  }

  private groundEntityAt(x: number, y: number, s: FarmState): string | null {
    const cat = this.deps.store.catalog;
    for (let i = s.entities.length - 1; i >= 0; i--) {
      const e = s.entities[i]!;
      const fp = footprintOf(e, cat);
      if (x >= fp.x && y >= fp.y && x < fp.x + fp.w && y < fp.y + fp.h) return e.id;
    }
    return null;
  }

  private cancelHold(): void {
    this.holdTimer?.remove(false);
    this.holdTimer = null;
  }

  /** A held finger (or Shift+drag with a mouse) becomes a farming swipe. */
  private startPaint(p: Phaser.Input.Pointer): void {
    this.cancelHold();
    if (!p.isDown || this.dragged || this.pinch || !this.deps.controller.canPaint()) return;
    this.painting = { x: p.x, y: p.y, cell: '', did: false };
    this.deps.controller.beginPaint();
    try { navigator.vibrate?.(15); } catch { /* not every phone can buzz */ }
    // a soft ring where the finger is, so you can see the swipe has started
    const wp = this.cameras.main.getWorldPoint(p.x, p.y);
    const ring = this.add.circle(wp.x, wp.y, 10, 0xfff3a0, 0).setStrokeStyle(3, 0xfff3a0, 1).setDepth(DEPTH_GHOST + 2);
    this.tweens.add({ targets: ring, scale: 3, alpha: 0, duration: 380, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
    this.paintAt(p.x, p.y);
  }

  /** Farm every spot between the last point and this one (fast swipes skip nothing). */
  private paintTo(x: number, y: number): void {
    const pt = this.painting;
    if (!pt) return;
    const step = 6 * this.deps.dpr;
    const n = Math.max(1, Math.ceil(Math.hypot(x - pt.x, y - pt.y) / step));
    for (let i = 1; i <= n; i++) this.paintAt(pt.x + ((x - pt.x) * i) / n, pt.y + ((y - pt.y) * i) / n);
    pt.x = x;
    pt.y = y;
  }

  private paintAt(sx: number, sy: number): void {
    const pt = this.painting;
    if (!pt) return;
    const wp = this.cameras.main.getWorldPoint(sx, sy);
    const cell = worldToCell(wp.x, wp.y);
    const key = `${cell.x},${cell.y}`;
    if (key === pt.cell) return;
    pt.cell = key;
    const entityId = this.groundEntityAt(cell.x, cell.y, this.deps.store.state);
    if (this.deps.controller.paint(cell, entityId)) pt.did = true;
  }

  private endPaint(): boolean {
    const did = !!this.painting?.did;
    this.painting = null;
    this.deps.controller.endPaint();
    return did;
  }

  private bindInput(): void {
    const cam = this.cameras.main;
    this.input.addPointer(1);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.dragStart = { x: p.x, y: p.y, scrollX: cam.scrollX, scrollY: cam.scrollY };
      this.dragged = false;
      this.cancelHold();
      if (this.input.pointer1.isDown && this.input.pointer2.isDown) return; // second finger: pinch, not a swipe
      if (p.button !== 0 || !this.deps.controller.canPaint()) return;
      if ((p.event as MouseEvent | undefined)?.shiftKey) this.startPaint(p);
      else this.holdTimer = this.time.delayedCall(HOLD_MS, () => this.startPaint(p));
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      const p1 = this.input.pointer1, p2 = this.input.pointer2;
      if (p1.isDown && p2.isDown) {
        this.cancelHold();
        if (this.painting) this.endPaint();
        const d = Phaser.Math.Distance.Between(p1.x, p1.y, p2.x, p2.y);
        if (!this.pinch) this.pinch = { dist: d, zoom: this.userZoom };
        else this.zoomAt(this.pinch.zoom * (d / this.pinch.dist), (p1.x + p2.x) / 2, (p1.y + p2.y) / 2);
        this.dragged = true;
        return;
      }
      this.pinch = null;
      if (this.painting) {
        if (p.isDown) {
          this.paintTo(p.x, p.y);
          this.updateHover(p);
        }
        return;
      }
      if (p.isDown && this.dragStart) {
        const dx = p.x - this.dragStart.x, dy = p.y - this.dragStart.y;
        if (!this.dragged && Math.hypot(dx, dy) > 8 * this.deps.dpr) {
          this.dragged = true;
          this.cancelHold(); // moved before the hold finished: it's a camera pan
        }
        if (this.dragged) {
          cam.scrollX = this.dragStart.scrollX - dx / cam.zoom;
          cam.scrollY = this.dragStart.scrollY - dy / cam.zoom;
          this.clampCamera();
          this.deps.controller.setHover(null);
          return;
        }
      }
      this.updateHover(p);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.cancelHold();
      const wasDrag = this.dragged;
      this.dragStart = null;
      this.dragged = false;
      if (this.painting) {
        // a hold that farmed something is done; a hold that did nothing still counts as a tap
        if (this.endPaint()) {
          this.refreshGhost();
          return;
        }
      }
      if (this.pinch) {
        if (!this.input.pointer1.isDown && !this.input.pointer2.isDown) this.pinch = null;
        return;
      }
      if (wasDrag || p.button !== 0) return;
      const { cell, entityId } = this.pickAt(p);
      this.deps.controller.click(cell, entityId, p.wasTouch);
      this.refreshGhost();
    });
    this.input.on('pointerupoutside', () => {
      this.cancelHold();
      if (this.painting) this.endPaint();
      this.dragStart = null;
      this.dragged = false;
    });
    this.input.on('gameout', () => this.deps.controller.setHover(null));
    this.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      this.zoomAt(this.userZoom * Math.pow(1.0015, -dy), p.x, p.y);
    });
  }

  private updateHover(p: Phaser.Input.Pointer): void {
    const { cell, entityId } = this.pickAt(p);
    const dpr = this.deps.dpr;
    this.deps.controller.setHover({ entityId, cell, sx: p.x / dpr, sy: p.y / dpr });
  }

  private refreshGhost(): void {
    const q = this.queuedGfx;
    q.clear();
    for (const r of this.deps.controller.state.queued) {
      const pts = [gridToWorld(r.x, r.y), gridToWorld(r.x + r.w, r.y), gridToWorld(r.x + r.w, r.y + r.h), gridToWorld(r.x, r.y + r.h)];
      q.lineStyle(2, 0xffffff, 0.9).strokePoints(pts, true);
    }
    this.syncTutorialArrow();
    const g = this.ghost;
    g.clear();
    const ui = this.deps.controller.state;
    // the item being moved fades while its new spot is chosen
    const movingId = ui.placing?.kind === 'move' ? ui.placing.entityId : null;
    if (movingId !== this.fadedId) {
      for (const id of [this.fadedId, movingId]) {
        const v = id ? this.views.get(id) : undefined;
        const a = id === movingId ? 0.4 : 1;
        v?.upright?.setAlpha(a);
        v?.ground?.setAlpha(a);
      }
      this.fadedId = movingId;
    }
    this.ghostImg?.setVisible(false);
    const h = ui.hover;
    const cell = ui.placing?.at ?? h?.cell;
    if (!cell || ui.market || ui.storageOpen || ui.confirmId) return;
    const ghost = this.deps.controller.ghostFor(cell, ui.placing ? null : (h?.entityId ?? null));
    if (!ghost) return;
    const pts = [gridToWorld(ghost.x, ghost.y), gridToWorld(ghost.x + ghost.w, ghost.y), gridToWorld(ghost.x + ghost.w, ghost.y + ghost.h), gridToWorld(ghost.x, ghost.y + ghost.h)];
    if (ghost.mode === 'target') {
      // what a click would act on: bright when it does something, faint when it only shows info
      g.fillStyle(0xffffff, ghost.valid ? 0.18 : 0.06).fillPoints(pts, true);
      g.lineStyle(2, ghost.valid ? 0xfff3a0 : 0xffffff, ghost.valid ? 0.95 : 0.45).strokePoints(pts, true);
      return;
    }
    const col = ghost.valid ? 0x9dff7a : 0xff5a4a;
    g.fillStyle(col, 0.25).fillPoints(pts, true);
    g.lineStyle(2, col, 0.95).strokePoints(pts, true);
    if (ghost.frame && this.deps.manifest.sprites[ghost.frame]) {
      this.ghostImg ??= this.add.image(0, 0, ATLAS, ghost.frame);
      this.placeAt(this.ghostImg, ghost.frame, ghost, !!ghost.flip);
      this.ghostImg.setVisible(true).setAlpha(ghost.valid ? 0.8 : 0.5).setTint(ghost.valid ? 0xffffff : 0xff9a8a).setDepth(DEPTH_UPRIGHT + depthOf(ghost.x, ghost.y, ghost.w, ghost.h) + 0.5);
    }
  }
}
