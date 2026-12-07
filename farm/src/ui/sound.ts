import type { Sfx } from './controller';

/**
 * Original sound effects synthesised in the browser with the Web Audio API.
 * No sound files, nothing downloaded. Silent until the player first clicks or taps.
 */
export class SoundBoard {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  volume = 0.8;

  constructor() {
    const unlock = () => {
      if (!this.ctx) {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        this.ctx = new Ctor();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);
      }
      void this.ctx.resume();
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', gain = 0.25, slideTo?: number): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, start);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    o.connect(g).connect(this.master!);
    o.start(start);
    o.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, freq: number, gain = 0.2): void {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let seed = 7;
    for (let i = 0; i < len; i++) {
      seed = (seed * 16807) % 2147483647;
      d[i] = ((seed / 2147483647) * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.master!);
    src.start(start);
  }

  play(name: Sfx): void {
    if (!this.ctx || !this.master || this.volume <= 0) return;
    this.master.gain.value = this.volume * 0.6;
    const t = this.ctx.currentTime + 0.01;
    switch (name) {
      case 'click':
        this.tone(880, t, 0.05, 'triangle', 0.12);
        break;
      case 'plow':
        this.noise(t, 0.22, 500, 0.5);
        this.noise(t + 0.12, 0.18, 350, 0.4);
        break;
      case 'plant':
        this.tone(320, t, 0.12, 'sine', 0.3, 620);
        this.noise(t, 0.08, 1800, 0.15);
        break;
      case 'harvest':
        this.tone(660, t, 0.12, 'triangle', 0.25);
        this.tone(990, t + 0.08, 0.18, 'triangle', 0.22);
        break;
      case 'collect':
        this.tone(1320, t, 0.08, 'square', 0.08);
        this.tone(1760, t + 0.06, 0.22, 'square', 0.08);
        break;
      case 'levelUp':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, t + i * 0.1, 0.3, 'triangle', 0.25));
        break;
      case 'place':
        this.noise(t, 0.09, 260, 0.45);
        this.tone(240, t, 0.1, 'sine', 0.25, 160);
        break;
      case 'sell':
        this.tone(1047, t, 0.07, 'triangle', 0.18);
        this.tone(784, t + 0.07, 0.14, 'triangle', 0.16);
        break;
      case 'rotate':
        this.tone(520, t, 0.05, 'triangle', 0.12, 700);
        break;
      case 'error':
        this.tone(180, t, 0.18, 'sawtooth', 0.12, 120);
        break;
    }
  }
}
