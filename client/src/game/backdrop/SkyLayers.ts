import * as Phaser from 'phaser';
import { TextureKey } from '../config/assets';
import { EffectTexture, SKY_TEXTURE_HEIGHT } from './effectTextures';
import type { Mood } from './moods';
import { SKY_STOPS } from './moods';

/** A tiling picture that spans the screen and scrolls sideways. */
interface Strip {
  tile: Phaser.GameObjects.TileSprite;
  /** Kept here because `tile.texture` is an internal canvas of another size. */
  pictureHeight: number;
  /** Height of the drawn strip as a fraction of the screen height. */
  height: number;
  /** Top edge at full altitude, and how far it rises when descending. */
  top: number;
  rise: number;
  /** Speed in screen heights per second. */
  speed: number;
  color: (mood: Mood) => number;
}

interface Cloud {
  image: Phaser.GameObjects.Image;
  y: number;
  rise: number;
  width: number;
  speed: number;
  alpha: number;
}

const Depth = {
  Sky: 0,
  Stars: 1,
  Sun: 2,
  Rays: 3,
  Cirrus: 5,
  FarMountains: 10,
  FarClouds: 12,
  CloudsBehind: 13,
  NearMountains: 14,
  Floor: 19,
  NearClouds: 20,
  Streaks: 41,
  Foreground: 42,
} as const;

/** Phaser repeats strips on both axes. Skipping a pixel row avoids a line on top. */
const EDGE = 2;
const STREAK_COUNT = 26;

/** Everything behind and in front of the aircraft that is not the aircraft. */
export class SkyLayers {
  private readonly sky: Phaser.GameObjects.Image;
  private readonly skyTexture: Phaser.Textures.CanvasTexture;
  private readonly stars: Phaser.GameObjects.Image;
  private readonly sun: Phaser.GameObjects.Image;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly rays: Phaser.GameObjects.Image[];
  private readonly floor: Phaser.GameObjects.Rectangle;
  private readonly strips: Strip[];
  private readonly clouds: Cloud[];
  private readonly foreground: Cloud[];
  private readonly streaks: { image: Phaser.GameObjects.Image; speed: number }[];
  private lastSky = '';
  private width = 1;
  private height = 1;

  constructor(scene: Phaser.Scene) {
    this.skyTexture = scene.textures.get(EffectTexture.Sky) as Phaser.Textures.CanvasTexture;
    this.sky = scene.add.image(0, 0, EffectTexture.Sky).setOrigin(0).setDepth(Depth.Sky);
    this.stars = scene.add.image(0, 0, EffectTexture.Stars).setOrigin(0).setDepth(Depth.Stars);
    const light = (key: string, depth: number): Phaser.GameObjects.Image =>
      scene.add.image(0, 0, key).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth);
    this.halo = light(EffectTexture.Glow, Depth.Sun);
    this.sun = light(EffectTexture.Glow, Depth.Sun + 0.1);
    this.rays = [light(EffectTexture.Rays, Depth.Rays), light(EffectTexture.Rays, Depth.Rays)];

    const strip = (key: string, depth: number, values: Omit<Strip, 'tile' | 'pictureHeight'>): Strip => ({
      tile: scene.add.tileSprite(0, 0, 16, 16, key).setOrigin(0).setDepth(depth),
      pictureHeight: scene.textures.getFrame(key).height,
      ...values,
    });
    this.strips = [
      strip(TextureKey.Cirrus, Depth.Cirrus, {
        height: 0.46, top: 0.04, rise: 0.1, speed: 0.004, color: (m) => m.clouds,
      }),
      strip(TextureKey.MountainsFar, Depth.FarMountains, {
        height: 0.34, top: 0.53, rise: 0.12, speed: 0.006, color: (m) => m.farMountains,
      }),
      strip(TextureKey.CloudbankFar, Depth.FarClouds, {
        height: 0.27, top: 0.65, rise: 0.17, speed: 0.013, color: (m) => m.farClouds,
      }),
      strip(TextureKey.MountainsNear, Depth.NearMountains, {
        height: 0.46, top: 0.67, rise: 0.27, speed: 0.02, color: (m) => m.nearMountains,
      }),
      strip(TextureKey.CloudbankNear, Depth.NearClouds, {
        height: 0.5, top: 0.78, rise: 0.4, speed: 0.045, color: (m) => m.nearClouds,
      }),
    ];
    this.floor = scene.add.rectangle(0, 0, 16, 16, 0xffffff).setOrigin(0).setDepth(Depth.Floor);

