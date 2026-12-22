import { useEffect, useRef, type ReactNode } from 'react';
import type { FieldCropDef } from '../catalog/types';
import { AtlasThumb } from './AtlasThumb';
import type { MarketTab } from './controller';
import { CloseIcon, CoinIcon, LockIcon } from './icons';
import { nextExpansion } from '../domain/progress';
import { armySpace, barnTier, fieldsAllowed } from '../domain/economy';
import { fmt, useController, useFarm, useUi } from './hooks';

const TABS: [MarketTab, string][] = [
  ['fields', 'Fields'],
  ['animals', 'Animals'],
  ['buildings', 'Buildings'],
  ['decorations', 'Decorations'],
  ['land', 'Land'],
];

const per = (n: number) => (Number.isInteger(n) ? fmt(n) : n.toFixed(1));

function FieldCard({ def, level, coins, full }: { def: FieldCropDef; level: number; coins: number; full: boolean }) {
  const c = useController();
  const locked = def.level > level;
  const eaters = Object.values(c.store.catalog.animals).filter((a) => a.eats === def.id).map((a) => a.name);
  return (
    <li className={`card${locked ? ' locked' : ''}`}>
      <div className="card-title">{def.name}</div>
      <div className="card-art"><AtlasThumb frame={`icon.crop.${def.id}`} size={78} alt={def.name} /></div>
      <dl className="card-stats">
        <div><dt>Makes</dt><dd>{per(def.perHour)} an hour</dd></div>
        <div><dt>{def.hay ? 'Fills' : 'Feeds'}</dt><dd>{def.hay ? 'Haystacks' : eaters.join(', ') || 'Silo'}</dd></div>
        <div><dt>XP</dt><dd>+{def.xp}</dd></div>
      </dl>
      {locked ? (
        <div className="card-buy locked"><LockIcon /> Level {def.level}</div>
      ) : (
        <button className="card-buy" disabled={full || coins < def.setupCoins} title={full ? 'All your fields are used. Level up for one more.' : coins < def.setupCoins ? 'Not enough coins' : `Place a ${def.name.toLowerCase()} field`} onClick={() => c.startField(def.id)}>
          <CoinIcon size={18} /> {fmt(def.setupCoins)}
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

function ItemCard({ item, playerLevel, coins, onBuy, blocked }: { item: ItemInfo; playerLevel: number; coins: number; onBuy?: () => void; blocked?: string }) {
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
        <button className="card-buy" disabled={poor || !!blocked} title={blocked ?? (poor ? 'Not enough coins' : `Buy ${item.name}`)} onClick={onBuy ?? (() => c.startBuy(item.id))}>
          <CoinIcon size={18} /> {fmt(item.coins!)}
        </button>
      )}
    </li>
  );
}

function LandTab() {
  const c = useController();
  const { state } = useFarm();
  const next = nextExpansion(state, c.store.catalog);
  if (!next) return <li className="card wide"><div className="card-title">Your farm is full size</div></li>;
  return (
    <li className="card wide">
      <div className="wide-text">
        <div className="card-title">Expand to {next.plots}×{next.plots}</div>
        <p className="small">Room for {next.plots * next.plots} fields (now {state.width / 4}×{state.height / 4}). Everything stays where it is.</p>
      </div>
      <div className="row expand-buy">
        <button className="card-buy" disabled={state.level < next.level || state.coins < next.coins} onClick={() => c.askExpand()}>
          {state.level < next.level ? <><LockIcon /> Level {next.level}</> : <><CoinIcon size={18} /> {fmt(next.coins)}</>}
        </button>
      </div>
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
  if (tab === 'fields') {
    const have = state.entities.filter((e) => e.type === 'field').length;
    const max = fieldsAllowed(state.level, cat);
    body = [
      <li key="limit" className={`card wide field-limit${have >= max ? ' full' : ''}`}>
        <div className="wide-text">
          <div className="card-title">Fields: {have} of {max}</div>
          <p className="small">{have >= max ? `That's all for level ${state.level}. ` : ''}You get 1 more field every time you level up. Tap a field on your farm to switch its crop.</p>
        </div>
      </li>,
      ...Object.values(cat.fields)
        .sort((a, b) => a.level - b.level || a.setupCoins - b.setupCoins)
        .map((d) => <FieldCard key={d.id} def={d} level={state.level} coins={state.coins} full={have >= max} />),
    ];
  } else if (tab === 'animals') {
    const room = barnTier(state, cat).size - armySpace(state, cat);
    body = Object.values(cat.animals)
      .sort((a, b) => a.level - b.level)
      .map((a) => (
        <ItemCard
          key={a.id}
          playerLevel={state.level}
          coins={state.coins}
          blocked={a.space > room ? 'The barn is full. Upgrade it for more room.' : undefined}
          onBuy={() => void c.act({ type: 'BUY_ANIMAL', animalId: a.id, count: 1 }, `A ${a.name.toLowerCase()} moved into your barn!`)}
          item={{
            id: a.id, name: a.name, frame: a.art, coins: a.coins, level: a.level,
            stats: [
              ['Eats', `${cat.fields[a.eats]?.name ?? a.eats} ${per(a.upkeepPerHour)}/h`],
              ['Space', String(a.space)],
              ['You have', String(state.army[a.id] ?? 0)],
            ],
          }}
        />
      ));
  } else if (tab === 'land') {
    body = <LandTab />;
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
