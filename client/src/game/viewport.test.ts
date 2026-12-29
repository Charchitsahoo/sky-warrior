import { describe, expect, it } from 'vitest';
import { viewFor } from './viewport';

describe('viewFor', () => {
  it.each([
    [1280, 720],
    [1366, 768],
    [2560, 1080],
    [844, 390],
    [390, 844],
    [820, 1180],
  ])('fills a %i by %i canvas exactly, without bars', (width, height) => {
    const view = viewFor(width, height);
    expect(view.width * view.zoom).toBeCloseTo(width);
    expect(view.height * view.zoom).toBeCloseTo(height);
    expect(view.width).toBeGreaterThanOrEqual(960);
    expect(view.height).toBeGreaterThanOrEqual(720 - 1e-9);
  });

  it('shows the same height on every ordinary landscape screen', () => {
    for (const [width, height] of [[1280, 800], [1920, 1080], [3440, 1440]] as const) {
      expect(viewFor(width, height).height).toBeCloseTo(720);
    }
  });
});
