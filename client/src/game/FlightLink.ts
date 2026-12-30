import type { BattleSounds } from '../audio/BattleSounds';
import { SILENCE } from '../audio/BattleSounds';
import type { BackdropQuality } from './backdrop/BackdropControls';
import type { AbilityKind, BuffKind, WeaponLevel } from './config/powerups';
import { TouchPad } from './input/TouchPad';
import type { Pickup, Refusal } from './systems/Combat';
import type { GunStatus } from './systems/MachineGun';

export interface BossStatus {
  name: string;
  /** From 0 to 1. */
  health: number;
  /** Where the next, harder phases begin, as shares of the health. */
  marks: readonly number[];
  entering: boolean;
  /** It has just lost a part of its armour. */
  staggered: boolean;
}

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
  /** The boss that is fighting now. */
  boss: BossStatus | null;
  /** The boss that is announced now. */
  warning: { name: string; title: string } | null;
  /** Set for a few seconds after a boss has exploded. */
  victory: { name: string; points: number } | null;
  /** True while a boss arrives or falls. */
  cinema: boolean;
  level: WeaponLevel;
  gun: GunStatus;
  /** Temperature of the gun from 0 to 1. */
  heat: number;
  /** Missiles left. */
  missiles: number;
  /** How far the next missile is ready, from 0 to 1. */
  missileReady: number;
  /** Seconds left, and the same as a share from 1 to 0. */
  buffs: Readonly<Record<BuffKind, { left: number; share: number }>>;
  /** Uses left, how far the next one is ready from 0 to 1, and the seconds until then. */
  abilities: Readonly<Record<AbilityKind, { left: number; readiness: number; waiting: number }>>;
  pickup: Pickup | null;
  /** Set for a moment after the player asked for something that is not possible. */
  refusal: Refusal | null;
}

/** What is shown after the player was destroyed. Only kept until the next flight. */
export interface FlightResult {
  score: number;
  kills: number;
  wave: number;
  bosses: number;
  /** The best score before this flight, since the page was opened. 0 if it is the first. */
  best: number;
}

/** Only kept in memory, like everything else. */
let bestScore = 0;
export const sessionBest = (): number => bestScore;

/**
 * The connection between one flight in Phaser and its interface in React.
 *
 * React asks for a pause or restart here, and the scene reports its instruments.
 * This file must not import Phaser.
 */
export class FlightLink {
  readonly sounds: BattleSounds;
  /** The controls on a touch screen write here, and the scene reads it. */
  readonly touch = new TouchPad();
  quality: BackdropQuality = 'high';
  reducedMotion = false;
  /** Set by the scene when the computer cannot keep up. Fewer pixels are drawn then. */
  overloaded = false;

  private isPaused = false;
  private flight = 1;
  private ending: FlightResult | null = null;
  private requests: AbilityKind[] = [];
  private readonly stateListeners = new Set<() => void>();
  private readonly telemetryListeners = new Set<(telemetry: Telemetry) => void>();

  constructor(sounds: BattleSounds = SILENCE) {
    this.sounds = sounds;
  }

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

  /** An ability button was pressed. Does nothing while the battle stands still. */
  requestAbility(ability: AbilityKind): void {
    if (!this.isPaused && !this.ending) this.requests.push(ability);
  }

  /** Called by the scene once per frame. Every request is returned once. */
  takeRequests(): readonly AbilityKind[] {
    const { requests } = this;
    if (requests.length > 0) this.requests = [];
    return requests;
  }

  setPaused(paused: boolean): void {
    if (paused === this.isPaused || this.ending) return;
    this.isPaused = paused;
    this.touch.release();
    this.announce();
  }

  restart(): void {
    this.flight += 1;
    this.isPaused = false;
    this.ending = null;
    this.requests = [];
    this.touch.release();
    this.announce();
  }

  /** Called by the scene when the player was destroyed. */
  finish(result: Omit<FlightResult, 'best'>): void {
    if (this.ending) return;
    this.ending = { ...result, best: bestScore };
    bestScore = Math.max(bestScore, result.score);
    this.touch.release();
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