    const cloud = (key: string, depth: number, x: number, values: Omit<Cloud, 'image'>): Cloud => ({
      image: scene.add.image(x, 0, key).setDepth(depth).setAlpha(values.alpha),
      ...values,
    });
    // `x` starts as a fraction of the screen and becomes pixels in `resize`.
    this.clouds = [
      cloud(TextureKey.Cloud2, Depth.CloudsBehind, 0.12, { y: 0.55, rise: 0.2, width: 0.42, speed: 0.016, alpha: 0.85 }),
      cloud(TextureKey.Cloud3, Depth.CloudsBehind, 0.55, { y: 0.6, rise: 0.2, width: 0.3, speed: 0.014, alpha: 0.8 }),
      cloud(TextureKey.Cloud1, Depth.CloudsBehind + 0.1, 0.95, { y: 0.62, rise: 0.26, width: 0.66, speed: 0.026, alpha: 0.95 }),
      cloud(TextureKey.Cloud3, Depth.CloudsBehind + 0.2, 1.3, { y: 0.7, rise: 0.3, width: 0.5, speed: 0.034, alpha: 0.95 }),
    ];
    this.foreground = [
      cloud(TextureKey.Cloud1, Depth.Foreground, 1.4, { y: 1.02, rise: 0.5, width: 2.1, speed: 0.2, alpha: 0.5 }),
      cloud(TextureKey.Cloud2, Depth.Foreground, 3.1, { y: 0.98, rise: 0.5, width: 1.7, speed: 0.26, alpha: 0.42 }),
    ];
    this.streaks = Array.from({ length: STREAK_COUNT }, () => ({
      image: scene.add
        .image(Math.random(), Math.random(), EffectTexture.Streak)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(Depth.Streaks),
      speed: 0.35 + Math.random() * 0.75,
    }));
  }

  resize(width: number, height: number): void {
    const [scaleX, scaleY] = [width / this.width, height / this.height];
    for (const { image } of [...this.clouds, ...this.foreground, ...this.streaks]) {
      image.setPosition(image.x * scaleX, image.y * scaleY);
    }
    this.width = width;
    this.height = height;

    this.sky.setDisplaySize(width, height);
    this.stars.setDisplaySize(Math.max(width, height * 1.4), height * 0.75);
    for (const { tile, pictureHeight, height: part } of this.strips) {
      const scale = (height * part) / pictureHeight;
      tile.setTileScale(scale).setSize(width, (pictureHeight - EDGE * 2) * scale);
    }
    for (const { image, width: part } of [...this.clouds, ...this.foreground]) {
      image.setDisplaySize(height * part, (height * part * image.height) / image.width);
    }
  }

  /**
   * `altitude` runs from 0 (high above the clouds) to 1 (between them). `flow` is the
   * speed of the world, where 1 is a calm cruise.
   */
  update(mood: Mood, altitude: number, flow: number, seconds: number, time: number, rich: boolean): void {
    const { width, height } = this;
    this.paintSky(mood);
    this.stars.setAlpha(mood.stars).setVisible(mood.stars > 0.01);

    const sunX = mood.sunX * width;
    const sunY = (mood.sunY - altitude * 0.1) * height;
    const pulse = 1 + 0.03 * Math.sin(time * 0.7);
    this.sun
      .setPosition(sunX, sunY)
      .setDisplaySize(height * 0.55, height * 0.55)
      .setTint(mood.sunColor)
      .setAlpha(mood.sunGlow);
    this.halo
      .setPosition(sunX, sunY)
      .setDisplaySize(height * 2.1 * pulse, height * 2.1 * pulse)
      .setTint(mood.sunColor)
      .setAlpha(mood.sunGlow * 0.62);
    this.rays.forEach((ray, i) => {
      const size = height * (i ? 2 : 2.7);
      ray
        .setVisible(rich || i === 0)
        .setPosition(sunX, sunY)
        .setDisplaySize(size, size)
        .setRotation(time * (i ? -0.011 : 0.015) + i)
        .setTint(mood.sunColor)
        .setAlpha(mood.rays * (0.8 + 0.2 * Math.sin(time * 0.5 + i * 2)));
    });

    let floorTop = height;
    for (const strip of this.strips) {
      const { tile } = strip;
      const top = (strip.top - strip.rise * altitude) * height;
      tile.setPosition(0, top).setTint(strip.color(mood));
      tile.tilePositionX += (strip.speed * flow * height * seconds) / tile.tileScaleX;
      tile.tilePositionY = EDGE;
      // The strip fades out at its lower edge, so the floor starts a little higher.
      floorTop = top + tile.height * 0.7;
    }
    this.floor
      .setPosition(0, floorTop)
      .setSize(width, Math.max(0, height - floorTop))
      .setFillStyle(mood.floor)
      .setVisible(floorTop < height);

    for (const cloud of this.clouds) this.drift(cloud, altitude, flow, seconds, mood.clouds, 1);
    for (const cloud of this.foreground) {
      this.drift(cloud, altitude, flow, seconds, mood.nearClouds, 1 - altitude * 0.6);
    }
    this.updateStreaks(flow, seconds, rich);
  }

  private drift(
    cloud: Cloud,
    altitude: number,
    flow: number,
    seconds: number,
    tint: number,
    alpha: number,
  ): void {
    const { image } = cloud;
    image.x -= cloud.speed * flow * this.height * seconds;
    image.y = (cloud.y - cloud.rise * altitude) * this.height;
    image.setTint(tint).setAlpha(cloud.alpha * alpha);
    if (image.x < -image.displayWidth / 2) {
      image.x = this.width + image.displayWidth * (0.5 + Math.random() * 0.4);
    }
  }

  /** Tiny ice crystals. They stretch into lines when the world speeds up. */
  private updateStreaks(flow: number, seconds: number, rich: boolean): void {
    this.streaks.forEach(({ image, speed }, i) => {
      image.setVisible(rich || i % 2 === 0);
      image.x -= speed * flow * this.height * seconds;
      const length = this.height * (0.006 + 0.028 * speed * Math.max(0, flow - 0.4));
      image
        .setDisplaySize(length, this.height * 0.0045)
        .setAlpha(Math.min(0.75, 0.22 + 0.1 * flow) * speed);
      if (image.x < -length) {
        image.setPosition(this.width + length, Math.random() * this.height);
      }
    });
  }

  private paintSky(mood: Mood): void {
    const id = mood.sky.join();
    if (id === this.lastSky) return;
    this.lastSky = id;
    const { context } = this.skyTexture;
    const gradient = context.createLinearGradient(0, 0, 0, SKY_TEXTURE_HEIGHT);
    mood.sky.forEach((color, i) => {
      gradient.addColorStop(SKY_STOPS[i] ?? 1, `#${color.toString(16).padStart(6, '0')}`);
    });
    context.fillStyle = gradient;
    context.fillRect(0, 0, 2, SKY_TEXTURE_HEIGHT);
    this.skyTexture.refresh();
  }
}
