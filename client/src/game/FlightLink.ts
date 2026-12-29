import type { BackdropQuality } from './backdrop/BackdropControls';

/** What the instruments show. */
export interface Telemetry {
  speedKmh: number;
  altitudeFeet: number;
  /** From 0 to 1. Stays full until Phase 4 adds damage. */
  hull: number;
  /** Stays 0 until Phase 4 adds enemies. */
  score: number;
}

/**
 * The connection between one flight in Phaser and its interface in React.
 *
 * React asks for a pause or restart here, and the scene reports its instruments.
 * This file must not import Phaser.
 */
export class FlightLink {
  quality: BackdropQuality = 'high';
  reducedMotion = false;

  private isPaused = false;
  private flight = 1;
  private readonly stateListeners = new Set<() => void>();
  private readonly telemetryListeners = new Set<(telemetry: Telemetry) => void>();

  get paused(): boolean {
    return this.isPaused;
  }

  /** Goes up by one with every restart. */
  get flightNumber(): number {
    return this.flight;
  }

  setPreferences(quality: BackdropQuality, reducedMotion: boolean): void {
    this.quality = quality;
    this.reducedMotion = reducedMotion;
  }

  setPaused(paused: boolean): void {
    if (paused === this.isPaused) return;
    this.isPaused = paused;
    this.announce();
  }

  restart(): void {
    this.flight += 1;
    this.isPaused = false;
    this.announce();
  }

  /** Calls `listener` after every pause, resume and restart. Returns an unsubscriber. */
  readonly onStateChange = (listener: () => void): (() => void) => {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  };

  readonly onTelemetry = (listener: (telemetry: Telemetry) => void): (() => void) => {
    this.telemetryListeners.add(listener);
    return () => this.telemetryListeners.delete(listener);
  };

  /** Called by the scene once per frame. */
  report(telemetry: Telemetry): void {
    for (const listener of this.telemetryListeners) listener(telemetry);
  }

  private announce(): void {
    for (const listener of [...this.stateListeners]) listener();
  }
}
