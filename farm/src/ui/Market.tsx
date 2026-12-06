import { useEffect, useRef } from 'react';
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
        <button className="card-buy" disabled={poor} title={poor ? 'Not enough coins' : undefined} onClick={() => void c.chooseSeed(def.id)}>
          <CoinIcon size={18} /> {def.seedCost}
        </button>
      )}
    </li>
  );
}

function ItemCard({ name, frame, price, level, playerLevel }: { name: string; frame: string; price: number | null; level: number | null; playerLevel: number }) {
  const locked = level !== null && level > playerLevel;
  return (
    <li className={`card${locked ? ' locked' : ''}`}>
      <div className="card-title">{name}</div>
      <div className="card-art"><AtlasThumb frame={frame} size={78} alt={name} /></div>
      <dl className="card-stats"><div><dt>Price</dt><dd>{price === null ? 'Gift only' : <><CoinIcon size={14} /> {fmt(price)}</>}</dd></div></dl>
      <div className="card-buy soon" title="Buying and placing things arrives with milestone B3">{locked ? <><LockIcon /> Level {level}</> : 'Coming soon'}</div>
    </li>
  );
}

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
      .filter((p) => p.kind === kind)
      .map((p) => <ItemCard key={p.id} name={p.name} frame={kind === 'tree' ? `${p.art}.ready` : p.art} price={p.coins} level={p.level} playerLevel={state.level} />);
  } else {
    const kind = tab === 'buildings' ? 'building' : 'decoration';
    body = Object.values(cat.objects)
      .filter((o) => o.kind === kind)
      .map((o) => <ItemCard key={o.id} name={o.name} frame={o.id === 'fence_straight' ? `${o.art}.0` : o.art} price={o.coins} level={o.level} playerLevel={state.level} />);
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
