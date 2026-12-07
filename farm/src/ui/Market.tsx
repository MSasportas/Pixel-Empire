import { useEffect, useRef, type ReactNode } from 'react';
import type { CropDef } from '../catalog/types';
import { AtlasThumb } from './AtlasThumb';
import type { MarketTab } from './controller';
import { CloseIcon, CoinIcon, LockIcon } from './icons';
import { fmt, useController, useFarm, useUi } from './hooks';

const TABS: [MarketTab, string][] = [
  ['seeds', 'Seeds'],
  ['trees', 'Trees'],
  ['animals', 'Animals'],
  ['buildings', 'Buildings'],
  ['decorations', 'Decorations'],
];

function SeedCard({ def, level, coins }: { def: CropDef; level: number; coins: number }) {
  const c = useController();
  const locked = def.level > level;
  const poor = coins < def.seedCost;
  const art = `icon.${def.art}`;
  return (
    <li className={`card${locked ? ' locked' : ''}`}>
      <div className="card-title">{def.name}</div>
      <div className="card-art">
        <AtlasThumb frame={art} size={78} alt={def.name} />
      </div>
      <dl className="card-stats">
        <div><dt>Sells for</dt><dd><CoinIcon size={14} /> {def.harvestCoins}</dd></div>
        <div><dt>Grows in</dt><dd>{def.growLabel}</dd></div>
        <div><dt>XP</dt><dd>+{def.seedXp}</dd></div>
      </dl>
      {locked ? (
        <div className="card-buy locked"><LockIcon /> Level {def.level}</div>
      ) : (
        <button className="card-buy" disabled={poor} title={poor ? 'Not enough coins' : undefined} onClick={() => c.chooseSeed(def.id)}>
          <CoinIcon size={18} /> {def.seedCost}
        </button>
      )}
    </li>
  );
}

interface ItemInfo {
  id: string;
  name: string;
  frame: string;
  coins: number | null;
  level: number | null;
  giftLevel?: number;
  stats: [string, ReactNode][];
}

function ItemCard({ item, playerLevel, coins }: { item: ItemInfo; playerLevel: number; coins: number }) {
  const c = useController();
  const gift = item.coins === null || item.level === null;
  const locked = !gift && item.level! > playerLevel;
  const poor = !gift && coins < item.coins!;
  return (
    <li className={`card${locked || gift ? ' locked' : ''}`}>
      <div className="card-title">{item.name}</div>
      <div className="card-art"><AtlasThumb frame={item.frame} size={78} alt={item.name} /></div>
      <dl className="card-stats">
        {item.stats.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {gift ? (
        <div className="card-buy soon" title="Gifts arrive in a later milestone">Gift only</div>
      ) : locked ? (
        <div className="card-buy locked"><LockIcon /> Level {item.level}</div>
      ) : (
        <button className="card-buy" disabled={poor} title={poor ? 'Not enough coins' : `Buy ${item.name}`} onClick={() => c.startBuy(item.id)}>
          <CoinIcon size={18} /> {fmt(item.coins!)}
        </button>
      )}
    </li>
  );
}

const hours = (s: number) => (s % 86400 === 0 ? `${s / 86400} day${s === 86400 ? '' : 's'}` : `${s / 3600} hours`);

export function Market() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[role=tab][aria-selected=true]')?.focus();
  }, [ui.market]);
  if (!ui.market) return null;
  const cat = c.store.catalog;
  const tab = ui.market;
  let body;
  if (tab === 'seeds') {
    const crops = Object.values(cat.crops).sort((a, b) => a.level - b.level || a.seedCost - b.seedCost);
    const ready = crops.filter((d) => c.hasArt(`icon.${d.art}`));
    const pending = crops.length - ready.length;
    body = [
      ...ready.map((d) => <SeedCard key={d.id} def={d} level={state.level} coins={state.coins} />),
      pending > 0 && (
        <li key="pending" className="card pending">
          <div className="card-title">{pending} more seeds</div>
          <p className="small">Drawn after the art style is approved.</p>
        </li>
      ),
    ];
  } else if (tab === 'trees' || tab === 'animals') {
    const kind = tab === 'trees' ? 'tree' : 'animal';
    body = Object.values(cat.producers)
      .filter((p) => p.kind === kind && c.hasArt(kind === 'tree' ? `${p.art}.ready` : p.art))
      .sort((a, b) => (a.level ?? a.giftLevel ?? 99) - (b.level ?? b.giftLevel ?? 99) || (a.coins ?? 0) - (b.coins ?? 0))
      .map((p) => (
        <ItemCard
          key={p.id}
          playerLevel={state.level}
          coins={state.coins}
          item={{
            id: p.id, name: p.name, frame: kind === 'tree' ? `${p.art}.ready` : p.art, coins: p.coins, level: p.level, giftLevel: p.giftLevel,
            stats: [
              ['Gives', <><CoinIcon size={14} /> {p.returnCoins}</>],
              ['Every', hours(p.intervalSeconds)],
              ...(p.purchaseXp ? [['XP', `+${p.purchaseXp}`] as [string, ReactNode]] : []),
            ],
          }}
        />
      ));
  } else {
    const kind = tab === 'buildings' ? 'building' : 'decoration';
    body = Object.values(cat.objects)
      .filter((o) => o.kind === kind)
      .map((o) => ({ o, frame: o.rotation === 'variants' ? `${o.art}.0` : o.art }))
      .filter(({ frame }) => c.hasArt(frame))
      .sort((a, b) => a.o.level - b.o.level || a.o.coins - b.o.coins)
      .map(({ o, frame }) => (
        <ItemCard
          key={o.id}
          playerLevel={state.level}
          coins={state.coins}
          item={{
            id: o.id, name: o.name, frame, coins: o.coins, level: o.level,
            stats: [
              ['Size', `${o.footprint.w}×${o.footprint.h}`],
              ...(o.purchaseXp ? [['XP', `+${o.purchaseXp}`] as [string, ReactNode]] : []),
              ...(o.blurb ? [['', o.blurb] as [string, ReactNode]] : []),
            ],
          }}
        />
      ));
  }
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal market" role="dialog" aria-modal="true" aria-label="Market" ref={ref}>
        <div className="modal-head">
          <h2>Market</h2>
          {ui.pendingPlotId && <span className="hint">Pick a seed to plant</span>}
          <button className="close" onClick={() => c.closeModals()} aria-label="Close market"><CloseIcon /></button>
        </div>
        <div className="tabs" role="tablist">
          {TABS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => c.openMarket(id)}>
              {label}
            </button>
          ))}
        </div>
        <ul className="cards">{body}</ul>
      </div>
    </div>
  );
}
