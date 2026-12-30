import * as Phaser from 'phaser';
import { aircraftFrameKey, aircraftDataKey } from '../config/assets';
import type { AircraftView } from '../config/assets';
import { EffectTexture, flameFrame } from './effectTextures';
import { ExhaustTrail } from './ExhaustTrail';

type Point = readonly [x: number, y: number];

interface AircraftFrame {
  roll: number;
  /** Positions as fractions of the image size. */
  anchors: Record<'nozzleRight' | 'nozzleLeft' | 'exhaustEnd' | 'tipRight' | 'tipLeft', Point>;
}

interface AircraftData {
  width: number;
  height: number;
  frames: AircraftFrame[];
}

export interface AircraftPose {
  x: number;
  y: number;
  width: number;
  /** Nose up or down, in radians. */
  tilt: number;
  /** Bank angle in degrees, limited to what was rendered. */
  bank: number;
  /** Engine power from 0 to 1. */
  throttle: number;
  alpha: number;
  tint: number;
}

interface AircraftOptions {
  view: AircraftView;
  depth: number;
  /** True when the engines face the viewer, so the flame covers the aircraft. */
  enginesInFront: boolean;
  /** `strong` is for playing: longer flames and an unbroken trail. */
  exhaust?: keyof typeof EXHAUST;
}

const EXHAUST = {
  calm: { flame: 1, speed: 1, interval: 0.032, perPuff: 2, pool: 72, opacity: 0.2 },
  // One puff at a time, from each engine in turn, but twice as often.
  strong: { flame: 1.55, speed: 2, interval: 0.015, perPuff: 1, pool: 96, opacity: 0.36 },
} as const;

const NOZZLES = ['nozzleLeft', 'nozzleRight'] as const;

/**
 * Draws an aircraft, in the menus and in the game. It blends between pre-rendered
 * bank angles and attaches flames, glow and exhaust. It has no gameplay behaviour.
 */
export class AircraftDisplay {
  private readonly data: AircraftData;
  private readonly keys: string[];
  private readonly lower: Phaser.GameObjects.Image;
  private readonly upper: Phaser.GameObjects.Image;
  private readonly plumes: Phaser.GameObjects.Image[];
  private readonly glows: Phaser.GameObjects.Image[];
  private readonly exhaust: ExhaustTrail;
  private readonly vapour: Phaser.GameObjects.Image[];
  private readonly style: (typeof EXHAUST)[keyof typeof EXHAUST];
  private readonly animated: boolean;
  private exhaustClock = 0;
  private nextNozzle = 0;

