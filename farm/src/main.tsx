import { createRoot } from 'react-dom/client';
import { classicCatalog } from './catalog/catalog';
import { createReferenceFarm, createStarterFarm } from './application/farms';
import { GameStore } from './application/store';
import { systemClock, type Clock } from './domain/clock';
import { IndexedDbSaveRepository, requestPersistentStorage } from './persistence/indexeddb';
import type { SpriteManifest } from './render/manifest';
import { App } from './ui/App';
import { GameController } from './ui/controller';
import { SoundBoard } from './ui/sound';
import './ui/styles.css';

/** Only one tab may write a farm. Others open it view-only (spec: serialize writes across tabs). */
function acquireWriterLock(name: string): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    void navigator.locks.request(name, { ifAvailable: true }, (lock) => {
      if (!lock) {
        resolve(false);
        return undefined;
      }
      resolve(true);
      return new Promise<void>(() => {}); // hold until the tab closes
    });
  });
}

async function boot(): Promise<void> {
  const root = createRoot(document.getElementById('root')!);
  try {
    // ?farm=reference opens the fixed art-review farm in its own save slot.
    const reference = new URLSearchParams(location.search).get('farm') === 'reference';
    const farmId = reference ? 'reference' : 'home';
    const create = reference
      ? (id: string, now: number) => createReferenceFarm(id, now, classicCatalog)
      : (id: string, now: number) => createStarterFarm(id, now, classicCatalog);

    const [writer, manifest] = await Promise.all([
      acquireWriterLock(`sunny-acres:${farmId}`),
      fetch('assets/asset-manifest.json').then((r) => r.json() as Promise<SpriteManifest>),
    ]);
    void requestPersistentStorage();
    const repo = new IndexedDbSaveRepository();
    // End-to-end test builds (`--mode e2e`) let the test move time forward. Never in a normal build.
    const clock: Clock = import.meta.env.MODE === 'e2e'
      ? { now: () => Date.now() + ((window as unknown as { __clockOffset?: number }).__clockOffset ?? 0) }
      : systemClock;
    const store = await GameStore.open(repo, classicCatalog, clock, farmId, create, !writer);

    const channel = 'BroadcastChannel' in window ? new BroadcastChannel(`sunny-acres:${farmId}`) : null;
    if (writer) store.subscribe(() => channel?.postMessage('saved'));
    else if (channel) channel.onmessage = () => void store.refresh();

    const controller = new GameController(store, new Set(Object.keys(manifest.sprites)));
    const sound = new SoundBoard();
    sound.volume = store.state.settings.sfxVolume;
    store.subscribe((snap) => (sound.volume = snap.state.settings.sfxVolume));
    controller.sfx = (name) => sound.play(name);
    root.render(<App controller={controller} manifest={manifest} />);
  } catch (err) {
    root.render(
      <div className="loading error">
        <p>Your farm could not be opened.</p>
        <p className="small">{err instanceof Error ? err.message : String(err)}</p>
      </div>,
    );
  }
}

void boot();
