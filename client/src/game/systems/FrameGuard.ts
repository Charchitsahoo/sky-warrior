/** Longer frames than this, in milliseconds, are felt as stuttering. */
const SLOW = 23;
/** A single hiccup or a hidden tab says nothing about the computer. */
const IGNORE = 120;
/** Seconds for which it has to be slow. */
const PATIENCE = 2.5;
/** Seconds after which the effect of the reduction can be judged. */
const TRIAL = 4;
/** The reduction has to make frames at least this much shorter, or it is taken back. */
const WORTH_IT = 0.85;

/**
 * Watches the frame rate. If the computer cannot keep up, the flight continues with fewer
 * particles and pixels.
 *
 * Browsers also slow pages down on purpose, for example to 30 frames per second when saving
 * battery. Fewer effects do not help then. So the reduction is a trial: if frames do not get
 * shorter, the full picture returns for good. It is decided only once, because a picture that
 * keeps changing is worse than either.
 */
export class FrameGuard {
  private average = 16;
  private slowFor = 0;
  private before = 0;
  private trial = 0;
  private state: 'watching' | 'trying' | 'decided' = 'watching';
  private relaxed = false;

  /** True while the effects should be reduced. */
  get overloaded(): boolean {
    return this.relaxed;
  }

  /** `delta` is the time since the last frame in milliseconds. */
  update(delta: number): void {
    if (this.state === 'decided' || delta > IGNORE) return;
    this.average += (delta - this.average) * 0.08;
    if (this.state === 'watching') {
      this.slowFor = this.average > SLOW ? this.slowFor + delta / 1000 : 0;
      if (this.slowFor <= PATIENCE) return;
      this.before = this.average;
      this.relaxed = true;
      this.state = 'trying';
      return;
    }
    this.trial += delta / 1000;
    if (this.trial < TRIAL) return;
    this.relaxed = this.average < this.before * WORTH_IT;
    this.state = 'decided';
  }
}
