import type { BuffKind } from '../config/powerups';

/** Effects that end by themselves. A second one of the same kind starts it again. */
export class Buffs {
  private readonly time: Record<BuffKind, number> = { shield: 0, rapid: 0, double: 0 };
  private readonly total: Record<BuffKind, number> = { shield: 1, rapid: 1, double: 1 };

  active(kind: BuffKind): boolean {
    return this.time[kind] > 0;
  }

  /** Seconds left. */
  left(kind: BuffKind): number {
    return this.time[kind];
  }

  /** From 1 (just started) to 0 (over). */
  share(kind: BuffKind): number {
    return this.time[kind] / this.total[kind];
  }

  state(kind: BuffKind): { left: number; share: number } {
    return { left: this.left(kind), share: this.share(kind) };
  }

  /** Never shortens an effect that would last longer anyway. */
  start(kind: BuffKind, seconds: number): void {
    if (seconds <= this.time[kind]) return;
    this.time[kind] = seconds;
    this.total[kind] = seconds;
  }

  update(seconds: number): void {
    this.time.shield = Math.max(0, this.time.shield - seconds);
    this.time.rapid = Math.max(0, this.time.rapid - seconds);
    this.time.double = Math.max(0, this.time.double - seconds);
  }
}