  constructor(scene: Phaser.Scene, { view, depth, enginesInFront, exhaust = 'calm' }: AircraftOptions) {
    this.style = EXHAUST[exhaust];
    this.animated = exhaust === 'strong';
    this.data = scene.cache.json.get(aircraftDataKey(view)) as AircraftData;
    this.keys = this.data.frames.map((_, i) => aircraftFrameKey(view, i));
    const firstKey = this.keys[0] ?? '';
    const effectDepth = enginesInFront ? depth + 0.3 : depth - 0.2;

    this.exhaust = new ExhaustTrail(scene, depth - 0.4, this.style);
    this.vapour = NOZZLES.map(() =>
      scene.add.image(0, 0, EffectTexture.Streak).setOrigin(1, 0.5).setDepth(depth - 0.3),
    );
    this.lower = scene.add.image(0, 0, firstKey).setDepth(depth);
    this.upper = scene.add.image(0, 0, firstKey).setDepth(depth + 0.1);
    this.plumes = NOZZLES.map(() =>
      scene.add
        .image(0, 0, exhaust === 'strong' ? EffectTexture.Flame : EffectTexture.Plume)
        .setOrigin(0.985, 0.5)
        // Added light turns white on a bright sky. The strong flame keeps its colour.
        .setBlendMode(exhaust === 'strong' ? Phaser.BlendModes.NORMAL : Phaser.BlendModes.ADD)
        .setDepth(effectDepth),
    );
    this.glows = NOZZLES.map(() =>
      scene.add
        .image(0, 0, EffectTexture.Glow)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xff9a48)
        .setDepth(effectDepth + 0.05),
    );
    this.setVisible(false);
  }

  setVisible(visible: boolean): void {
    const parts = [this.lower, this.upper, ...this.plumes, ...this.glows, ...this.vapour];
    for (const part of parts) part.setVisible(visible);
  }

  update(pose: AircraftPose, seconds: number, delta: number): void {
    const visible = pose.alpha > 0.01;
    this.exhaust.update(delta / 1000, pose.alpha);
    this.setVisible(visible);
    if (!visible) return;

    const { frames } = this.data;
    const last = frames.length - 1;
    const firstRoll = frames[0]?.roll ?? 0;
    const lastRoll = frames[last]?.roll ?? 1;
    const at = Phaser.Math.Clamp((pose.bank - firstRoll) / (lastRoll - firstRoll), 0, 1) * last;
    const index = Math.min(Math.floor(at), last - 1);
    const blend = at - index;
    const from = frames[index];
    const to = frames[index + 1];
    const fromKey = this.keys[index];
    const toKey = this.keys[index + 1];
    if (!from || !to || !fromKey || !toKey) return;

    const height = (pose.width * this.data.height) / this.data.width;
    // The new frame fades in over the old one, then the old one fades out below it.
    // The middle of the aircraft therefore never becomes see-through.
    this.place(this.lower, fromKey, pose, height, pose.alpha * Math.min(1, 2 - 2 * blend));
    this.place(this.upper, toKey, pose, height, pose.alpha * Math.min(1, 2 * blend));

    const cos = Math.cos(pose.tilt);
    const sin = Math.sin(pose.tilt);
    const locate = (name: keyof AircraftFrame['anchors']): Phaser.Math.Vector2 => {
      const a = from.anchors[name];
      const b = to.anchors[name];
      const lx = (a[0] + (b[0] - a[0]) * blend - 0.5) * pose.width;
      const ly = (a[1] + (b[1] - a[1]) * blend - 0.5) * height;
      return new Phaser.Math.Vector2(pose.x + lx * cos - ly * sin, pose.y + lx * sin + ly * cos);
    };

    const nozzles = NOZZLES.map(locate);
    const middle = new Phaser.Math.Vector2(
      ((nozzles[0]?.x ?? 0) + (nozzles[1]?.x ?? 0)) / 2,
      ((nozzles[0]?.y ?? 0) + (nozzles[1]?.y ?? 0)) / 2,
    );
    const direction = locate('exhaustEnd').subtract(middle).normalize();
    const angle = Math.atan2(-direction.y, -direction.x);

    nozzles.forEach((nozzle, i) => {
      const flicker = 0.93 + 0.05 * Math.sin(seconds * 41 + i * 2) + 0.04 * Math.sin(seconds * 67 + i);
      const power = pose.throttle * flicker;
      if (this.animated) this.plumes[i]?.setFrame(flameFrame(seconds, i * 3));
      this.plumes[i]
        ?.setPosition(nozzle.x, nozzle.y)
        .setRotation(angle)
        .setDisplaySize(
          pose.width * (0.1 + 0.3 * power) * this.style.flame,
          pose.width * (0.052 + 0.02 * power) * this.style.flame,
        )
        .setAlpha(pose.alpha * (0.45 + 0.5 * power));
      this.glows[i]
        ?.setPosition(nozzle.x, nozzle.y)
        .setDisplaySize(pose.width * (0.15 + 0.2 * power), pose.width * (0.15 + 0.2 * power))
        .setAlpha(pose.alpha * (0.3 + 0.35 * power));
    });

    (['tipLeft', 'tipRight'] as const).forEach((name, i) => {
      const tip = locate(name);
      this.vapour[i]
        ?.setPosition(tip.x, tip.y)
        .setRotation(angle)
        .setDisplaySize(
          pose.width * (0.3 + 0.045 * Math.abs(pose.bank)),
          pose.width * (0.006 + 0.0007 * Math.abs(pose.bank)),
        )
        .setAlpha(pose.alpha * Math.min(0.85, 0.1 + 0.06 * Math.abs(pose.bank)));
    });

    this.emitExhaust(nozzles, direction, pose, delta / 1000);
  }

  private place(
    image: Phaser.GameObjects.Image,
    key: string,
    pose: AircraftPose,
    height: number,
    alpha: number,
  ): void {
    if (image.texture.key !== key) image.setTexture(key);
    image
      .setPosition(pose.x, pose.y)
      .setDisplaySize(pose.width, height)
      .setRotation(pose.tilt)
      .setTint(pose.tint)
      .setAlpha(alpha);
  }

  private emitExhaust(
    nozzles: readonly Phaser.Math.Vector2[],
    direction: Phaser.Math.Vector2,
    pose: AircraftPose,
    seconds: number,
  ): void {
    if (pose.throttle < 0.05) return;
    const { interval, perPuff } = this.style;
    this.exhaustClock = Math.min(this.exhaustClock + seconds, interval * 5);
    const start = pose.width * 0.12;
    const speed = pose.width * (0.45 + 0.55 * pose.throttle) * this.style.speed;
    while (this.exhaustClock >= interval) {
      this.exhaustClock -= interval;
      // Where the puff would be by now, so slow frames leave no holes in the trail.
      const distance = start + speed * this.exhaustClock;
      for (let i = 0; i < perPuff; i++) {
        const nozzle = nozzles[this.nextNozzle];
        this.nextNozzle = (this.nextNozzle + 1) % nozzles.length;
        if (!nozzle) continue;
        this.exhaust.emit(
          nozzle.x + direction.x * distance,
          nozzle.y + direction.y * distance,
          direction.x * speed,
          direction.y * speed,
          pose.width * 0.075,
          pose.tint,
        );
      }
    }
  }
}
