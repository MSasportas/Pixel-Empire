import { describe, expect, it } from 'vitest';
import lowpoly from '../../public/assets/lowpoly/manifest-lowpoly.json';
import classicSet from '../../public/assets/lowpoly/manifest-classic.json';
import saveV1 from '../fixtures/save-v1.json';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand } from '../../src/application/commands';
import { createReferenceFarm, createStarterFarm } from '../../src/application/farms';
import { makeEnvelope } from '../../src/application/store';
import { migrateAndValidate, SCHEMA_VERSION } from '../../src/persistence/envelope';
import { exportSave, parseImport } from '../../src/persistence/transfer';

const sets = { lowpoly, classic: classicSet } as Record<string, { sprites: Record<string, unknown> }>;
const t0 = Date.UTC(2026, 0, 1, 12);

describe('B6: no missing art', () => {
  it('every crop, tree, animal, object, item and icon in the catalog has a picture', () => {
    const want: string[] = [];
    for (const c of Object.values(cat.crops)) {
      for (const st of ['seeded', 'early', 'mid', 'late', 'ripe', 'withered']) want.push(`${c.art}.${st}`);
      want.push(`icon.crop.${c.id}`, `icon.bushel.${c.id}`);
    }
    for (const p of Object.values(cat.producers)) {
      if (p.kind === 'tree') want.push(`${p.art}.ready`, `${p.art}.growing`);
      else want.push(p.art);
    }
    for (const o of Object.values(cat.objects)) {
      if (o.rotation === 'variants') for (let r = 0; r < o.turns; r++) want.push(`${o.art}.${r}`);
      else want.push(o.art);
      if (o.construction && o.id !== 'stable') want.push(`${o.art}.foundation`);
    }
    for (const m of Object.values(cat.materials)) want.push(m.art);
    for (const r of Object.values(cat.recipes)) want.push(r.art);
    for (const c of Object.values(cat.collections)) for (const it of c.items) want.push(it.art);
    for (const p of ['plot.plowed', 'plot.fallow', 'plot.withered', 'avatar.farmer', 'fx.ready', 'fx.coin', 'fx.xp', 'fx.warn', 'fx.dust']) want.push(p);
    for (const [name, m] of Object.entries(sets)) {
      const missing = want.filter((k) => !(k in m.sprites));
      expect({ name, missing }).toEqual({ name, missing: [] });
    }
  });
});

describe('B6: catalog sanity', () => {
  it('prices, refunds, unlocks and references make sense', () => {
    const maxLevel = cat.balance.levelThresholds.length;
    for (const c of Object.values(cat.crops)) {
      expect(c.level).toBeLessThanOrEqual(maxLevel);
      expect(c.harvestCoins).toBeGreaterThan(0);
    }
    for (const d of [...Object.values(cat.producers), ...Object.values(cat.objects)]) {
      if (d.coins !== null) expect(d.sellCoins).toBeLessThanOrEqual(d.coins);
      if (d.level !== null) expect(d.level).toBeLessThanOrEqual(maxLevel);
    }
    for (const o of Object.values(cat.objects)) {
      for (const m of Object.keys(o.construction?.materials ?? {})) expect(cat.materials[m]).toBeDefined();
      for (const r of o.recipes ?? []) expect(cat.recipes[r]).toBeDefined();
      for (const a of o.housing?.accepts ?? []) expect(a === 'tree' || !!cat.producers[a]).toBe(true);
    }
    for (const r of Object.values(cat.recipes)) for (const crop of Object.keys(r.inputs)) expect(cat.crops[crop]).toBeDefined();
    for (const c of Object.values(cat.collections)) expect(c.items).toHaveLength(6);
    // buying and selling straight back never makes coins
    for (const d of Object.values(cat.objects)) expect(d.sellCoins).toBeLessThanOrEqual(d.coins);
  });
});

describe('B6: saves', () => {
  it('a format 1 save from B2 still opens and plays', () => {
    const r = migrateAndValidate(JSON.parse(JSON.stringify(saveV1)));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.envelope.schemaVersion).toBe(SCHEMA_VERSION);
    const s = r.envelope.state;
    expect([s.storage, s.giftBox, s.awards, s.stats]).toEqual([[], [], [], {}]);
    const now = r.envelope.savedAt + 60_000;
    const ripe = s.entities.find((e) => e.type === 'plot' && e.crop && e.crop.readyAt <= now);
    expect(ripe).toBeDefined();
    const h = applyCommand(s, { type: 'HARVEST', plotId: ripe!.id }, cat, now);
    expect(h.ok).toBe(true);
  });

  it('export then import gives back the same farm, for the starter and the big reference farm', () => {
    for (const farm of [createStarterFarm('home', t0, cat), createReferenceFarm('reference', t0, cat)]) {
      const env = makeEnvelope(farm, cat.version, 7, t0);
      const back = parseImport(exportSave(env));
      expect(back.ok && back.envelope).toEqual(env);
    }
  });

  it('refuses broken or foreign files with a clear message', () => {
    expect(parseImport('not json')).toEqual({ ok: false, error: "That isn't a farm save. Copy the whole farm code and try again." });
    expect(parseImport(JSON.stringify({ format: 'other-game' }))).toEqual({ ok: false, error: 'That file is not a farm save.' });
    const env = JSON.parse(exportSave(makeEnvelope(createStarterFarm('home', t0, cat), cat.version, 1, t0)));
    env.state.coins = -5;
    expect(parseImport(JSON.stringify(env)).ok).toBe(false);
    env.state.coins = 5;
    env.schemaVersion = SCHEMA_VERSION + 1;
    expect(parseImport(JSON.stringify(env)).ok).toBe(false);
  });
});
