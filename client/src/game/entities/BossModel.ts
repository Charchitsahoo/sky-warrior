import type { AttackName, BossKind, BossPhase, BossStats } from '../config/bosses';
import { BOSS_BATTLE, BOSSES, DASH, LANCE } from '../config/bosses';
import type { BossOrders } from '../systems/bossAttacks';
import { SALVOS } from '../systems/bossAttacks';
import type { Airspace, Target } from './Foe';
import { clamp, Foe } from './Foe';

type State = 'entering' | 'resting' | 'attacking' | 'staggered' | 'dashing';

/** A line through the whole screen where the player will be hit soon, or is hit now. */
export interface DangerLine {
  attack: 'lance' | 'dash';
  /** How much of the warning is over, from 0 to 1. */
  share: number;
  /** It does not follow the player any more. */
  locked: boolean;
  burning: boolean;
  y: number;
}

/** Seconds between two orbs that it leaves behind in a dash. */
const TRAIL = 0.09;

/**
 * A boss: it enters, moves between its stations, and goes through its list of attacks.
 * When it has lost enough health, it staggers and continues with the next, harder list.
 */
export class BossModel extends Foe {
  readonly kind: BossKind;
  override readonly stats: BossStats;
  /** 0 in the first battle with this boss, 1 when it returns, and so on. */
  readonly tier: number;
  private state: State = 'entering';
  private phaseNumber = 0;
  private age = 0;
  /** Seconds until something happens: the next beat, or the end of a pause. */
  private wait = 0;
  private beat = 0;
  private step = 0;
  private station = 0;
  private burning = 0;

  constructor(kind: BossKind, tier: number, space: Airspace) {
    const stats = BOSSES[kind];
    super(
      { x: space.right + stats.width * 0.6, y: (space.top + space.bottom) / 2 },
      stats,
      1 + BOSS_BATTLE.healthPerReturn * tier,
      stats.offset,
    );
    this.kind = kind;
    this.stats = stats;
    this.tier = tier;
  }

  /** Counts from 0. */
  get phase(): number {
    return this.phaseNumber;
  }

  get entering(): boolean {
    return this.state === 'entering';
  }

  get staggered(): boolean {
    return this.state === 'staggered';
  }

  get dashing(): boolean {
    return this.state === 'dashing';
  }

  /** The attack that is announced or running now. */
  get attack(): AttackName | null {
    if (this.state === 'dashing') return 'dash';
    return this.state === 'attacking' ? this.nextAttack : null;
  }

  /** From 0 to 1 while it prepares an attack. The guns glow. */
  get charge(): number {
    const { attack } = this;
    if (!attack || this.beat > 0 || this.disabled) return 0;
    if (this.state === 'dashing') return 1;
    return Math.min(1, Math.max(0, 1 - this.wait / warningOf(attack)));
  }

  get danger(): DangerLine | null {
    const { attack } = this;
    if ((attack !== 'lance' && attack !== 'dash') || this.disabled || this.destroyed) return null;
    const burning = this.burning > 0;
    if (this.state === 'dashing') {
      return { attack, share: 1, locked: true, burning: false, y: this.box.y };
    }
    const warning = warningOf(attack);
    const share = burning ? 1 : Math.min(1, Math.max(0, 1 - this.wait / warning));
    const y = attack === 'lance' ? this.gun('nose').y : this.box.y;
    return { attack, share, locked: burning || this.wait < lockOf(attack), burning, y };
  }

  /** Where a gun is now. */
  gun(name: string): { x: number; y: number } {
    const at = this.stats.guns[name];
    return { x: this.x + (at?.x ?? 0), y: this.y + (at?.y ?? 0) };
  }

  override damage(amount: number): boolean {
    const destroyed = super.damage(amount);
    const next = this.stats.phases[this.phaseNumber + 1];
    // It never breaks off a dash, or it would stop on top of the player.
    if (!destroyed && next && this.health < next.below && this.state !== 'dashing') {
      this.phaseNumber += 1;
      this.state = 'staggered';
      this.wait = BOSS_BATTLE.stagger;
      this.step = 0;
      this.burning = 0;
    }
    return destroyed;
  }

  override disable(seconds: number): void {
    // Its systems are protected, but whatever it was preparing is lost.
    super.disable(seconds * BOSS_BATTLE.emp);
    if (this.state === 'attacking') this.rest();
    this.burning = 0;
  }

