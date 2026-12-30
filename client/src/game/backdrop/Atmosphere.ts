import type { BossKind } from '../config/bosses';
import { Weather } from '../systems/Weather';
import { dayMood, IRONCLAD_SKY, OBSIDIAN_SKY, overcastMood } from './dayCycle';
import type { Mood } from './moods';
import { mixMood } from './moods';

/** The light changes slowly, so it is enough to mix the colours a few times per second. */
const REFRESH = 0.12;
const BOSS_SKIES: Readonly<Record<BossKind, Mood>> = { ironclad: IRONCLAD_SKY, obsidian: OBSIDIAN_SKY };

/** Time of day, weather and the sky of a boss, mixed into one light for the whole scene. */
export class Atmosphere {
  readonly weather = new Weather();
  mood: Mood = dayMood(0);
  /** The boss whose sky is visible, and how much of it, from 0 to 1. */
  bossSky: BossKind = 'ironclad';
  bossShare = 0;
  private wait = 0;

  update(clock: number, seconds: number, boss: BossKind | null): void {
    this.weather.update(seconds, boss);
    // A new boss cannot come before the sky of the last one has faded.
    if (boss && this.bossShare < 0.05) this.bossSky = boss;
    const wanted = boss === this.bossSky ? 1 : 0;
    this.bossShare += (wanted - this.bossShare) * (1 - Math.exp(-seconds * 0.8));

    this.wait -= seconds;
    if (this.wait > 0) return;
    this.wait = REFRESH;
    const day = dayMood(clock);
    const lit = this.bossShare > 0.01 ? mixMood(day, BOSS_SKIES[this.bossSky], this.bossShare * 0.88) : day;
    this.mood = overcastMood(lit, this.weather.overcast * (1 - 0.45 * this.bossShare));
  }
}
