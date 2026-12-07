import type { Command, GameEvent } from '../application/commands';
import type { GameStore } from '../application/store';
import { findEntity, footprintOf, PLOT_SIZE, buildOccupancy } from '../application/world';
import { plotPhase } from '../domain/crops';
import type { Rect } from '../domain/footprint';
import type { Point } from '../domain/iso';
import { producerIsReady } from '../domain/producers';
import { formatDuration } from './format';
import { TUTORIAL_STEPS } from './tutorialSteps';

export type Tool = 'multi' | 'plow' | 'seed';
export type MarketTab = 'seeds' | 'trees' | 'animals' | 'buildings' | 'decorations';
export type Sfx = 'plow' | 'plant' | 'harvest' | 'collect' | 'levelUp' | 'error' | 'click';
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
}

const MAX_QUEUE = 30;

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
  };
  private listeners = new Set<() => void>();
  private nextToast = 1;
  private jobs: Job[] = [];
  private working = false;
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
    this.set({ tool, pendingPlotId: tool === 'multi' ? this.ui.pendingPlotId : null });
  }
  openMarket(tab: MarketTab = 'seeds'): void {
    this.sfx('click');
    this.set({ market: tab, settingsOpen: false });
  }
  closeModals(): void {
    this.set({ market: null, settingsOpen: false, pendingPlotId: null, levelUp: null });
  }
  openSettings(): void {
    this.set({ settingsOpen: true, market: null });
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
  cancel(): void {
    if (this.ui.market || this.ui.settingsOpen || this.ui.levelUp) return this.closeModals();
    this.jobs = [];
    this.set({ tool: 'multi', seedId: null, pendingPlotId: null, queued: [] });
  }

  /** Choose a seed in the market. Charges nothing until a plot is planted. */
  chooseSeed(cropId: string): void {
    const pending = this.ui.pendingPlotId;
    this.sfx('click');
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
  private enqueue(job: Job): void {
    if (this.jobs.some((j) => j.key === job.key)) return; // a second click on the same target does nothing
    if (this.jobs.length >= MAX_QUEUE) {
      this.toast('Your farmer has a lot to do already! Wait a moment.', 'info');
      return;
    }
    this.jobs.push(job);
    this.set({ queued: this.jobs.map((j) => j.rect) });
    void this.pump();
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
  click(cell: Point, entityId: string | null): void {
    const s = this.store.state;
    const cat = this.store.catalog;
    const now = this.store.clock.now();
    const e = entityId ? findEntity(s, entityId) : undefined;
    const tool = this.ui.tool;
    const rectOf = () => footprintOf(e!, cat);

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
        if (ph === 'plowed' && this.ui.seedId) return this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'PLANT', plotId: e.id, cropId: this.ui.seedId }, kind: 'plant' });
        if (ph === 'ripe') return this.enqueue({ key: e.id, rect: rectOf(), cmd: { type: 'HARVEST', plotId: e.id }, kind: 'harvest' });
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
    }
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