  advance(seconds: number, target: Target, space: Airspace): void {
    this.begin(seconds);
    this.age += seconds;
    const { speed } = this.stats;
    if (this.state === 'dashing') {
      this.fly(-DASH.speed, 0, { x: 7, y: 9 }, seconds);
      if (this.x < -this.stats.width * 0.6) this.returnFrom(space);
      return;
    }
    if (this.disabled || this.staggered) {
      this.fly(0, 0, { x: 3, y: 3 }, seconds);
      return;
    }
    const goal = this.goal(target, space);
    const pull = this.kind === 'ironclad' ? 1.5 : 3.2;
    const [vx, vy] = [clamp((goal.x - this.x) * pull, speed), clamp((goal.y - this.y) * pull, speed * 0.8)];
    // Locked on: it stands still, so the line does not move any more.
    if (this.danger?.locked) this.fly(vx, 0, { x: 4, y: 40 }, seconds);
    else this.fly(vx, vy, { x: 4, y: 5 }, seconds);
    if (this.entering && Math.abs(goal.x - this.x) < 24) {
      this.state = 'resting';
      this.wait = 0.5;
    }
  }

  /** Runs the attacks. Called after `advance`. */
  act(seconds: number, orders: BossOrders): void {
    if (this.disabled || this.entering || this.destroyed) return;
    if (this.state === 'dashing') return this.leaveOrbs(seconds, orders);
    this.burning = Math.max(0, this.burning - seconds);
    // Warnings always take the same time, however fast the attacks are.
    const steady = this.staggered || this.charge > 0 || this.danger !== null;
    this.wait -= steady ? seconds : seconds * this.pace;
    while (this.wait <= 0) {
      if (this.state !== 'attacking') this.prepare();
      else if (!this.strike(orders)) return;
    }
  }

  private get current(): BossPhase {
    const phase = this.stats.phases[this.phaseNumber];
    if (!phase) throw new Error(`${this.kind} has no phase ${this.phaseNumber}`);
    return phase;
  }

  private get nextAttack(): AttackName | null {
    const { attacks } = this.current;
    return attacks[this.step % attacks.length] ?? null;
  }

  private get pace(): number {
    const { topPace, pacePerReturn } = BOSS_BATTLE;
    return Math.min(topPace, this.current.pace * (1 + pacePerReturn * this.tier));
  }

  private prepare(): void {
    this.state = 'attacking';
    this.beat = 0;
    this.wait += this.nextAttack ? warningOf(this.nextAttack) : 0;
  }

  /** One beat. Returns false when nothing more can happen in this frame. */
  private strike(orders: BossOrders): boolean {
    const attack = this.nextAttack;
    if (!attack) return false;
    if (attack === 'dash') {
      this.state = 'dashing';
      this.wait = TRAIL;
      return false;
    }
    if (attack === 'lance') {
      if (this.beat >= 2 + Math.min(this.tier, 2)) {
        this.rest();
        return false;
      }
      this.beat += 1;
      this.burning = LANCE.burn;
      this.wait += LANCE.burn + LANCE.warning;
      return true;
    }
    const salvo = SALVOS[attack];
    salvo.beat(this.beat, orders);
    this.beat += 1;
    this.wait += salvo.every;
    if (this.beat >= salvo.beats(this.tier)) this.rest();
    return true;
  }

  private rest(): void {
    this.state = 'resting';
    this.wait = this.current.rest;
    this.beat = 0;
    this.step += 1;
    this.station += 1;
  }

  /** In its last phase a dash leaves slow orbs behind that drift apart. */
  private leaveOrbs(seconds: number, { shoot }: BossOrders): void {
    if (this.phaseNumber < 2 && this.tier === 0) return;
    this.wait -= seconds;
    while (this.wait <= 0) {
      this.wait += TRAIL;
      for (const direction of [-90, 90]) shoot('core', direction, 105, 'orb');
    }
  }

  /** After a dash it comes back from the right. */
  private returnFrom(space: Airspace): void {
    this.rest();
    this.x = this.lastX = space.right + this.stats.width * 0.7;
    this.y = this.lastY = this.goal(null, space).y;
    this.vx = -this.stats.speed;
    this.moveBox();
  }

  private goal(target: Target, space: Airspace): { x: number; y: number } {
    const height = space.bottom - space.top;
    const { stations, offset, guns } = this.stats;
    const { attack } = this;
    if (target && (attack === 'lance' || attack === 'dash')) {
      const line = attack === 'lance' ? (guns.nose?.y ?? 0) : offset.y;
      return { x: space.right * 0.83, y: target.y - line };
    }
    const at = stations[this.station % stations.length] ?? { x: 0.8, y: 0.5 };
    const swing = Math.sin(this.age * 0.8) * height * 0.07;
    return { x: space.right * at.x, y: space.top + at.y * height + swing };
  }
}

function warningOf(attack: AttackName): number {
  if (attack === 'lance') return LANCE.warning;
  return attack === 'dash' ? DASH.warning : SALVOS[attack].warning;
}

function lockOf(attack: 'lance' | 'dash'): number {
  return attack === 'lance' ? LANCE.lock : DASH.lock;
}
