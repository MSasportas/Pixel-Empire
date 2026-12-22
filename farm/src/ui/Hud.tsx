import { levelProgress } from '../domain/levels';
import { CoinIcon, GearIcon, RibbonIcon, StarIcon } from './icons';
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
        <button className="pill level" title="How to level up" onClick={() => c.openLevel()} aria-label={`Level ${lp.level}: how to level up`}>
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
        </button>
        <div className="pill money" aria-label={`${fmt(state.coins)} coins`}>
          <CoinIcon size={30} />
          <b>{fmt(state.coins)}</b>
        </div>
        <div className="pill money" aria-label={`${fmt(state.ribbons)} ribbons`} title="Ribbons: won in raids">
          <RibbonIcon size={26} />
          <b>{fmt(state.ribbons)}</b>
        </div>
      </div>
      <div className="farm-name">
        <span>{state.name}</span>
        <small className={`save save-${saveStatus}`} title={saveError ?? undefined} role="status">{saveText}</small>
      </div>
      <div className="hud-group right">
        <button className="round-btn" onClick={() => c.openSettings()} aria-label="Settings">
          <GearIcon />
        </button>
      </div>
    </header>
  );
}
