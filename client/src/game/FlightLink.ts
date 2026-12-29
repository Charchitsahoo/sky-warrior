import type { BackdropQuality } from './backdrop/BackdropControls';
import type { GunStatus } from './systems/MachineGun';

/** What the instruments show. */
export interface Telemetry {
  speedKmh: number;
  altitudeFeet: number;
  /** From 0 to 1. */
  hull: number;
  /** 1 at the moment of a hit, then falling to 0. */
  hurt: number;
  score: number;
  /** Enemies destroyed. */
  kills: number;
  /** 0 until the first enemies appear. */
  wave: number;
  gun: GunStatus;
  /** Temperature of the gun from 0 to 1. */
  heat: number;
  /** Missiles left. */
  missiles: number;
  /** How far the next missile is ready, from 0 to 1. */
  missileReady: number;
  /** True for a moment after an attempt to launch without a missile. */
  missileRefused: boolean;
}

/** What is shown after the player was destroyed. Only kept until the next flight. */
export interface FlightResult {
  score: number;
  kills: number;
  wave: number;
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
  private ending: FlightResult | null = null;
  private readonly stateListeners = new Set<() => void>();
  private readonly telemetryListeners = new Set<(telemetry: Telemetry) => void>();

  get paused(): boolean {
    return this.isPaused;
  }

  /** Goes up by one with every restart. */
  get flightNumber(): number {
    return this.flight;
  }

  /** The result of this flight, or null while it is still going on. */
  get result(): FlightResult | null {
    return this.ending;
  }

  setPreferences(quality: BackdropQuality, reducedMotion: boolean): void {
    this.quality = quality;
    this.reducedMotion = reducedMotion;
  }

  setPaused(paused: boolean): void {
    if (paused === this.isPaused || this.ending) return;
    this.isPaused = paused;
    this.announce();
  }

  restart(): void {
    this.flight += 1;
    this.isPaused = false;
    this.ending = null;
    this.announce();
  }

  /** Called by the scene when the player was destroyed. */
  finish(result: FlightResult): void {
    if (this.ending) return;
    this.ending = result;
    this.announce();
  }

  /** Calls `listener` after every pause, resume, restart and ending. Returns an unsubscriber. */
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
