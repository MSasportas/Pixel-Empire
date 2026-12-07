import { CashIcon, CloseIcon, CoinIcon, FuelIcon, MiniStar, RibbonIcon, TractorIcon } from './icons';
import { fmt, useController, useFarm, useNow, useUi } from './hooks';
import { fuelNow, masteryStars, masteryThresholds, nextExpansion, nextFuelAt, ribbonValue } from '../domain/progress';
import { formatDuration } from './format';
import { RIBBON_TIERS } from './controller';
import type { VehicleAction } from '../catalog/types';

/** Fuel gauge in the HUD once the farm has a vehicle. */
export function FuelPill() {
  const c = useController();
  const { state } = useFarm();
  const now = useNow(c.store.clock.now);
  if (!state.vehicle) return null;
  const cfg = c.store.catalog.balance.fuel;
  const fuel = fuelNow(state.vehicle, cfg, now);
  const next = nextFuelAt(state.vehicle, cfg, now);
  return (
    <div className="pill fuel" aria-label={`${fuel} fuel`} title={next ? `+1 fuel in ${formatDuration(next - now)}` : 'Tank full'}>
      <FuelIcon size={26} />
      <b>{fuel}</b>
      <div className="fuel-bar"><span style={{ width: `${(fuel / cfg.capacity) * 100}%` }} /></div>
    </div>
  );
}

const ACTION_LABEL: Record<VehicleAction, string> = { plow: 'Plow', seed: 'Plant', harvest: 'Harvest', combine: 'Combine' };

/** Toolbar button for vehicles, with a small chooser when the farm has more than one. */
export function VehicleTool() {
  const c = useController();
  const ui = useUi();
  useFarm();
  const actions = c.vehicleActions();
  if (!actions.length) return null;
  const active = ui.tool === 'vehicle';
  const seed = ui.seedId ? c.store.catalog.crops[ui.seedId] : null;
  return (
    <div className="vehicle-tool">
      {active && (
        <div className="vehicle-menu" role="group" aria-label="Vehicle">
          {actions.map((a) => (
            <button key={a} className={`btn${ui.vehicleAction === a ? ' go' : ''}`} onClick={() => c.chooseVehicle(a)}>
              {ACTION_LABEL[a]}
            </button>
          ))}
          {(ui.vehicleAction === 'seed' || ui.vehicleAction === 'combine') && (
            <button className="btn" onClick={() => c.chooseVehicle(ui.vehicleAction!)} title="Pick the seed">
              {seed ? seed.name : 'Pick seed'}
            </button>
          )}
        </div>
      )}
      <button
        className={`tool${active ? ' active' : ''}`}
        aria-pressed={active}
        title="Vehicles (V): work 4 plots at once"
        onClick={() => c.chooseVehicle(ui.vehicleAction && actions.includes(ui.vehicleAction) ? ui.vehicleAction : actions[0]!)}
      >
        <TractorIcon />
        <span>Vehicle</span>
      </button>
    </div>
  );
}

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
              Pay {ui.confirmExpand === 'coins' ? <><CoinIcon size={16} /> {fmt(next.coins)}</> : <><CashIcon size={18} /> {next.cash}</>}
            </button>
            <button className="btn ghost" onClick={() => c.closeModals()}>Not now</button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Ribbons and crop mastery (spec 12): counters, next goals and when each was earned. */
export function StatsWindow() {
  const c = useController();
  const ui = useUi();
  const { state } = useFarm();
  if (!ui.statsOpen) return null;
  const cat = c.store.catalog;
  const earned = (kind: string, id: string, tier: number) => state.awards.find((a) => a.kind === kind && a.id === id && a.tier === tier)?.at;
  const masteryOpen = state.level >= cat.balance.mastery.unlockLevel;
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeModals()}>
      <div className="modal stats" role="dialog" aria-modal="true" aria-label="Ribbons and mastery">
        <div className="modal-head">
          <h2>Ribbons</h2>
          <button className="close" onClick={() => c.closeModals()} aria-label="Close"><CloseIcon /></button>
        </div>
        <div className="stats-body">
          <ul className="ribbons">
            {cat.balance.ribbons.map((rb) => {
              const tier = state.achievements[rb.id] ?? 0;
              const value = ribbonValue(state, cat, rb.id);
              const goal = tier < 4 ? rb.thresholds[tier]! : null;
              const at = tier ? earned('ribbon', rb.id, tier) : undefined;
              return (
                <li key={rb.id}>
                  <RibbonIcon size={40} tier={tier} />
                  <div>
                    <b>{rb.name}</b>
                    <span className="small">{rb.describe}: {fmt(value)}{goal !== null ? ` / ${fmt(goal)} for ${RIBBON_TIERS[tier]}` : '. All ribbons won!'}</span>
                    {goal !== null && <div className="xp-bar"><span style={{ width: `${Math.min(100, (value / goal) * 100)}%` }} /></div>}
                    {at && <span className="small">{RIBBON_TIERS[tier - 1]} won {new Date(at).toLocaleDateString()}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
          <h3>Crop mastery</h3>
          {!masteryOpen ? (
            <p className="small">Mastery starts at level {cat.balance.mastery.unlockLevel}. Every harvest after that counts toward stars for that crop.</p>
          ) : (
            <ul className="mastery-list">
              {Object.values(cat.crops).filter((d) => d.level <= state.level).map((d) => {
                const stars = masteryStars(state, d.id);
                const t = masteryThresholds(d, cat.balance.mastery);
                return (
                  <li key={d.id}>
                    <b>{d.name}</b>
                    <span>{[0, 1, 2].map((k) => <MiniStar key={k} on={k < stars} />)}</span>
                    <span className="small">{fmt(state.mastery[d.id] ?? 0)}{stars < 3 ? ` / ${fmt(t[stars]!)}` : ''}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
