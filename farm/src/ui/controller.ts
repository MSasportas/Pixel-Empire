import { turnsOf, type Command, type GameEvent } from '../application/commands';
import type { GameStore } from '../application/store';
import { findEntity, footprintAt, footprintOf, PLOT_SIZE, buildOccupancy } from '../application/world';
import { fieldsAllowed, settleFarm } from '../domain/economy';
import { GOALS } from '../domain/goals';
import type { Rect } from '../domain/footprint';
import type { Point } from '../domain/iso';
import type { Entity, FarmState, Rotation } from '../domain/state';
import { RaidController } from './raid';
import { TUTORIAL_STEPS, type TutorialStep } from './tutorialSteps';

/** 'multi' = tap things to use them; 'edit' = Edit farm, drag anything anywhere. */
export type Tool = 'multi' | 'edit';
export type MarketTab = 'fields' | 'animals' | 'buildings' | 'decorations' | 'land';
export type Sfx = 'plow' | 'plant' | 'harvest' | 'collect' | 'levelUp' | 'error' | 'click' | 'place' | 'sell' | 'rotate';
export type WorkKind = 'plow' | 'plant' | 'harvest' | 'collect';

/** Something being placed: a new item, a new field, or an item from storage. */
export type Placing = (
  | { kind: 'buy'; defId: string }
  | { kind: 'field'; cropId: string }
  | { kind: 'stored'; storedId: string }
) & {
  rot: Rotation;
  /** Where the preview sits after a tap (touch screens have no hover). */
  at: Point | null;
};

/** A window about one thing on the farm. */
export type FarmWindow = { kind: 'silo' | 'barn' | 'field' | 'stack'; id: string };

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

/** Where something sits in the Edit farm draft. */
export interface Spot {
  x: number;
  y: number;
  rot: Rotation;
}

export interface EditState {
  /** Only what was moved; everything else stays where the saved farm has it. */
  draft: Record<string, Spot>;
  /** Earlier drafts, for Undo. */
  undo: Record<string, Spot>[];
  selected: string | null;
}

export interface UiState {
  tool: Tool;
  market: MarketTab | null;
  settingsOpen: boolean;
  hover: Hover | null;
  toasts: Toast[];
  zoomPercent: number;
  /** Level just reached, for the celebration window. */
  levelUp: number | null;
  placing: Placing | null;
  confirmExpand: boolean;
  /** Item waiting for the sell / store / remove confirmation. */
  confirmId: string | null;
  storageOpen: boolean;
  window: FarmWindow | null;
  edit: EditState | null;
  /** The "how to level up" window. */
  levelOpen: boolean;
  /** The goal card is folded down to a small button. */
  goalFolded: boolean;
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
  /** 'place' = placement preview (green/red); 'target' = what a click would act on. */
  mode: 'place' | 'target';
  /** Picture of the item being placed, drawn see-through over the footprint. */
  frame?: string;
  flip?: boolean;
}

/** Coins in the silo bubble before it shows on the farm and a tap on the silo collects them. */
export const BUBBLE_COINS = 10;

/**
 * UI state and input intent. Turns taps into domain commands; never changes the farm itself.
 * React and the Phaser scene both read from here.
 */
export class GameController {
  private ui: UiState = {
    tool: 'multi',
    market: null,
    settingsOpen: false,
    hover: null,
    toasts: [],
    zoomPercent: 100,
    levelUp: null,
    placing: null,
    confirmId: null,
    storageOpen: false,
    confirmExpand: false,
    window: null,
    edit: null,
    levelOpen: false,
    goalFolded: false,
  };
  private listeners = new Set<() => void>();
  private nextToast = 1;
  private liveCache: { from: FarmState; second: number; state: FarmState } | null = null;
  private displayCache: { from: FarmState; edit: EditState | null; state: FarmState } | null = null;
  camera: CameraControls | null = null;
  actor: Actor | null = null;
  /** Raids on computer farms. */
  readonly raid: RaidController = new RaidController(this);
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

