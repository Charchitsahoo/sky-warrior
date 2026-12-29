export type TakeResult = 'taken' | 'waiting' | 'empty';

/** Something that can be used a limited number of times, with a pause after each use. */
export class Magazine {
  private readonly interval: number;
  private readonly most: number;
  private stock: number;
  private wait = 0;

  /** `most` is the largest number that `add` can fill it up to. */
  constructor({ stock, interval, most = stock }: { stock: number; interval: number; most?: number }) {
    this.stock = stock;
    this.interval = interval;
    this.most = most;
  }

  get left(): number {
    return this.stock;
  }

  /** From 0 (just used) to 1 (ready). Always 0 when nothing is left. */
  get readiness(): number {
    return this.stock === 0 ? 0 : 1 - this.wait / this.interval;
  }

  /** Seconds until the next use is possible. */
  get waiting(): number {
    return this.wait;
  }

  update(seconds: number): void {
    this.wait = Math.max(0, this.wait - seconds);
  }

  take(): TakeResult {
    if (this.stock === 0) return 'empty';
    if (this.wait > 0) return 'waiting';
    this.stock -= 1;
    this.wait = this.interval;
    return 'taken';
  }

  add(count = 1): void {
    this.stock = Math.min(this.most, this.stock + count);
  }
}
