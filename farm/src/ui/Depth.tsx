import { useState } from 'react';
import { AtlasThumb } from './AtlasThumb';
import { CloseIcon, CoinIcon } from './icons';
import { fmt, useController, useFarm, useNow, useUi } from './hooks';
import { formatDuration } from './format';
import { findEntity } from '../application/world';
import { materialsNeeded } from '../application/commands';
import { producerIsReady } from '../domain/producers';
import type { ObjectEntity } from '../domain/state';
import { RestaurantWindow } from './FarmBiz';
import { ContractBoardWindow } from './Contracts';

function Modal({ label, title, hint, children, wide }: { label: string; title: string; hint?: string; children: React.ReactNode; wide?: boolean }) {
  const c = useController();
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className={`modal depth${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={label}>
        <div className="modal-head">
          <h2>{title}</h2>
          {hint && <span className="hint">{hint}</span>}
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="depth-body">{children}</div>
      </div>
    </div>
  );
}

/** One counted thing: picture, name, how many. */
function Thing({ frame, name, count, need, children }: { frame: string; name: string; count: number; need?: number; children?: React.ReactNode }) {
  const short = need !== undefined && count < need;
  return (
    <li className={`thing${short ? ' short' : ''}${count === 0 && need === undefined ? ' none' : ''}`}>
      <AtlasThumb frame={frame} size={44} alt={name} />
      <span className="thing-name">{name}</span>
      <b className="thing-count">{need !== undefined ? `${fmt(count)} / ${need}` : fmt(count)}</b>
      {children}
    </li>
  );
}

/** Foundation, housing or crafting building window (spec 8.2, 9.4, 14.1). */
export function BuildingWindow() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  const now = useNow(c.store.clock.now);
  const [busy, setBusy] = useState(false);
  const e = ui.buildingId ? findEntity(state, ui.buildingId) : undefined;
  if (!e || e.type !== 'object') return null;
  const cat = c.store.catalog;
  const def = cat.objects[e.defId];
  if (!def) return null;
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try { await f(); } finally { setBusy(false); }
  };

  if (def.restaurantTier !== undefined) return <RestaurantWindow e={e} Modal={Modal} />;
  if (def.contractBoard) return <ContractBoardWindow e={e} Modal={Modal} />;

  if (e.build && def.construction) {
    const need = materialsNeeded(e as ObjectEntity, cat);
    const missingCoins = Object.entries(need).reduce((sum, [m, n]) => sum + Math.max(0, n - (state.inventory[`mat:${m}`] ?? 0)) * (cat.materials[m]?.coins ?? 0), 0);
    const haveAny = Object.keys(need).some((m) => (state.inventory[`mat:${m}`] ?? 0) > 0);
    return (
      <Modal label={`Build the ${def.name}`} title={`Build the ${def.name}`}>
        <p>Add materials to finish it. You find boards, nails and bricks while harvesting and collecting, or you can buy them.</p>
        <ul className="things">
          {Object.entries(def.construction.materials).map(([m, n]) => {
            const mat = cat.materials[m]!;
            const put = e.build?.[m] ?? 0;
            return <Thing key={m} frame={mat.art} name={`${mat.name} (you have ${state.inventory[`mat:${m}`] ?? 0})`} count={put} need={n} />;
          })}
        </ul>
        <div className="row">
          <button className="btn go" disabled={busy || !haveAny} onClick={() => run(() => c.act({ type: 'BUILD', buildingId: e.id }))}>Use my materials</button>
          <button className="btn" disabled={busy || missingCoins > state.coins} onClick={() => run(() => c.buyMissingAndBuild(e.id))}>
            Buy the rest <CoinIcon size={16} /> {fmt(missingCoins)}
          </button>
        </div>
      </Modal>
    );
  }

  if (def.housing) {
    const occ = e.occupants ?? [];
    const ready = occ.filter((o) => { const d = cat.producers[o.defId]; return d && producerIsReady(o, d, now); });
    const cand = c.houseCandidates(e.id);
    const kinds = def.housing.accepts.includes('tree') ? 'fruit trees' : def.housing.accepts.map((a) => `${(cat.producers[a]?.name ?? a).toLowerCase()}s`).join(', ');
    return (
      <Modal label={def.name} title={def.name} hint={`${occ.length} / ${def.housing.capacity}`}>
        <p>Holds up to {def.housing.capacity} {kinds}. Tap it on the farm to collect from everything inside at once.</p>
        <div className="row">
          <button className="btn go" disabled={busy || !ready.length} onClick={() => run(async () => { await c.act({ type: 'COLLECT', entityId: e.id }); })}>
            Collect {ready.length ? `(${ready.length} ready)` : ''}
          </button>
          <button className="btn" disabled={busy || !cand.length} onClick={() => run(() => c.act({ type: 'HOUSE_ADD', buildingId: e.id, entityIds: cand }, `Moved ${cand.length} in.`))}>
            Move in {cand.length || ''} from the farm
          </button>
        </div>
        {occ.length > 0 && (
          <ul className="things">
            {occ.map((o) => {
              const d = cat.producers[o.defId];
              if (!d) return null;
              const art = c.artFor({ type: 'producer', defId: d.id }, 0);
              const left = o.cycleStartedAt + d.intervalSeconds * 1000 - now;
              return (
                <li key={o.id} className="thing">
                  {art && <AtlasThumb frame={art.frame} size={44} alt={d.name} />}
                  <span className="thing-name">{d.name}</span>
                  <span className="small">{left <= 0 ? 'Ready' : formatDuration(left)}</span>
                  <button className="btn small-btn" onClick={() => c.startTakeOut(e.id, o.id)}>Take out</button>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
    );
  }

  if (def.recipes) {
    const job = e.craft;
    const r = job ? cat.recipes[job.recipeId] : undefined;
    return (
      <Modal label={def.name} title={def.name}>
        {job && r ? (
          <div className="craft-job">
            <AtlasThumb frame={r.art} size={56} alt={r.name} />
            <div>
              <b>{r.name}</b>
              <div className="xp-bar"><span style={{ width: `${Math.min(100, ((now - job.startedAt) / (job.readyAt - job.startedAt)) * 100)}%` }} /></div>
              <span className="small">{now >= job.readyAt ? 'Ready!' : `Ready in ${formatDuration(job.readyAt - now)}`}</span>
            </div>
            <button className="btn go" disabled={busy || now < job.readyAt} onClick={() => run(() => c.act({ type: 'CRAFT_COLLECT', buildingId: e.id }))}>Collect</button>
          </div>
        ) : (
          <p>Pick something to make. It uses bushels, which you sometimes get when you harvest.</p>
        )}
        <ul className="recipes">
          {def.recipes.map((id) => {
            const rec = cat.recipes[id];
            if (!rec) return null;
            const can = !job && Object.entries(rec.inputs).every(([crop, n]) => (state.inventory[`bushel:${crop}`] ?? 0) >= n);
            return (
              <li key={id} className="recipe">
                <AtlasThumb frame={rec.art} size={48} alt={rec.name} />
                <div className="recipe-text">
                  <b>{rec.name}</b>
                  <span className="small">{formatDuration(rec.seconds * 1000)} · sells for {fmt(rec.sellCoins)} · +{rec.xp} XP</span>
                  <ul className="things inline">
                    {Object.entries(rec.inputs).map(([crop, n]) => (
                      <Thing key={crop} frame={`icon.bushel.${crop}`} name={cat.crops[crop]?.name ?? crop} count={state.inventory[`bushel:${crop}`] ?? 0} need={n} />
                    ))}
                  </ul>
                </div>
                <button className="btn go" disabled={busy || !can} onClick={() => run(() => c.act({ type: 'CRAFT_START', buildingId: e.id, recipeId: id }, `Making ${rec.name.toLowerCase()}.`))}>Make</button>
              </li>
            );
          })}
        </ul>
      </Modal>
    );
  }
  return null;
}

type ItemsTab = 'collections' | 'bushels' | 'goods' | 'materials';

/** Everything counted: collections, bushels, crafted goods and building materials. */
export function ItemsWindow() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  const [tab, setTab] = useState<ItemsTab>('collections');
  if (!ui.itemsOpen) return null;
  const cat = c.store.catalog;
  const inv = state.inventory;
  const tabs: [ItemsTab, string][] = [['collections', 'Collections'], ['bushels', 'Bushels'], ['goods', 'Goods'], ['materials', 'Materials']];
  let body: React.ReactNode;
  if (tab === 'collections') {
    body = Object.values(cat.collections).map((col) => {
      const full = col.items.every((it) => (inv[`col:${it.id}`] ?? 0) > 0);
      return (
        <section key={col.id} className="collection">
          <h3>{col.name}</h3>
          <ul className="things grid6">
            {col.items.map((it) => <Thing key={it.id} frame={it.art} name={it.name} count={inv[`col:${it.id}`] ?? 0} />)}
          </ul>
          <div className="row">
            <span className="small">Found while {col.source === 'crop' ? 'harvesting crops' : col.source === 'animal' ? 'collecting from animals' : 'harvesting trees'}. Reward: {fmt(col.reward.coins)} coins, {col.reward.xp} XP{col.reward.fuel ? `, a ${col.reward.fuel} fuel can` : ''}.</span>
            <button className="btn go" disabled={!full} onClick={() => void c.act({ type: 'REDEEM', collectionId: col.id })}>Trade in</button>
          </div>
        </section>
      );
    });
  } else if (tab === 'bushels') {
    const owned = Object.values(cat.crops).filter((d) => (inv[`bushel:${d.id}`] ?? 0) > 0);
    body = owned.length ? (
      <ul className="things grid6">{owned.map((d) => <Thing key={d.id} frame={`icon.bushel.${d.id}`} name={d.name} count={inv[`bushel:${d.id}`]!} />)}</ul>
    ) : <p>No bushels yet. Harvests sometimes give one (about 1 in 10). Bakeries and wineries turn them into goods.</p>;
  } else if (tab === 'goods') {
    const owned = Object.values(cat.recipes).filter((r) => (inv[`good:${r.id}`] ?? 0) > 0);
    body = owned.length ? (
      <ul className="things">
        {owned.map((r) => (
          <Thing key={r.id} frame={r.art} name={r.name} count={inv[`good:${r.id}`]!}>
            <button className="btn small-btn" onClick={() => void c.act({ type: 'SELL_GOOD', recipeId: r.id, count: 1 })}>Sell <CoinIcon size={14} /> {fmt(r.sellCoins)}</button>
          </Thing>
        ))}
      </ul>
    ) : <p>Nothing made yet. Build a bakery (level 15) or a winery (level 17) to make goods from bushels.</p>;
  } else {
    body = (
      <ul className="things">
        {Object.values(cat.materials).map((m) => (
          <Thing key={m.id} frame={m.art} name={m.name} count={inv[`mat:${m.id}`] ?? 0}>
            <button className="btn small-btn" disabled={state.coins < m.coins} onClick={() => void c.act({ type: 'BUY_MATERIAL', materialId: m.id, count: 1 })}>Buy <CoinIcon size={14} /> {fmt(m.coins)}</button>
          </Thing>
        ))}
      </ul>
    );
  }
  return (
    <Modal label="Items" title="Items" wide>
      <div className="tabs inner">
        {tabs.map(([id, label]) => <button key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>)}
      </div>
      <div className="items-body">{body}</div>
    </Modal>
  );
}
