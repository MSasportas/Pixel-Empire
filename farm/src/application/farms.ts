import type { Catalog } from '../catalog/types';
import { stackCap } from '../domain/economy';
import { DEFAULT_SETTINGS, type FarmState, type Rotation } from '../domain/state';

function baseFarm(farmId: string, now: number, catalog: Catalog, size: number): FarmState {
  return {
    farmId,
    name: 'My Farm',
    createdAt: now,
    width: size,
    height: size,
    coins: catalog.balance.startingCoins,
    xp: 0,
    level: 1,
    entities: [],
    nextEntityNumber: 1,
    avatar: { x: 7, y: 7, name: 'Farmer' },
    storage: [],
    silo: { stock: {}, bank: 0, settledAt: now },
    army: {},
    tiers: { silo: 0, barn: 0 },
    ribbons: 0,
    stats: {},
    goals: [],
    raid: { seed: 1, readyAt: 0, active: null },
    tutorial: { step: 0, done: false },
    settings: { ...DEFAULT_SETTINGS },
  };
}

class Builder {
  constructor(public s: FarmState) {}
  private id(): string {
    return `e${this.s.nextEntityNumber++}`;
  }
  field(x: number, y: number, cropId: string): void {
    this.s.entities.push({ id: this.id(), type: 'field', x, y, cropId });
  }
  object(defId: string, x: number, y: number, rot: Rotation = 0): void {
    this.s.entities.push({ id: this.id(), type: 'object', defId, x, y, rot });
  }
  stack(x: number, y: number, hay: number, needles: number): void {
    this.s.entities.push({ id: this.id(), type: 'object', defId: 'haystack', x, y, rot: 0, hay, needles });
  }
}

/** New farm (Haystack Raids): barn with 4 chickens, the Feed Silo, two wheat fields, a hay field, two haystacks. */
export function createStarterFarm(farmId: string, now: number, catalog: Catalog): FarmState {
  const b = new Builder(baseFarm(farmId, now, catalog, 48));
  b.object('barn', 30, 6);
  b.object('silo', 26, 9);
  b.field(8, 8, 'wheat');
  b.field(12, 8, 'wheat');
  b.field(8, 12, 'hay');
  b.stack(10, 19, 150, 2);
  b.stack(17, 21, 150, 1);
  b.s.army = { chicken: 4 };
  b.s.silo.stock = { wheat: 120 };
  b.s.avatar = { x: 18, y: 18, name: 'Farmer' };
  return b.s;
}

/** A grown-up farm for art review and screenshots (`?farm=showcase`): level 16, every building and crop. */
export function createShowcaseFarm(farmId: string, now: number, catalog: Catalog): FarmState {
  const b = new Builder(baseFarm(farmId, now, catalog, 64));
  b.s.name = 'Showcase Farm';
  b.s.level = 16;
  b.s.xp = catalog.balance.levelThresholds[15]!;
  b.s.coins = 40000;
  b.s.tiers = { silo: 3, barn: 3 };
  b.object('barn', 40, 6);
  b.object('silo', 34, 8);
  b.object('farmhouse', 50, 16);
  b.object('windmill', 6, 50);
  b.object('pond', 52, 50);
  const crops = ['wheat', 'wheat', 'hay', 'hay', 'pumpkin', 'pumpkin', 'carrot', 'squash'];
  crops.forEach((c, i) => b.field(8 + (i % 4) * 4, 8 + Math.floor(i / 4) * 4, c));
  const cap = stackCap(16, catalog);
  b.stack(10, 30, Math.round(cap * 0.9), 1);
  b.stack(22, 36, Math.round(cap * 0.7), 1);
  b.stack(32, 28, Math.round(cap * 0.5), 1);
  for (let x = 6; x < 30; x++) b.object('fence_straight', x, 26, 0);
  b.object('hay_roll', 30, 44);
  b.object('scarecrow', 18, 22);
  b.s.army = { chicken: 12, pig: 4, goat: 3 };
  b.s.silo.stock = { wheat: 300, pumpkin: 200, carrot: 150, squash: 100, hay: 50 };
  b.s.silo.bank = 420;
  b.s.avatar = { x: 26, y: 20, name: 'Farmer' };
  b.s.tutorial = { step: 0, done: true };
  return b.s;
}

/** The art-review farm (`?farm=reference`) is the showcase farm. */
export const createReferenceFarm = createShowcaseFarm;
