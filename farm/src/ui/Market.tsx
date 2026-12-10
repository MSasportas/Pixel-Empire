import { useEffect, useRef, type ReactNode } from 'react';
import type { CropDef } from '../catalog/types';
import { AtlasThumb } from './AtlasThumb';
import type { MarketTab } from './controller';
import { CashIcon, CloseIcon, CoinIcon, FuelIcon, LockIcon, MiniStar } from './icons';
import { masteryStars, masteryThresholds, nextExpansion } from '../domain/progress';
import { fmt, useController, useFarm, useNow, useUi } from './hooks';
import { cropsWanted } from '../domain/contracts';
import { clockTime } from './Contracts';

const TABS: [MarketTab, string][] = [
  ['seeds', 'Seeds'],
  ['trees', 'Trees'],
  ['animals', 'Animals'],
  ['buildings', 'Buildings'],
  ['decorations', 'Decorations'],
  ['aides', 'Farm Aides'],
];

function MasteryStars({ def }: { def: CropDef }) {
  const c = useController();
  const { state } = useFarm();
  const cfg = c.store.catalog.balance.mastery;
  if (state.level < cfg.unlockLevel) return null;
  const stars = masteryStars(state, def.id);
  const t = masteryThresholds(def, cfg);
  const count = state.mastery[def.id] ?? 0;
  const goal = stars < 3 ? t[stars]! : null;
  return (
    <div className="mastery" title={goal ? `Mastery: ${count} / ${goal} harvests for the next star` : 'Mastered!'}>
      {[0, 1, 2].map((k) => <MiniStar key={k} on={k < stars} />)}
      {goal && <span>{count}/{goal}</span>}
    </div>
  );
}

/** Tag on a seed that an open County Contract asks for: will it be ready in time? */
function OrderTag({ def }: { def: CropDef }) {
  const c = useController();
  const { state } = useFarm();
  const now = useNow(c.store.clock.now);
  const endsAt = cropsWanted(state, now).get(def.id);
  if (endsAt === undefined) return null;
  const readyAt = now + def.growSeconds * 1000;
  if (readyAt > endsAt) return <span className="seed-order slow">Order: too slow, ends {clockTime(endsAt, now)}</span>;
  return <span className="seed-order">Order! Ready {clockTime(readyAt, now)}, ends {clockTime(endsAt, now)}</span>;
}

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
      {!locked && <MasteryStars def={def} />}
      {!locked && <OrderTag def={def} />}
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
  stats: [string, ReactNode][];
}

function ItemCard({ item, playerLevel, coins }: { item: ItemInfo; playerLevel: number; coins: number }) {
  const c = useController();
  const unsold = item.coins === null || item.level === null;
  const locked = !unsold && item.level! > playerLevel;
  const poor = !unsold && coins < item.coins!;
  return (
    <li className={`card${locked || unsold ? ' locked' : ''}`}>
      <div className="card-title">{item.name}</div>
      <div className="card-art"><AtlasThumb frame={item.frame} size={78} alt={item.name} /></div>
      <dl className="card-stats">
        {item.stats.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
        ))}
      </dl>
      {unsold ? (
        <div className="card-buy soon">Not for sale</div>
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

/** Vehicles, fuel and land (spec 5.3 "Farm Aides"). */
function AidesTab() {
  const c = useController();
  const { state } = useFarm();
  const cat = c.store.catalog;
  const next = nextExpansion(state, cat);
  const vehicles = Object.values(cat.objects).filter((o) => o.kind === 'vehicle' && c.hasArt(o.art));
  return (
    <>
      {next ? (
        <li className="card wide">
          <div className="wide-text">
            <div className="card-title">Expand to {next.plots}×{next.plots}</div>
            <p className="small">Room for {next.plots * next.plots} plots (now {state.width / 4}×{state.height / 4}). Everything stays where it is.</p>
          </div>
          <div className="row expand-buy">
            <button className="card-buy" disabled={state.level < next.level || state.coins < next.coins} onClick={() => c.askExpand('coins')}>
              {state.level < next.level ? <><LockIcon /> Level {next.level}</> : <><CoinIcon size={18} /> {fmt(next.coins)}</>}
            </button>
            <button className="card-buy cash" disabled={state.cash < next.cash} onClick={() => c.askExpand('cash')}>
              <CashIcon size={20} /> {next.cash}
            </button>
          </div>
        </li>
      ) : (
        <li className="card wide"><div className="card-title">Your farm is full size</div></li>
      )}
      {vehicles.map((o) => (
        <ItemCard
          key={o.id}
          playerLevel={state.level}
          coins={state.coins}
          item={{ id: o.id, name: o.name, frame: o.art, coins: o.coins, level: o.level, stats: [['', o.blurb ?? ''], ['Fuel', '1 per plot']] }}
        />
      ))}
      {cat.balance.fuelRefills.map((f) => {
        const owned = state.inventory[f.id] ?? 0;
        return (
          <li key={f.id} className="card">
            <div className="card-title">{f.name}</div>
            <div className="card-art fuel"><FuelIcon size={f.fuel >= 150 ? 64 : f.fuel >= 50 ? 52 : 42} /></div>
            <dl className="card-stats">
              <div><dt>Fuel</dt><dd>+{f.fuel}</dd></div>
              <div><dt>You have</dt><dd>{owned}</dd></div>
            </dl>
            <div className="row tight">
              <button className="card-buy cash" disabled={state.cash < f.cash} onClick={() => void c.buyFuel(f.id)}><CashIcon size={18} /> {f.cash}</button>
              {owned > 0 && <button className="card-buy" disabled={!state.vehicle} onClick={() => void c.useFuel(f.id)}>Use</button>}
            </div>
          </li>
        );
      })}
    </>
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
      .filter((p) => p.kind === kind && c.hasArt(kind === 'tree' ? `${p.art}.ready` : p.art))
      .sort((a, b) => (a.level ?? 99) - (b.level ?? 99) || (a.coins ?? 0) - (b.coins ?? 0))
      .map((p) => (
        <ItemCard
          key={p.id}
          playerLevel={state.level}
          coins={state.coins}
          item={{
            id: p.id, name: p.name, frame: kind === 'tree' ? `${p.art}.ready` : p.art, coins: p.coins, level: p.level,
            stats: [
              ['Gives', <><CoinIcon size={14} /> {p.returnCoins}</>],
              ['Every', hours(p.intervalSeconds)],
              ...(p.purchaseXp ? [['XP', `+${p.purchaseXp}`] as [string, ReactNode]] : []),
            ],
          }}
        />
      ));
  } else if (tab === 'aides') {
    body = <AidesTab />;
  } else {
    const kind = tab === 'buildings' ? 'building' : 'decoration';
    body = Object.values(cat.objects)
      .filter((o) => o.kind === kind && !o.rewardOnly)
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
        {ui.pickingVehicleSeed && <div className="market-note">Pick the seed your vehicle will plant.</div>}
        <ul className="cards">{body}</ul>
      </div>
    </div>
  );
}
