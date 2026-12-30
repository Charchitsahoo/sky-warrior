import type * as Phaser from 'phaser';
import { SheetKey } from '../config/assets';
import type { ExplosionKind } from '../config/explosions';
import { EXPLOSIONS } from '../config/explosions';
import type { CombatEffects } from './CombatEffects';
import { CombatDepth, WIND } from './CombatEffects';
import { openSheet } from './sheets';

/** Small fireballs that are waiting for their moment. */
const QUEUE = 40;
const WRECKAGE = 14;
const GRAVITY = 520;
/** Seconds between two puffs of a burning piece. */
const TRAIL = 0.035;

interface Burst {
  wait: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
}

interface Piece {
  image: Phaser.GameObjects.Image;
  life: number;
  size: number;
  vx: number;
  vy: number;
  spin: number;
  trail: number;
}

const vary = (amount: number): number => (Math.random() * 2 - 1) * amount;

export interface ExplosionActions {
  /** From 0 to 1. */
  shake: (strength: number) => void;
  /** Called for every explosion, for its sound. */
  exploded: (kind: ExplosionKind, x: number) => void;
}

/**
 * Builds every explosion from the same layers: flash, shockwave, fireballs, sparks,
 * embers, debris, burning wreckage and smoke. `config/explosions.ts` says how much of each.
 */
export class Explosions {
  private readonly effects: CombatEffects;
  private readonly actions: ExplosionActions;
  private readonly queue: Burst[];
  private readonly pieces: Piece[];
  private readonly pieceKinds: number;
  private nextBurst = 0;
  private nextPiece = 0;

  constructor(scene: Phaser.Scene, effects: CombatEffects, actions: ExplosionActions) {
    this.effects = effects;
    this.actions = actions;
    this.queue = Array.from({ length: QUEUE }, () => ({ wait: 0, x: 0, y: 0, vx: 0, vy: 0, size: 0 }));
    this.pieceKinds = openSheet(scene, SheetKey.Debris).count;
    this.pieces = Array.from({ length: WRECKAGE }, () => ({
      image: scene.add.image(0, 0, SheetKey.Debris, 0).setDepth(CombatDepth.Debris).setVisible(false),
      life: 0, size: 0, vx: 0, vy: 0, spin: 0, trail: 0,
    }));
  }

  /** `vx` and `vy` are the speed of whatever exploded. `still` leaves out the brightest flash. */
  at(kind: ExplosionKind, x: number, y: number, vx = 0, vy = 0, still = false): void {
    const plan = EXPLOSIONS[kind];
    const { effects } = this;
    const { size } = plan;
    const share = effects.rich ? 1 : 0.45;
    const drift = WIND * 0.5 + vx * 0.3;

    // A white flash that is gone at once, then warm light that fades slowly.
    if (!still) effects.light(x, y, size * 2.9, 0.12, 0xffffff);
    effects.light(x, y, size * 3.1, 0.24 + size / 1400, 0xffa657);
    effects.fireball(x, y, size, 0.62 + size / 700, drift, vy * 0.3);
    effects.spray(x, y, Math.ceil(plan.sparks * share), 420 + size * 1.5, { size: 3 + size / 160 });
    effects.embers(x, y, Math.ceil(plan.embers * share), size);
    effects.debris(x, y, Math.ceil(plan.debris * share), size, drift, vy * 0.3);
    effects.cloud(x, y, Math.ceil(plan.smoke * share), size * 0.28, kind === 'scout' ? 'grey' : 'dark');
    if (plan.wave > 0) effects.wave(x, y, plan.wave, 0.3 + plan.wave / 1500);

    const bursts = Math.ceil(plan.bursts * share);
    for (let i = 0; i < bursts; i++) {
      const angle = ((i + Math.random()) / bursts) * Math.PI * 2;
      const reach = size * (0.22 + Math.random() * 0.3);
      this.later(0.04 + i * 0.045 + Math.random() * 0.05, {
        x: x + Math.cos(angle) * reach,
        y: y + Math.sin(angle) * reach * 0.8,
        vx: drift + Math.cos(angle) * size * 0.4,
        vy: vy * 0.3 + Math.sin(angle) * size * 0.4,
        size: size * (0.4 + Math.random() * 0.3),
      });
    }
    for (let i = 0; i < Math.ceil(plan.wreckage * share); i++) this.throwPiece(x, y, size, drift, vy);
    this.actions.shake(plan.shake);
    this.actions.exploded(kind, x);
  }

  /** Starts what was waiting and moves the burning pieces. */
  update(seconds: number): void {
    for (const burst of this.queue) {
      if (burst.wait <= 0) continue;
      burst.wait -= seconds;
      if (burst.wait > 0) continue;
      this.effects.fireball(burst.x, burst.y, burst.size, 0.55 + Math.random() * 0.25, burst.vx, burst.vy);
      this.effects.light(burst.x, burst.y, burst.size * 2, 0.14, 0xffa657);
    }
    for (const piece of this.pieces) if (piece.life > 0) this.movePiece(piece, seconds);
  }

  private later(wait: number, values: Omit<Burst, 'wait'>): void {
    const burst = this.queue[this.nextBurst];
    if (!burst) return;
    this.nextBurst = (this.nextBurst + 1) % this.queue.length;
    Object.assign(burst, values, { wait });
  }

  private throwPiece(x: number, y: number, size: number, vx: number, vy: number): void {
    const piece = this.pieces[this.nextPiece];
    if (!piece) return;
    this.nextPiece = (this.nextPiece + 1) % this.pieces.length;
    const angle = -Math.PI * (0.1 + Math.random() * 0.8);
    const speed = 210 + Math.random() * (160 + size * 0.7);
    piece.life = 1 + Math.random() * 0.8;
    piece.size = 18 + size * (0.05 + Math.random() * 0.06);
    piece.vx = vx + Math.cos(angle) * speed;
    piece.vy = vy * 0.3 + Math.sin(angle) * speed;
    piece.spin = vary(9);
    piece.trail = 0;
    piece.image
      .setFrame(Math.floor(Math.random() * this.pieceKinds))
      .setPosition(x, y)
      .setDisplaySize(piece.size, piece.size)
      .setTint(0xffc9a0)
      .setAlpha(1)
      .setVisible(true);
  }

  private movePiece(piece: Piece, seconds: number): void {
    const { image } = piece;
    piece.life -= seconds;
    piece.vy += GRAVITY * seconds;
    image.x += piece.vx * seconds;
    image.y += piece.vy * seconds;
    image.rotation += piece.spin * seconds;
    image.setAlpha(Math.min(1, piece.life * 4));
    if (piece.life <= 0) {
      image.setVisible(false);
      return;
    }
    piece.trail -= seconds;
    if (piece.trail > 0) return;
    piece.trail = this.effects.rich ? TRAIL : TRAIL * 2;
    this.effects.puff(image.x, image.y, 'dark', { from: piece.size * 0.5, to: piece.size * 1.7, life: 0.65, alpha: 0.5 });
    this.effects.flame(image.x, image.y, piece.size * 0.85, WIND * 0.4);
  }
}
