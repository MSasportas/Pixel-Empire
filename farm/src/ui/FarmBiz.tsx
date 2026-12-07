import { useState } from 'react';
import { bizPlaces } from '../application/commands';
import { emptyAt, pendingCoins, settleKitchen, tierOf } from '../domain/kitchen';
import type { Crate, ObjectEntity } from '../domain/state';
import { AtlasThumb } from './AtlasThumb';
import { CoinIcon } from './icons';
import { fmt, formatDuration, useController, useFarm, useNow } from './hooks';

/** Crates grouped by crop, biggest pile first. */
function CratePiles({ crates }: { crates: Crate[] }) {
  const c = useController();
  const counts = new Map<string, number>();
  for (const k of crates) counts.set(k.cropId, (counts.get(k.cropId) ?? 0) + 1);
  if (!counts.size) return null;
  return (
    <ul className="things inline">
      {[...counts].sort((a, b) => b[1] - a[1]).map(([id, n]) => {
        const crop = c.store.catalog.crops[id];
        return (
          <li key={id} className="thing">
            <AtlasThumb frame={`icon.bushel.${id}`} size={44} alt={crop?.name ?? id} />
            <span className="thing-name">{crop?.name ?? id}</span>
            <b className="thing-count">{n}</b>
          </li>
        );
      })}
    </ul>
  );
}

export function RestaurantWindow({ e, Modal }: { e: ObjectEntity; Modal: ModalT }) {
  const c = useController();
  const { state } = useFarm();
  const now = useNow(c.store.clock.now);
  const [busy, setBusy] = useState(false);
  const cfg = c.store.catalog.balance.farmBiz;
  const biz = state.farmBiz;
  if (!biz) return null;
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try { await f(); } finally { setBusy(false); }
  };
  const s = settleKitchen(biz, cfg, now);
  const tier = tierOf(biz, cfg);
  const next = cfg.tiers[biz.tier + 1];
  const coins = pendingCoins(biz, cfg, now);
  const until = emptyAt(biz, cfg, now);
  const head = s.stock[0];
  const headCrop = head ? c.store.catalog.crops[head.cropId] : undefined;
  const placed = bizPlaces(state, c.store.catalog).restaurant?.id === e.id;
  return (
    <Modal label={tier.name} title={tier.name} hint={`${s.stock.length} / ${tier.capacity} crops`}>
      <div className="biz-bubble">
        <AtlasThumb frame="fx.coinbubble" size={56} alt="" />
        <div>
          <b className="biz-coins"><CoinIcon size={18} /> {fmt(coins)}</b>
          <span className="small">
            {head && headCrop ? `Cooking ${headCrop.name.toLowerCase()}. Crops last ${formatDuration((until ?? now) - now)}.` : 'No crops to cook. Harvest some and they come here.'}
          </span>
        </div>
        <button className="btn go" disabled={busy || coins < 1 || !placed} onClick={() => run(() => c.act({ type: 'BIZ_COLLECT', entityId: e.id }))}>Collect</button>
      </div>
      <CratePiles crates={s.stock} />
      <p className="small">
        Every crop you harvest comes here until it holds {tier.capacity}; after that, crops sell at the market as usual.
        It pays <b>{tier.payRate}×</b> the market price and uses one crop every {Math.round(cfg.serveSeconds / 60)} minutes. Coins pile up until you collect them.
      </p>
      {next ? (
        <div className="biz-upgrade">
          <AtlasThumb frame={`building.${next.defId}`} size={64} alt="" />
          <div>
            <b>Upgrade to {next.name}</b>
            <span className="small">Holds {next.capacity} crops and pays {next.payRate}×.</span>
          </div>
          <button className="btn go" disabled={busy || state.coins < next.upgradeCoins} onClick={() => run(() => c.act({ type: 'BIZ_UPGRADE' }, `Your ${next.name} is open!`))}>
            <CoinIcon size={16} /> {fmt(next.upgradeCoins)}
          </button>
        </div>
      ) : <p className="small">This is the biggest restaurant. Well done!</p>}
    </Modal>
  );
}

export type ModalT = (p: { label: string; title: string; hint?: string; children: React.ReactNode; wide?: boolean }) => React.ReactElement;