  /**
   * The farm as it is right now: the saved farm, with the fields, silo and army worked out up to this second.
   * For showing only; commands settle the farm themselves.
   */
  live(now = this.store.clock.now()): FarmState {
    const from = this.store.state;
    const second = Math.floor(now / 1000);
    const c = this.liveCache;
    if (c && c.from === from && c.second === second) return c.state;
    const state = settleFarm(from, this.store.catalog, now);
    this.liveCache = { from, second, state };
    return state;
  }

  /** What the farm drawing shows: the farm right now, laid out as saved or as the Edit farm draft. */
  displayState(): FarmState {
    const from = this.live();
    const edit = this.ui.edit;
    const c = this.displayCache;
    if (c && c.from === from && c.edit === edit) return c.state;
    let state = from;
    if (edit && Object.keys(edit.draft).length) {
      state = {
        ...from,
        entities: from.entities.map((e) => {
          const d = edit.draft[e.id];
          if (!d) return e;
          return e.type === 'field' ? { ...e, x: d.x, y: d.y } : { ...e, x: d.x, y: d.y, rot: d.rot };
        }),
      };
    }
    this.displayCache = { from, edit, state };
    return state;
  }

  // ------------------------------------------------------------------ windows
  openMarket(tab: MarketTab = 'fields'): void {
    this.sfx('click');
    this.set({ market: tab, settingsOpen: false, storageOpen: false, placing: null, window: null });
  }
  closeModals(): void {
    this.set({ market: null, settingsOpen: false, levelUp: null, confirmId: null, storageOpen: false, confirmExpand: false, window: null, levelOpen: false });
  }
  openLevel(): void {
    this.sfx('click');
    this.set({ levelOpen: true, market: null, storageOpen: false, settingsOpen: false, window: null });
  }
  foldGoal(folded: boolean): void {
    this.set({ goalFolded: folded });
  }
  async claimGoal(goalId: string): Promise<void> {
    const r = await this.store.dispatch({ type: 'CLAIM_GOAL', goalId });
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
      return;
    }
    this.sfx('levelUp');
  }
  openSettings(): void {
    this.set({ settingsOpen: true, market: null, storageOpen: false, window: null });
  }
  openStorage(): void {
    this.sfx('click');
    this.set({ storageOpen: true, market: null, settingsOpen: false, placing: null, window: null });
  }
  openWindow(w: FarmWindow): void {
    this.sfx('click');
    this.set({ window: w, market: null, storageOpen: false, settingsOpen: false, placing: null });
    const doneBy = this.currentStep()?.doneBy;
    const done = { silo: 'OPEN_SILO', barn: 'OPEN_BARN', stack: 'OPEN_STACK', field: '' }[w.kind];
    if (doneBy && doneBy === done) this.nextTutorialStep();
  }
  /** Open the barn window, wherever the barn stands. */
  openBarn(): void {
    const b = this.roleEntity('barn');
    if (b) this.openWindow({ kind: 'barn', id: b.id });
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
  }

  /** Any window over the farm (market, settings, dialogs). */
  modalOpen(): boolean {
    const u = this.ui;
    return !!(u.market || u.settingsOpen || u.levelUp || u.confirmId || u.storageOpen || u.confirmExpand || u.window || u.levelOpen);
  }
  /** Escape: close any window, then stop placing, then leave Edit farm (keeping nothing unsaved). */
  cancel(): void {
    if (this.modalOpen()) return this.closeModals();
    if (this.ui.placing) return this.set({ placing: null });
    if (this.ui.edit) return this.editCancel();
  }

  toast(text: string, kind: Toast['kind'] = 'info'): void {
    const t = { id: this.nextToast++, text, kind };
    this.set({ toasts: [...this.ui.toasts.slice(-2), t] });
    setTimeout(() => this.set({ toasts: this.ui.toasts.filter((x) => x.id !== t.id) }), kind === 'error' ? 3500 : 2400);
  }

  /** Run one command from a window; show its message if it fails. */
  async act(cmd: Command, ok?: string): Promise<boolean> {
    const r = await this.store.dispatch(cmd);
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
      return false;
    }
    this.sfx(cmd.type === 'SELL' || cmd.type === 'SELL_ANIMAL' ? 'sell' : cmd.type === 'COLLECT_BANK' ? 'collect' : 'place');
    if (ok) this.toast(ok, 'good');
    return true;
  }

  // ------------------------------------------------------------------ expansion
  askExpand(): void {
    this.sfx('click');
    this.set({ confirmExpand: true });
  }
  async expand(): Promise<void> {
    this.set({ confirmExpand: false, market: null });
    const r = await this.store.dispatch({ type: 'EXPAND' });
    if (r.ok) {
      this.sfx('levelUp');
      this.toast(`Your farm is now ${this.store.state.width / 4}x${this.store.state.height / 4} fields big!`, 'good');
    } else {
      this.sfx('error');
      this.toast(r.message, 'error');
    }
  }

  // ------------------------------------------------------------------ placing
  /** Pick something in the market. Nothing is charged until it is placed. */
  startBuy(defId: string): void {
    this.sfx('click');
    this.set({ market: null, placing: { kind: 'buy', defId, rot: 0, at: null } });
  }
  startField(cropId: string): void {
    this.sfx('click');
    this.set({ market: null, placing: { kind: 'field', cropId, rot: 0, at: null } });
  }
  startPlaceStored(storedId: string): void {
    const item = this.store.state.storage.find((x) => x.id === storedId);
    if (!item) return;
    this.sfx('click');
    this.set({ storageOpen: false, placing: { kind: 'stored', storedId, rot: item.rot, at: null } });
  }
  /** What is being placed, as an item with a type and definition. */
  placingItem(p: Placing | null = this.ui.placing): { type: Entity['type']; defId?: string; id?: string } | null {
    if (!p) return null;
    if (p.kind === 'buy') return { type: 'object', defId: p.defId };
    if (p.kind === 'field') return { type: 'field' };
    const it = this.store.state.storage.find((x) => x.id === p.storedId);
    return it ? { type: it.type, defId: it.defId, id: it.id } : null;
  }
  placingName(): string {
    const p = this.ui.placing;
    if (!p) return '';
    if (p.kind === 'field') return `${this.store.catalog.fields[p.cropId]?.name ?? ''} field`;
    const it = this.placingItem();
    return (it?.defId && this.store.catalog.objects[it.defId]?.name) || 'Item';
  }
  placingCost(): number | null {
    const p = this.ui.placing;
    if (p?.kind === 'buy') return this.store.catalog.objects[p.defId]?.coins ?? null;
    if (p?.kind === 'field') return this.store.catalog.fields[p.cropId]?.setupCoins ?? null;
    return null;
  }
  canTurn(): boolean {
    const it = this.placingItem();
    return !!it && turnsOf(it, this.store.catalog) > 1;
  }
  rotatePlacing(): void {
    if (this.ui.edit) return this.editTurn();
    const p = this.ui.placing;
    const it = this.placingItem();
    if (!p || !it) return;
    const n = turnsOf(it, this.store.catalog);
    if (n < 2) return;
    this.sfx('rotate');
    this.set({ placing: { ...p, rot: ((p.rot + 1) % n) as Rotation } });
  }
  /** Top-left cell of the footprint when the pointer is over `cell` (the item is centred on it; fields snap). */
  private placeOrigin(cell: Point): Point {
    const p = this.ui.placing!;
    const it = this.placingItem()!;
    if (it.type === 'field') return this.fieldAnchor(cell);
    const r = footprintAt(it, 0, 0, p.rot, this.store.catalog);
    return { x: cell.x - Math.floor((r.w - 1) / 2), y: cell.y - Math.floor((r.h - 1) / 2) };
  }
  private placeValid(origin: Point): boolean {
    const p = this.ui.placing!;
    const it = this.placingItem();
    if (!it) return false;
    const s = this.store.state;
    const r = footprintAt(it, origin.x, origin.y, p.rot, this.store.catalog);
    if (r.x < 0 || r.y < 0 || r.x + r.w > s.width || r.y + r.h > s.height) return false;
    if (!buildOccupancy(s, this.store.catalog).isFree(r, it.id)) return false;
    const cost = this.placingCost();
    return cost === null || s.coins >= cost;
  }
  /** The 4x4 field cell under a hovered cell (fields sit on the field grid). */
  fieldAnchor(cell: Point): Point {
    return { x: Math.floor(cell.x / PLOT_SIZE) * PLOT_SIZE, y: Math.floor(cell.y / PLOT_SIZE) * PLOT_SIZE };
  }
  /** Picture key and mirror flag for an item at a turn (the scene draws the same thing). */
  artFor(item: { type: Entity['type']; defId?: string; cropId?: string; hay?: number }, rot: number): { frame: string; flip: boolean } | null {
    const cat = this.store.catalog;
    if (item.type === 'field') {
      const f = item.cropId ? cat.fields[item.cropId] : undefined;
      return { frame: f ? `${f.art}.ripe` : 'plot.plowed', flip: false };
    }
    const d = cat.objects[item.defId!];
    if (!d) return null;
    if (d.role === 'haystack') return { frame: this.stackFrame(item.hay ?? 0), flip: false };
    if (d.rotation === 'variants') return { frame: `${d.art}.${rot}`, flip: false };
    return { frame: d.art, flip: d.rotation === 'mirror' && rot % 2 === 1 };
  }
  /** Haystack picture by how much hay it holds. */
  stackFrame(hay: number): string {
    const cap = this.store.catalog.balance.haystacks.capBase;
    const size = hay < cap * 0.45 ? 's' : hay < cap * 1.1 ? 'm' : 'l';
    const key = `decor.haystack.${size}`;
    return this.hasArt(key) ? key : 'decor.hay_roll';
  }

  private async commitPlacing(origin: Point): Promise<void> {
    const p = this.ui.placing;
    if (!p) return;
    const cmd: Command =
      p.kind === 'buy' ? { type: 'BUY', defId: p.defId, x: origin.x, y: origin.y, rot: p.rot }
      : p.kind === 'field' ? { type: 'BUY_FIELD', cropId: p.cropId, x: origin.x, y: origin.y }
      : { type: 'PLACE_STORED', storedId: p.storedId, x: origin.x, y: origin.y, rot: p.rot };
    const r = await this.store.dispatch(cmd);
    if (!r.ok) {
      this.sfx('error');
      this.toast(r.message, 'error');
      return;
    }
    this.sfx(p.kind === 'field' ? 'plant' : 'place');
    if (p.kind === 'stored') return this.set({ placing: null });
    if (p.kind === 'field') {
      const s = this.store.state;
      const max = fieldsAllowed(s.level, this.store.catalog);
      if (s.entities.filter((e) => e.type === 'field').length >= max) {
        this.set({ placing: null });
        this.toast(`That's all ${max} fields for level ${s.level}. Each new level gives you one more.`, 'info');
        return;
      }
    }
    // Keep the same thing in hand for the next one (fences, fields), if affordable.
    const cost = this.placingCost() ?? 0;
    const again = this.store.state.coins >= cost;
    this.set({ placing: again ? { ...p, at: null } : null });
    if (!again) this.toast('Placed! Open the market to buy more.', 'good');
  }

  // ------------------------------------------------------------------ sell / store
  /** Sell / store / remove confirmation. */
  confirmTarget(): { entity: Entity; name: string; coins: number; canStore: boolean; fixed: boolean } | null {
    return this.ui.confirmId ? this.confirmTargetFor(this.ui.confirmId) : null;
  }
  confirmTargetFor(id: string): { entity: Entity; name: string; coins: number; canStore: boolean; fixed: boolean } | null {
    const e = findEntity(this.store.state, id);
    if (!e) return null;
    const cat = this.store.catalog;
    if (e.type === 'field') return { entity: e, name: `${cat.fields[e.cropId]?.name ?? ''} field`, coins: 0, canStore: false, fixed: false };
    const def = cat.objects[e.defId];
    return { entity: e, name: def?.name ?? 'item', coins: def?.sellCoins ?? 0, canStore: !def?.fixed, fixed: !!def?.fixed };
  }
  askSell(id: string): void {
    this.sfx('click');
    this.set({ confirmId: id, window: null });
  }
  async confirmSell(): Promise<void> {
    const id = this.ui.confirmId;
    if (!id) return;
    this.set({ confirmId: null });
    if (await this.act({ type: 'SELL', entityId: id })) this.forgetDraft(id);
  }
  async confirmStore(): Promise<void> {
    const id = this.ui.confirmId;
    if (!id) return;
    this.set({ confirmId: null });
    if (await this.act({ type: 'STORE', entityId: id }, 'Put in storage.')) this.forgetDraft(id);
  }

  // ------------------------------------------------------------------ Edit farm
  editStart(): void {
    this.sfx('click');
    this.set({ tool: 'edit', placing: null, edit: { draft: {}, undo: [], selected: null }, hover: null });
    if (this.currentStep()?.doneBy === 'EDIT') this.nextTutorialStep();
  }
  private spotOf(id: string): Spot | null {
    const d = this.ui.edit?.draft[id];
    if (d) return d;
    const e = findEntity(this.store.state, id);
    if (!e) return null;
    return { x: e.x, y: e.y, rot: e.type === 'object' ? e.rot : 0 };
  }
  editSelect(id: string | null): void {
    const ed = this.ui.edit;
    if (!ed || ed.selected === id) return;
    this.set({ edit: { ...ed, selected: id } });
  }
  /** A finger came down on `id` in Edit farm: pick it up (Undo puts it back). */
  private grab: { id: string; dx: number; dy: number } | null = null;
  editGrab(id: string, cell: Point): void {
    const ed = this.ui.edit;
    const at = this.spotOf(id);
    if (!ed || !at) return;
    this.grab = { id, dx: cell.x - at.x, dy: cell.y - at.y };
    this.set({ edit: { ...ed, selected: id, undo: [...ed.undo.slice(-49), ed.draft] } });
  }
  editDragTo(cell: Point): void {
    const ed = this.ui.edit;
    const g = this.grab;
    const at = g ? this.spotOf(g.id) : null;
    const e = g ? findEntity(this.store.state, g.id) : undefined;
    if (!ed || !g || !at || !e) return;
    let x = cell.x - g.dx, y = cell.y - g.dy;
    if (e.type === 'field') {
      x = Math.round(x / PLOT_SIZE) * PLOT_SIZE;
      y = Math.round(y / PLOT_SIZE) * PLOT_SIZE;
    }
    if (x === at.x && y === at.y) return;
    this.set({ edit: { ...ed, draft: { ...ed.draft, [g.id]: { ...at, x, y } } } });
  }
  /** The finger came up. Returns whether anything actually moved during the drag. */
  editDrop(): void {
    const ed = this.ui.edit;
    if (this.grab && ed) {
      const last = ed.undo[ed.undo.length - 1];
      // a tap without a move leaves no Undo step behind
      if (last === ed.draft) this.set({ edit: { ...ed, undo: ed.undo.slice(0, -1) } });
      else this.sfx('place');
    }
    this.grab = null;
  }
  get dragging(): string | null {
    return this.grab?.id ?? null;
  }
  editTurn(): void {
    const ed = this.ui.edit;
    const id = ed?.selected;
    const e = id ? findEntity(this.store.state, id) : undefined;
    const at = id ? this.spotOf(id) : null;
    if (!ed || !e || !at) return;
    const n = turnsOf(e, this.store.catalog);
    if (n < 2) return;
    this.sfx('rotate');
    this.set({ edit: { ...ed, undo: [...ed.undo.slice(-49), ed.draft], draft: { ...ed.draft, [e.id]: { ...at, rot: ((at.rot + 1) % n) as Rotation } } } });
  }
  editCanTurn(): boolean {
    const id = this.ui.edit?.selected;
    const e = id ? findEntity(this.store.state, id) : undefined;
    return !!e && turnsOf(e, this.store.catalog) > 1;
  }
  editUndo(): void {
    const ed = this.ui.edit;
    if (!ed || !ed.undo.length) return;
    this.sfx('click');
    this.set({ edit: { ...ed, draft: ed.undo[ed.undo.length - 1]!, undo: ed.undo.slice(0, -1) } });
  }
  editCancel(): void {
    this.grab = null;
    this.set({ tool: 'multi', edit: null });
  }
  /** Things in the draft that overlap something or hang off the farm (drawn red; Save waits for them). */
  editProblems(): Set<string> {
    const bad = new Set<string>();
    if (!this.ui.edit) return bad;
    const s = this.displayState();
    const cat = this.store.catalog;
    const owner = new Map<number, string>();
    for (const e of s.entities) {
      const r = footprintOf(e, cat);
      if (r.x < 0 || r.y < 0 || r.x + r.w > s.width || r.y + r.h > s.height) bad.add(e.id);
      for (let y = Math.max(0, r.y); y < Math.min(s.height, r.y + r.h); y++) {
        for (let x = Math.max(0, r.x); x < Math.min(s.width, r.x + r.w); x++) {
          const k = y * s.width + x;
          const o = owner.get(k);
          if (o && o !== e.id) {
            bad.add(o);
            bad.add(e.id);
          } else owner.set(k, e.id);
        }
      }
    }
    return bad;
  }
  editChanges(): number {
    const ed = this.ui.edit;
    if (!ed) return 0;
    let n = 0;
    for (const [id, d] of Object.entries(ed.draft)) {
      const e = findEntity(this.store.state, id);
      if (e && (e.x !== d.x || e.y !== d.y || (e.type === 'object' && e.rot !== d.rot))) n++;
    }
    return n;
  }
  async editSave(): Promise<void> {
    const ed = this.ui.edit;
    if (!ed) return;
    if (this.editProblems().size) {
      this.sfx('error');
      this.toast('Some things overlap or stick out (they are red). Move them first.', 'error');
      return;
    }
    const moves = Object.entries(ed.draft)
      .filter(([id, d]) => {
        const e = findEntity(this.store.state, id);
        return e && (e.x !== d.x || e.y !== d.y || (e.type === 'object' && e.rot !== d.rot));
      })
      .map(([entityId, d]) => ({ entityId, ...d }));
    if (moves.length && !(await this.act({ type: 'LAYOUT', moves }, 'Farm saved!'))) return;
    this.editCancel();
  }
  private forgetDraft(id: string): void {
    const ed = this.ui.edit;
    if (!ed || !ed.draft[id]) {
      if (ed?.selected === id) this.set({ edit: { ...ed, selected: null } });
      return;
    }
    const draft = { ...ed.draft };
    delete draft[id];
    this.set({ edit: { ...ed, draft, selected: ed.selected === id ? null : ed.selected } });
  }

  // ------------------------------------------------------------------ events
  private onGameEvents(events: GameEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'stackUnlocked') {
        this.toast('A new haystack! It is in Storage, ready to place.', 'good');
        this.sfx('levelUp');
      } else if (ev.type === 'goal') {
        const g = GOALS.find((x) => x.id === ev.goalId);
        if (g) this.toast(`Goal done: ${g.title}! +${g.coins} coins, +${g.xp} XP`, 'good');
      } else if (ev.type === 'upgraded') {
        this.toast(`${ev.building === 'silo' ? 'Feed Silo' : 'Red Barn'} upgraded!`, 'good');
        this.sfx('levelUp');
      }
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
  private currentStep(): TutorialStep | null {
    const i = this.tutorialStep;
    return i === null ? null : (TUTORIAL_STEPS[i] ?? null);
  }
  private nextTutorialStep(): void {
    const i = this.tutorialStep;
    if (i !== null && !this.store.snapshot.readOnly) void this.setTutorial(i + 1);
  }
  /** The building the tutorial is pointing at, if any. */
  tutorialTarget(): string | null {
    const want = this.currentStep()?.target;
    return want ? (this.roleEntity(want)?.id ?? null) : null;
  }
  async setTutorial(step: number): Promise<void> {
    const done = step >= TUTORIAL_STEPS.length;
    await this.store.dispatch({ type: 'TUTORIAL', step: done ? this.store.state.tutorial.step : step, done });
  }
  skipTutorial(): void {
    void this.setTutorial(TUTORIAL_STEPS.length);
  }

  /** The silo, the barn or the first haystack on the farm. */
  roleEntity(role: 'silo' | 'barn' | 'haystack'): Entity | undefined {
    const cat = this.store.catalog;
    return this.store.state.entities.find((e) => e.type === 'object' && cat.objects[e.defId]?.role === role);
  }

  // ------------------------------------------------------------------ taps
  /** Ghost footprint for a hovered cell. */
  ghostFor(cell: Point, entityId: string | null): Ghost | null {
    const p = this.ui.placing;
    if (p) {
      const it = this.placingItem();
      if (!it) return null;
      const origin = p.at ?? this.placeOrigin(cell);
      const r = footprintAt(it, origin.x, origin.y, p.rot, this.store.catalog);
      const art = this.artFor({ ...it, cropId: p.kind === 'field' ? p.cropId : undefined }, p.rot);
      return { ...r, valid: this.placeValid(origin), mode: 'place', frame: art?.frame, flip: art?.flip };
    }
    if (this.ui.edit) {
      const id = this.ui.edit.selected;
      const e = id ? findEntity(this.displayState(), id) : undefined;
      if (!e) return null;
      return { ...footprintOf(e, this.store.catalog), valid: !this.editProblems().has(e.id), mode: 'place' };
    }
    if (entityId) {
      const e = findEntity(this.store.state, entityId);
      if (!e) return null;
      return { ...footprintOf(e, this.store.catalog), valid: this.wouldAct(e), mode: 'target' };
    }
    return null;
  }

  private wouldAct(e: Entity): boolean {
    if (e.type === 'field') return true;
    const role = this.store.catalog.objects[e.defId]?.role;
    return !!role || !!this.store.catalog.objects[e.defId]?.storageSlots;
  }

  /** A deliberate click or tap (not a drag) on the farm. */
  click(cell: Point, entityId: string | null, touch = false): void {
    const s = this.store.state;
    const cat = this.store.catalog;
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
    if (this.ui.edit) {
      this.editSelect(entityId);
      return;
    }
    const e = entityId ? findEntity(s, entityId) : undefined;
    if (!e) return;
    const rect = footprintOf(e, cat);
    void this.actor?.walkTo(rect);
    if (e.type === 'field') return this.openWindow({ kind: 'field', id: e.id });
    const def = cat.objects[e.defId];
    if (!def) return;
    if (def.role === 'silo') {
      // A full coin bubble: tap to collect, like the classic coin pop. Otherwise open the silo.
      if (this.live().silo.bank >= BUBBLE_COINS && this.currentStep()?.doneBy !== 'OPEN_SILO') {
        void this.act({ type: 'COLLECT_BANK' }).then((ok) => ok && void this.actor?.work('collect', rect));
        return;
      }
      return this.openWindow({ kind: 'silo', id: e.id });
    }
    if (def.role === 'barn') return this.openWindow({ kind: 'barn', id: e.id });
    if (def.role === 'haystack') return this.openWindow({ kind: 'stack', id: e.id });
    if (def.storageSlots) return this.openStorage();
    this.toast(def.name, 'info');
  }
}
