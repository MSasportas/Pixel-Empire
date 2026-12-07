import { AtlasThumb } from './AtlasThumb';
import { StarIcon } from './icons';
import { useController, useUi } from './hooks';

/** Celebration window for a new level, listing what it unlocks. */
export function LevelUp() {
  const c = useController();
  const ui = useUi();
  if (!ui.levelUp) return null;
  const level = ui.levelUp;
  const crops = Object.values(c.store.catalog.crops).filter((d) => d.level === level);
  const items = [...Object.values(c.store.catalog.producers), ...Object.values(c.store.catalog.objects)].filter((d) => d.level === level);
  return (
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && c.closeLevelUp()}>
      <div className="modal levelup" role="dialog" aria-modal="true" aria-label={`Level ${level}`}>
        <div className="lv-star"><StarIcon size={110} /><b>{level}</b></div>
        <h2>Level {level}!</h2>
        {crops.length + items.length > 0 ? (
          <>
            <p>New in the market:</p>
            <ul className="unlocks">
              {crops.map((d) => (
                <li key={d.id}><AtlasThumb frame={`icon.${d.art}`} size={56} alt="" />{d.name}</li>
              ))}
              {items.map((d) => (
                <li key={d.id}><span className="unlock-dot" />{d.name}</li>
              ))}
            </ul>
          </>
        ) : (
          <p>Keep farming to unlock new seeds.</p>
        )}
        <button className="btn go" autoFocus onClick={() => c.closeLevelUp()}>Hooray!</button>
      </div>
    </div>
  );
}
