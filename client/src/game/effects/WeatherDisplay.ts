import * as Phaser from 'phaser';
import type { Atmosphere } from '../backdrop/Atmosphere';
import { EffectTexture, makeTexture, seeded } from '../backdrop/effectTextures';
import { mixColor } from '../backdrop/moods';
import { TextureKey } from '../config/assets';
import type { BossKind } from '../config/bosses';

const RAIN_TEXTURE = 'fx-rain';
const BOLTS = ['fx-lightning-0', 'fx-lightning-1', 'fx-lightning-2'] as const;

/** The sky ends at 5, the mountains begin at 10. Aircraft are between 25 and 33. */
const Depth = { Ceiling: 6, Bolt: 7, Glow: 8, FarRain: 24, Light: 24.5, NearRain: 40.5, Motes: 40.8 } as const;

/** Rain falls to the left, because the aircraft flies to the right. In world units per second. */
const RAIN = { x: 1050, y: 820 } as const;
const MOTES = 30;
const EDGE = 2;

const MOTE_COLORS: Readonly<Record<BossKind, number>> = { ironclad: 0xff9a45, obsidian: 0xd48aff };

interface Mote {
  image: Phaser.GameObjects.Image;
  speed: number;
  phase: number;
  size: number;
}

/**
 * Rain, storm clouds, lightning and floating particles. Two large repeating pictures
 * make all of the rain, so a storm costs hardly more than a clear sky.
 */
export class WeatherDisplay {
  private readonly ceiling: Phaser.GameObjects.TileSprite;
  private readonly rain: { tile: Phaser.GameObjects.TileSprite; speed: number; alpha: number }[];
  private readonly bolt: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Image;
  private readonly light: Phaser.GameObjects.Rectangle;
  private readonly motes: Mote[];
  private readonly ceilingHeight: number;
  private lastStrike = 0;

  constructor(scene: Phaser.Scene) {
    createWeatherTextures(scene);
    const add = Phaser.BlendModes.ADD;
    this.ceilingHeight = scene.textures.getFrame(TextureKey.CloudbankNear).height;
    this.ceiling = scene.add
      .tileSprite(0, 0, 16, 16, TextureKey.CloudbankNear)
      .setOrigin(0)
      .setFlipY(true)
      .setDepth(Depth.Ceiling);
    this.rain = [
      { depth: Depth.FarRain, scale: 0.62, speed: 0.72, alpha: 0.42 },
      { depth: Depth.NearRain, scale: 1.15, speed: 1.25, alpha: 0.5 },
    ].map(({ depth, scale, speed, alpha }) => ({
      tile: scene.add.tileSprite(0, 0, 16, 16, RAIN_TEXTURE).setOrigin(0).setTileScale(scale).setDepth(depth),
      speed,
      alpha,
    }));
    this.bolt = scene.add.image(0, 0, BOLTS[0]).setOrigin(0.5, 0).setBlendMode(add).setDepth(Depth.Bolt);
    this.glow = scene.add.image(0, 0, EffectTexture.Glow).setBlendMode(add).setDepth(Depth.Glow);
    this.light = scene.add.rectangle(0, 0, 16, 16, 0xcfdcff).setOrigin(0).setBlendMode(add).setDepth(Depth.Light);
    this.motes = Array.from({ length: MOTES }, () => ({
      image: scene.add
        .image(Math.random() * 1300, Math.random() * 720, EffectTexture.Glow)
        .setBlendMode(add)
        .setDepth(Depth.Motes),
      speed: 60 + Math.random() * 240,
      phase: Math.random() * Math.PI * 2,
      size: 7 + Math.random() ** 3 * 26,
    }));
  }

  resize(width: number, height: number): void {
    const scale = (height * 0.52) / this.ceilingHeight;
    this.ceiling.setTileScale(scale).setSize(width, (this.ceilingHeight - EDGE * 2) * scale);
    for (const { tile } of this.rain) tile.setSize(width, height);
    this.light.setSize(width, height);
  }

  /** `flow` is the speed of the world. `still` leaves out everything that flashes. */
  update(
    atmosphere: Atmosphere,
    { width, height }: { width: number; height: number },
    flow: number,
    seconds: number,
    { clock, rich, still }: { clock: number; rich: boolean; still: boolean },
  ): void {
    const { weather, mood } = atmosphere;
    const { overcast, rain, strike } = weather;
    const flash = still ? 0 : weather.flash;

    // Dark clouds sink into the picture from above, and light up from inside.
    this.ceiling
      .setVisible(overcast > 0.02)
      .setPosition(0, height * (-0.5 + 0.44 * overcast))
      .setAlpha(Math.min(1, overcast * 1.5))
      .setTint(mixColor(mood.nearClouds, 0xdfe6ff, flash * 0.7));
    this.ceiling.tilePositionX += (0.02 * flow * height * seconds) / this.ceiling.tileScaleX;
    this.ceiling.tilePositionY = EDGE;

    this.rain.forEach(({ tile, speed, alpha }, i) => {
      const strength = rain * alpha * (i === 1 && still ? 0.4 : 1);
      tile.setVisible(strength > 0.01 && (rich || i === 0)).setAlpha(strength);
      if (!tile.visible) return;
      tile.tilePositionX += ((RAIN.x + flow * 60) * speed * seconds) / tile.tileScaleX;
      tile.tilePositionY -= (RAIN.y * speed * seconds) / tile.tileScaleY;
    });

    this.drawLightning(strike, flash, width, height, still);
    this.drawMotes(atmosphere, width, height, seconds, clock, rich);
  }

