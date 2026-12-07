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
      const mine: Promise<IDBDatabase> = new Promise((resolve, reject) => {
        const open = this.factory.open(this.dbName, DB_VERSION);
        open.onupgradeneeded = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains(SAVES)) db.createObjectStore(SAVES, { keyPath: 'farmId' });
          if (!db.objectStoreNames.contains(BACKUPS)) db.createObjectStore(BACKUPS, { keyPath: 'farmId' });
        };
        open.onsuccess = () => {
          const db = open.result;
          // Safari (and iOS web views) can close the connection under us, e.g. when the app is
          // backgrounded. Forget it so the next call opens a fresh one.
          const forget = () => {
            if (this.dbPromise === mine) this.dbPromise = null;
          };
          db.onclose = forget;
          db.onversionchange = () => {
            forget();
            db.close();
          };
          resolve(db);
        };
        open.onerror = () => {
          if (this.dbPromise === mine) this.dbPromise = null;
          reject(open.error);
        };
        open.onblocked = () => reject(new Error('Storage is blocked by another tab'));
      });
      this.dbPromise = mine;
    }
    return this.dbPromise;
  }

  /**
   * Run one database job. If the connection turned out to be closing (InvalidStateError),
   * reopen it and try once more.
   */
  private async withDb<T>(job: (db: IDBDatabase) => Promise<T>): Promise<T> {
    try {
      return await job(await this.db());
    } catch (err) {
      if (err instanceof StaleRevisionError || !isClosedConnection(err)) throw err;
      this.dbPromise = null;
      return job(await this.db());
    }
  }

  async load(farmId: string): Promise<SaveEnvelope | null> {
    const r = await this.withDb((db) => req(db.transaction(SAVES, 'readonly').objectStore(SAVES).get(farmId)));
    return (r as SaveEnvelope | undefined) ?? null;
  }

  async loadBackup(farmId: string): Promise<SaveEnvelope | null> {
    const r = await this.withDb((db) => req(db.transaction(BACKUPS, 'readonly').objectStore(BACKUPS).get(farmId)));
    return (r as SaveEnvelope | undefined) ?? null;
  }

  private write(next: SaveEnvelope, expectedRevision: number | null | 'any'): Promise<void> {
    return this.withDb(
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

function isClosedConnection(err: unknown): boolean {
  if (!(err instanceof Error) && !(typeof DOMException !== 'undefined' && err instanceof DOMException)) return false;
  const e = err as Error;
  return e.name === 'InvalidStateError' || /closing|closed/i.test(e.message);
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
