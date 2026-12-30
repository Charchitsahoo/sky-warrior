import { describe, expect, it } from 'vitest';
import { Atmosphere } from '../backdrop/Atmosphere';
import { DAY_LENGTH, dayMood, overcastMood } from '../backdrop/dayCycle';
import type { Mood } from '../backdrop/moods';
import { moodFor } from '../backdrop/moods';
import { seeded, STEP } from './testKit';
import type { WeatherKind } from './Weather';
import { Weather } from './Weather';

const brightness = (color: number): number => ((color >> 16) & 255) + ((color >> 8) & 255) + (color & 255);
const light = ({ sky }: Mood): number => sky.reduce((sum, color) => sum + brightness(color), 0) / (sky.length * 765);

describe('day and night', () => {
  it('begins with the light of the menu, so the start of a flight does not jump', () => {
    expect(dayMood(0)).toEqual(moodFor('flight', 0));
  });

  it('has a bright day, a dark night with moon and stars, and starts again', () => {
    const night = dayMood(145);
    expect(light(night)).toBeLessThan(light(dayMood(10)) * 0.5);
    expect([night.moon, night.stars]).toEqual([1, 1]);
    expect(dayMood(10).moon).toBe(0);
    expect(dayMood(DAY_LENGTH + 40)).toEqual(dayMood(40));
  });

  it('changes slowly, and moves the light in the sky only while it is out', () => {
    let before = dayMood(0);
    for (let time = 0.1; time < DAY_LENGTH * 1.1; time += 0.1) {
      const now = dayMood(time);
      now.sky.forEach((color, i) => {
        const last = before.sky[i] ?? 0;
        for (const shift of [16, 8, 0]) {
          expect(Math.abs(((color >> shift) & 255) - ((last >> shift) & 255))).toBeLessThan(5);
        }
      });
      if (Math.abs(now.sunY - before.sunY) > 0.02) expect(now.sunGlow + now.moon).toBeLessThan(0.12);
      before = now;
    }
  });

  it('gets darker and loses the sun under clouds, but aircraft stay visible', () => {
    const [clear, storm] = [dayMood(0), overcastMood(dayMood(0), 1)];
    expect(light(storm)).toBeLessThan(light(clear) * 0.85);
    expect(storm.sunGlow).toBeLessThan(clear.sunGlow * 0.3);
    expect(brightness(storm.aircraft)).toBeGreaterThan(brightness(storm.nearClouds));
    expect(overcastMood(clear, 0)).toBe(clear);
  });
});

/** Runs the weather and reports every change. */
function watch(weather: Weather, seconds: number, boss: Parameters<Weather['update']>[1], each?: () => void): WeatherKind[] {
  const kinds: WeatherKind[] = [weather.kind];
  for (let time = 0; time < seconds; time += STEP) {
    weather.update(STEP, boss);
    if (weather.kind !== kinds.at(-1)) kinds.push(weather.kind);
    each?.();
  }
  return kinds;
}

describe('weather', () => {
  it('starts clear, and a storm always grows out of clouds and rain', () => {
    const weather = new Weather(seeded(7));
    const kinds = watch(weather, 900, null);
    expect(kinds.slice(0, 2)).toEqual(['clear', 'cloudy']);
    expect(kinds).toContain('storm');
    kinds.forEach((kind, i) => {
      if (kind === 'storm') expect(kinds[i - 1]).toBe('rain');
      if (kind === 'rain') expect(['cloudy', 'storm']).toContain(kinds[i - 1]);
    });
  });

  it('never flashes more than once in three seconds, and only in a thunderstorm', () => {
    const weather = new Weather(seeded(11));
    let [strikes, time, last] = [0, 0, -10];
    watch(weather, 900, null, () => {
      time += STEP;
      expect(weather.flash).toBeGreaterThanOrEqual(0);
      expect(weather.flash).toBeLessThanOrEqual(1);
      if (weather.strike.number === strikes) return;
      strikes = weather.strike.number;
      expect(weather.kind).toBe('storm');
      expect(time - last).toBeGreaterThan(3.5);
      last = time;
    });
    expect(strikes).toBeGreaterThan(5);
    expect(weather.strike.number).toBe(strikes);
  });

  it('follows a boss: a storm around Ironclad, a dry electric night around Obsidian', () => {
    const ironclad = new Weather(seeded(3));
    watch(ironclad, 15, 'ironclad');
    expect(ironclad.kind).toBe('storm');
    expect(ironclad.rain).toBeGreaterThan(0.9);
    expect(ironclad.strike.number).toBeGreaterThan(0);
    // Afterwards it calms down again.
    expect(watch(ironclad, 20, null)).toContain('rain');

    const obsidian = new Weather(seeded(3));
    watch(obsidian, 15, 'obsidian');
    expect([obsidian.kind, obsidian.rain]).toEqual(['electric', 0]);
    expect(obsidian.strike.number).toBeGreaterThan(0);
  });
});

describe('atmosphere', () => {
  it('fades to the sky of a boss and back', () => {
    const atmosphere = new Atmosphere();
    const run = (seconds: number, boss: 'obsidian' | null): void => {
      for (let time = 0; time < seconds; time += STEP) atmosphere.update(5, STEP, boss);
    };
    run(1, null);
    const day = light(atmosphere.mood);
    run(8, 'obsidian');
    expect([atmosphere.bossSky, atmosphere.bossShare > 0.95]).toEqual(['obsidian', true]);
    expect(light(atmosphere.mood)).toBeLessThan(day * 0.7);
    run(12, null);
    expect(atmosphere.bossShare).toBeLessThan(0.01);
  });
});
