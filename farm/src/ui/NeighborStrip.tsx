import { HomeIcon } from './icons';
import { useFarm } from './hooks';
import { AtlasThumb } from './AtlasThumb';

/**
 * The classic bottom strip. Only your own farm is real here: neighbours need
 * online play, which is deliberately not part of this local-only build, so the
 * other slots are shown empty rather than filled with pretend players.
 */
export function NeighborStrip() {
  const { state } = useFarm();
  return (
    <footer className="neighbors" aria-label="Farms">
      <div className="nb-card home" aria-current="page">
        <div className="nb-face"><AtlasThumb frame="avatar.farmer" size={46} alt="Your farmer" /></div>
        <div className="nb-name"><HomeIcon size={14} /> {state.avatar.name}</div>
        <div className="nb-level">Lv {state.level}</div>
      </div>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="nb-card empty" title="Neighbours need online play, which isn't part of this version">
          <div className="nb-face" />
          <div className="nb-name">Empty</div>
        </div>
      ))}
    </footer>
  );
}
