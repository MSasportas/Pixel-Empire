import { fieldsAllowed, siloTier, siloTotal } from '../domain/economy';
import { nextGoal } from '../domain/goals';
import { levelProgress } from '../domain/levels';
import { AtlasThumb } from './AtlasThumb';
import { CloseIcon, CoinIcon, NeedleIcon, StarIcon } from './icons';
import { fmt, formatDuration, useController, useFarm, useNow, useUi } from './hooks';
import type { Catalog } from '../catalog/types';
import type { FarmState } from '../domain/state';

/** When the silo will be full and when its coin bubble will be, at the current rates. */
function siloOutlook(s: FarmState, c: Catalog): { fullIn: number | null; coinsIn: number | null } {
  const tier = siloTier(s, c);
  let net = 0;
  for (const e of s.entities) if (e.type === 'field') net += c.fields[e.cropId]?.perHour ?? 0;
  for (const [id, n] of Object.entries(s.army)) net -= (c.animals[id]?.upkeepPerHour ?? 0) * n;
  // Roughly: once full, what spills is worth the average crop price.
  const fieldCrops = s.entities.filter((e) => e.type === 'field').map((e) => c.fields[(e as { cropId: string }).cropId]);
  const avg = fieldCrops.length ? fieldCrops.reduce((a, f) => a + (f?.unitCoins ?? 0), 0) / fieldCrops.length : 0;
  const spill = Math.max(0, net) * avg;
  const room = tier.size - siloTotal(s.silo);
  const fullIn = net > 0 ? (room / net) * 3600_000 : null;
  const bubbleRoom = (tier.bank ?? 0) - s.silo.bank;
  const coinsIn = spill > 0 && bubbleRoom > 0 ? (fullIn ?? 0) + (bubbleRoom / spill) * 3600_000 : null;
  return { fullIn: room > 1 ? fullIn : 0, coinsIn };
}

/** Always-on "what to do next" card, after the tutorial (owner: "I still don't know what to do"). */
export function GoalCard() {
  const c = useController();
  const { state, readOnly } = useFarm();
  const ui = useUi();
  const now = useNow(c.store.clock.now);
  if (readOnly || !state.tutorial.done || ui.edit || ui.placing || c.modalOpen()) return null;
  const cat = c.store.catalog;
  const g = nextGoal(state, cat);
  const live = c.live(now);
  const out = siloOutlook(live, cat);
  const bubble = Math.floor(live.silo.bank);
  if (ui.goalFolded) {
    return (
      <button className={`goal-pill${g.kind === 'goal' && g.ready ? ' ready' : ''}`} onClick={() => c.foldGoal(false)} aria-label="Show your next goal">
        <StarIcon size={22} /> {g.kind === 'goal' && g.ready ? 'Goal done!' : 'Next goal'}
      </button>
    );
  }
  return (
    <aside className="goal-card" aria-label="Next goal">
      <div className="goal-head">
        <span>{g.kind === 'goal' && g.ready ? 'Goal done!' : 'Next goal'}</span>
        <button className="goal-fold" onClick={() => c.foldGoal(true)} aria-label="Hide the goal">–</button>
      </div>
      {g.kind === 'goal' ? (
        <>
          <b>{g.goal.title}</b>
          {!g.ready && <p>{g.goal.hint}</p>}
          <div className="goal-reward">
            <span><CoinIcon size={15} /> +{fmt(g.goal.coins)}</span>
            <span className="xp-tag">+{g.goal.xp} XP</span>
            {g.ready && <button className="btn go" onClick={() => void c.claimGoal(g.goal.id)}>Claim</button>}
          </div>
        </>
      ) : (
        <>
          <b>Reach level {g.level}</b>
          <p>New goals open at level {g.level}. <button className="linkish" onClick={() => c.openLevel()}>How do I get XP?</button></p>
        </>
      )}
      <p className="goal-silo small">
        {bubble >= 10 ? <>Your silo has <b>{fmt(bubble)} coins</b> to collect!</>
          : out.fullIn === 0 && out.coinsIn ? <>Silo is full. Coins pile up: tap the silo in {formatDuration(out.coinsIn)}.</>
          : out.fullIn ? <>Silo full in {formatDuration(out.fullIn)}, then it starts making coins.</>
          : <>Your animals eat everything your fields make. Add fields to earn coins.</>}
      </p>
    </aside>
  );
}

/** Level window: how XP is earned and what the next level brings. Opened from the level star. */
export function LevelWindow() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  if (!ui.levelOpen) return null;
  const cat = c.store.catalog;
  const lp = levelProgress(state.xp, cat.balance.levelThresholds);
  const next = state.level + 1;
  const unlocks = [
    `1 more field (${fieldsAllowed(next, cat)} in all)`,
    ...Object.values(cat.fields).filter((f) => f.level === next).map((f) => `${f.name} fields`),
    ...Object.values(cat.animals).filter((a) => a.level === next).map((a) => `${a.name}s for your army`),
    ...(cat.balance.haystacks.unlockLevels.includes(next) ? ['A new haystack'] : []),
    ...(cat.balance.siloTiers.some((t, i) => i > 0 && t.level === next) ? ['A bigger Feed Silo'] : []),
    ...(cat.balance.barnTiers.some((t, i) => i > 0 && t.level === next) ? ['A bigger Red Barn'] : []),
    ...Object.values(cat.objects).filter((o) => o.level === next && !o.rewardOnly).map((o) => o.name),
    `${fmt(next * cat.balance.levelUpCoinsPerLevel)} coins`,
  ];
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal depth" role="dialog" aria-modal="true" aria-label="Levels">
        <div className="modal-head">
          <h2>Level {state.level}</h2>
          {lp.needed !== null && <span className="hint">{fmt(lp.needed - lp.into)} XP to level {next}</span>}
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="confirm raid-body">
          <h3>How to get XP</h3>
          <ul className="xp-ways">
            <li><AtlasThumb frame="icon.crop.wheat" size={32} alt="" /> <span>Buy fields: <b>+10 XP</b> and up</span></li>
            <li><AtlasThumb frame="animal.chicken" size={32} alt="" /> <span>Buy animals: <b>+5 XP</b> each and up</span></li>
            <li><StarIcon size={28} /> <span>Finish goals (the card at the bottom)</span></li>
            <li><CoinIcon size={28} /> <span>Collect silo coins: <b>1 XP</b> for every {cat.balance.bubbleCoinsPerXp} coins</span></li>
            <li><AtlasThumb frame="building.barn" size={32} alt="" /> <span>Upgrade the barn and silo</span></li>
            <li><NeedleIcon size={28} /> <span>Raid computer farms: <b>+{cat.balance.raids.xpPerNeedle} XP</b> and up for every needle</span></li>
          </ul>
          <h3>Level {next} gives you</h3>
          <ul className="xp-ways">{unlocks.map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
      </div>
    </div>
  );
}
