import { findEntity, storageCapacity } from '../application/world';
import { cropProgress, plotPhase, witherWarning } from '../domain/crops';
import { producerReadyAt } from '../domain/producers';
import { formatDuration, useController, useFarm, useNow, useUi } from './hooks';
import { isDone, isOpen, SLOTS } from '../domain/contracts';
import type { Contract } from '../domain/state';
import { emptyAt, pendingCoins, settleKitchen, tierOf } from '../domain/kitchen';

/** Hover info: what it is, how long until ready, and what it pays. */
export function Tooltip() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  const now = useNow(c.store.clock.now);
  const h = ui.hover;
  if (!h || ui.market || ui.settingsOpen || ui.placing || ui.storageOpen || ui.confirmId || ui.buildingId || ui.itemsOpen) return null;
  const e = h.entityId ? findEntity(state, h.entityId) : undefined;
  const cat = c.store.catalog;
  let title: string | null = null;
  let lines: string[] = [];
  let tone = '';
  if (!e) {
    if (ui.tool === 'plow') {
      title = 'Plow';
      lines = [`${cat.balance.plowCost} coins, +${cat.balance.plowXp} XP`];
    }
  } else if (e.type === 'plot') {
    const ph = plotPhase(e, now);
    const def = e.crop ? cat.crops[e.crop.cropId] : undefined;
    if (!e.crop || !def) {
      title = ph === 'fallow' ? 'Empty plot' : 'Plowed plot';
      lines = [ph === 'fallow' ? 'Plow it again to plant' : 'Ready for seeds'];
    } else if (ph === 'growing') {
      title = def.name;
      lines = [`${Math.floor(cropProgress(e.crop, now) * 100)}% grown`, `Ready in ${formatDuration(e.crop.readyAt - now)}`, `Sells for ${e.crop.harvestCoins} coins`];
    } else if (ph === 'ripe') {
      title = `${def.name} — ready!`;
      tone = witherWarning(e.crop, now) ? 'warn' : 'good';
      lines = [`Harvest for ${e.crop.harvestCoins} coins`, witherWarning(e.crop, now) ? `Withers in ${formatDuration(e.crop.witherAt - now)}!` : `Withers in ${formatDuration(e.crop.witherAt - now)}`];
    } else {
      title = `Withered ${def.name.toLowerCase()}`;
      tone = 'bad';
      lines = ['Plow to clear the plot'];
    }
  } else if (e.type === 'producer') {
    const def = cat.producers[e.defId];
    if (def) {
      const at = producerReadyAt(e, def);
      title = def.name;
      if (now >= at) {
        tone = 'good';
        lines = [`Collect ${def.product}: ${def.returnCoins} coins`];
      } else lines = [`${def.product[0]!.toUpperCase()}${def.product.slice(1)} in ${formatDuration(at - now)}`, `Worth ${def.returnCoins} coins`];
    }
  } else {
    const def = cat.objects[e.defId];
    title = def?.name ?? null;
    if (def?.storageSlots) lines = [`Storage: ${state.storage.length} / ${storageCapacity(state, cat)}`, 'Click to open'];
    if (def && e.build) {
      title = `${def.name} (building site)`;
      lines = ['Add boards, nails and bricks to finish it', 'Click to open'];
    } else if (def?.housing) {
      const occ = e.occupants ?? [];
      const ready = occ.filter((o) => { const d = cat.producers[o.defId]; return d && now >= producerReadyAt(o, d); });
      tone = ready.length ? 'good' : '';
      lines = [`${occ.length} / ${def.housing.capacity} inside`, ready.length ? `${ready.length} ready: click to collect` : 'Click to open'];
    } else if (def?.restaurantTier !== undefined && state.farmBiz) {
      const biz = state.farmBiz, cfg = cat.balance.farmBiz;
      const coins = pendingCoins(biz, cfg, now);
      const until = emptyAt(biz, cfg, now);
      const ready = coins >= cfg.bubbleCoins;
      tone = ready ? 'good' : '';
      lines = [
        ready ? `${coins} coins: click to collect` : 'Click to open',
        until ? `Crops last ${formatDuration(until - now)}` : 'No crops: harvest to stock it',
        `${settleKitchen(biz, cfg, now).stock.length} / ${tierOf(biz, cfg).capacity} crops`,
      ];
    } else if (def?.contractBoard) {
      const open = SLOTS.map((k) => state.contracts?.slots[k]).filter((o): o is Contract => !!o);
      const ready = open.filter(isDone).length;
      const live = open.filter((o) => isOpen(o, now)).length;
      tone = ready ? 'good' : '';
      lines = [ready ? `${ready} filled: click to claim` : live ? `${live} open order${live === 1 ? '' : 's'}` : 'New orders on the way', 'Click to open'];
    } else if (def?.recipes) {
      const r = e.craft ? cat.recipes[e.craft.recipeId] : undefined;
      if (e.craft && r) {
        tone = now >= e.craft.readyAt ? 'good' : '';
        lines = [now >= e.craft.readyAt ? `${r.name} ready: click to collect` : `${r.name} in ${formatDuration(e.craft.readyAt - now)}`];
      } else lines = ['Nothing cooking', 'Click to make something'];
    }
  }
  if (!title) return null;
  const left = Math.min(h.sx + 18, window.innerWidth - 200);
  return (
    <div className={`tooltip ${tone}`} style={{ left, top: h.sy + 14 }} role="tooltip">
      <b>{title}</b>
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </div>
  );
}
