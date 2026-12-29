import type { Gunnery, Volley } from '../config/enemies';

/** The trigger of one enemy: waits, glows as a warning, and fires its volleys in turn. */
export class EnemyGun {
  private readonly gunnery: Gunnery;
  private wait: number;
  private next = 0;
  /** Rounds of the current volley that are still to come. */
  private rounds = 0;

  constructor(gunnery: Gunnery) {
    this.gunnery = gunnery;
    this.wait = gunnery.first;
  }

  /** From 0 to 1 during the warning before a shot. */
  get charge(): number {
    if (this.rounds > 0) return 1;
    return Math.max(0, 1 - this.wait / this.gunnery.warning);
  }

  /**
   * `ready` is false while it may not shoot. It then starts again with the warning.
   * `rate` is 1 at first and grows with the difficulty.
   */
  update(seconds: number, ready: boolean, rate: number, fire: (volley: Volley) => void): void {
    const { interval, warning, volleys } = this.gunnery;
    if (!ready) {
      this.rounds = 0;
      this.wait = Math.max(warning, this.wait - seconds * rate);
      return;
    }
    // The warning always takes the same time, however difficult the game is.
    this.wait -= this.wait > warning ? seconds * rate : seconds;
    while (this.wait <= 0) {
      const volley = volleys[this.next % volleys.length];
      if (!volley) return;
      if (this.rounds === 0) this.rounds = volley.rounds;
      this.rounds -= 1;
      fire(volley);
      if (this.rounds > 0) {
        this.wait += volley.gap;
      } else {
        this.next += 1;
        this.wait += interval;
      }
    }
  }

  reset(): void {
    this.rounds = 0;
    this.wait = Math.max(this.wait, this.gunnery.warning * 2);
  }
}
