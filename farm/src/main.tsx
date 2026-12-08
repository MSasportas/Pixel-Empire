import { createRoot } from 'react-dom/client';
import { classicCatalog } from './catalog/catalog';
import { createReferenceFarm, createShowcaseFarm, createStarterFarm } from './application/farms';
import { GameStore } from './application/store';
import { systemClock, type Clock } from './domain/clock';
import { IndexedDbSaveRepository, requestPersistentStorage } from './persistence/indexeddb';
import { MemorySaveRepository, type SaveRepository } from './persistence/repository';
import { FallbackSaveRepository } from './persistence/fallback';
import type { SpriteManifest } from './render/manifest';
import { App } from './ui/App';
import { setAtlasSource } from './ui/AtlasThumb';
import { GameController } from './ui/controller';
import { SoundBoard } from './ui/sound';
import './ui/styles.css';

/** Only one tab may write a farm. Others open it view-only (spec: serialize writes across tabs). */
function acquireWriterLock(name: string): Promise<boolean> {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks.request(name, { ifAvailable: true }, (lock) => {
      if (!lock) {
        resolve(false);
        return undefined;
      }
      resolve(true);
      return new Promise<void>(() => {}); // hold until the tab closes
    }).catch(() => resolve(true)); // locks blocked (e.g. sandboxed frame): act as the only tab
  });
}

/**
 * Some embedded pages (like a Claude artifact frame) block IndexedDB. Then the farm still
 * plays, kept in memory only, and a small banner says progress will not be saved.
 */
async function openRepository(): Promise<{ repo: SaveRepository; persistent: boolean }> {
  try {
    const db = new IndexedDbSaveRepository();
    await Promise.race([
      db.load('__probe__'),
      new Promise((_, reject) => setTimeout(() => reject(new Error('IndexedDB timed out')), 3000)),
    ]);
    // If storage breaks later (iOS web views can close it), keep playing in memory.
    return { repo: new FallbackSaveRepository(db, () => showMemoryOnlyBanner('Saving stopped working here, so this farm resets when you close the page.')), persistent: true };
  } catch {
    return { repo: new MemorySaveRepository(), persistent: false };
  }
}

function showMemoryOnlyBanner(text = 'Saving is blocked here, so this farm resets when you close the page.'): void {
  if (document.querySelector('.memory-banner')) return;
  const el = document.createElement('div');
  el.className = 'memory-banner';
  el.textContent = text;
  el.onclick = () => el.remove();
  document.body.appendChild(el);
}

/** Fade out the logo splash from index.html once the farm (or an error) is on screen. */
const splashShownAt = performance.now();
function hideSplash(): void {
  const el = document.getElementById('splash');
  if (!el) return;
  // Keep the logo up for at least a moment so it doesn't just flicker.
  const wait = Math.max(0, 900 - (performance.now() - splashShownAt));
  setTimeout(() => {
    el.classList.add('hide');
    setTimeout(() => el.remove(), 500);
  }, wait);
}

async function boot(): Promise<void> {
  const root = createRoot(document.getElementById('root')!);
  try {
    // ?farm=reference opens the fixed art-review farm in its own save slot, ?farm=showcase the
    // low-poly demonstration farm. ?art=classic shows the original art. Hash words work too
    // (#showcase, #reference, #classic, combined with commas), for hosts that drop query strings.
    const query = new URLSearchParams(location.search);
    const words = new Set(location.hash.replace('#', '').split(/[,&+]/).filter(Boolean));
    const farmWord = query.get('farm') ?? (words.has('showcase') ? 'showcase' : words.has('reference') ? 'reference' : null)
      ?? (import.meta.env.VITE_DEFAULT_FARM as string | undefined) ?? 'home';
    const farmId = farmWord === 'reference' || farmWord === 'showcase' ? farmWord : 'home';
    const create = farmId === 'reference'
      ? (id: string, now: number) => createReferenceFarm(id, now, classicCatalog)
      : farmId === 'showcase'
        ? (id: string, now: number) => createShowcaseFarm(id, now, classicCatalog)
        : (id: string, now: number) => createStarterFarm(id, now, classicCatalog);
    const artSet = query.get('art') === 'classic' || words.has('classic') ? 'classic' : 'lowpoly';

    const [writer, manifest] = await Promise.all([
      acquireWriterLock(`sunny-acres:${farmId}`),
      fetch(`assets/lowpoly/manifest-${artSet}.json`).then((r) => r.json() as Promise<SpriteManifest>),
    ]);
    if (manifest.atlas) setAtlasSource(manifest.atlas.json, manifest.atlas.path);
    const { repo, persistent } = await openRepository();
    if (persistent) void requestPersistentStorage().catch(() => false);
    else showMemoryOnlyBanner();
    // End-to-end test builds (`--mode e2e`) let the test move time forward. Never in a normal build.
    const clock: Clock = import.meta.env.MODE === 'e2e'
      ? { now: () => Date.now() + ((window as unknown as { __clockOffset?: number }).__clockOffset ?? 0) }
      : systemClock;
    const store = await GameStore.open(repo, classicCatalog, clock, farmId, create, !writer);

    let channel: BroadcastChannel | null = null;
    try {
      if (persistent && 'BroadcastChannel' in window) channel = new BroadcastChannel(`sunny-acres:${farmId}`);
    } catch {
      channel = null;
    }
    if (writer) store.subscribe(() => channel?.postMessage('saved'));
    else if (channel) channel.onmessage = () => void store.refresh();

    const controller = new GameController(store, new Set(Object.keys(manifest.sprites)));
    const sound = new SoundBoard();
    sound.volume = store.state.settings.sfxVolume;
    store.subscribe((snap) => (sound.volume = snap.state.settings.sfxVolume));
    controller.sfx = (name) => sound.play(name);
    root.render(<App controller={controller} manifest={manifest} />);
    hideSplash();
  } catch (err) {
    root.render(
      <div className="loading error">
        <p>Your farm could not be opened.</p>
        <p className="small">{err instanceof Error ? err.message : String(err)}</p>
      </div>,
    );
    hideSplash();
  }
}

void boot();
