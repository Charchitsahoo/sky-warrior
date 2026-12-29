import type { AbilityKind } from '../config/powerups';

/** The wanted direction. Each axis runs from -1 to 1: right and down are positive. */
export interface Steering {
  x: number;
  y: number;
}

/** Everything the player asks for in one frame. */
export interface Commands extends Steering {
  /** True for as long as the machine gun should fire. */
  fire: boolean;
  /** True only in the frame in which a missile is requested. */
  missile: boolean;
  /** Special abilities that are requested in this frame. */
  abilities: readonly AbilityKind[];
}

export const NO_COMMANDS: Commands = { x: 0, y: 0, fire: false, missile: false, abilities: [] };

/**
 * One way to control the aircraft. The keyboard is the first. Mouse, touch and
 * gamepad can be added by writing another class with this shape and passing it to
 * `FlightControls`. The aircraft itself does not change.
 */
export interface ControlSource {
  /** Called once per frame. A stick or finger may return directions between 0 and 1. */
  read(): Readonly<Commands>;
  /** Removes all event listeners. */
  destroy(): void;
}
