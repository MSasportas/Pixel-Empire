import { bizPlaces, housingAccepts, materialsNeeded, sellValue, turnsOf, type Command, type GameEvent } from '../application/commands';
import { boardNeedsRefresh, isDone } from '../domain/contracts';
import { SLOT_NAMES } from './Contracts';
import { pendingCoins } from '../domain/kitchen';
import type { GameStore } from '../application/store';
import { findEntity, footprintAt, footprintOf, PLOT_SIZE, buildOccupancy, storageCapacity } from '../application/world';
import type { Entity, Rotation } from '../domain/state';
import type { VehicleAction } from '../catalog/types';
import { plotPhase } from '../domain/crops';
import type { Rect } from '../domain/footprint';
import type { Point } from '../domain/iso';
import { producerIsReady } from '../domain/producers';
import { formatDuration } from './format';
import { TUTORIAL_STEPS } from './tutorialSteps';

export type Tool = 'multi' | 'plow' | 'seed' | 'move' | 'sell' | 'vehicle';
export type MarketTab = 'seeds' | 'trees' | 'animals' | 'buildings' | 'decorations' | 'aides';
export type Sfx = 'plow' | 'plant' | 'harvest' | 'collect' | 'levelUp' | 'error' | 'click' | 'place' | 'sell' | 'rotate';

/** Something being placed: a new purchase, an item being moved, or an item from storage. */
export type Placing = (
  | { kind: 'buy'; defId: string }
  | { kind: 'move'; entityId: string }
  | { kind: 'stored'; storedId: string }
  /** Taking an animal or tree out of a coop, barn or orchard. */
  | { kind: 'housed'; buildingId: string; occupantId: string }
) & {
  rot: Rotation;
  /** Where the preview sits after a tap (touch screens have no hover). */
  at: Point | null;
};
export type WorkKind = 'plow' | 'plant' | 'harvest' | 'collect';

export interface Toast {
  id: number;
  text: string;
  kind: 'info' | 'error' | 'good';
}

export interface Hover {
  entityId: string | null;
  cell: Point;
  /** Position in CSS pixels, relative to the game canvas. */
  sx: number;
  sy: number;
}

/** A click waiting for the farmer to get there. */
export interface Job {
  key: string;
  rect: Rect;
  cmd: Command;
  kind: WorkKind;
}

export interface UiState {
  tool: Tool;
  seedId: string | null;
  market: MarketTab | null;
  settingsOpen: boolean;
  hover: Hover | null;
  toasts: Toast[];
  zoomPercent: number;
  /** Plot the player clicked with the multi-tool that is waiting for a seed choice. */
  pendingPlotId: string | null;
  /** Footprints of queued clicks, drawn as outlines. */
  queued: Rect[];
  /** Level just reached, for the celebration window. */
  levelUp: number | null;
  placing: Placing | null;
  /** Which vehicle pass the vehicle tool does. */
  vehicleAction: VehicleAction | null;
  /** Seed choice for the seeder/combine is open. */
  pickingVehicleSeed: boolean;
  /** Expansion waiting for confirmation, and how it is paid. */
  confirmExpand: 'coins' | 'cash' | null;
  statsOpen: boolean;
  /** Item waiting for the sell / store / remove confirmation. */
  confirmId: string | null;
  storageOpen: boolean;
  /** Building window (foundation, housing or crafting) for this object. */
  buildingId: string | null;
  /** Items window: bushels, goods, materials and collections. */
  itemsOpen: boolean;
}

export interface CameraControls {
  zoomBy(factor: number): void;
  fit(): void;
  pan(dx: number, dy: number): void;
}

/** The farmer on screen. Purely visual: walking never changes the farm. */
export interface Actor {
  walkTo(rect: Rect): Promise<void>;
  work(kind: WorkKind, rect: Rect): Promise<void>;
}

/** Ghost overlay the scene draws under the pointer. */
export interface Ghost {
  x: number;
  y: number;
  w: number;
  h: number;
  valid: boolean;
  /** 'place' = plow/placement preview (green/red); 'target' = what a click would act on. */
  mode: 'place' | 'target';
  /** Picture of the item being placed, drawn see-through over the footprint. */
  frame?: string;
  flip?: boolean;
  /** For the picture: the item it shows. */
  item?: { type: Entity['type']; defId?: string };
}

const MAX_QUEUE = 64;
export const RIBBON_TIERS = ['Yellow', 'White', 'Red', 'Blue'] as const;

/**
 * UI state and input intent. Turns clicks into domain commands; never changes
 * the farm itself. React and the Phaser scene both read from here.
 */
export class GameController {
  private ui: UiState = {
    tool: 'multi',
    seedId: null,
    market: null,
    settingsOpen: false,
    hover: null,
    toasts: [],
    zoomPercent: 100,
    pendingPlotId: null,
    queued: [],
    levelUp: null,
    placing: null,
    confirmId: null,
    storageOpen: false,
    vehicleAction: null,
    pickingVehicleSeed: false,
    confirmExpand: null,
    statsOpen: false,
    buildingId: null,
    itemsOpen: false,
  };
  private listeners = new Set<() => void>();
  private nextToast = 1;
  private jobs: Job[] = [];
  private working = false;
  private swipeTipShown = false;
  /** The press-and-drag stroke in progress (see paint). */
  private stroke: { warned: boolean } | null = null;
  camera: CameraControls | null = null;
  actor: Actor | null = null;
  sfx: (name: Sfx) => void = () => {};

