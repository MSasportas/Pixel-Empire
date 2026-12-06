import type { Command } from '../application/commands';
import type { GameStore } from '../application/store';
import { findEntity, footprintOf, PLOT_SIZE, buildOccupancy } from '../application/world';
import { plotPhase } from '../domain/crops';
import { producerIsReady } from '../domain/producers';
import type { Point } from '../domain/iso';

export type Tool = 'multi' | 'plow' | 'seed';
export type MarketTab = 'seeds' | 'trees' | 'animals' | 'buildings' | 'decorations';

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
}

export interface CameraControls {
  zoomBy(factor: number): void;
  fit(): void;
  pan(dx: number, dy: number): void;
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
  };
  private listeners = new Set<() => void>();
  private nextToast = 1;
  camera: CameraControls | null = null;

  constructor(
    readonly store: GameStore,
    private readonly spriteKeys: ReadonlySet<string> = new Set(),
  ) {}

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
    this.set({ tool, pendingPlotId: tool === 'multi' ? this.ui.pendingPlotId : null });
  }
  openMarket(tab: MarketTab = 'seeds'): void {
    this.set({ market: tab, settingsOpen: false });
  }
  closeModals(): void {
    this.set({ market: null, settingsOpen: false, pendingPlotId: null });
  }
  openSettings(): void {
    this.set({ settingsOpen: true, market: null });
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

  /** Escape: close any window, then drop back to the multi-tool. */
  cancel(): void {
    if (this.ui.market || this.ui.settingsOpen) return this.closeModals();
    this.set({ tool: 'multi', seedId: null, pendingPlotId: null });
  }

  /** Choose a seed in the market. Charges nothing until a plot is planted. */
  async chooseSeed(cropId: string): Promise<void> {
    const pending = this.ui.pendingPlotId;
    this.set({ seedId: cropId, tool: 'seed', market: null, pendingPlotId: null });
    if (pending) await this.run({ type: 'PLANT', plotId: pending, cropId });
  }

  toast(text: string, kind: Toast['kind'] = 'info'): void {
    const t = { id: this.nextToast++, text, kind };
    this.set({ toasts: [...this.ui.toasts.slice(-2), t] });
    setTimeout(() => this.set({ toasts: this.ui.toasts.filter((x) => x.id !== t.id) }), kind === 'error' ? 3500 : 2200);
  }

  private async run(cmd: Command): Promise<boolean> {
    const r = await this.store.dispatch(cmd);
    if (!r.ok) this.toast(r.message, 'error');
    return r.ok;
  }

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
      if (this.ui.tool === 'seed') return ph === 'plowed';
      return ph === 'ripe' || ph === 'plowed';
    }
    if (e.type === 'producer') {
      const def = this.store.catalog.producers[e.defId];
      return this.ui.tool === 'multi' && !!def && producerIsReady(e, def, now);
    }
    return false;
  }

  /** A deliberate click (not a drag) on the farm. */
  async click(cell: Point, entityId: string | null): Promise<void> {
    const s = this.store.state;
    const now = this.store.clock.now();
    const e = entityId ? findEntity(s, entityId) : undefined;
    const tool = this.ui.tool;

    if (tool === 'plow') {
      if (!e) {
        const a = this.plotAnchor(cell);
        await this.run({ type: 'PLOW', x: a.x, y: a.y });
      } else if (e.type === 'plot') {
        const ph = plotPhase(e, now);
        if (ph === 'fallow' || ph === 'withered') await this.run({ type: 'REPLOW', plotId: e.id });
        else if (ph !== 'plowed') this.toast('That plot is still in use.', 'info');
      } else this.toast('Something is already there.', 'error');
      return;
    }

    if (tool === 'seed') {
      if (e?.type === 'plot' && plotPhase(e, now) === 'plowed' && this.ui.seedId) {
        await this.run({ type: 'PLANT', plotId: e.id, cropId: this.ui.seedId });
      } else if (e?.type === 'plot' && plotPhase(e, now) === 'ripe') {
        await this.run({ type: 'HARVEST', plotId: e.id });
      } else this.toast('Seeds go on a plowed plot.', 'info');
      return;
    }

    // multi-tool
    if (!e) return;
    if (e.type === 'plot') {
      const ph = plotPhase(e, now);
      if (ph === 'ripe') await this.run({ type: 'HARVEST', plotId: e.id });
      else if (ph === 'plowed') this.set({ market: 'seeds', pendingPlotId: e.id });
      else if (ph === 'fallow' || ph === 'withered') this.toast('Use the plow to get this plot ready again.', 'info');
      else this.toast('Still growing. Check back later!', 'info');
    } else if (e.type === 'producer') {
      const def = this.store.catalog.producers[e.defId];
      if (def && producerIsReady(e, def, now)) await this.run({ type: 'COLLECT', entityId: e.id });
      else this.toast(`The ${def?.name.toLowerCase() ?? 'item'} isn't ready yet.`, 'info');
    }
  }
}
