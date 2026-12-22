import { AtlasThumb } from './AtlasThumb';
import { CoinIcon, StarIcon } from './icons';
import { fmt, useController, useUi } from './hooks';

/** Celebration window for a new level, listing what it unlocks. */
export function LevelUp() {
  const c = useController();
  const ui = useUi();
  if (!ui.levelUp) return null;
  const level = ui.levelUp;
  const cat = c.store.catalog;
  const items = [
    ...Object.values(cat.fields).filter((d) => d.level === level).map((d) => ({ id: `f:${d.id}`, name: `${d.name} field`, frame: `icon.crop.${d.id}` })),
    ...Object.values(cat.animals).filter((d) => d.level === level).map((d) => ({ id: `a:${d.id}`, name: d.name, frame: d.art })),
    ...Object.values(cat.objects).filter((d) => d.level === level && !d.rewardOnly).map((d) => ({ id: d.id, name: d.name, frame: c.artFor({ type: 'object', defId: d.id }, 0)?.frame })),
  ];
  const newStack = cat.balance.haystacks.unlockLevels.includes(level) && level > 1;
  const upgrades = [
    cat.balance.siloTiers.some((t, i) => i > 0 && t.level === level) && 'a bigger Feed Silo',
    cat.balance.barnTiers.some((t, i) => i > 0 && t.level === level) && 'a bigger Red Barn',
  ].filter(Boolean);
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeLevelUp()}>
      <div className="modal levelup" role="dialog" aria-modal="true" aria-label={`Level ${level}`}>
        <div className="lv-star"><StarIcon size={110} /><b>{level}</b></div>
        <h2>Level {level}!</h2>
        <p className="lv-coins"><CoinIcon size={20} /> +{fmt(level * cat.balance.levelUpCoinsPerLevel)} coins</p>
        <p>You can have <b>1 more field</b> now ({cat.balance.fieldsBase + cat.balance.fieldsPerLevel * level} in all).</p>
        {newStack && (
          <div className="biz-unlock">
            <AtlasThumb frame={c.stackFrame(0)} size={84} alt="" />
            <p><b>A new haystack!</b> It is waiting in <b>Storage</b>. Place it, then move a needle into it to keep raiders guessing.</p>
          </div>
        )}
        {upgrades.length > 0 && <p>You can now build {upgrades.join(' and ')}.</p>}
        {items.length > 0 ? (
          <>
            <p>New in the market:</p>
            <ul className="unlocks">
              {items.map((d) => (
                <li key={d.id}>{d.frame ? <AtlasThumb frame={d.frame} size={56} alt="" /> : <span className="unlock-dot" />}{d.name}</li>
              ))}
            </ul>
          </>
        ) : !newStack && !upgrades.length ? (
          <p>Keep growing to unlock more.</p>
        ) : null}
        <button className="btn go" autoFocus onClick={() => c.closeLevelUp()}>Hooray!</button>
      </div>
    </div>
  );
}