  constructor(
    readonly store: GameStore,
    private readonly spriteKeys: ReadonlySet<string> = new Set(),
  ) {
    store.onEvents((events) => this.onGameEvents(events));
  }

  /** Whether finished art exists for a sprite key (unfinished catalog items stay hidden). */
  hasArt(key: string): boolean {
    return this.spriteKeys.has(key);
  }

  get state(): UiState {
    return this.ui;
  }
  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = (): UiState => this.ui;

  private set(patch: Partial<UiState>): void {
    this.ui = { ...this.ui, ...patch };
    for (const l of this.listeners) l();
  }

  setTool(tool: Tool): void {
    this.sfx('click');
    this.set({ tool, pendingPlotId: tool === 'multi' ? this.ui.pendingPlotId : null, placing: null });
    if ((tool === 'plow' || tool === 'seed') && !this.swipeTipShown) {
      this.swipeTipShown = true;
      this.toast('Tip: press and hold on the farm, then slide your finger to do lots of plots at once.', 'info');
    }
  }
  openMarket(tab: MarketTab = 'seeds'): void {
    this.sfx('click');
    this.set({ market: tab, settingsOpen: false, storageOpen: false, placing: null });
  }
  closeModals(): void {
    this.set({ market: null, settingsOpen: false, pendingPlotId: null, levelUp: null, confirmId: null, storageOpen: false, pickingVehicleSeed: false, confirmExpand: null, statsOpen: false, buildingId: null, itemsOpen: false });
  }
  openStats(): void {
    this.sfx('click');
    this.set({ statsOpen: true, market: null, settingsOpen: false, storageOpen: false });
  }

