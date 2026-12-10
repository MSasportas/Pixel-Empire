import { useState } from 'react';
import type { Catalog } from '../catalog/types';
import { isDone, isOpen, SLOTS, urgentContract } from '../domain/contracts';
import type { Contract, ContractItem, ContractSlot, ObjectEntity } from '../domain/state';
import type { ModalT } from './FarmBiz';
import { AtlasThumb } from './AtlasThumb';
import { CashIcon, CoinIcon } from './icons';
import { fmt, formatDuration, useController, useFarm, useNow } from './hooks';

export const SLOT_NAMES: Record<ContractSlot, string> = { rush: 'Rush order', daily: 'Daily order', big: 'Big order' };

/** Picture and name of what an order line asks for. */
export function itemLook(it: Pick<ContractItem, 'kind' | 'id'>, cat: Catalog): { frame: string; name: string } {
  if (it.kind === 'crop') {
    const d = cat.crops[it.id];
    return { frame: `icon.${d?.art ?? `crop.${it.id}`}`, name: d?.name ?? it.id };
  }
  if (it.kind === 'product') {
    const d = cat.producers[it.id];
    const product = d ? d.product.charAt(0).toUpperCase() + d.product.slice(1) : it.id;
    return { frame: d ? (d.kind === 'tree' ? `${d.art}.ready` : d.art) : 'animal.cow', name: d ? `${product} (${d.name.toLowerCase()})` : it.id };
  }
  const r = cat.recipes[it.id];
  return { frame: r?.art ?? 'icon.good.bread', name: r?.name ?? it.id };
}

/** Clock time a person reads, e.g. "4:30 PM", or "Tue 4:30 PM" when it is not today. */
export function clockTime(at: number, now: number): string {
  const d = new Date(at);
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === new Date(now).toDateString() ? t : `${d.toLocaleDateString([], { weekday: 'short' })} ${t}`;
}

function OrderLine({ it }: { it: ContractItem }) {
  const c = useController();
  const look = itemLook(it, c.store.catalog);
  const pct = Math.min(100, (it.have / it.need) * 100);
  const verb = it.kind === 'crop' ? 'harvest' : it.kind === 'product' ? 'collect' : 'deliver';
  return (
    <li className={`thing order-line${it.have >= it.need ? ' full' : ''}`}>
      <AtlasThumb frame={look.frame} size={44} alt={look.name} />
      <span className="thing-name">
        {look.name}
        <span className="order-bar" role="progressbar" aria-valuemin={0} aria-valuemax={it.need} aria-valuenow={it.have} aria-label={`${look.name}: ${it.have} of ${it.need}`}>
          <span style={{ width: `${pct}%` }} />
        </span>
        <small>{verb}</small>
      </span>
      <b className="thing-count">{fmt(it.have)} / {fmt(it.need)}</b>
    </li>
  );
}

function Reward({ r }: { r: Contract['reward'] }) {
  const c = useController();
  const mats = Object.entries(r.materials).filter(([, n]) => n > 0);
  return (
    <div className="order-reward">
      <span>Bonus:</span>
      <b><CoinIcon size={16} /> {fmt(r.coins)}</b>
      <b>+{r.xp} XP</b>
      {r.cash > 0 && <b><CashIcon size={16} /> {r.cash}</b>}
      {mats.map(([m, n]) => <b key={m}><AtlasThumb frame={c.store.catalog.materials[m]?.art ?? 'icon.mat.board'} size={20} alt="" /> {n} {c.store.catalog.materials[m]?.name.toLowerCase() ?? m}</b>)}
    </div>
  );
}

