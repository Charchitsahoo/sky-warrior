import type { ControlSource, Steering } from './ControlSource';

/** Adds directions together and limits the result, so diagonals are not faster. */
export function combineSteering(inputs: readonly Readonly<Steering>[]): Steering {
  const x = inputs.reduce((sum, input) => sum + input.x, 0);
  const y = inputs.reduce((sum, input) => sum + input.y, 0);
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length };
}

/** Everything the player can steer with, as one direction. */
export class FlightControls {
  private readonly sources: readonly ControlSource[];

  constructor(sources: readonly ControlSource[]) {
    this.sources = sources;
  }

  read(): Steering {
    return combineSteering(this.sources.map((source) => source.read()));
  }

  destroy(): void {
    for (const source of this.sources) source.destroy();
  }
}
