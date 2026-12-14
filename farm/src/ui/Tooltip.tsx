import { findEntity } from '../application/world';
import { barnTier, armySpace, fedCount, siloTier, siloTotal, stackCap } from '../domain/economy';
import { BUBBLE_COINS } from './controller';
import { fmt, useController, useFarm, useNow, useUi } from './hooks';

/** Hover info: what it is and how it is doing. */
export function Tooltip() {
  const c = useController();
  const ui = useUi();
  useFarm();
  const now = useNow(c.store.clock.now);
  const h = ui.hover;
  if (!h || ui.market || ui.settingsOpen || ui.placing || ui.storageOpen || ui.confirmId || ui.window || ui.edit) return null;
  const state = c.live(now);
  const e = h.entityId ? findEntity(state, h.entityId) : undefined;
  if (!e) return null;
  const cat = c.store.catalog;
  let title: string;
  let lines: string[] = [];
  let tone = '';
  if (e.type === 'field') {
    const f = cat.fields[e.cropId];
    title = `${f?.name ?? 'Crop'} field`;
    lines = [`+${f?.perHour ?? 0} an hour`, f?.hay ? 'Fills your haystacks' : 'Goes to the Feed Silo'];
  } else {
    const def = cat.objects[e.defId];
    title = def?.name ?? 'Item';
    if (def?.role === 'silo') {
      const tier = siloTier(state, cat);
      const coins = Math.floor(state.silo.bank);
      tone = coins >= BUBBLE_COINS ? 'good' : '';
      lines = [`${fmt(Math.floor(siloTotal(state.silo)))} / ${fmt(tier.size)} food`, coins >= BUBBLE_COINS ? `${fmt(coins)} coins: tap to collect` : 'Tap to look inside'];
    } else if (def?.role === 'barn') {
      const animals = Object.values(state.army).reduce((a, b) => a + b, 0);
      const hungry = Object.entries(state.army).reduce((a, [id, n]) => a + n - fedCount(state, cat, id), 0);
      tone = hungry ? 'warn' : '';
      lines = [`${animals} animal${animals === 1 ? '' : 's'}, space ${armySpace(state, cat)} / ${barnTier(state, cat).size}`, hungry ? `${hungry} hungry!` : 'Everyone is fed'];
    } else if (def?.role === 'haystack') {
      lines = [`${fmt(Math.floor(e.hay ?? 0))} / ${fmt(stackCap(state.level, cat))} hay`, `${e.needles ?? 0} needle${e.needles === 1 ? '' : 's'} hidden`];
    } else if (def?.storageSlots) {
      lines = [`Holds ${def.storageSlots} items`, 'Tap to open'];
    }
  }
  const left = Math.min(h.sx + 18, window.innerWidth - 200);
  return (
    <div className={`tooltip ${tone}`} style={{ left, top: h.sy + 14 }} role="tooltip">
      <b>{title}</b>
      {lines.map((l) => (
        <span key={l}>{l}</span>
      ))}
    </div>
  );
}
