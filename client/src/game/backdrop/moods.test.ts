import { describe, expect, it } from 'vitest';
import { mixColor, moodFor } from './moods';

describe('moods', () => {
  it('mixes each colour channel separately', () => {
    expect(mixColor(0x000000, 0xff8040, 0)).toBe(0x000000);
    expect(mixColor(0x000000, 0xff8040, 1)).toBe(0xff8040);
    expect(mixColor(0x001020, 0x003040, 0.5)).toBe(0x002030);
  });

  it('darkens the landing sky while scrolling, but not the menu sky', () => {
    const top = moodFor('landing', 0);
    const bottom = moodFor('landing', 1);
    expect(bottom.stars).toBeGreaterThan(top.stars);
    expect(moodFor('hangar', 0)).toEqual(moodFor('hangar', 1));
  });
});
