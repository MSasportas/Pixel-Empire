import { needsHelp } from '../application/commands';
import { CoinIcon } from './icons';
import { useController, useFarm, useNow } from './hooks';

/** If a player runs out of coins with nothing growing, offer a small daily helping hand (spec 10.4). */
export function HelpOffer() {
  const c = useController();
  const { state, readOnly } = useFarm();
  const now = useNow(c.store.clock.now);
  const today = new Date(now).toISOString().slice(0, 10);
  if (readOnly || state.helpClaimedDay === today || !needsHelp(state, c.store.catalog, now)) return null;
  return (
    <div className="help-offer" role="status">
      <span>Out of coins? Here's a helping hand.</span>
      <button className="btn go" onClick={() => void c.store.dispatch({ type: 'DAILY_HELP' }).then((r) => !r.ok && c.toast(r.message, 'error'))}>
        <CoinIcon size={18} /> Take {c.store.catalog.balance.dailyHelpCoins}
      </button>
    </div>
  );
}
