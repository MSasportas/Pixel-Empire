import { CoinIcon } from './icons';
import { useController, useFarm, useNow } from './hooks';

/** Out of coins, with no field affordable and nothing waiting in the silo bubble: a small daily helping hand. */
export function HelpOffer() {
  const c = useController();
  const { state, readOnly } = useFarm();
  const now = useNow(c.store.clock.now);
  const cat = c.store.catalog;
  const today = new Date(now).toISOString().slice(0, 10);
  const cheapest = Math.min(...Object.values(cat.fields).map((f) => f.setupCoins));
  const stuck = state.coins < Math.min(cheapest, cat.balance.dailyHelpCoins) && c.live(now).silo.bank < 1;
  if (readOnly || state.helpClaimedDay === today || !stuck) return null;
  return (
    <div className="help-offer" role="status">
      <span>Out of coins? Here's a helping hand.</span>
      <button className="btn go" onClick={() => void c.store.dispatch({ type: 'DAILY_HELP' }).then((r) => !r.ok && c.toast(r.message, 'error'))}>
        <CoinIcon size={18} /> Take {cat.balance.dailyHelpCoins}
      </button>
    </div>
  );
}