  // ------------------------------------------------------------------ vehicles and expansion (B4)
  /** Vehicle passes the farm can do now (one per kind of vehicle placed). */
  vehicleActions(): VehicleAction[] {
    const order: VehicleAction[] = ['plow', 'seed', 'harvest', 'combine'];
    const have = new Set(this.store.state.entities.flatMap((e) => (e.type === 'object' ? [this.store.catalog.objects[e.defId]?.vehicleAction] : [])));
    return order.filter((a) => have.has(a));
  }
  chooseVehicle(action: VehicleAction): void {
    this.sfx('click');
    const needsSeed = (action === 'seed' || action === 'combine') && !this.ui.seedId;
    this.set({ tool: 'vehicle', vehicleAction: action, placing: null, pendingPlotId: null, market: needsSeed ? 'seeds' : null, pickingVehicleSeed: needsSeed });
  }
  /** Top-left plot of the 2x2 block a vehicle would work on, centred on the hovered cell. */
  vehicleAnchor(cell: Point): Point {
    return { x: Math.floor((cell.x - 2) / PLOT_SIZE) * PLOT_SIZE, y: Math.floor((cell.y - 2) / PLOT_SIZE) * PLOT_SIZE };
  }
  private async runVehicle(cell: Point): Promise<void> {
    const action = this.ui.vehicleAction;
    if (!action) return;
    const a = this.vehicleAnchor(cell);
    const r = await this.store.dispatch({ type: 'VEHICLE', action, x: a.x, y: a.y, cropId: this.ui.seedId ?? undefined });
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
      return;
    }
    this.sfx(action === 'plow' ? 'plow' : action === 'seed' ? 'plant' : 'harvest');
    const v = r.events.find((e) => e.type === 'vehicle');
    if (v && v.type === 'vehicle' && v.stoppedBy) this.toast(`${v.done.length} done. ${v.stoppedBy}`, 'info');
  }
  async expand(): Promise<void> {
    const pay = this.ui.confirmExpand;
    if (!pay) return;
    this.set({ confirmExpand: null, market: null });
    const r = await this.store.dispatch({ type: 'EXPAND', pay });
    if (r.ok) {
      this.sfx('levelUp');
      this.toast(`Your farm is now ${this.store.state.width / 4}x${this.store.state.height / 4} plots!`, 'good');
    } else {
      this.sfx('error');
      this.toast(r.message, 'error');
    }
  }
  askExpand(pay: 'coins' | 'cash'): void {
    this.sfx('click');
    this.set({ confirmExpand: pay });
  }
  async buyFuel(refillId: string): Promise<void> {
    const r = await this.store.dispatch({ type: 'BUY_FUEL', refillId });
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
    } else this.sfx('collect');
  }
  async useFuel(refillId: string): Promise<void> {
    const r = await this.store.dispatch({ type: 'USE_FUEL', refillId });
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
    } else {
      this.sfx('collect');
      this.toast('Tank filled up.', 'good');
    }
  }
  openSettings(): void {
    this.set({ settingsOpen: true, market: null, storageOpen: false });
  }
  openStorage(): void {
    this.sfx('click');
    this.set({ storageOpen: true, market: null, settingsOpen: false, placing: null });
  }
  closeLevelUp(): void {
    this.set({ levelUp: null });
  }
  setZoomPercent(z: number): void {
    if (z !== this.ui.zoomPercent) this.set({ zoomPercent: z });
  }
  setHover(h: Hover | null): void {
    const cur = this.ui.hover;
    if (!h && !cur) return;
    if (h && cur && h.entityId === cur.entityId && h.cell.x === cur.cell.x && h.cell.y === cur.cell.y && Math.abs(h.sx - cur.sx) < 1 && Math.abs(h.sy - cur.sy) < 1) return;
    this.set({ hover: h });
    if (h?.entityId) this.noticeGrowing(h.entityId);
  }

  /** Escape: close any window, then drop pending clicks and go back to the multi-tool. */
  /** Any window over the farm (market, settings, dialogs). */
  modalOpen(): boolean {
    const u = this.ui;
    return !!(u.market || u.settingsOpen || u.levelUp || u.confirmId || u.storageOpen || u.statsOpen || u.confirmExpand || u.buildingId || u.itemsOpen);
  }
  cancel(): void {
    if (this.modalOpen()) return this.closeModals();
    if (this.ui.placing) return this.set({ placing: null });
    this.jobs = [];
    this.set({ tool: 'multi', seedId: null, pendingPlotId: null, queued: [] });
  }

  // ------------------------------------------------------------------ placing (B3)
  /** Pick something in the market. Nothing is charged until it is placed. */
  startBuy(defId: string): void {
    this.sfx('click');
    this.set({ market: null, placing: { kind: 'buy', defId, rot: 0, at: null }, tool: 'multi', pendingPlotId: null });
  }
  startPlaceStored(storedId: string): void {
    const item = this.storedItem(storedId);
    if (!item) return;
    this.sfx('click');
    const rot = (item.type === 'object' ? item.rot : item.facing) as Rotation;
    this.set({ storageOpen: false, placing: { kind: 'stored', storedId, rot, at: null } });
  }
  /** An item waiting in storage or in the gift box (rewards). */
  storedItem(id: string) {
    const st = this.store.state;
    return st.storage.find((x) => x.id === id) ?? st.giftBox.find((x) => x.id === id) ?? null;
  }
  /** What is being placed, as an item with a type and definition. */
  placingItem(p: Placing | null = this.ui.placing): { type: Entity['type']; defId?: string; id?: string } | null {
    if (!p) return null;
    if (p.kind === 'buy') return { type: this.store.catalog.producers[p.defId] ? 'producer' : 'object', defId: p.defId };
    if (p.kind === 'stored') {
      const it = this.storedItem(p.storedId);
      return it ? { type: it.type, defId: it.defId, id: it.id } : null;
    }
    if (p.kind === 'housed') {
      const b = findEntity(this.store.state, p.buildingId);
      const o = b?.type === 'object' ? b.occupants?.find((x) => x.id === p.occupantId) : undefined;
      return o ? { type: 'producer', defId: o.defId, id: o.id } : null;
    }
    const e = findEntity(this.store.state, p.entityId);
    return e ? { type: e.type, defId: e.type === 'plot' ? undefined : e.defId, id: e.id } : null;
  }
  placingName(): string {
    const it = this.placingItem();
    if (!it) return '';
    if (it.type === 'plot') return 'Plot';
    return (it.type === 'producer' ? this.store.catalog.producers[it.defId!]?.name : this.store.catalog.objects[it.defId!]?.name) ?? 'Item';
  }
  canTurn(): boolean {
    const it = this.placingItem();
    return !!it && turnsOf(it, this.store.catalog) > 1;
  }
  rotatePlacing(): void {
    const p = this.ui.placing;
    const it = this.placingItem();
    if (!p || !it) return;
    const n = turnsOf(it, this.store.catalog);
    if (n < 2) return;
    this.sfx('rotate');
    this.set({ placing: { ...p, rot: ((p.rot + 1) % n) as Rotation } });
  }
  /** Top-left cell of the footprint when the pointer is over `cell` (the item is centred on it). */
  private placeOrigin(cell: Point): Point {
    const p = this.ui.placing!;
    const it = this.placingItem()!;
    const r = footprintAt(it, 0, 0, p.rot, this.store.catalog);
    if (it.type === 'plot') return this.plotAnchor(cell);
    return { x: cell.x - Math.floor((r.w - 1) / 2), y: cell.y - Math.floor((r.h - 1) / 2) };
  }
  private placeValid(origin: Point): boolean {
    const p = this.ui.placing!;
    const it = this.placingItem();
    if (!it) return false;
    const r = footprintAt(it, origin.x, origin.y, p.rot, this.store.catalog);
    if (!buildOccupancy(this.store.state, this.store.catalog).isFree(r, it.id)) return false;
    if (p.kind === 'buy') {
      const def = this.store.catalog.producers[p.defId] ?? this.store.catalog.objects[p.defId];
      return !!def && def.coins !== null && this.store.state.coins >= def.coins;
    }
    return true;
  }
  /** Picture key and mirror flag for an item at a turn (the scene draws the same thing). */
  artFor(item: { type: Entity['type']; defId?: string }, rot: number): { frame: string; flip: boolean } | null {
    const cat = this.store.catalog;
    if (item.type === 'plot') return { frame: 'plot.plowed', flip: false };
    if (item.type === 'producer') {
      const d = cat.producers[item.defId!];
      if (!d) return null;
      return d.kind === 'tree' ? { frame: `${d.art}.ready`, flip: false } : { frame: d.art, flip: rot % 2 === 1 };
    }
    const d = cat.objects[item.defId!];
    if (!d) return null;
    if (d.rotation === 'variants') return { frame: `${d.art}.${rot}`, flip: false };
    return { frame: d.art, flip: d.rotation === 'mirror' && rot % 2 === 1 };
  }

  private async commitPlacing(origin: Point): Promise<void> {
    const p = this.ui.placing;
    if (!p) return;
    const cmd: Command =
      p.kind === 'buy' ? { type: 'BUY', defId: p.defId, x: origin.x, y: origin.y, rot: p.rot }
      : p.kind === 'move' ? { type: 'MOVE', entityId: p.entityId, x: origin.x, y: origin.y, rot: p.rot }
      : p.kind === 'housed' ? { type: 'HOUSE_TAKE', buildingId: p.buildingId, occupantId: p.occupantId, x: origin.x, y: origin.y, rot: p.rot }
      : { type: 'PLACE_STORED', storedId: p.storedId, x: origin.x, y: origin.y, rot: p.rot };
    const r = await this.store.dispatch(cmd);
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
      return;
    }
    this.sfx('place');
    if (p.kind === 'buy') {
      // Keep the same item in hand for the next one (fences, hay, rows of trees), if affordable.
      const def = this.store.catalog.producers[p.defId] ?? this.store.catalog.objects[p.defId];
      const again = def && def.coins !== null && this.store.state.coins >= def.coins;
      this.set({ placing: again ? { ...p, at: null } : null });
      if (!again) this.toast('Placed! Open the market to buy more.', 'good');
    } else this.set({ placing: null });
  }

  /** Sell / store / remove confirmation. */
  confirmTarget(): { entity: Entity; name: string; coins: number; canStore: boolean; storeNote: string | null } | null {
    const id = this.ui.confirmId;
    const e = id ? findEntity(this.store.state, id) : undefined;
    if (!e) return null;
    const cat = this.store.catalog;
    const name = e.type === 'plot' ? 'plot' : ((e.type === 'producer' ? cat.producers[e.defId]?.name : cat.objects[e.defId]?.name) ?? 'item');
    const cap = storageCapacity(this.store.state, cat, e.id);
    const used = this.store.state.storage.length;
    const fixed = e.type === 'object' && !!cat.objects[e.defId]?.fixed;
    const canStore = e.type !== 'plot' && !fixed && used + 1 <= cap;
    const storeNote = e.type === 'plot' ? null : fixed ? 'This stays on your farm. Use the Move tool to put it somewhere else.' : cap === 0 ? 'Build a storage shed (level 10) to store things.' : used + 1 > cap ? 'Your storage is full.' : null;
    return { entity: e, name, coins: sellValue(e, cat), canStore, storeNote };
  }
  async confirmSell(): Promise<void> {
    const id = this.ui.confirmId;
    if (!id) return;
    this.set({ confirmId: null });
    const r = await this.store.dispatch({ type: 'SELL', entityId: id });
    if (r.ok) this.sfx('sell');
    else {
      this.sfx('error');
      this.toast(r.message, 'error');
    }
  }
  async confirmStore(): Promise<void> {
    const id = this.ui.confirmId;
    if (!id) return;
    this.set({ confirmId: null });
    const r = await this.store.dispatch({ type: 'STORE', entityId: id });
    if (r.ok) {
      this.sfx('place');
      this.toast('Put in storage.', 'good');
    } else {
      this.sfx('error');
      this.toast(r.message, 'error');
    }
  }

  /** Choose a seed in the market. Charges nothing until a plot is planted. */
  chooseSeed(cropId: string): void {
    const pending = this.ui.pendingPlotId;
    this.sfx('click');
    if (this.ui.pickingVehicleSeed) {
      this.set({ seedId: cropId, market: null, pickingVehicleSeed: false });
      return;
    }
    this.set({ seedId: cropId, tool: 'seed', market: null, pendingPlotId: null });
    if (pending) {
      const e = findEntity(this.store.state, pending);
      if (e) this.enqueue({ key: pending, rect: footprintOf(e, this.store.catalog), cmd: { type: 'PLANT', plotId: pending, cropId }, kind: 'plant' });
    }
  }

  toast(text: string, kind: Toast['kind'] = 'info'): void {
    const t = { id: this.nextToast++, text, kind };
    this.set({ toasts: [...this.ui.toasts.slice(-2), t] });
    setTimeout(() => this.set({ toasts: this.ui.toasts.filter((x) => x.id !== t.id) }), kind === 'error' ? 3500 : 2400);
  }

  // ------------------------------------------------------------------ work queue
  private enqueue(job: Job): boolean {
    if (this.jobs.some((j) => j.key === job.key)) return false; // a second click on the same target does nothing
    if (this.jobs.length >= MAX_QUEUE) {
      if (!this.stroke?.warned) this.toast('Your farmer has a lot to do already! Wait a moment.', 'info');
      if (this.stroke) this.stroke.warned = true;
      return false;
    }
    this.jobs.push(job);
    this.set({ queued: this.jobs.map((j) => j.rect) });
    void this.pump();
    return true;
  }

  /** Coins that queued jobs will spend when they run. */
  private queuedCost(): number {
    const cat = this.store.catalog;
    let c = 0;
    for (const j of this.jobs) {
      if (j.cmd.type === 'PLOW' || j.cmd.type === 'REPLOW') c += cat.balance.plowCost;
      else if (j.cmd.type === 'PLANT') c += cat.crops[j.cmd.cropId]?.seedCost ?? 0;
    }
    return c;
  }

  // ------------------------------------------------------------------ press-and-drag farming
  /** Whether press-and-drag farming works with the current tool. */
  canPaint(): boolean {
    const t = this.ui.tool;
    return !this.ui.placing && !this.modalOpen() && (t === 'multi' || t === 'plow' || t === 'seed');
  }
  beginPaint(): void {
    this.stroke = { warned: false };
  }
  endPaint(): void {
    this.stroke = null;
  }

  /**
   * One spot under the finger during a press-and-drag: queue the same work a tap would do there,
   * but only the farming kind (plow, plant, harvest, collect). Never opens windows, and stays
   * quiet about spots it skips so a swipe over a field is not a pile of messages.
   * Returns true when something was queued.
   */
  paint(cell: Point, entityId: string | null): boolean {
    const job = this.paintJob(cell, entityId);
    if (!job || this.jobs.some((j) => j.key === job.key)) return false;
    const cat = this.store.catalog;
    const cost = job.cmd.type === 'PLANT' ? (cat.crops[job.cmd.cropId]?.seedCost ?? 0) : job.cmd.type === 'HARVEST' || job.cmd.type === 'COLLECT' ? 0 : cat.balance.plowCost;
    if (cost > 0 && this.store.state.coins - this.queuedCost() < cost) {
      if (this.stroke && !this.stroke.warned) {
        this.stroke.warned = true;
        this.sfx('error');
        this.toast('Out of coins for more. Harvest some crops first!', 'error');
      }
      return false;
    }
    return this.enqueue(job);
  }

  private paintJob(cell: Point, entityId: string | null): Job | null {
    const s = this.store.state;
    const cat = this.store.catalog;
    const now = this.store.clock.now();
    const e = entityId ? findEntity(s, entityId) : undefined;
    const tool = this.ui.tool;
    if (!e) {
      if (tool !== 'plow') return null;
      const a = this.plotAnchor(cell);
      const rect = { ...a, w: PLOT_SIZE, h: PLOT_SIZE };
      if (a.x < 0 || a.y < 0 || a.x + PLOT_SIZE > s.width || a.y + PLOT_SIZE > s.height) return null;
      if (!buildOccupancy(s, cat).isFree(rect)) return null;
      return { key: `plow:${a.x},${a.y}`, rect, cmd: { type: 'PLOW', x: a.x, y: a.y }, kind: 'plow' };
    }
    const rect = footprintOf(e, cat);
    if (e.type === 'plot') {
      const ph = plotPhase(e, now);
      if (ph === 'ripe') return { key: e.id, rect, cmd: { type: 'HARVEST', plotId: e.id }, kind: 'harvest' };
      if (tool === 'plow' && (ph === 'fallow' || ph === 'withered')) return { key: e.id, rect, cmd: { type: 'REPLOW', plotId: e.id }, kind: 'plow' };
      if (tool === 'seed' && ph === 'plowed' && this.ui.seedId) return { key: e.id, rect, cmd: { type: 'PLANT', plotId: e.id, cropId: this.ui.seedId }, kind: 'plant' };
      return null;
    }
    if (e.type === 'producer' && tool === 'multi') {
      const def = cat.producers[e.defId];
      if (def && producerIsReady(e, def, now)) return { key: e.id, rect, cmd: { type: 'COLLECT', entityId: e.id }, kind: 'collect' };
    }
    return null;
  }

  /** Runs queued jobs in order: walk there, then the command commits and saves, then the work animation. */
  private async pump(): Promise<void> {
    if (this.working) return;
    this.working = true;
    try {
      while (this.jobs.length) {
        const job = this.jobs[0]!;
        await this.actor?.walkTo(job.rect);
        const r = await this.store.dispatch(job.cmd);
        this.jobs.shift();
        this.set({ queued: this.jobs.map((j) => j.rect) });
        if (r.ok) {
          this.sfx(job.kind);
          this.advanceTutorialAfter(job.cmd);
          await this.actor?.work(job.kind, job.rect);
        } else {
          this.sfx('error');
          this.toast(r.message, 'error');
        }
      }
    } finally {
      this.working = false;
    }
  }

  /** Resolves once every queued click has been carried out (used by tests). */
  async idle(): Promise<void> {
    while (this.working || this.jobs.length) await new Promise((r) => setTimeout(r, 10));
  }

  private onGameEvents(events: GameEvent[]): void {
    const cat0 = this.store.catalog;
    for (const ev of events) {
      if (ev.type === 'drop') this.toast(`Found: ${ev.name}!`, 'good');
      else if (ev.type === 'built') {
        const b = findEntity(this.store.state, ev.entityId);
        this.toast(`${(b?.type === 'object' && cat0.objects[b.defId]?.name) || 'Building'} finished!`, 'good');
        this.sfx('levelUp');
      } else if (ev.type === 'crafted') this.toast(`${cat0.recipes[ev.recipeId]?.name ?? 'Goods'} ready! It is in your items.`, 'good');
      else if (ev.type === 'redeemed') this.toast(`${cat0.collections[ev.collectionId]?.name ?? 'Collection'} traded in!`, 'good');
      else if (ev.type === 'bizUnlocked') this.toast('Farm-to-table! Your Farm Stand is in Storage, ready to place.', 'good');
      else if (ev.type === 'boardUnlocked') this.toast('County Contracts! Your County Board is in Storage, ready to place.', 'good');
      else if (ev.type === 'contractPosted') {
        const posted = events.filter((x) => x.type === 'contractPosted');
        if (posted[0] === ev) this.toast(posted.length > 1 ? `${posted.length} new orders on the County Board!` : `New ${SLOT_NAMES[ev.slot].toLowerCase()} on the County Board!`, 'info');
      }
      else if (ev.type === 'contractFilled') {
        this.toast(`${SLOT_NAMES[ev.slot]} filled! Claim your bonus at the County Board.`, 'good');
        this.sfx('levelUp');
      }
    }
    for (const ev of events) {
      if (ev.type !== 'award') continue;
      const cat = this.store.catalog;
      if (ev.kind === 'ribbon') {
        const rb = cat.balance.ribbons.find((r) => r.id === ev.id);
        this.toast(`${RIBBON_TIERS[ev.tier - 1]} ribbon: ${rb?.name ?? ev.id}! +${ev.coins.toLocaleString('en-US')} coins`, 'good');
      } else {
        const crop = cat.crops[ev.id];
        this.toast(`${crop?.name ?? ev.id} mastery ${'★'.repeat(ev.tier)}! +${ev.coins.toLocaleString('en-US')} coins${ev.tier === 3 ? ' and a sign to place (in Storage)' : ''}`, 'good');
      }
      this.sfx('levelUp');
    }
    const up = events.filter((e) => e.type === 'levelUp').pop();
    if (up && up.type === 'levelUp') {
      this.sfx('levelUp');
      this.set({ levelUp: up.level });
    }
  }

  // ------------------------------------------------------------------ tutorial
  get tutorialStep(): number | null {
    const t = this.store.state.tutorial;
    return t.done ? null : t.step;
  }

  /** The plot the tutorial is pointing at, if any. */
  tutorialTarget(): string | null {
    const step = this.tutorialStep;
    if (step === null) return null;
    const now = this.store.clock.now();
    const want = TUTORIAL_STEPS[step]?.target;
    if (!want) return null;
    const plot = this.store.state.entities.find((e) => e.type === 'plot' && plotPhase(e, now) === want);
    return plot?.id ?? null;
  }

  async setTutorial(step: number): Promise<void> {
    const done = step >= TUTORIAL_STEPS.length;
    await this.store.dispatch({ type: 'TUTORIAL', step: done ? this.store.state.tutorial.step : step, done });
  }

  skipTutorial(): void {
    void this.setTutorial(TUTORIAL_STEPS.length);
  }

  private advanceTutorialAfter(cmd: Command): void {
    const step = this.tutorialStep;
    if (step === null) return;
    const doneBy = TUTORIAL_STEPS[step]?.doneBy;
    const plowed = doneBy === 'REPLOW' && cmd.type === 'PLOW';
    if (doneBy && (doneBy === cmd.type || plowed)) void this.setTutorial(step + 1);
  }

  /** Looking at a growing crop finishes the "real time" tutorial step. */
  private noticeGrowing(entityId: string): void {
    const step = this.tutorialStep;
    if (step === null || TUTORIAL_STEPS[step]?.doneBy !== 'INSPECT') return;
    const e = findEntity(this.store.state, entityId);
    if (e?.type === 'plot' && plotPhase(e, this.store.clock.now()) === 'growing') void this.setTutorial(step + 1);
  }

  // ------------------------------------------------------------------ clicks
  /** The 4x4 plot cell the plow would use for a hovered cell (snapped to the plot grid). */
  plotAnchor(cell: Point): Point {
    return { x: Math.floor(cell.x / PLOT_SIZE) * PLOT_SIZE, y: Math.floor(cell.y / PLOT_SIZE) * PLOT_SIZE };
  }

  /** Ghost footprint for the current tool at a hovered cell. */
  ghostFor(cell: Point, entityId: string | null): Ghost | null {
    const s = this.store.state;
    const p = this.ui.placing;
    if (p) {
      const it = this.placingItem();
      if (!it) return null;
      const origin = p.at ?? this.placeOrigin(cell);
      const r = footprintAt(it, origin.x, origin.y, p.rot, this.store.catalog);
      const art = this.artFor(it, p.rot);
      return { ...r, valid: this.placeValid(origin), mode: 'place', frame: art?.frame, flip: art?.flip, item: it };
    }
    if (this.ui.tool === 'vehicle' && this.ui.vehicleAction) {
      const a = this.vehicleAnchor(cell);
      return { ...a, w: PLOT_SIZE * 2, h: PLOT_SIZE * 2, valid: true, mode: 'place' };
    }
    if (this.ui.tool === 'plow' && !entityId) {
      const a = this.plotAnchor(cell);
      const valid = buildOccupancy(s, this.store.catalog).isFree({ ...a, w: PLOT_SIZE, h: PLOT_SIZE }) && s.coins >= this.store.catalog.balance.plowCost;
      return { ...a, w: PLOT_SIZE, h: PLOT_SIZE, valid, mode: 'place' };
    }
    if (entityId) {
      const e = findEntity(s, entityId);
      if (!e) return null;
      const fp = footprintOf(e, this.store.catalog);
      return { ...fp, valid: this.wouldAct(entityId), mode: 'target' };
    }
    return null;
  }

  private wouldAct(entityId: string): boolean {
    const s = this.store.state;
    const e = findEntity(s, entityId);
    const now = this.store.clock.now();
    if (!e) return false;
    if (this.ui.tool === 'move' || this.ui.tool === 'sell') return true;
    if (e.type === 'plot') {
      const ph = plotPhase(e, now);
      if (this.ui.tool === 'plow') return ph === 'fallow' || ph === 'withered';
      if (this.ui.tool === 'seed') return ph === 'plowed' || ph === 'ripe';
      return ph === 'ripe' || ph === 'plowed';
    }
    if (e.type === 'producer') {
      const def = this.store.catalog.producers[e.defId];
      return this.ui.tool === 'multi' && !!def && producerIsReady(e, def, now);
    }
    return false;
  }

  /** A deliberate click or tap (not a drag) on the farm. */
  click(cell: Point, entityId: string | null, touch = false): void {
    const s = this.store.state;
    const cat = this.store.catalog;
    const now = this.store.clock.now();
    const e = entityId ? findEntity(s, entityId) : undefined;
    const tool = this.ui.tool;
    const rectOf = () => footprintOf(e!, cat);

    const placing = this.ui.placing;
    if (placing) {
      const origin = this.placeOrigin(cell);
      if (touch) {
        // First tap shows where it would go; a tap on the preview places it.
        const at = placing.at;
        const it = this.placingItem();
        const r = at && it ? footprintAt(it, at.x, at.y, placing.rot, cat) : null;
        const inside = r && cell.x >= r.x && cell.y >= r.y && cell.x < r.x + r.w && cell.y < r.y + r.h;
        if (at && inside) void this.commitPlacing(at);
        else this.set({ placing: { ...placing, at: origin } });
        return;
      }
      void this.commitPlacing(origin);
      return;
    }

    if (tool === 'vehicle') {
      void this.runVehicle(cell);
      return;
    }
    if (tool === 'move') {
      if (!e) return;
      const rot = (e.type === 'object' ? e.rot : e.type === 'producer' ? e.facing : 0) as Rotation;
      this.sfx('click');
      this.set({ placing: { kind: 'move', entityId: e.id, rot, at: touch ? { x: e.x, y: e.y } : null } });
      return;
    }
    if (tool === 'sell') {
      if (!e) return;
      this.sfx('click');
      this.set({ confirmId: e.id });
      return;
    }

    if (tool === 'plow') {
      if (!e) {
        const a = this.plotAnchor(cell);
        this.enqueue({ key: `plow:${a.x},${a.y}`, rect: { ...a, w: PLOT_SIZE, h: PLOT_SIZE }, cmd: { type: 'PLOW', x: a.x, y: a.y }, kind: 'plow' });
      } else if (e.type === 'plot') {
        const ph = plotPhase(e, now);
        if (ph === 'fallow' || ph === 'withered') this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'REPLOW', plotId: e.id }, kind: 'plow' });
        else if (ph === 'ripe') this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'HARVEST', plotId: e.id }, kind: 'harvest' });
        else if (ph !== 'plowed') this.describe(e.id);
      } else {
        this.sfx('error');
        this.toast('Something is already there.', 'error');
      }
      return;
    }

    if (tool === 'seed') {
      if (e?.type === 'plot') {
        const ph = plotPhase(e, now);
        if (ph === 'plowed' && this.ui.seedId) return void this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'PLANT', plotId: e.id, cropId: this.ui.seedId }, kind: 'plant' });
        if (ph === 'ripe') return void this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'HARVEST', plotId: e.id }, kind: 'harvest' });
        if (ph === 'growing') return this.describe(e.id);
      }
      this.toast('Seeds go on a plowed plot. Use the plow first.', 'info');
      return;
    }

    // multi-tool
    if (!e) return;
    if (e.type === 'plot') {
      const ph = plotPhase(e, now);
      if (ph === 'ripe') this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'HARVEST', plotId: e.id }, kind: 'harvest' });
      else if (ph === 'plowed') {
        this.sfx('click');
        this.set({ market: 'seeds', pendingPlotId: e.id });
      } else if (ph === 'fallow' || ph === 'withered') this.toast('Use the plow to get this plot ready again.', 'info');
      else this.describe(e.id);
    } else if (e.type === 'producer') {
      const def = cat.producers[e.defId];
      if (def && producerIsReady(e, def, now)) this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'COLLECT', entityId: e.id }, kind: 'collect' });
      else if (def) this.toast(`${def.name}: more ${def.product} in ${formatDuration(e.cycleStartedAt + def.intervalSeconds * 1000 - now)}.`, 'info');
    } else if (e.type === 'object') {
      const def = cat.objects[e.defId];
      if (!def) return;
      if (e.build) return this.openBuilding(e.id);
      if (def.housing) {
        const ready = (e.occupants ?? []).some((o) => { const d = cat.producers[o.defId]; return d && producerIsReady(o, d, now); });
        if (ready) return void this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'COLLECT', entityId: e.id }, kind: 'collect' });
        return this.openBuilding(e.id);
      }
      if (def.recipes) {
        if (e.craft && now >= e.craft.readyAt) return void this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'CRAFT_COLLECT', buildingId: e.id }, kind: 'collect' });
        return this.openBuilding(e.id);
      }
      if (def.restaurantTier !== undefined) {
        const biz = s.farmBiz;
        if (biz && bizPlaces(s, cat).restaurant?.id === e.id && pendingCoins(biz, cat.balance.farmBiz, now) >= cat.balance.farmBiz.bubbleCoins) {
          return void this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'BIZ_COLLECT', entityId: e.id }, kind: 'collect' });
        }
        return this.openBuilding(e.id);
      }
      if (def.contractBoard) return this.openBuilding(e.id);
      if (def.storageSlots) this.openStorage();
    }
  }

  // ------------------------------------------------------------------ classic depth (B5)
  openBuilding(id: string): void {
    this.sfx('click');
    this.set({ buildingId: id, tool: 'multi', placing: null });
  }
  /** Open the County Board, wherever it stands on the farm. */
  openBoard(): void {
    const id = this.store.catalog.balance.contracts.boardDefId;
    const b = this.store.state.entities.find((e) => e.type === 'object' && e.defId === id);
    if (b) this.openBuilding(b.id);
    else this.toast('Place your County Board first. It is in Storage.', 'info');
  }
  /** Post or expire orders that are due (orders also settle on every action). Quiet: no sound, no toast on failure. */
  async refreshBoard(): Promise<void> {
    const s = this.store.state;
    const now = this.store.clock.now();
    if (s.contracts && !this.store.snapshot.readOnly && boardNeedsRefresh(s, this.store.catalog, now)) await this.store.dispatch({ type: 'BOARD_REFRESH' });
    // One reminder per order when it has under an hour left.
    for (const o of Object.values(this.store.state.contracts?.slots ?? {})) {
      if (o && !isDone(o) && o.endsAt > now && o.endsAt - now < 3600_000 && !this.lateWarned.has(o.id)) {
        this.lateWarned.add(o.id);
        this.toast(`${SLOT_NAMES[o.slot]}: less than an hour left!`, 'info');
      }
    }
  }
  private lateWarned = new Set<string>();
  openItems(): void {
    this.sfx('click');
    this.set({ itemsOpen: true, market: null, storageOpen: false, statsOpen: false });
  }
  /** Run one command from a window; show its message if it fails. */
  async act(cmd: Command, ok?: string): Promise<boolean> {
    const r = await this.store.dispatch(cmd);
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
      return false;
    }
    this.sfx(cmd.type === 'SELL_GOOD' ? 'sell' : cmd.type === 'BIZ_COLLECT' ? 'collect' : 'place');
    if (ok) this.toast(ok, 'good');
    return true;
  }
  /** Buy whatever materials a foundation still lacks (after using the ones you have), then build. */
  async buyMissingAndBuild(buildingId: string): Promise<void> {
    const b = findEntity(this.store.state, buildingId);
    if (b?.type !== 'object') return;
    const need = materialsNeeded(b, this.store.catalog);
    for (const [m, n] of Object.entries(need)) {
      const short = n - (this.store.state.inventory[`mat:${m}`] ?? 0);
      if (short > 0 && !(await this.act({ type: 'BUY_MATERIAL', materialId: m, count: short }))) return;
    }
    await this.act({ type: 'BUILD', buildingId });
  }
  /** Animals or trees on the farm that a housing building would take, up to its free space. */
  houseCandidates(buildingId: string): string[] {
    const cat = this.store.catalog;
    const b = findEntity(this.store.state, buildingId);
    const def = b?.type === 'object' ? cat.objects[b.defId] : undefined;
    if (!b || b.type !== 'object' || !def?.housing) return [];
    const room = def.housing.capacity - (b.occupants?.length ?? 0);
    return this.store.state.entities
      .filter((e) => e.type === 'producer' && housingAccepts(def, cat.producers[e.defId]))
      .slice(0, Math.max(0, room))
      .map((e) => e.id);
  }
  startTakeOut(buildingId: string, occupantId: string): void {
    this.sfx('click');
    this.set({ buildingId: null, placing: { kind: 'housed', buildingId, occupantId, rot: 0, at: null } });
  }

  /** Tap on a growing crop: say how long is left (touch screens have no hover). */
  private describe(plotId: string): void {
    const e = findEntity(this.store.state, plotId);
    if (e?.type !== 'plot' || !e.crop) return;
    const def = this.store.catalog.crops[e.crop.cropId];
    this.noticeGrowing(plotId);
    this.toast(`${def?.name ?? 'Crop'}: ready in ${formatDuration(e.crop.readyAt - this.store.clock.now())}.`, 'info');
  }
}
