import type { FarmBizConfig, RestaurantTierDef } from '../catalog/types';
import type { Crate, FarmBiz } from './state';

/**
 * Farm-to-table restaurant rules (pure). The restaurant uses up one crate every `serveSeconds` and pays
 * the crate's market price times its tier's pay rate, little by little, so coins build up continuously.
 * Everything is derived from timestamps, so nothing runs while the game is closed.
 */

export function tierOf(biz: FarmBiz, cfg: FarmBizConfig): RestaurantTierDef {
  return cfg.tiers[Math.min(biz.tier, cfg.tiers.length - 1)]!;
}

export function crateValue(c: Crate, tier: RestaurantTierDef): number {
  return Math.round(c.coins * tier.payRate);
}

export function newFarmBiz(now: number): FarmBiz {
  return { tier: 0, stock: [], headStartedAt: now, headPaid: 0, banked: 0 };
}

/** Move every crate finished by `now` into the coin bubble. */
export function settleKitchen(biz: FarmBiz, cfg: FarmBizConfig, now: number): FarmBiz {
  const tier = tierOf(biz, cfg);
  const ms = cfg.serveSeconds * 1000;
  let { headStartedAt, headPaid, banked } = biz;
  let i = 0;
  while (i < biz.stock.length && now >= headStartedAt + ms) {
    banked += crateValue(biz.stock[i]!, tier) - headPaid;
    headPaid = 0;
    headStartedAt += ms;
    i++;
  }
  if (i === 0 && biz.stock.length) return biz;
  // Nothing left to use: the clock rests until new crates arrive (addStock restarts it).
  if (i === biz.stock.length) {
    headStartedAt = now;
    headPaid = 0;
  }
  return { ...biz, stock: biz.stock.slice(i), headStartedAt, headPaid, banked };
}

/** How much of the first crate's coins have been earned but not collected. */
function headEarned(biz: FarmBiz, cfg: FarmBizConfig, now: number): number {
  const head = biz.stock[0];
  if (!head) return 0;
  const frac = Math.min(1, Math.max(0, (now - biz.headStartedAt) / (cfg.serveSeconds * 1000)));
  return Math.floor(crateValue(head, tierOf(biz, cfg)) * frac) - biz.headPaid;
}

/** Coins in the bubble right now. */
export function pendingCoins(biz: FarmBiz, cfg: FarmBizConfig, now: number): number {
  const s = settleKitchen(biz, cfg, now);
  return s.banked + Math.max(0, headEarned(s, cfg, now));
}

/** Take the bubble: returns the coins and the restaurant afterwards. */
export function collectKitchen(biz: FarmBiz, cfg: FarmBizConfig, now: number): { biz: FarmBiz; coins: number } {
  const s = settleKitchen(biz, cfg, now);
  const part = Math.max(0, headEarned(s, cfg, now));
  return { biz: { ...s, banked: 0, headPaid: s.headPaid + part }, coins: s.banked + part };
}

/** When the restaurant will run out of crops (null when it has none). */
export function emptyAt(biz: FarmBiz, cfg: FarmBizConfig, now: number): number | null {
  const s = settleKitchen(biz, cfg, now);
  if (!s.stock.length) return null;
  return s.headStartedAt + s.stock.length * cfg.serveSeconds * 1000;
}

/** Room left in the restaurant (after settling). */
export function stockRoom(biz: FarmBiz, cfg: FarmBizConfig): number {
  return Math.max(0, tierOf(biz, cfg).capacity - biz.stock.length);
}

/** Add crates to a settled restaurant. When it was empty, the first new crate starts now. */
export function addStock(biz: FarmBiz, crates: Crate[], now: number): FarmBiz {
  if (!crates.length) return biz;
  const wasEmpty = biz.stock.length === 0;
  return { ...biz, stock: [...biz.stock, ...crates], ...(wasEmpty ? { headStartedAt: now, headPaid: 0 } : {}) };
}
