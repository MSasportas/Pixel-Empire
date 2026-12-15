import { CloseIcon, CoinIcon } from './icons';
import { fmt, useController, useFarm, useUi } from './hooks';
import { nextExpansion } from '../domain/progress';

/** Buying land asks first (spec 5.3: confirm, no placement preview). */
export function ExpandDialog() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  if (!ui.confirmExpand) return null;
  const next = nextExpansion(state, c.store.catalog);
  if (!next) return null;
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal confirm-box" role="dialog" aria-modal="true" aria-label="Expand your farm">
        <div className="modal-head">
          <h2>Expand to {next.plots}×{next.plots}?</h2>
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="confirm">
          <p>New land is added along the far edges. Nothing on your farm moves.</p>
          <div className="row">
            <button className="btn go" autoFocus onClick={() => void c.expand()}>
              Pay <CoinIcon size={16} /> {fmt(next.coins)}
            </button>
            <button className="btn ghost" onClick={() => c.closeModals()}>Not now</button>
          </div>
        </div>
      </div>
    </div>
  );
}
