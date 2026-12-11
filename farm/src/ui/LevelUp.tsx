import { AtlasThumb } from './AtlasThumb';
import { CoinIcon, StarIcon } from './icons';
import { fmt, useController, useUi } from './hooks';

/** Celebration window for a new level, listing what it unlocks. */
export function LevelUp() {
  const c = useController();
  const ui = useUi();
  if (!ui.levelUp) return null;
  const level = ui.levelUp;
  const crops = Object.values(c.store.catalog.crops).filter((d) => d.level === level);
  const cat = c.store.catalog;
  const items = [
    ...Object.values(cat.producers).filter((d) => d.level === level).map((d) => ({ id: d.id, name: d.name, art: c.artFor({ type: 'producer', defId: d.id }, 0) })),
    ...Object.values(cat.objects).filter((d) => d.level === level && !d.rewardOnly).map((d) => ({ id: d.id, name: d.name, art: c.artFor({ type: 'object', defId: d.id }, 0) })),
  ];
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeLevelUp()}>
      <div className="modal levelup" role="dialog" aria-modal="true" aria-label={`Level ${level}`}>
        <div className="lv-star"><StarIcon size={110} /><b>{level}</b></div>
        <h2>Level {level}!</h2>
        <p className="lv-coins"><CoinIcon size={20} /> +{fmt(level * cat.balance.levelUpCoinsPerLevel)} coins</p>
        {level === cat.balance.farmBiz.unlockLevel && (
          <div className="biz-unlock">
            <AtlasThumb frame="building.farm_stand" size={84} alt="" />
            <p><b>Farm-to-table is open!</b> Your Farm Stand is waiting in <b>Storage</b>. Place it, and your harvests fill it up and earn more.</p>
          </div>
        )}
        {level === cat.balance.contracts.unlockLevel && (
          <div className="biz-unlock">
            <AtlasThumb frame="building.county_board" size={84} alt="" />
            <p><b>County Contracts are open!</b> Your County Board is waiting in <b>Storage</b>. Place it to get timed crop orders that pay a bonus.</p>
          </div>
        )}
        {crops.length + items.length > 0 ? (
          <>
            <p>New in the market:</p>
            <ul className="unlocks">
              {crops.map((d) => (
                <li key={d.id}><AtlasThumb frame={`icon.${d.art}`} size={56} alt="" />{d.name}</li>
              ))}
              {items.map((d) => (
                <li key={d.id}>{d.art ? <AtlasThumb frame={d.art.frame} size={56} alt="" /> : <span className="unlock-dot" />}{d.name}</li>
              ))}
            </ul>
          </>
        ) : (
          <p>Keep farming to unlock more.</p>
        )}
        <button className="btn go" autoFocus onClick={() => c.closeLevelUp()}>Hooray!</button>
      </div>
    </div>
  );
}
