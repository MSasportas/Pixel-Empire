import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { raidCatalog as cat } from '../../src/catalog/catalog';
import { createStarterFarm } from '../../src/application/farms';
import { GameStore, makeEnvelope } from '../../src/application/store';
import { ManualClock } from '../../src/domain/clock';
import { migrateAndValidate, SCHEMA_VERSION } from '../../src/persistence/envelope';
import { IndexedDbSaveRepository } from '../../src/persistence/indexeddb';
import { MemorySaveRepository, StaleRevisionError } from '../../src/persistence/repository';
import { exportSave, parseImport } from '../../src/persistence/transfer';

const t0 = Date.UTC(2026, 0, 1, 12);
const H = 3600_000;

describe('save envelope', () => {
  const env = makeEnvelope(createStarterFarm('f', t0, cat), cat.version, 3, t0);
  it('round-trips through export/import', () => {
    const r = parseImport(exportSave(env));
    expect(r.ok && r.envelope).toEqual(env);
  });
  it('refuses newer formats, bad JSON and damaged saves', () => {
    expect(migrateAndValidate({ ...env, schemaVersion: SCHEMA_VERSION + 1 }).ok).toBe(false);
    expect(parseImport('{nope').ok).toBe(false);
    expect(migrateAndValidate({ ...env, state: { ...env.state, coins: -5 } }).ok).toBe(false);
    const dup = { ...env.state, entities: [...env.state.entities, env.state.entities[0]] };
    expect(migrateAndValidate({ ...env, state: dup }).ok).toBe(false);
  });
});

describe('IndexedDB repository', () => {
  it('saves atomically, keeps a backup and rejects stale revisions', async () => {
    const repo = new IndexedDbSaveRepository(new IDBFactory(), 'test');
    const s = createStarterFarm('f', t0, cat);
    await repo.save(makeEnvelope(s, cat.version, 0, t0), null);
    await repo.save(makeEnvelope({ ...s, coins: 1 }, cat.version, 1, t0), 0);
    await expect(repo.save(makeEnvelope({ ...s, coins: 2 }, cat.version, 2, t0), 0)).rejects.toBeInstanceOf(StaleRevisionError);
    expect((await repo.load('f'))?.state.coins).toBe(1);
    expect((await repo.loadBackup('f'))?.revision).toBe(0);
  });
});

describe('game store', () => {
  // The starter farm has a 300-coin chicken to buy and 1,500 coins.
  const buy = { type: 'BUY_ANIMAL', animalId: 'chicken', count: 5 } as const;

  it('a double click buys once', async () => {
    const repo = new MemorySaveRepository();
    const clock = new ManualClock(t0);
    const store = await GameStore.open(repo, cat, clock, 'f', (id, now) => createStarterFarm(id, now, cat));
    const [a, b] = await Promise.all([store.dispatch(buy), store.dispatch(buy)]);
    expect(a.ok).toBe(true);
    expect(b.ok).toBe(false);
    expect(store.state.coins).toBe(0);
    expect((await repo.load('f'))?.state.army.chicken).toBe(9);
  });

  it('a failed save does not change the farm', async () => {
    const repo = new MemorySaveRepository();
    const store = await GameStore.open(repo, cat, new ManualClock(t0), 'f', (id, now) => createStarterFarm(id, now, cat));
    repo.failNext = true;
    const r = await store.dispatch(buy);
    expect(r.ok).toBe(false);
    expect(store.state.coins).toBe(1500);
    expect(store.snapshot.saveStatus).toBe('error');
  });

  it('offline: reopening later settles the fields from the saved time', async () => {
    const repo = new MemorySaveRepository();
    const clock = new ManualClock(t0);
    await GameStore.open(repo, cat, clock, 'f', (id, now) => createStarterFarm(id, now, cat));
    clock.advance(4 * H);
    const store = await GameStore.open(repo, cat, clock, 'f', () => {
      throw new Error('should load, not create');
    });
    expect((await store.dispatch({ type: 'SETTINGS', patch: { sfxVolume: 0.5 } })).ok).toBe(true);
    expect(store.state.silo.stock.wheat).toBeCloseTo(120 + 4 * 40, 5);
  });

  it('an old plant-and-harvest save starts over as a fresh farm', async () => {
    const repo = new MemorySaveRepository();
    const old = { ...makeEnvelope(createStarterFarm('f', t0, cat), cat.version, 7, t0), schemaVersion: 7 };
    await repo.replace(old);
    const store = await GameStore.open(repo, cat, new ManualClock(t0 + H), 'f', (id, now) => createStarterFarm(id, now, cat));
    expect(store.state.createdAt).toBe(t0 + H);
    expect(store.snapshot.revision).toBe(8);
    expect((await repo.load('f'))?.schemaVersion).toBe(SCHEMA_VERSION);
    const imp = migrateAndValidate(old);
    expect(!imp.ok && imp.outdated).toBe(true);
  });

  it('a second tab writing an old revision becomes stale instead of overwriting', async () => {
    const repo = new MemorySaveRepository();
    const clock = new ManualClock(t0);
    const create = (id: string, now: number) => createStarterFarm(id, now, cat);
    const tabA = await GameStore.open(repo, cat, clock, 'f', create);
    const tabB = await GameStore.open(repo, cat, clock, 'f', create);
    expect((await tabA.dispatch(buy)).ok).toBe(true);
    const r = await tabB.dispatch({ type: 'BUY_ANIMAL', animalId: 'chicken', count: 1 });
    expect(r.ok).toBe(false);
    expect(tabB.snapshot.saveStatus).toBe('stale');
    expect((await repo.load('f'))?.state.coins).toBe(0);
  });
});
