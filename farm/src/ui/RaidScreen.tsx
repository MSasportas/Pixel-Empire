import { useSyncExternalStore } from 'react';
import { lootFor, MAX_TIER } from '../domain/raid/rival';
import { KIND_ORDER } from '../domain/raid/rules';
import { AtlasThumb } from './AtlasThumb';
import { CoinIcon, FitIcon, MinusIcon, NeedleIcon, PlusIcon } from './icons';
import { fmt, useController, useFarm } from './hooks';
import type { RaidView } from './raid';

export function useRaid(): RaidView | null {
  const c = useController();
  return useSyncExternalStore(c.raid.subscribe, c.raid.getSnapshot);
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s % 60)).padStart(2, '0')}`;

/** Everything on screen during a raid: the bar on top, the animal tray, and the result window. */
export function RaidScreen() {
  const c = useController();
  const v = useRaid();
  const { state } = useFarm();
  if (!v) return null;
  const r = c.raid;
  const loot = lootFor(v.farm.tier);
  const skip = c.store.catalog.balance.raids.skipCoinsPerLevel * state.level;
  const total = Object.values(v.left).reduce((a, b) => a + b, 0);
  return (
    <>
      <header className="raid-bar" aria-label="Raid">
        {v.phase === 'scout' ? (
          <>
            <div className="raid-farm">
              <b>{v.farm.name}</b>
              <span className="small">Computer farm · {'★'.repeat(v.farm.tier + 1)}{'☆'.repeat(MAX_TIER - v.farm.tier)}</span>
              <span className="small">Win up to <CoinIcon size={14} /> {fmt(loot.coins)} and {loot.hay} hay</span>
            </div>
            <div className="raid-actions">
              <button className="btn" onClick={() => void r.next()} disabled={state.coins < skip}>Find another farm <span className="small">(<CoinIcon size={13} /> {skip})</span></button>
              <button className="btn ghost" onClick={() => r.close()}>Go home</button>
            </div>
          </>
        ) : (
          <>
            <div className="raid-clock" aria-label={`${v.seconds} seconds left`}>{clock(v.seconds)}</div>
            <div className="raid-needles" aria-label={`${v.found} of 3 needles found`}>
              {[0, 1, 2].map((i) => <span key={i} className={i < v.found ? 'got' : ''}><NeedleIcon size={26} /></span>)}
            </div>
            <div className="raid-actions">
              {v.phase === 'raid' && <button className="btn danger" onClick={() => r.end()}>End raid</button>}
            </div>
          </>
        )}
      </header>
      {v.phase === 'scout' && (
        <div className="raid-tip" role="status">
          Find the 3 hidden needles in 90 seconds! Tap the grass <b>outside</b> the fence to send an animal, or hold to send lots.
          The rings show how far each defense reaches.
        </div>
      )}
      <div className="raid-zoom" aria-label="Camera">
        <button className="round-btn small" onClick={() => r.host?.zoomBy(1.25)} aria-label="Zoom in"><PlusIcon /></button>
        <button className="round-btn small" onClick={() => r.host?.zoomBy(0.8)} aria-label="Zoom out"><MinusIcon /></button>
        <button className="round-btn small" onClick={() => r.host?.fit()} aria-label="Show the whole farm"><FitIcon /></button>
      </div>
      {v.phase !== 'over' && (
        <nav className="raid-tray" aria-label="Your animals">
          {KIND_ORDER.filter((k) => k in v.left).map((k) => (
            <button key={k} className={`raid-kind${v.sel === k ? ' active' : ''}`} aria-pressed={v.sel === k} disabled={!v.left[k]} onClick={() => r.select(k)}>
              <AtlasThumb frame={`animal.${k}`} size={48} alt="" />
              <span className="raid-count">x{v.left[k]}</span>
              <span className="small">{r.kindName(k)}</span>
            </button>
          ))}
          {total === 0 && <span className="raid-empty">Everyone is on the farm!</span>}
        </nav>
      )}
      {v.phase === 'over' && <RaidResult v={v} />}
    </>
  );
}

function RaidResult({ v }: { v: RaidView }) {
  const c = useController();
  const res = v.result;
  const rest = c.store.catalog.balance.raids.restMinutes;
  const found = v.found;
  const title = found === 3 ? 'Clean sweep!' : found === 0 ? 'No needles this time' : 'Raid over';
  const why = res?.outcome.why;
  const lostList = res ? Object.entries(res.outcome.lost).filter(([, n]) => n > 0).map(([k, n]) => `${n} ${c.raid.kindName(k).toLowerCase()}${n === 1 ? '' : 's'}`) : [];
  return (
    <div className="modal-backdrop">
      <div className="modal depth raid-result" role="dialog" aria-modal="true" aria-label="Raid result">
        <div className="modal-head">
          <h2>{title}</h2>
        </div>
        <div className="confirm raid-body">
          <div className="raid-needles big" aria-label={`${found} of 3 needles found`}>
            {[0, 1, 2].map((i) => <span key={i} className={i < found ? 'got' : ''}><NeedleIcon size={40} /></span>)}
          </div>
          <p className="small">
            {why === 'time' ? 'Time ran out.' : why === 'all' ? 'Your animals found every needle!' : why === 'ended' ? 'You ended the raid.' : 'Your whole army was done.'}
          </p>
          {!res ? <p>Saving…</p> : (
            <ul className="raid-rows">
              <li><span>Ribbons for you</span><b>+{res.ribbons}</b></li>
              <li><span>Coins</span><b><CoinIcon size={16} /> +{fmt(res.coins)}</b></li>
              <li><span>Hay for your stacks</span><b>+{res.hay}</b></li>
              <li><span>XP</span><b>+{res.xp}</b></li>
              <li><span>Netted into their pen</span><b>{lostList.length ? lostList.join(', ') : 'nobody'}</b></li>
              {res.outcome.tired > 0 && <li><span>Bonked or sleepy, came home</span><b>{res.outcome.tired}</b></li>}
              <li><span>Hungry raiders ate</span><b>{res.ate} hay</b></li>
            </ul>
          )}
          <p className="small">Your animals rest for {rest} minutes before the next raid.</p>
          <div className="row">
            <button className="btn go" disabled={v.busy} onClick={() => c.raid.close()}>Go home</button>
          </div>
        </div>
      </div>
    </div>
  );
}
