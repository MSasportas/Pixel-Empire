import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { createStarterFarm } from '../../src/application/farms';
import { GameStore, makeEnvelope } from '../../src/application/store';
import { ManualClock } from '../../src/domain/clock';
import { FallbackSaveRepository } from '../../src/persistence/fallback';
import { IndexedDbSaveRepository } from '../../src/persistence/indexeddb';
import { MemorySaveRepository, StaleRevisionError, type SaveRepository } from '../../src/persistence/repository';

const t0 = Date.UTC(2026, 0, 1, 12);

describe('storage recovery', () => {
  it('reopens the database when the browser closed the connection', async () => {
    const repo = new IndexedDbSaveRepository(new IDBFactory());
    const env = makeEnvelope(createStarterFarm('f', t0, cat), cat.version, 0, t0);
    await repo.save(env, null);
    const db = await (repo as unknown as { dbPromise: Promise<IDBDatabase> }).dbPromise;
    db.close(); // what iOS does under us
    await repo.save({ ...env, revision: 1 }, 0);
    expect((await repo.load('f'))?.revision).toBe(1);
  });

  it('keeps playing in memory when storage breaks for good, and says so once', async () => {
    let broken = false;
    const inner = new MemorySaveRepository();
    const flaky: SaveRepository = {
      load: (id) => inner.load(id),
      loadBackup: (id) => inner.loadBackup(id),
      save: (e, r) => (broken ? Promise.reject(new Error('The database connection is closing.')) : inner.save(e, r)),
      replace: (e) => inner.replace(e),
    };
    const notices: unknown[] = [];
    const repo = new FallbackSaveRepository(flaky, (r) => notices.push(r));
    const store = await GameStore.open(repo, cat, new ManualClock(t0), 'home', (id, now) => createStarterFarm(id, now, cat));
    broken = true;
    const first = await store.dispatch({ type: 'SETTINGS', patch: { sfxVolume: 0.2 } });
    const second = await store.dispatch({ type: 'SETTINGS', patch: { sfxVolume: 0.3 } });
    expect(first.ok && second.ok).toBe(true);
    expect(store.snapshot.saveStatus).toBe('saved');
    expect(store.state.settings.sfxVolume).toBe(0.3);
    expect(notices).toHaveLength(1);
    expect(repo.inMemory).toBe(true);
  });

  it('still reports another tab changing the farm', async () => {
    const inner = new MemorySaveRepository();
    const repo = new FallbackSaveRepository(inner);
    const env = makeEnvelope(createStarterFarm('f', t0, cat), cat.version, 0, t0);
    await repo.save(env, null);
    await expect(repo.save({ ...env, revision: 1 }, 5)).rejects.toBeInstanceOf(StaleRevisionError);
    expect(repo.inMemory).toBe(false);
  });
});
