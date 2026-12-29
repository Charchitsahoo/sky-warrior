/**
 * Balance values for flying. Distances are world units: the visible world is 720
 * units high on every ordinary screen, whatever its resolution.
 */
export const FLIGHT = {
  /** Fastest movement across the screen, in units per second. */
  maxSpeed: 440,
  /** How quickly the aircraft gains speed, changes direction, and slows down. */
  acceleration: 1500,
  turning: 2300,
  braking: 1050,
  /** Softens the last part of every speed change. Higher is firmer. */
  response: 9,

  /** Lean while climbing and diving, in degrees. The artwork covers 30 each way. */
  maxBank: 27,
  /** Nose up or down while climbing and diving, in radians. */
  maxTilt: 0.17,

  aircraftWidth: 210,
  /** Closest distance between the middle of the aircraft and each screen edge. */
  margin: { left: 135, right: 125, top: 92, bottom: 76 },
  /** Start position as a fraction of the screen. */
  start: { x: 0.27, y: 0.48 },

  /** What the instruments show. */
  cruiseSpeedKmh: 900,
  speedRangeKmh: 350,
  lowestFeet: 18_000,
  highestFeet: 34_000,
} as const;
