import Phaser from 'phaser';
import { FarmScene, type SceneDeps } from './FarmScene';
import { RaidScene } from './RaidScene';

/**
 * Creates the Phaser canvas. The canvas is rendered at device-pixel resolution
 * and scaled down with CSS so sprites stay crisp on high-DPI screens.
 */
export function createGame(parent: HTMLElement, deps: Omit<SceneDeps, 'dpr'>): Phaser.Game {
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const w = () => Math.max(1, Math.round(parent.clientWidth * dpr));
  const h = () => Math.max(1, Math.round(parent.clientHeight * dpr));
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: w(),
    height: h(),
    backgroundColor: '#4a9440',
    antialias: true,
    roundPixels: false,
    scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr },
    input: { mouse: { preventDefaultWheel: true }, touch: { capture: true } },
    disableContextMenu: true,
    banner: false,
    scene: [],
  });
  game.scene.add('farm', FarmScene, true, { ...deps, dpr });
  // Raids run in their own scene; the farm sleeps underneath and wakes up as it was.
  const raid = deps.controller.raid;
  let raidKey: string | null = null;
  let raids = 0;
  const dropRaid = () => {
    if (raidKey) game.scene.remove(raidKey);
    raidKey = null;
  };
  raid.host = {
    start: (sim) => {
      dropRaid();
      game.scene.sleep('farm');
      raidKey = `raid-${++raids}`;
      game.scene.add(raidKey, new RaidScene(raidKey), true, { sim, raid, manifest: deps.manifest, dpr, reducedMotion: deps.store.state.settings.reducedMotion });
    },
    stop: () => {
      dropRaid();
      game.scene.wake('farm');
    },
    zoomBy: (f) => (raidKey ? (game.scene.getScene(raidKey) as RaidScene | null)?.zoomBy(f) : undefined),
    fit: () => (raidKey ? (game.scene.getScene(raidKey) as RaidScene | null)?.fit() : undefined),
  };
  game.events.once('destroy', () => { raid.host = null; });
  const ro = new ResizeObserver(() => game.scale.resize(w(), h()));
  ro.observe(parent);
  game.events.once('destroy', () => ro.disconnect());
  return game;
}
