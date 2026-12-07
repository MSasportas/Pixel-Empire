import { AtlasThumb } from './AtlasThumb';
import { CloseIcon, CoinIcon, TurnIcon } from './icons';
import { useController, useFarm, useUi } from './hooks';
import { storageCapacity } from '../application/world';

/** Shown while something is being placed: what it is, a hint, Turn and Done. */
export function PlacingBar() {
  const c = useController();
  const ui = useUi();
  useFarm(); // re-render when coins change
  const p = ui.placing;
  if (!p) return null;
  const def = p.kind === 'buy' ? (c.store.catalog.producers[p.defId] ?? c.store.catalog.objects[p.defId]) : null;
  const item = c.placingItem();
  const art = item ? c.artFor(item, p.rot) : null;
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const hint = p.at || !touch ? (touch ? 'Tap the green shape to place it' : 'Click a green spot to place it') : 'Tap where it should go';
  return (
    <div className="placing-bar" role="status">
      {art && <AtlasThumb frame={art.frame} size={44} alt="" />}
      <div className="placing-text">
        <b>{p.kind === 'move' ? `Moving ${c.placingName()}` : p.kind === 'housed' ? `Taking out ${c.placingName()}` : c.placingName()}</b>
        <span>{hint}{def && def.coins !== null ? <> · <CoinIcon size={13} /> {def.coins}</> : null}</span>
      </div>
      {c.canTurn() && (
        <button className="btn" onClick={() => c.rotatePlacing()} aria-label="Turn (R)" title="Turn (R)"><TurnIcon /> Turn</button>
      )}
      <button className="btn go" onClick={() => c.cancel()} title="Done (Esc)">Done</button>
    </div>
  );
}

/** Sell / store / remove, with the price shown before anything happens (spec 9.2). */
export function SellDialog() {
  const c = useController();
  const ui = useUi();
  useFarm();
  if (!ui.confirmId) return null;
  const t = c.confirmTarget();
  if (!t) return null;
  const plot = t.entity.type === 'plot';
  const hasCrop = plot && t.entity.type === 'plot' && !!t.entity.crop;
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal confirm-box" role="dialog" aria-modal="true" aria-label={plot ? 'Remove plot' : `Sell ${t.name}`}>
        <div className="modal-head">
          <h2>{plot ? 'Remove plot?' : `Sell ${t.name}?`}</h2>
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="confirm">
          {plot ? (
            <p>{hasCrop ? 'The crop on it will be lost. ' : ''}You get nothing back for plots, and the grass grows back.</p>
          ) : (
            <p>You get <b><CoinIcon size={15} /> {t.coins}</b> back.{t.canStore ? ' Or keep it in storage for later.' : ''}</p>
          )}
          {t.storeNote && !plot && <p className="small">{t.storeNote}</p>}
          <div className="row">
            <button className="btn danger" autoFocus onClick={() => void c.confirmSell()}>
              {plot ? 'Remove' : <>Sell for <CoinIcon size={16} /> {t.coins}</>}
            </button>
            {!plot && <button className="btn" disabled={!t.canStore} onClick={() => void c.confirmStore()}>Put in storage</button>}
            <button className="btn ghost" onClick={() => c.closeModals()}>Keep it</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Items kept in storage sheds. Tap one to place it on the farm again. */
export function StoragePanel() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  if (!ui.storageOpen) return null;
  const cat = c.store.catalog;
  const cap = storageCapacity(state, cat);
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal storage" role="dialog" aria-modal="true" aria-label="Storage">
        <div className="modal-head">
          <h2>Storage</h2>
          <span className="hint">{state.storage.length} / {cap}</span>
          <button className="close" onClick={() => c.closeModals()} aria-label="Close storage"><CloseIcon /></button>
        </div>
        {state.giftBox.length > 0 && (
          <div className="gift-box">
            <h3>Rewards to place</h3>
            <ul className="cards">
              {state.giftBox.map((it) => {
                const art = c.artFor(it, 0);
                const name = (it.type === 'producer' ? cat.producers[it.defId]?.name : cat.objects[it.defId]?.name) ?? 'Reward';
                return (
                  <li key={it.id} className="card">
                    <div className="card-title">{name}</div>
                    <div className="card-art">{art && <AtlasThumb frame={art.frame} size={70} alt={name} />}</div>
                    <button className="card-buy" onClick={() => c.startPlaceStored(it.id)}>Place</button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {cap === 0 && state.storage.length === 0 ? (
          <div className="confirm"><p>Build a <b>Storage Shed</b> (level 10) to keep things here. Use the Sell tool on an item to store it.</p></div>
        ) : state.storage.length === 0 ? (
          <div className="confirm"><p>Nothing stored yet. Use the Sell tool on an item and pick <b>Put in storage</b>.</p></div>
        ) : (
          <ul className="cards">
            {state.storage.map((it) => {
              const art = c.artFor(it, 0);
              const name = (it.type === 'producer' ? cat.producers[it.defId]?.name : cat.objects[it.defId]?.name) ?? 'Item';
              return (
                <li key={it.id} className="card">
                  <div className="card-title">{name}</div>
                  <div className="card-art">{art && <AtlasThumb frame={art.frame} size={70} alt={name} />}</div>
                  <button className="card-buy" onClick={() => c.startPlaceStored(it.id)}>Place</button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