  private drawLightning(
    strike: Readonly<Atmosphere['weather']['strike']>,
    flash: number,
    width: number,
    height: number,
    still: boolean,
  ): void {
    // With reduced motion the bolt fades in the distance, and the sky stays calm.
    const bolt = still ? Math.max(0, 1 - strike.age / 0.55) * 0.45 : flash;
    const visible = strike.number > 0 && bolt > 0.02;
    this.bolt.setVisible(visible);
    this.glow.setVisible(visible && !still);
    this.light.setVisible(flash > 0.02).setAlpha(flash * 0.2 * strike.strength);
    if (!visible) return;
    if (strike.number !== this.lastStrike) {
      this.lastStrike = strike.number;
      const size = height * (0.55 + 0.3 * strike.strength);
      this.bolt
        .setTexture(BOLTS[Math.floor(strike.shape * BOLTS.length)] ?? BOLTS[0])
        .setFlipX(strike.shape * 10 % 1 > 0.5)
        .setPosition(strike.x * width, -height * 0.02)
        .setDisplaySize(size * 0.5, size);
      this.glow.setPosition(strike.x * width, height * 0.1).setTint(0x9db7ff);
    }
    this.bolt.setAlpha(Math.min(1, bolt * 1.3));
    this.glow.setDisplaySize(height * 1.9, height * 1.3).setAlpha(flash * 0.9);
  }

  /** Dust and ice in the light. Embers around Ironclad, violet sparks around Obsidian. */
  private drawMotes(
    { bossShare, bossSky, mood }: Atmosphere,
    width: number,
    height: number,
    seconds: number,
    clock: number,
    rich: boolean,
  ): void {
    const tint = mixColor(mood.sunColor, MOTE_COLORS[bossSky], bossShare);
    const strength = 0.2 + 0.55 * bossShare;
    this.motes.forEach((mote, i) => {
      const { image, phase, size } = mote;
      image.setVisible(rich || i % 3 === 0);
      image.x -= mote.speed * (1 + bossShare * 0.7) * seconds;
      image.y += (Math.sin(clock * 0.9 + phase) * 16 - 34 * bossShare) * seconds;
      if (image.x < -20 || image.y < -20) image.setPosition(width + 20, Math.random() * height * 1.1);
      const twinkle = 0.65 + 0.35 * Math.sin(clock * (2 + phase * 0.4) + phase);
      image.setDisplaySize(size, size).setTint(tint).setAlpha(strength * twinkle);
    });
  }
}

function createWeatherTextures(scene: Phaser.Scene): void {
  makeTexture(scene, RAIN_TEXTURE, 512, 512, (ctx, size) => {
    const random = seeded(31);
    ctx.lineCap = 'round';
    const length = Math.hypot(RAIN.x, RAIN.y);
    for (let i = 0; i < 150; i++) {
      const [x, y] = [random() * size, random() * size];
      const long = 26 + random() * 58;
      const [dx, dy] = [(-RAIN.x / length) * long, (RAIN.y / length) * long];
      const alpha = 0.16 + random() * 0.5;
      ctx.lineWidth = 0.9 + random() * 1.3;
      // Drawn again on the other side of every edge, so the pattern repeats without a seam.
      for (const ox of [0, size]) {
        for (const oy of [0, -size]) {
          const line = ctx.createLinearGradient(x + ox, y + oy, x + ox + dx, y + oy + dy);
          line.addColorStop(0, 'rgba(226,238,255,0)');
          line.addColorStop(1, `rgba(226,238,255,${alpha})`);
          ctx.strokeStyle = line;
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.lineTo(x + ox + dx, y + oy + dy);
          ctx.stroke();
        }
      }
    }
  });
  BOLTS.forEach((key, i) => makeTexture(scene, key, 320, 640, (ctx, w, h) => paintBolt(ctx, w, h, 7 + i * 13)));
}

/** A path that turns at random and sends out thinner branches. */
function paintBolt(ctx: CanvasRenderingContext2D, w: number, h: number, seed: number): void {
  const random = seeded(seed);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const grow = (fromX: number, fromY: number, angle: number, length: number, width: number): void => {
    let [x, y, left] = [fromX, fromY, length];
    const path = new Path2D();
    path.moveTo(x, y);
    while (left > 0 && y < h * 0.97) {
      const step = 9 + random() * 22;
      const turn = angle + (random() - 0.5) * 1.7;
      x = Math.min(w * 0.94, Math.max(w * 0.06, x + Math.sin(turn) * step));
      y += Math.cos(turn) * step;
      path.lineTo(x, y);
      left -= step;
      if (width > 1.2 && random() < 0.17) {
        grow(x, y, angle + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.6), left * (0.25 + random() * 0.3), width * 0.5);
      }
    }
    for (const [size, alpha] of [[9, 0.1], [4.5, 0.25], [1, 1]] as const) {
      ctx.strokeStyle = size === 1 ? `rgba(255,255,255,${alpha})` : `rgba(140,170,255,${alpha})`;
      ctx.lineWidth = width * size;
      ctx.stroke(path);
    }
  };
  grow(w / 2, 0, 0, h, 1.8);
}
