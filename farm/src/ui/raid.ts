import { fedCount } from '../domain/economy';
import { makeRival, tierFor, type RivalFarm } from '../domain/raid/rival';
import { KIND_ORDER, KINDS } from '../domain/raid/rules';
import { RaidSim, type RaidOutcome } from '../domain/raid/sim';
import { NEW_RAID } from '../domain/state';
import type { GameController } from './controller';

/** The Phaser side: shows a raid on screen and steps it. Set by render/game.ts. */
export interface RaidHost {
  start(sim: RaidSim): void;
  stop(): void;
  zoomBy(factor: number): void;
  fit(): void;
}

export interface RaidResultView {
  outcome: RaidOutcome;
  coins: number;
  hay: number;
  xp: number;
  ate: number;
  ribbons: number;
}

export interface RaidView {
  farm: RivalFarm;
  phase: 'scout' | 'raid' | 'over';
  /** Animal kind dropped by the next tap. */
  sel: string | null;
  left: Record<string, number>;
  found: number;
  seconds: number;
  result: RaidResultView | null;
  /** Saving the result. */
  busy: boolean;
}

/**
 * Raids on computer farms: picks the farm, runs the raid in a RaidSim, and turns its outcome into the
 * START_RAID and RAID_RESULT commands. The raid's animals and defenses never touch the saved farm directly.
 */
export class RaidController {
  view: RaidView | null = null;
  sim: RaidSim | null = null;
  host: RaidHost | null = null;
  private listeners = new Set<() => void>();
  private lastSecond = -1;

  constructor(private readonly game: GameController) {}

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getSnapshot = (): RaidView | null => this.view;

  private set(v: RaidView | null): void {
    this.view = v;
    for (const l of this.listeners) l();
  }

  /** Animals that may go on a raid now: the fed ones. */
  army(): Record<string, number> {
    const s = this.game.live();
    const out: Record<string, number> = {};
    for (const k of KIND_ORDER) {
      const n = fedCount(s, this.game.store.catalog, k);
      if (n > 0) out[k] = n;
    }
    return out;
  }

  /** Milliseconds until the animals have rested (0 = ready). */
  restLeft(now = this.game.store.clock.now()): number {
    return Math.max(0, (this.game.store.state.raid ?? NEW_RAID).readyAt - now);
  }

  /** Why a raid can't start now, or null. */
  blocker(): string | null {
    if (this.game.store.snapshot.readOnly) return 'This tab is view only.';
    if (this.restLeft() > 0) return 'Your animals are resting after the last raid.';
    if (!Object.keys(this.army()).length) return 'You need fed animals to raid. Buy some in the barn.';
    return null;
  }

  /** Look at the next computer farm. */
  open(): void {
    const why = this.blocker();
    if (why) {
      this.game.sfx('error');
      this.game.toast(why, 'error');
      return;
    }
    this.game.closeModals();
    this.game.sfx('click');
    this.scout();
  }

  private scout(): void {
    const s = this.game.store.state;
    const farm = makeRival((s.raid ?? NEW_RAID).seed, tierFor(s.level));
    const army = this.army();
    this.sim = new RaidSim(farm, army);
    this.host?.start(this.sim);
    this.lastSecond = -1;
    this.set({ farm, phase: 'scout', sel: KIND_ORDER.find((k) => army[k]) ?? null, left: { ...army }, found: 0, seconds: this.sim.t, result: null, busy: false });
  }

  /** Skip this farm (costs a few coins) and scout the next one. */
  async next(): Promise<void> {
    if (!this.view || this.view.phase !== 'scout') return;
    if (await this.game.act({ type: 'NEXT_RIVAL' })) this.scout();
  }

  select(kind: string): void {
    if (this.view && (this.view.left[kind] ?? 0) > 0) this.set({ ...this.view, sel: kind });
  }

  /** A tap on the raid map (raid units). Returns whether an animal was dropped. */
  drop(x: number, y: number): boolean {
    const v = this.view, sim = this.sim;
    if (!v || !sim || v.phase === 'over' || v.busy || !v.sel) return false;
    if (!RaidSim.inDropZone(x, y)) return false;
    if (v.phase === 'scout') void this.begin();
    if (!sim.drop(v.sel, x, y)) return false;
    const left = { ...sim.left };
    const sel = (left[v.sel] ?? 0) > 0 ? v.sel : (KIND_ORDER.find((k) => (left[k] ?? 0) > 0) ?? null);
    this.set({ ...v, phase: 'raid', left, sel });
    return true;
  }

  /** The first drop starts the raid for good (the animals will need a rest afterwards). */
  private async begin(): Promise<void> {
    const r = await this.game.store.dispatch({ type: 'START_RAID' });
    if (!r.ok) {
      this.game.toast(r.message, 'error');
      this.sim?.end('ended');
    }
  }

  end(): void {
    this.sim?.end('ended');
    this.tick();
  }

  /** Called by the scene after each step: keeps the timer and needle count fresh, and settles the end. */
  tick(): void {
    const v = this.view, sim = this.sim;
    if (!v || !sim) return;
    const sec = Math.ceil(sim.t);
    if (sim.phase === 'over' && v.phase !== 'over') {
      this.set({ ...v, phase: 'over', found: sim.found, seconds: sec, busy: true });
      void this.finish();
      return;
    }
    if (sec !== this.lastSecond || sim.found !== v.found) {
      this.lastSecond = sec;
      this.set({ ...v, found: sim.found, seconds: sec });
    }
  }

  private async finish(): Promise<void> {
    const sim = this.sim!;
    const outcome = sim.outcome();
    const before = this.game.store.state;
    const r = await this.game.store.dispatch({ type: 'RAID_RESULT', found: outcome.found, sent: outcome.sent, lost: outcome.lost });
    if (!r.ok) {
      this.game.toast(r.message, 'error');
      this.set(this.view && { ...this.view, busy: false, result: { outcome, coins: 0, hay: 0, xp: 0, ate: 0, ribbons: 0 } });
      return;
    }
    const ev = r.events.find((e) => e.type === 'raid');
    const after = this.game.store.state;
    const result: RaidResultView = {
      outcome,
      coins: ev && ev.type === 'raid' ? ev.coins : 0,
      hay: ev && ev.type === 'raid' ? ev.hay : 0,
      ate: ev && ev.type === 'raid' ? ev.ate : 0,
      xp: after.xp - before.xp,
      ribbons: outcome.found,
    };
    this.game.sfx(outcome.found ? 'levelUp' : 'click');
    this.set(this.view && { ...this.view, busy: false, result });
  }

  /** Leave the raid screen and go back to the farm. */
  close(): void {
    if (this.view?.phase === 'raid') return;
    this.host?.stop();
    this.sim = null;
    this.set(null);
  }

  kindName(k: string): string {
    return this.game.store.catalog.animals[k]?.name ?? k;
  }
}

/** Raid map units to farm grid cells. */
export const RAID_CELL = 20;
export { KINDS };
