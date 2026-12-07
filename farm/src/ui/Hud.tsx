import { levelProgress } from '../domain/levels';
import { CashIcon, CoinIcon, GearIcon, RibbonIcon, BagIcon, StarIcon } from './icons';
import { FuelPill } from './Progress';
import { fmt, useController, useFarm } from './hooks';

export function Hud() {
  const c = useController();
  const { state, saveStatus, saveError } = useFarm();
  const lp = levelProgress(state.xp, c.store.catalog.balance.levelThresholds);
  const pct = lp.needed ? Math.min(100, (lp.into / lp.needed) * 100) : 100;
  const saveText = { saved: 'Saved', saving: 'Saving…', error: 'Not saved', stale: 'Changed in another tab', readonly: 'View only' }[saveStatus];
  return (
    <header className="hud" aria-label="Farm status">
      <div className="hud-group">
        <div className="pill level" title={`Level ${lp.level}`}>
          <span className="level-star">
            <StarIcon size={44} />
            <b aria-label={`Level ${lp.level}`}>{lp.level}</b>
          </span>
          <div className="xp">
            <div className="xp-label">
              <span>XP</span>
              <span aria-label="Experience">{fmt(state.xp)}{lp.needed !== null && <small> / {fmt((c.store.catalog.balance.levelThresholds[lp.level] ?? 0))}</small>}</span>
            </div>
            <div className="xp-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label="Progress to next level">
              <span style={{ width: `${pct}%` }} />
            </div>
          </div>
        </div>
        <div className="pill money" aria-label={`${fmt(state.coins)} coins`}>
          <CoinIcon size={30} />
          <b>{fmt(state.coins)}</b>
        </div>
        <div className="pill money cash" aria-label={`${fmt(state.cash)} farm cash`}>
          <CashIcon size={30} />
          <b>{fmt(state.cash)}</b>
        </div>
        <FuelPill />
      </div>
      <div className="farm-name">
        <span>{state.name}</span>
        <small className={`save save-${saveStatus}`} title={saveError ?? undefined} role="status">{saveText}</small>
      </div>
      <div className="hud-group right">
        <button className="round-btn" onClick={() => c.openItems()} aria-label="Items and collections">
          <BagIcon />
        </button>
        <button className="round-btn" onClick={() => c.openStats()} aria-label="Ribbons and mastery">
          <RibbonIcon size={28} />
        </button>
        <button className="round-btn" onClick={() => c.openSettings()} aria-label="Settings">
          <GearIcon />
        </button>
      </div>
    </header>
  );
}
