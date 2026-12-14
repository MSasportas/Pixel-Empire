import { AtlasThumb } from './AtlasThumb';
import { CloseIcon, CoinIcon, TurnIcon } from './icons';
import { fmt, useController, useFarm, useUi } from './hooks';
import { storageCapacity } from '../application/world';

/** Shown while something is being placed: what it is, a hint, Turn and Done. */
export function PlacingBar() {
  const c = useController();
  const ui = useUi();
  useFarm(); // re-render when coins change
  const p = ui.placing;
  if (!p) return null;
  const item = c.placingItem();
  const art = item ? c.artFor({ ...item, cropId: p.kind === 'field' ? p.cropId : undefined }, p.rot) : null;
  const cost = c.placingCost();
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;
  const hint = p.at || !touch ? (touch ? 'Tap the green shape to place it' : 'Click a green spot to place it') : 'Tap where it should go';
  return (
    <div className="placing-bar" role="status">
      {art && <AtlasThumb frame={p.kind === 'field' ? `icon.crop.${p.cropId}` : art.frame} size={44} alt="" />}
      <div className="placing-text">
        <b>{c.placingName()}</b>
        <span>{hint}{cost !== null ? <> · <CoinIcon size={13} /> {fmt(cost)}</> : null}</span>
      </div>
      {c.canTurn() && (
        <button className="btn" onClick={() => c.rotatePlacing()} aria-label="Turn (R)" title="Turn (R)"><TurnIcon /> Turn</button>
      )}
      <button className="btn go" onClick={() => c.cancel()} title="Done (Esc)">Done</button>
    </div>
  );
}

/** Sell / store / remove, with the price shown before anything happens. */
export function SellDialog() {
  const c = useController();
  const ui = useUi();
  useFarm();
  if (!ui.confirmId) return null;
  const t = c.confirmTarget();
  if (!t) return null;
  const field = t.entity.type === 'field';
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal confirm-box" role="dialog" aria-modal="true" aria-label={field ? 'Remove field' : `Sell ${t.name}`}>
        <div className="modal-head">
          <h2>{field ? `Remove ${t.name.toLowerCase()}?` : `Sell ${t.name}?`}</h2>
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="confirm">
          {field ? (
            <p>You get nothing back for fields, and the grass grows back. Your animals lose that food.</p>
          ) : (
            <p>You get <b><CoinIcon size={15} /> {t.coins}</b> back. Or keep it in storage for later.</p>
          )}
          <div className="row">
            <button className="btn danger" autoFocus onClick={() => void c.confirmSell()}>
              {field ? 'Remove' : <>Sell for <CoinIcon size={16} /> {t.coins}</>}
            </button>
            {!field && <button className="btn" disabled={!t.canStore} onClick={() => void c.confirmStore()}>Put in storage</button>}
            <button className="btn ghost" onClick={() => c.closeModals()}>Keep it</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Items in storage (new haystacks arrive here too). Tap one to place it on the farm. */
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
          {cap > 0 && <span className="hint">{state.storage.length} / {cap}</span>}
          <button className="close" onClick={() => c.closeModals()} aria-label="Close storage"><CloseIcon /></button>
        </div>
        {state.storage.length === 0 ? (
          <div className="confirm">
            <p>{cap === 0 ? <>Build a <b>Storage Shed</b> (level 10) to keep things here. New haystacks also wait here until you place them.</> : <>Nothing stored yet. In <b>Edit farm</b>, pick an item and press Sell to store it.</>}</p>
          </div>
        ) : (
          <ul className="cards">
            {state.storage.map((it) => {
              const art = c.artFor(it, 0);
              const name = cat.objects[it.defId]?.name ?? 'Item';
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
