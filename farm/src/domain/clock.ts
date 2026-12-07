/**
 * Time source for every game rule. Production uses the device wall clock
 * (UTC epoch milliseconds); tests inject a manual clock they can advance.
 * Growth, withering and cooldowns are always computed from stored
 * timestamps, never from running timers.
 */
export interface Clock {
  now(): number;
}

export const systemClock: Clock = {
  now: () => Date.now(),
};

/** Manual clock for tests. Never wired into the shipped UI. */
export class ManualClock implements Clock {
  constructor(private t: number) {}
  now(): number {
    return this.t;
  }
  set(t: number): void {
    this.t = t;
  }
  advance(ms: number): void {
    this.t += ms;
  }
}
