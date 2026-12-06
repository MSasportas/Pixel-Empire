import type { SaveEnvelope } from './envelope';
import { StaleRevisionError, type SaveRepository } from './repository';

const DB_NAME = 'sunny-acres';
const DB_VERSION = 1;
const SAVES = 'saves';
const BACKUPS = 'backups';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

/** Farm saves in the browser's own IndexedDB. Nothing leaves the device. */
export class IndexedDbSaveRepository implements SaveRepository {
  private dbPromise: Promise<IDBDatabase> | null = null;

  constructor(
    private readonly factory: IDBFactory = indexedDB,
    private readonly dbName = DB_NAME,
  ) {}

  private db(): Promise<IDBDatabase> {
    if (!this.dbPromise) {
      this.dbPromise = new Promise((resolve, reject) => {
        const open = this.factory.open(this.dbName, DB_VERSION);
        open.onupgradeneeded = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains(SAVES)) db.createObjectStore(SAVES, { keyPath: 'farmId' });
          if (!db.objectStoreNames.contains(BACKUPS)) db.createObjectStore(BACKUPS, { keyPath: 'farmId' });
        };
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
        open.onblocked = () => reject(new Error('Storage is blocked by another tab'));
      });
    }
    return this.dbPromise;
  }

  async load(farmId: string): Promise<SaveEnvelope | null> {
    const db = await this.db();
    const r = await req(db.transaction(SAVES, 'readonly').objectStore(SAVES).get(farmId));
    return (r as SaveEnvelope | undefined) ?? null;
  }

  async loadBackup(farmId: string): Promise<SaveEnvelope | null> {
    const db = await this.db();
    const r = await req(db.transaction(BACKUPS, 'readonly').objectStore(BACKUPS).get(farmId));
    return (r as SaveEnvelope | undefined) ?? null;
  }

  private write(next: SaveEnvelope, expectedRevision: number | null | 'any'): Promise<void> {
    return this.db().then(
      (db) =>
        new Promise<void>((resolve, reject) => {
          const tx = db.transaction([SAVES, BACKUPS], 'readwrite');
          const saves = tx.objectStore(SAVES);
          let failure: unknown = null;
          const get = saves.get(next.farmId);
          get.onsuccess = () => {
            const cur = get.result as SaveEnvelope | undefined;
            const stored = cur ? cur.revision : null;
            if (expectedRevision !== 'any' && stored !== expectedRevision) {
              failure = new StaleRevisionError(stored ?? -1, expectedRevision ?? -1);
              tx.abort();
              return;
            }
            if (cur) tx.objectStore(BACKUPS).put(cur);
            saves.put(next);
          };
          tx.oncomplete = () => resolve();
          tx.onabort = () => reject(failure ?? tx.error ?? new Error('Save was cancelled'));
          tx.onerror = () => {
            if (!failure) failure = tx.error;
          };
        }),
    );
  }

  save(next: SaveEnvelope, expectedRevision: number | null): Promise<void> {
    return this.write(next, expectedRevision);
  }

  replace(next: SaveEnvelope): Promise<void> {
    return this.write(next, 'any');
  }
}

/** Ask the browser not to clear our saves under storage pressure. Returns whether it agreed. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* not supported */
  }
  return false;
}
