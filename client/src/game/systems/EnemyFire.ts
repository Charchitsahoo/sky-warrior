import type { ShellStyle, Volley } from '../config/enemies';
import { ENEMY_FIRE, SHELLS } from '../config/enemies';
import type { Target } from '../entities/Foe';
import type { View } from '../viewport';
import type { Box } from './collision';
import { distanceTo, pathHits } from './collision';
import type { Point, Projectile } from './projectiles';
import { blank, launch, move } from './projectiles';

/** Anything that enemies shoot. */
export interface Shell extends Projectile {
  style: ShellStyle;
  /** After this time it stops climbing or falling, which lets patterns unfold. 0 is never. */
  settle: number;
}

export type StoppedShell = (shell: Readonly<Shell>) => void;

const { rocket: ROCKET, rocketTarget } = ENEMY_FIRE;

/** Angle from a gun to the player, in radians. 0 is straight ahead (left), positive is down. */
export function aimAt(from: Point, target: Target): number {
  return target ? Math.atan2(target.y - from.y, from.x - target.x) : 0;
}

/** Everything that enemies have fired: how it flies, what it hits, and what stops it. */
export class EnemyFire {
  readonly shells: readonly Shell[] = Array.from({ length: ENEMY_FIRE.pool }, () => ({
    ...blank(), style: 'bolt', settle: 0,
  }));

  /** `slowest` is the least speed, so that a fast aircraft does not catch up with its own shells. */
  fire(from: Point, volley: Volley, target: Target, factor: number, slowest: number): void {
    const { style, shots, spread, aimed, speed } = volley;
    const middle = aimed ? aimAt(from, target) : 0;
    const width = (spread * Math.PI) / 180;
    for (let i = 0; i < shots; i++) {
      const angle = middle + (shots > 1 ? (i / (shots - 1) - 0.5) * width : 0);
      this.shoot(from, angle, Math.max(speed * factor, slowest), style);
    }
  }

  shoot(from: Point, angle: number, speed: number, style: ShellStyle): void {
    this.launch(from, -Math.cos(angle) * speed, Math.sin(angle) * speed, style);
  }

  launch(from: Point, vx: number, vy: number, style: ShellStyle, settle = 0): void {
    const shell = this.shells.find(({ active }) => !active);
    if (!shell) return;
    launch(shell, from, vx, vy);
    shell.style = style;
    shell.settle = settle;
  }

  /** `burnedOut` is called for rockets that did not hit anything in time. */
  update(view: View, seconds: number, target: Target, burnedOut: StoppedShell): void {
    for (const shell of this.shells) {
      if (!shell.active) continue;
      if (shell.style === 'rocket') this.steer(shell, target, seconds);
      if (shell.settle > 0 && shell.age >= shell.settle) {
        shell.vy = 0;
        shell.settle = 0;
      }
      move(shell, view, seconds);
      if (shell.active && shell.style === 'rocket' && shell.age > ROCKET.life) {
        shell.active = false;
        burnedOut(shell);
      }
    }
  }

  /** The first shell that hits the player in this frame. It is used up. */
  hit(core: Readonly<Box>): Readonly<Shell> | null {
    for (const shell of this.shells) {
      if (!shell.active) continue;
      const { hitbox } = SHELLS[shell.style];
      const box = {
        x: core.x, y: core.y, width: core.width + hitbox.width, height: core.height + hitbox.height,
      };
      if (pathHits(shell.lastX, shell.lastY, shell.x, shell.y, box) === null) continue;
      shell.active = false;
      return shell;
    }
    return null;
  }

  /** Stops everything that touches a box or comes within `reach` of it. */
  stopNear(box: Readonly<Box>, reach: number, stopped: StoppedShell): void {
    this.stop((shell) => distanceTo(box, shell) <= reach, stopped);
  }

  stopAll(stopped: StoppedShell): void {
    this.stop(() => true, stopped);
  }

  /** Only rockets are large enough to be shot down. Returns the one on this path. */
  shootDown(shot: Readonly<Projectile>): Readonly<Shell> | null {
    for (const shell of this.shells) {
      if (!shell.active || shell.style !== 'rocket') continue;
      const box = { x: shell.x, y: shell.y, ...rocketTarget };
      // Seen from the rocket, so its own movement in this frame counts as well.
      const [x, y] = [shot.lastX + shell.x - shell.lastX, shot.lastY + shell.y - shell.lastY];
      if (pathHits(x, y, shot.x, shot.y, box) === null) continue;
      shell.active = false;
      return shell;
    }
    return null;
  }

  /** The same for a beam that starts at `from` and goes to the right. */
  burn(from: Point, height: number, right: number, stopped: StoppedShell): void {
    const reach = (height + rocketTarget.height) / 2;
    this.stop(
      ({ style, x, y }) => style === 'rocket' && x > from.x && x < right && Math.abs(y - from.y) < reach,
      stopped,
    );
  }

  private stop(when: (shell: Readonly<Shell>) => boolean, stopped: StoppedShell): void {
    for (const shell of this.shells) {
      if (!shell.active || !when(shell)) continue;
      shell.active = false;
      stopped(shell);
    }
  }

  private steer(rocket: Shell, target: Target, seconds: number): void {
    const speed = Math.min(ROCKET.topSpeed, Math.hypot(rocket.vx, rocket.vy) + ROCKET.acceleration * seconds);
    const heading = Math.atan2(rocket.vy, rocket.vx);
    const wanted = target ? Math.atan2(target.y - rocket.y, target.x - rocket.x) : heading;
    const difference = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading));
    const most = ROCKET.turning * seconds;
    const angle = heading + Math.min(Math.max(difference, -most), most);
    rocket.vx = Math.cos(angle) * speed;
    rocket.vy = Math.sin(angle) * speed;
  }
}
