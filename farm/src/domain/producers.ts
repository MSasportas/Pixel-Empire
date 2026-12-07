import type { ProducerDef } from '../catalog/types';
import type { ProducerEntity } from './state';

/** Trees and animals: ready once the interval has passed, and stay ready. No stockpiling, no withering. */
export function producerReadyAt(e: ProducerEntity, def: ProducerDef): number {
  return e.cycleStartedAt + def.intervalSeconds * 1000;
}

export function producerIsReady(e: ProducerEntity, def: ProducerDef, now: number): boolean {
  return now >= producerReadyAt(e, def);
}
