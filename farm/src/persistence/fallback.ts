import type { SaveEnvelope } from './envelope';
import { MemorySaveRepository, StaleRevisionError, type SaveRepository } from './repository';

/**
 * Uses the browser's storage while it works. If storage breaks for good (some phone
 * web views close it), the game keeps going in memory instead of showing errors,
 * and `onFallback` lets the page say that progress will not be kept.
 */
export class FallbackSaveRepository implements SaveRepository {
  private readonly memory = new MemorySaveRepository();
  private usingMemory = false;

  constructor(
    private readonly primary: SaveRepository,
    private readonly onFallback: (reason: unknown) => void = () => {},
  ) {}

  get inMemory(): boolean {
    return this.usingMemory;
  }

  private switchToMemory(reason: unknown): void {
    if (this.usingMemory) return;
    this.usingMemory = true;
    this.onFallback(reason);
  }

  async load(farmId: string): Promise<SaveEnvelope | null> {
    if (this.usingMemory) return this.memory.load(farmId);
    try {
      return await this.primary.load(farmId);
    } catch (err) {
      this.switchToMemory(err);
      return null;
    }
  }

  async loadBackup(farmId: string): Promise<SaveEnvelope | null> {
    if (this.usingMemory) return this.memory.loadBackup(farmId);
    try {
      return await this.primary.loadBackup(farmId);
    } catch {
      return null;
    }
  }

  async save(next: SaveEnvelope, expectedRevision: number | null): Promise<void> {
    if (this.usingMemory) return this.memory.save(next, expectedRevision);
    try {
      await this.primary.save(next, expectedRevision);
    } catch (err) {
      if (err instanceof StaleRevisionError) throw err;
      this.switchToMemory(err);
      await this.memory.replace(next);
    }
  }

  async replace(next: SaveEnvelope): Promise<void> {
    if (this.usingMemory) return this.memory.replace(next);
    try {
      await this.primary.replace(next);
    } catch (err) {
      this.switchToMemory(err);
      await this.memory.replace(next);
    }
  }
}
