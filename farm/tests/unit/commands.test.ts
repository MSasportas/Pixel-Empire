import { describe, expect, it } from 'vitest';
import { classicCatalog as cat } from '../../src/catalog/catalog';
import { applyCommand } from '../../src/application/commands';
import { createStarterFarm } from '../../src/application/farms';
import type { FarmState, PlotEntity } from '../../src/domain/state';

const H = 3600_000;
const t0 = Date.UTC(2026, 0, 1, 12);

function ok(s: FarmState, cmd: Parameters<typeof applyCommand>[1], now: number): FarmState {
  const r = applyCommand(s, cmd, cat, now);
  if (!r.ok) throw new Error(r.message);
  return r.state;
}

describe('starter farm', () => {
  const s = createStarterFarm('f', t0, cat);
  it('matches spec section 6', () => {
    expect(s.coins).toBe(200);
    expect('cash' in s).toBe(false);
    expect(s.level).toBe(1);
    expect(s.width).toBe(48);
    const plots = s.entities as PlotEntity[];
    expect(plots.map((p) => [p.x, p.y])).toEqual([[8, 8], [12, 8], [16, 8], [8, 12], [12, 12], [16, 12]]);
    const phases = plots.map((p) => (p.crop ? (t0 >= p.crop.readyAt ? 'ripe' : 'growing') : 'plowed'));
    expect(phases).toEqual(['ripe', 'ripe', 'growing', 'growing', 'plowed', 'plowed']);
  });
});

describe('farming commands', () => {
  it('harvest, re-plow and plant with correct coins and XP', () => {
    let s = createStarterFarm('f', t0, cat);
    s = ok(s, { type: 'HARVEST', plotId: 'e1' }, t0);
    expect(s.coins).toBe(235);
    expect(s.xp).toBe(0);
    s = ok(s, { type: 'REPLOW', plotId: 'e1' }, t0);
    expect(s.coins).toBe(220);
    expect(s.xp).toBe(1);
    s = ok(s, { type: 'PLANT', plotId: 'e1', cropId: 'strawberry' }, t0);
    expect(s.coins).toBe(210);
    expect(s.xp).toBe(2);
  });

  it('rejects a second harvest, early harvest, double planting and blocked plowing', () => {
    let s = createStarterFarm('f', t0, cat);
    s = ok(s, { type: 'HARVEST', plotId: 'e1' }, t0);
    expect(applyCommand(s, { type: 'HARVEST', plotId: 'e1' }, cat, t0).ok).toBe(false);
    expect(applyCommand(s, { type: 'HARVEST', plotId: 'e3' }, cat, t0)).toMatchObject({ ok: false, reason: 'NOT_READY' });
    s = ok(s, { type: 'PLANT', plotId: 'e5', cropId: 'strawberry' }, t0);
    expect(applyCommand(s, { type: 'PLANT', plotId: 'e5', cropId: 'strawberry' }, cat, t0).ok).toBe(false);
    expect(applyCommand(s, { type: 'PLOW', x: 10, y: 10 }, cat, t0)).toMatchObject({ ok: false, reason: 'BLOCKED' });
    expect(applyCommand(s, { type: 'PLOW', x: 46, y: 0 }, cat, t0)).toMatchObject({ ok: false, reason: 'OUT_OF_BOUNDS' });
    expect(applyCommand(s, { type: 'PLANT', plotId: 'e6', cropId: 'pumpkin' }, cat, t0)).toMatchObject({ ok: false, reason: 'LOCKED' });
  });

  it('never goes negative', () => {
    let s = { ...createStarterFarm('f', t0, cat), coins: 14 };
    expect(applyCommand(s, { type: 'PLOW', x: 20, y: 20 }, cat, t0)).toMatchObject({ ok: false, reason: 'NOT_ENOUGH_COINS' });
    s = { ...s, coins: 9 };
    expect(applyCommand(s, { type: 'PLANT', plotId: 'e5', cropId: 'strawberry' }, cat, t0)).toMatchObject({ ok: false, reason: 'NOT_ENOUGH_COINS' });
  });

  it('spec 7.4 economy example: 100 strawberries', () => {
    // ribbons already earned, so their rewards do not mix into the crop sums
    const achievements = Object.fromEntries(cat.balance.ribbons.map((r) => [r.id, 4]));
    let s: FarmState = { ...createStarterFarm('f', t0, cat), entities: [], coins: 2500, width: 48, height: 48, achievements };
    s = { ...s, width: 40, height: 40 };
    for (let i = 0; i < 100; i++) s = ok(s, { type: 'PLOW', x: (i % 10) * 4, y: Math.floor(i / 10) * 4 }, t0);
    for (const e of s.entities) s = ok(s, { type: 'PLANT', plotId: e.id, cropId: 'strawberry' }, t0);
    // level-ups pay 50 x the new level on top (owner: coins instead of farm cash); kept out of the crop sums
    const lv = (f: FarmState) => Array.from({ length: f.level - 1 }, (_, i) => (i + 2) * cat.balance.levelUpCoinsPerLevel).reduce((a, b) => a + b, 0);
    expect(s.coins).toBe(lv(s));
    expect(s.xp).toBe(200);
    const all = s;
    let full = all;
    for (const e of all.entities) full = ok(full, { type: 'HARVEST', plotId: e.id }, t0 + 4 * H);
    expect(full.coins - lv(full)).toBe(3500);
    // 20 left until they wither
    let partial = all;
    all.entities.forEach((e, i) => {
      if (i >= 20) partial = ok(partial, { type: 'HARVEST', plotId: e.id }, t0 + 4 * H);
    });
    const late = t0 + 10 * H;
    for (const e of all.entities.slice(0, 20)) {
      expect(applyCommand(partial, { type: 'HARVEST', plotId: e.id }, cat, late).ok).toBe(false);
    }
    expect(partial.coins - lv(partial)).toBe(2800);
  });

  it('trees and animals collect once and stay ready without stockpiling', () => {
    const def = cat.producers.apple!;
    let s: FarmState = {
      ...createStarterFarm('f', t0, cat),
      entities: [{ id: 'e1', type: 'producer', defId: 'apple', x: 0, y: 0, cycleStartedAt: t0, facing: 0 }],
    };
    expect(applyCommand(s, { type: 'COLLECT', entityId: 'e1' }, cat, t0 + 71 * H)).toMatchObject({ ok: false, reason: 'NOT_READY' });
    const tenDays = t0 + 240 * H;
    s = ok(s, { type: 'COLLECT', entityId: 'e1' }, tenDays);
    expect(s.coins).toBe(200 + def.returnCoins);
    expect(applyCommand(s, { type: 'COLLECT', entityId: 'e1' }, cat, tenDays).ok).toBe(false);
  });

  it('awards each crossed level exactly once', () => {
    let s = { ...createStarterFarm('f', t0, cat), xp: 29 };
    const r = applyCommand(s, { type: 'PLANT', plotId: 'e5', cropId: 'strawberry' }, cat, t0);
    expect(r.ok && r.events.filter((e) => e.type === 'levelUp')).toEqual([{ type: 'levelUp', level: 2 }]);
    s = r.ok ? r.state : s;
    expect(s.level).toBe(2);
  });
});
