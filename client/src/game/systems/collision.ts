/** The middle of a rectangle that can be hit, and its size. */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function overlaps(a: Box, b: Box): boolean {
  return (
    Math.abs(a.x - b.x) * 2 < a.width + b.width && Math.abs(a.y - b.y) * 2 < a.height + b.height
  );
}

/**
 * Follows a point that moves from (`x1`, `y1`) to (`x2`, `y2`) and returns when it first
 * touches the box: 0 at the start, 1 at the end, or null if it misses.
 *
 * Checking the whole path matters, because a bullet can move further in one frame than
 * an aircraft is long.
 */
export function pathHits(x1: number, y1: number, x2: number, y2: number, box: Box): number | null {
  let enter = 0;
  let leave = 1;
  const axes = [
    [x1, x2 - x1, box.x, box.width / 2],
    [y1, y2 - y1, box.y, box.height / 2],
  ] as const;
  for (const [start, distance, middle, half] of axes) {
    if (distance === 0) {
      if (Math.abs(start - middle) > half) return null;
      continue;
    }
    const a = (middle - half - start) / distance;
    const b = (middle + half - start) / distance;
    enter = Math.max(enter, Math.min(a, b));
    leave = Math.min(leave, Math.max(a, b));
  }
  return enter <= leave ? enter : null;
}

/** Distance from a point to the nearest edge of a box, or 0 inside it. */
export function distanceTo(box: Readonly<Box>, { x, y }: Readonly<Pick<Box, 'x' | 'y'>>): number {
  const dx = Math.max(0, Math.abs(x - box.x) - box.width / 2);
  const dy = Math.max(0, Math.abs(y - box.y) - box.height / 2);
  return Math.hypot(dx, dy);
}
