import type { ReactNode } from 'react';
import { barnTier, fedCount, haystacks, siloRows, siloTier, siloTotal, stackCap, armySpace } from '../domain/economy';
import { findEntity } from '../application/world';
import type { FarmState } from '../domain/state';
import { AtlasThumb } from './AtlasThumb';
import { CloseIcon, CoinIcon, LockIcon, NeedleIcon } from './icons';
import { fmt, formatDuration, useController, useFarm, useNow, useUi } from './hooks';

/** Numbers like 12.5 per hour read as "12.5", whole ones as "12". */
const per = (n: number) => (Number.isInteger(n) ? fmt(n) : n.toFixed(1));

function Window({ title, hint, children, wide }: { title: string; hint?: ReactNode; children: ReactNode; wide?: boolean }) {
  const c = useController();
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className={`modal depth${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          {hint && <span className="hint">{hint}</span>}
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="confirm raid-body">{children}</div>
      </div>
    </div>
  );
}

function Meter({ value, max, label, tone }: { value: number; max: number; label: string; tone?: 'hay' | 'warn' }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="meter-row">
      <div className="meter-label"><span>{label}</span><b>{fmt(Math.floor(value))} / {fmt(max)}</b></div>
      <div className={`xp-bar meter${tone ? ` ${tone}` : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.floor(value)} aria-label={label}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function UpgradeRow({ building, state }: { building: 'silo' | 'barn'; state: FarmState }) {
  const c = useController();
  const cat = c.store.catalog;
  const tiers = building === 'silo' ? cat.balance.siloTiers : cat.balance.barnTiers;
  const next = tiers[state.tiers[building] + 1];
  if (!next) return <p className="small">Your {building} is as big as it gets.</p>;
  const what = building === 'silo' ? `holds ${fmt(next.size)}` : `room for ${fmt(next.size)}`;
  return (
    <div className="upgrade-row">
      <span>Upgrade: {what}</span>
      <button className="card-buy" disabled={state.level < next.level || state.coins < next.upgradeCoins} onClick={() => void c.act({ type: 'UPGRADE', building })}>
        {state.level < next.level ? <><LockIcon /> Level {next.level}</> : <><CoinIcon size={18} /> {fmt(next.upgradeCoins)}</>}
      </button>
    </div>
  );
}

/** The Feed Silo: what is in it, what comes in and goes out each hour, the coin bubble and the upgrade. */
function SiloWindow() {
  const c = useController();
  useFarm();
  const now = useNow(c.store.clock.now);
  const s = c.live(now);
  const cat = c.store.catalog;
  const tier = siloTier(s, cat);
  const rows = siloRows(s, cat);
  return (
    <Window title="Feed Silo" hint={`Size ${s.tiers.silo + 1}`}>
      <p>Your fields fill the silo every minute. Your animals eat from it. When it is full, extra crops are sold into the coin bubble.</p>
      <Meter value={siloTotal(s.silo)} max={tier.size} label="In the silo" />
      {rows.length === 0 ? <p className="small">Buy a field in the market to start filling it.</p> : (
        <ul className="silo-rows">
          {rows.map((r) => {
            const net = r.inPerHour - r.outPerHour;
            const hay = cat.fields[r.id]?.hay;
            return (
              <li key={r.id}>
                <AtlasThumb frame={`icon.crop.${r.id}`} size={40} alt="" />
                <b>{r.name}</b>
                <span>{fmt(Math.floor(r.stock))}</span>
                <span className="small">+{per(r.inPerHour)}/h{r.outPerHour ? ` · eaten ${per(r.outPerHour)}/h` : ''}{hay ? ' · fills haystacks first' : ''}</span>
                {net < 0 && r.stock > 0 && <span className="small bad">Runs out in {formatDuration((r.stock / -net) * 3600_000)}</span>}
                {net < 0 && r.stock < 1 && <span className="small bad">Empty! Some animals are hungry.</span>}
              </li>
            );
          })}
        </ul>
      )}
      <Meter value={s.silo.bank} max={tier.bank ?? 0} label="Coin bubble" />
      <div className="row">
        <button className="btn go" disabled={s.silo.bank < 1} onClick={() => void c.act({ type: 'COLLECT_BANK' })}>
          <CoinIcon size={18} /> Collect {fmt(Math.floor(s.silo.bank))}
        </button>
      </div>
      <UpgradeRow building="silo" state={s} />
    </Window>
  );
}

/** The Red Barn: the animal army, buying and selling, who is hungry, and the upgrade. */
function BarnWindow() {
  const c = useController();
  useFarm();
  const now = useNow(c.store.clock.now);
  const s = c.live(now);
  const cat = c.store.catalog;
  const size = barnTier(s, cat).size;
  const used = armySpace(s, cat);
  return (
    <Window title="Red Barn" hint={`Size ${s.tiers.barn + 1}`} wide>
      <p>Your raiding army lives here. Each animal eats its own crop from the silo. Hungry animals can’t go on raids.</p>
      <Meter value={used} max={size} label="Barn space" />
      <ul className="cards army">
        {Object.values(cat.animals).sort((a, b) => a.level - b.level).map((a) => {
          const n = s.army[a.id] ?? 0;
          const fed = fedCount(s, cat, a.id);
          const locked = s.level < a.level;
          const crop = cat.fields[a.eats];
          const full = used + a.space > size;
          return (
            <li key={a.id} className={`card${locked ? ' locked' : ''}`}>
              <div className="card-title">{a.name}{n ? ` ×${n}` : ''}</div>
              <div className="card-art"><AtlasThumb frame={a.art} size={70} alt={a.name} /></div>
              <dl className="card-stats">
                <div><dt>Eats</dt><dd>{crop && <AtlasThumb frame={`icon.crop.${crop.id}`} size={18} alt="" />} {per(a.upkeepPerHour)}/h</dd></div>
                <div><dt>Space</dt><dd>{a.space}</dd></div>
                {n > 0 && <div><dt>Fed</dt><dd className={fed < n ? 'bad' : ''}>{fed} / {n}</dd></div>}
              </dl>
              <p className="small army-job">{a.job}</p>
              {locked ? <div className="card-buy locked"><LockIcon /> Level {a.level}</div> : (
                <div className="row tight">
                  <button className="card-buy" disabled={full || s.coins < a.coins} title={full ? 'The barn is full' : `Buy a ${a.name.toLowerCase()}`} onClick={() => void c.act({ type: 'BUY_ANIMAL', animalId: a.id, count: 1 })}>
                    <CoinIcon size={16} /> {fmt(a.coins)}
                  </button>
                  {n > 0 && <button className="card-buy sell" title={`Sell one back for ${fmt(Math.floor(a.coins * cat.balance.animalResale))}`} onClick={() => void c.act({ type: 'SELL_ANIMAL', animalId: a.id })}>Sell</button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <UpgradeRow building="barn" state={s} />
    </Window>
  );
}

/** A field: what it grows, how much, and switching it to another crop. */
function FieldWindow({ id }: { id: string }) {
  const c = useController();
  const { state } = useFarm();
  const e = findEntity(state, id);
  if (!e || e.type !== 'field') return null;
  const cat = c.store.catalog;
  const f = cat.fields[e.cropId];
  const eaters = Object.values(cat.animals).filter((a) => a.eats === e.cropId).map((a) => `${a.name.toLowerCase()}s`);
  return (
    <Window title={`${f?.name ?? 'Crop'} field`}>
      <div className="field-head">
        <AtlasThumb frame={`icon.crop.${e.cropId}`} size={64} alt="" />
        <p>Makes <b>{per(f?.perHour ?? 0)} {f?.name.toLowerCase()} an hour</b>, all the time. {f?.hay ? 'Hay goes into your haystacks first, then the silo.' : `It goes into the Feed Silo${eaters.length ? ` for your ${eaters.join(' and ')}` : ''}.`}</p>
      </div>
      <p className="small">Fields on your farm: {state.entities.filter((x) => x.type === 'field').length} of {cat.balance.fieldsBase + cat.balance.fieldsPerLevel * state.level}. You get 1 more every level.</p>
      <h3>Grow something else</h3>
      <ul className="cards">
        {Object.values(cat.fields).filter((x) => x.id !== e.cropId).sort((a, b) => a.level - b.level).map((x) => (
          <li key={x.id} className={`card${state.level < x.level ? ' locked' : ''}`}>
            <div className="card-title">{x.name}</div>
            <div className="card-art"><AtlasThumb frame={`icon.crop.${x.id}`} size={54} alt="" /></div>
            <dl className="card-stats"><div><dt>Makes</dt><dd>{per(x.perHour)}/h</dd></div></dl>
            {state.level < x.level ? <div className="card-buy locked"><LockIcon /> Level {x.level}</div> : (
              <button className="card-buy" disabled={state.coins < x.setupCoins} onClick={() => void c.act({ type: 'SET_FIELD', fieldId: e.id, cropId: x.id }, `Now growing ${x.name.toLowerCase()}.`).then((ok) => ok && c.closeModals())}>
                <CoinIcon size={16} /> {fmt(x.setupCoins)}
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="row">
        <button className="btn ghost" onClick={() => c.askSell(e.id)}>Remove this field</button>
      </div>
    </Window>
  );
}

/** A haystack: how much hay, how many needles, and moving needles to another stack. */
function StackWindow({ id }: { id: string }) {
  const c = useController();
  useFarm();
  const now = useNow(c.store.clock.now);
  const s = c.live(now);
  const cat = c.store.catalog;
  const stacks = haystacks(s, cat);
  const me = stacks.find((x) => x.id === id);
  if (!me) return null;
  const n = stacks.indexOf(me) + 1;
  const needles = me.needles ?? 0;
  const total = stacks.reduce((a, x) => a + (x.needles ?? 0), 0);
  return (
    <Window title={`Haystack ${n}`} hint={<><NeedleIcon size={16} /> {needles}</>}>
      <p>Raiders hunt for the needles hidden in your haystacks. A bigger stack takes them longer to search. Hay fields make your stacks grow.</p>
      <Meter value={me.hay ?? 0} max={stackCap(s.level, cat)} label="Hay" tone="hay" />
      <p className="needles">
        {needles ? Array.from({ length: needles }, (_, k) => <NeedleIcon key={k} size={30} />) : <span className="small">No needles hidden here.</span>}
      </p>
      <p className="small">You have {total} needle{total === 1 ? '' : 's'} across {stacks.length} haystack{stacks.length === 1 ? '' : 's'}. Each one a raider finds wins them a ribbon; each one they miss wins you one.</p>
      {stacks.length > 1 && needles > 0 && (
        <>
          <h3>Move a needle</h3>
          <div className="row">
            {stacks.filter((x) => x.id !== id).map((x) => (
              <button key={x.id} className="btn" onClick={() => void c.act({ type: 'MOVE_NEEDLE', fromId: id, toId: x.id }, `Needle hidden in haystack ${stacks.indexOf(x) + 1}.`)}>
                To haystack {stacks.indexOf(x) + 1} ({x.needles ?? 0})
              </button>
            ))}
          </div>
        </>
      )}
    </Window>
  );
}

export function FarmWindows() {
  const ui = useUi();
  const w = ui.window;
  if (!w) return null;
  if (w.kind === 'silo') return <SiloWindow />;
  if (w.kind === 'barn') return <BarnWindow />;
  if (w.kind === 'field') return <FieldWindow id={w.id} />;
  return <StackWindow id={w.id} />;
}
