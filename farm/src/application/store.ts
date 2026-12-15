import type { Catalog } from '../catalog/types';
import type { Clock } from '../domain/clock';
import type { FarmState } from '../domain/state';
import { migrateAndValidate, SCHEMA_VERSION, type SaveEnvelope } from '../persistence/envelope';
import { StaleRevisionError, type SaveRepository } from '../persistence/repository';
import { applyCommand, type Command, type CommandResult, type GameEvent } from './commands';

export type SaveStatus = 'saved' | 'saving' | 'error' | 'stale' | 'readonly';

export interface StoreSnapshot {
  state: FarmState;
  revision: number;
  saveStatus: SaveStatus;
  saveError: string | null;
  readOnly: boolean;
}

type Listener = (snap: StoreSnapshot) => void;
type EventListener = (events: GameEvent[]) => void;

/**
 * Holds the committed farm. A command is validated, applied, and saved;
 * only after the save succeeds does the new state become visible.
 * Commands run one at a time, so double clicks cannot double-harvest.
 */
export class GameStore {
  private snap: StoreSnapshot;
  private listeners = new Set<Listener>();
  private eventListeners = new Set<EventListener>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly repo: SaveRepository,
    readonly catalog: Catalog,
    readonly clock: Clock,
    envelope: SaveEnvelope,
    readOnly = false,
  ) {
    this.snap = {
      state: envelope.state,
      revision: envelope.revision,
      saveStatus: readOnly ? 'readonly' : 'saved',
      saveError: null,
      readOnly,
    };
  }

  /** Load a farm, or create and save it with `create` if none exists. */
  static async open(
    repo: SaveRepository,
    catalog: Catalog,
    clock: Clock,
    farmId: string,
    create: (farmId: string, now: number) => FarmState,
    readOnly = false,
  ): Promise<GameStore> {
    let env = await repo.load(farmId);
    if (env) {
      const checked = migrateAndValidate(env);
      if (!checked.ok && checked.outdated) {
        // A farm from the old plant-and-harvest game: start over fresh (owner's call). The old save stays as the backup.
        const fresh = makeEnvelope(create(farmId, clock.now()), catalog.version, env.revision + 1, clock.now());
        if (!readOnly) await repo.replace(fresh);
        return new GameStore(repo, catalog, clock, fresh, readOnly);
      }
      if (!checked.ok) throw new SaveLoadError(checked.error);
      env = checked.envelope;
    } else {
      env = makeEnvelope(create(farmId, clock.now()), catalog.version, 0, clock.now());
      if (!readOnly) await repo.save(env, null);
    }
    return new GameStore(repo, catalog, clock, env, readOnly);
  }

  get snapshot(): StoreSnapshot {
    return this.snap;
  }
  get state(): FarmState {
    return this.snap.state;
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  onEvents(fn: EventListener): () => void {
    this.eventListeners.add(fn);
    return () => this.eventListeners.delete(fn);
  }

  private set(patch: Partial<StoreSnapshot>): void {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l(this.snap);
  }

  /** Validate, apply and durably save one command. Resolves with the outcome. */
  dispatch(cmd: Command): Promise<CommandResult> {
    const run = async (): Promise<CommandResult> => {
      if (this.snap.readOnly) return { ok: false, reason: 'WRONG_STATE', message: 'This tab is view-only. Your farm is open in another tab.' };
      if (this.snap.saveStatus === 'stale') return { ok: false, reason: 'WRONG_STATE', message: 'Your farm changed in another tab. Reload to continue.' };
      const now = this.clock.now();
      const result = applyCommand(this.snap.state, cmd, this.catalog, now);
      if (!result.ok) return result;
      const nextRev = this.snap.revision + 1;
      const env = makeEnvelope(result.state, this.catalog.version, nextRev, now);
      this.set({ saveStatus: 'saving' });
      try {
        await this.repo.save(env, this.snap.revision);
      } catch (err) {
        if (err instanceof StaleRevisionError) {
          this.set({ saveStatus: 'stale', saveError: 'Your farm changed in another tab. Reload to continue.' });
          return { ok: false, reason: 'WRONG_STATE', message: 'Your farm changed in another tab. Reload to continue.' };
        }
        console.warn('Save failed', err);
        const message = 'Your farm could not be saved just now. Try that again.';
        this.set({ saveStatus: 'error', saveError: message });
        return { ok: false, reason: 'WRONG_STATE', message };
      }
      this.set({ state: result.state, revision: nextRev, saveStatus: 'saved', saveError: null });
      for (const l of this.eventListeners) l(result.events);
      return result;
    };
    const p = this.queue.then(run, run);
    this.queue = p;
    return p;
  }

  /** View-only tabs pick up changes the writing tab saved. */
  async refresh(): Promise<void> {
    const env = await this.repo.load(this.snap.state.farmId);
    if (!env) return;
    const checked = migrateAndValidate(env);
    if (checked.ok && checked.envelope.revision !== this.snap.revision) {
      this.set({ state: checked.envelope.state, revision: checked.envelope.revision });
    }
  }

  envelope(): SaveEnvelope {
    return makeEnvelope(this.snap.state, this.catalog.version, this.snap.revision, this.clock.now());
  }

  /** Replace the whole farm (import or reset), after the player has confirmed. */
  async replaceFarm(state: FarmState): Promise<void> {
    const nextRev = this.snap.revision + 1;
    const env = makeEnvelope({ ...state, farmId: this.snap.state.farmId }, this.catalog.version, nextRev, this.clock.now());
    await this.repo.replace(env);
    this.set({ state: env.state, revision: nextRev, saveStatus: 'saved', saveError: null });
  }
}

export class SaveLoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SaveLoadError';
  }
}

export function makeEnvelope(state: FarmState, catalogVersion: string, revision: number, now: number): SaveEnvelope {
  return { schemaVersion: SCHEMA_VERSION, catalogVersion, revision, savedAt: now, farmId: state.farmId, state };
}