function SlotCard({ slot, now, busy, run }: { slot: ContractSlot; now: number; busy: boolean; run: (f: () => Promise<unknown>) => void }) {
  const c = useController();
  const { state } = useFarm();
  const cat = c.store.catalog;
  const def = cat.balance.contracts.slots[slot];
  const o = state.contracts?.slots[slot] ?? null;
  const length = def.hours >= 48 ? `${Math.round(def.hours / 24)} days` : `${def.hours} hours`;
  if (!o || (!isDone(o) && now > o.endsAt)) {
    const at = state.contracts?.nextAt[slot] ?? now;
    return (
      <section className="order-card empty" aria-label={SLOT_NAMES[slot]}>
        <h3>{SLOT_NAMES[slot]} <small>{length}</small></h3>
        <p className="small">{at > now ? `Next order in ${formatDuration(at - now)}.` : 'A new order is on its way.'}</p>
      </section>
    );
  }
  const done = isDone(o);
  const goods = o.items.some((it) => it.kind === 'good' && it.have < it.need && (state.inventory[`good:${it.id}`] ?? 0) > 0);
  const left = o.endsAt - now;
  return (
    <section className={`order-card${done ? ' done' : ''}${!done && left < 3600_000 ? ' late' : ''}`} aria-label={SLOT_NAMES[slot]}>
      <h3>{SLOT_NAMES[slot]} <small>{done ? 'Filled!' : `${formatDuration(left)} left`}</small></h3>
      <ul className="things">{o.items.map((it) => <OrderLine key={`${it.kind}:${it.id}`} it={it} />)}</ul>
      <Reward r={o.reward} />
      <div className="row">
        {done ? (
          <button className="btn go" disabled={busy} onClick={() => run(() => c.act({ type: 'CONTRACT_CLAIM', slot }, `${SLOT_NAMES[slot]} done! +${fmt(o.reward.coins)} coins`))}>Claim bonus</button>
        ) : (
          <span className="small">Ends {clockTime(o.endsAt, now)}. Only crops planted after {clockTime(o.postedAt, now)} count.</span>
        )}
        {!done && goods && <button className="btn" disabled={busy} onClick={() => run(() => c.act({ type: 'CONTRACT_DELIVER', slot }, 'Delivered!'))}>Deliver goods</button>}
      </div>
    </section>
  );
}

export function ContractBoardWindow({ e, Modal }: { e: ObjectEntity; Modal: ModalT }) {
  const c = useController();
  const now = useNow(c.store.clock.now);
  const [busy, setBusy] = useState(false);
  void e;
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true);
    try { await f(); } finally { setBusy(false); }
  };
  return (
    <Modal label="County Board" title="County Board" hint="Timed orders" wide>
      <p className="small">
        Plant what an order asks for, then harvest it before time runs out. Your harvests still sell or go to your restaurant as usual, and the order pays a bonus on top.
        <b> Only crops planted after an order posts count.</b> A missed order just goes away.
      </p>
      <div className="order-cards">
        {SLOTS.map((s) => <SlotCard key={s} slot={s} now={now} busy={busy} run={run} />)}
      </div>
    </Modal>
  );
}

/** Small chip under the HUD: the order closest to its deadline, or one ready to claim. Tap to open the board. */
export function OrderTracker() {
  const c = useController();
  const { state } = useFarm();
  const now = useNow(c.store.clock.now);
  if (!state.contracts) return null;
  const ready = SLOTS.map((s) => state.contracts!.slots[s]).find((o): o is Contract => !!o && isDone(o));
  const o = ready ?? urgentContract(state, now);
  if (!o) return null;
  const cat = c.store.catalog;
  const short = o.items.find((it) => it.have < it.need) ?? o.items[0]!;
  const look = itemLook(short, cat);
  const left = o.endsAt - now;
  const label = ready ? `${SLOT_NAMES[o.slot]} filled! Tap to claim` : `${look.name} ${short.have}/${short.need}, ${formatDuration(left)} left`;
  return (
    <button className={`order-chip${ready ? ' ready' : ''}${!ready && isOpen(o, now) && left < 3600_000 ? ' late' : ''}`} onClick={() => c.openBoard()} aria-label={`County Board: ${label}`}>
      <AtlasThumb frame={look.frame} size={26} alt="" />
      <span>{label}</span>
    </button>
  );
}
