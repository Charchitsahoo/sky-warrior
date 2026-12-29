import * as Phaser from 'phaser';
import { AircraftDisplay } from '../backdrop/AircraftDisplay';
import type { BackdropControls, BackdropView } from '../backdrop/BackdropControls';
import { createEffectTextures } from '../backdrop/effectTextures';
import { Headline, isWide, loadHeadlineFont } from '../backdrop/Headline';
import type { Mood } from '../backdrop/moods';
import { mixMood, moodFor } from '../backdrop/moods';
import { MENU_SCENERY, SkyLayers } from '../backdrop/SkyLayers';
import { MENU_ASSETS } from '../config/assets';
import { SceneKey } from '../config/constants';
import type { GameEventBus } from '../events/GameEventBus';
import { REFIT_CANVAS } from '../fillCanvas';
import { queueAssets } from './PreloadScene';

/** Where the aircraft belongs, as fractions of the screen. */
interface Placement {
  x: number;
  y: number;
  width: number;
  tilt: number;
  altitude: number;
}

/** An entrance or exit: distance from the normal position in screen widths and heights. */
interface Presence {
  x: number;
  y: number;
  alpha: number;
  boost: number;
}

type MenuView = Exclude<BackdropView, 'landing'>;

const WIDE: Record<BackdropView, Placement> = {
  landing: { x: 0.385, y: 0.605, width: 0.55, tilt: 0, altitude: 0 },
  flight: { x: 0.71, y: 0.46, width: 0.54, tilt: -0.07, altitude: 0.08 },
  campaign: { x: 0.715, y: 0.46, width: 0.52, tilt: -0.04, altitude: 0.18 },
  endless: { x: 0.72, y: 0.45, width: 0.5, tilt: -0.13, altitude: 0.42 },
  hangar: { x: 0.7, y: 0.47, width: 0.57, tilt: 0, altitude: 0 },
  multiplayer: { x: 0.74, y: 0.54, width: 0.46, tilt: -0.03, altitude: 0.1 },
  settings: { x: 0.76, y: 0.42, width: 0.4, tilt: -0.02, altitude: 0.3 },
};

const TALL: Record<BackdropView, Placement> = {
  landing: { x: 0.48, y: 0.53, width: 1.02, tilt: 0, altitude: 0 },
  flight: { x: 0.52, y: 0.24, width: 0.94, tilt: -0.07, altitude: 0.08 },
  campaign: { x: 0.52, y: 0.24, width: 0.92, tilt: -0.04, altitude: 0.18 },
  endless: { x: 0.52, y: 0.24, width: 0.88, tilt: -0.13, altitude: 0.42 },
  hangar: { x: 0.52, y: 0.24, width: 0.98, tilt: 0, altitude: 0 },
  multiplayer: { x: 0.56, y: 0.26, width: 0.8, tilt: -0.03, altitude: 0.1 },
  settings: { x: 0.6, y: 0.2, width: 0.7, tilt: -0.02, altitude: 0.3 },
};

/** How quickly the scene settles into a new sky or position, per second. */
const SETTLE = 2.4;
const JET_DEPTH = 30;

const away = (x: number): Presence => ({ x, y: 0, alpha: 0, boost: 0 });

/** The living background behind the landing page and the main menu. */
export class SkyScene extends Phaser.Scene {
  private readonly bus: GameEventBus;
  private readonly controls: BackdropControls;
  private layers!: SkyLayers;
  private headline!: Headline;
  private landingJet!: AircraftDisplay;
  private menuJet: AircraftDisplay | null = null;
  private wingman: AircraftDisplay | null = null;

  private view: BackdropView = 'landing';
  private lastMenuView: MenuView = 'flight';
  private quality = '';
  private mood: Mood = moodFor('landing', 0);
  private placement: Placement = WIDE.landing;
  private settled = false;
  private flow = 1;
  private readonly landing = away(-1.1);
  private readonly menu = away(-1.1);
  private readonly title = { reveal: 0, alpha: 1 };
  private wingmanPresence = 0;
  private readonly lean = { x: 0, y: 0 };

  constructor(bus: GameEventBus, controls: BackdropControls) {
    super(SceneKey.Sky);
    this.bus = bus;
    this.controls = controls;
  }

  create(): void {
    createEffectTextures(this);
    this.view = this.controls.view;
    this.mood = moodFor(this.view, this.controls.scroll);
    this.layers = new SkyLayers(this, MENU_SCENERY);
    this.landingJet = new AircraftDisplay(this, {
      view: 'chase',
      depth: JET_DEPTH,
      enginesInFront: true,
    });
    this.headline = new Headline(this, [['RULE THE SKIES.'], ['RULE THE', 'SKIES.']]);
    this.layout();
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);

    void loadHeadlineFont().then(() => {
      if (!this.sys.isActive()) return;
      this.headlineReady = true;
      this.layout();
      this.bus.emit('ready');
      if (this.view === 'landing') this.enterLanding(250);
      else this.enterMenu(100);
      // Decoding images costs time, so wait until the landing entrance is over.
      this.time.delayedCall(this.view === 'landing' ? 2600 : 0, this.loadMenuAircraft, [], this);
    });
  }

  private headlineReady = false;

  override update(time: number, delta: number): void {
    const { controls } = this;
    const seconds = Math.min(delta, 50) / 1000;
    const clock = time / 1000;
    const still = controls.reducedMotion;

    if (controls.quality !== this.quality) {
      this.quality = controls.quality;
      this.game.events.emit(REFIT_CANVAS);
    }
    if (controls.view !== this.view) this.changeView(controls.view);
    if (this.view !== 'landing') this.lastMenuView = this.view;

    const settle = this.settled ? 1 - Math.exp(-seconds * SETTLE) : 1;
    this.settled = true;
    this.mood = mixMood(this.mood, moodFor(this.view, controls.scroll), settle);
    const target = this.target(this.view);
    this.placement = {
      x: Phaser.Math.Linear(this.placement.x, target.x, settle),
      y: Phaser.Math.Linear(this.placement.y, target.y, settle),
      width: Phaser.Math.Linear(this.placement.width, target.width, settle),
      tilt: Phaser.Math.Linear(this.placement.tilt, target.tilt, settle),
      altitude: Phaser.Math.Linear(this.placement.altitude, target.altitude, settle),
    };
    const lean = still ? { x: 0, y: 0 } : controls.pointer;
    this.lean.x = Phaser.Math.Linear(this.lean.x, lean.x, settle);
    this.lean.y = Phaser.Math.Linear(this.lean.y, lean.y, settle);

    const boost = Math.max(this.landing.boost, this.menu.boost);
    const cruise = still ? 0 : 1 + (this.view === 'endless' ? 0.9 : 0);
    this.flow = Phaser.Math.Linear(this.flow, cruise + boost * 9, 1 - Math.exp(-seconds * 5));

    const altitude = this.placement.altitude + this.lean.y * 0.025;
    this.layers.update(this.mood, altitude, this.flow, seconds, clock, this.quality === 'high');
    this.headline.update(
      this.title.reveal,
      controls.pageOffset * this.scale.height,
      this.title.alpha * Math.max(0, 1 - controls.pageOffset * 3.4),
    );
    this.updateAircraft(clock, delta, still);
  }

  private updateAircraft(clock: number, delta: number, still: boolean): void {
    const page = this.view === 'landing' ? this.controls.pageOffset : 0;
    // While the visitor scrolls, the aircraft climbs away over the top.
    this.landingJet.update(
      this.pose(this.landing, this.target('landing'), clock, still, page),
      clock,
      delta,
    );
    const place = this.view === 'landing' ? this.target(this.lastMenuView) : this.placement;
    this.menuJet?.update(this.pose(this.menu, place, clock, still, 0), clock, delta);

    const wanted = this.view === 'multiplayer' ? 1 : 0;
    this.wingmanPresence = Phaser.Math.Linear(
      this.wingmanPresence,
      wanted,
      1 - Math.exp((-delta / 1000) * 2.2),
    );
    const partner = this.pose(this.menu, place, clock * 0.93 + 4, still, 0);
    const distance = (1 - this.wingmanPresence) * this.scale.width * 0.7;
    this.wingman?.update(
      {
        ...partner,
        x: partner.x - partner.width * 0.36 - distance,
        y: partner.y - partner.width * 0.36,
        width: partner.width * 0.52,
        alpha: partner.alpha * Math.min(1, this.wingmanPresence * 3),
      },
      clock,
      delta,
    );
  }

  /** Combines the resting place with drift, pointer, scrolling and entrances. */
  private pose(presence: Presence, place: Placement, clock: number, still: boolean, page: number) {
    const { width, height } = this.scale;
    const calm = still ? 0 : 1;
    const inspect = this.view === 'hangar' ? 1.7 : 1;
    // Two slow waves that never line up feel like air instead of a loop.
    const drift = Math.sin(clock * 0.52) * 0.7 + Math.sin(clock * 0.31 + 1.7) * 0.5;
    const climb = Math.cos(clock * 0.52) * 0.7 + Math.cos(clock * 0.31 + 1.7) * 0.3;
    const sway = Math.sin(clock * 0.23) * 0.7 + Math.sin(clock * 0.61 + 0.6) * 0.3;
    const size = this.aircraftWidth(place);
    return {
      x: (place.x + presence.x + page * 0.3) * width + (sway * 0.012 * calm + this.lean.x * 0.012) * width,
      y: (place.y + presence.y - page * 1.5) * height + (drift * 0.014 * calm + this.lean.y * 0.014) * height,
      width: size * (1 + page * 0.12),
      tilt: place.tilt + (climb * 0.016 + this.lean.y * 0.02) * calm - page * 0.12 - presence.boost * 0.05,
      bank: (climb * 3.4 * inspect + this.lean.x * 2.2) * calm - page * 6 + presence.boost * 3,
      throttle: Math.min(1, 0.5 + 0.06 * drift * calm + page * 0.6 + presence.boost * 0.5),
      alpha: presence.alpha,
      tint: this.mood.aircraft,
    };
  }

  private aircraftWidth(place: Placement): number {
    const { width, height } = this.scale;
    return Math.min(place.width * width, height * (width > height ? 0.98 : 0.62));
  }

  private target(view: BackdropView): Placement {
    const { width, height } = this.scale;
    const place = (isWide(width, height) ? WIDE : TALL)[view];
    if (view !== 'landing') return place;
    // The aircraft may overlap the headline a little, but must not hide the words.
    const aircraftHeight = this.aircraftWidth(place) * 0.555;
    const y = Math.min((this.headline.bottom + aircraftHeight * 0.46) / height, 0.66);
    return { ...place, y, altitude: this.controls.scroll };
  }

  private changeView(next: BackdropView): void {
    const crossing = (next === 'landing') !== (this.view === 'landing');
    this.view = next;
    if (!crossing || !this.headlineReady) return;
    if (next === 'landing') {
      this.leave(this.menu);
      this.enterLanding(620);
    } else {
      this.leave(this.landing);
      this.fade(this.title, { alpha: 0 }, 320);
      this.enterMenu(720);
    }
  }

  private enterLanding(delay: number): void {
    this.enter(this.landing, delay, 2100);
    this.tweens.killTweensOf(this.title);
    this.title.alpha = 1;
    this.title.reveal = this.controls.reducedMotion ? 1 : 0;
    this.fade(this.title, { reveal: 1 }, 1500, delay);
  }

  private enterMenu(delay: number): void {
    this.title.alpha = 0;
    this.enter(this.menu, delay, 1700);
  }

  /** Flies in from the left and slows down into position. */
  private enter(presence: Presence, delay: number, duration: number): void {
    this.tweens.killTweensOf(presence);
    if (this.controls.reducedMotion) {
      Object.assign(presence, { x: 0, y: 0, boost: 0 });
      this.fade(presence, { alpha: 1 }, 400);
      return;
    }
    this.tweens.add({
      targets: presence,
      x: { from: -1.05, to: 0 },
      y: { from: 0.2, to: 0 },
      boost: { from: 1, to: 0 },
      delay,
      duration,
      ease: 'Cubic.easeOut',
      onStart: () => {
        presence.alpha = 1;
      },
    });
  }

  /** Lights the afterburner and leaves to the right. */
  private leave(presence: Presence): void {
    this.tweens.killTweensOf(presence);
    if (this.controls.reducedMotion) {
      this.fade(presence, { alpha: 0 }, 300);
      return;
    }
    this.tweens.add({ targets: presence, boost: 1, duration: 200, ease: 'Quad.easeOut' });
    this.tweens.add({
      targets: presence,
      x: 1.25,
      y: -0.42,
      duration: 780,
      ease: 'Cubic.easeIn',
      onComplete: () => {
        presence.alpha = 0;
        presence.boost = 0;
      },
    });
  }

  private fade(target: object, to: Record<string, number>, duration: number, delay = 0): void {
    this.tweens.add({ targets: target, ...to, duration, delay, ease: 'Linear' });
  }

  private layout(): void {
    const { width, height } = this.scale;
    this.layers.resize(width, height);
    if (this.headlineReady) {
      const pixelRatio = width / Math.max(1, window.innerWidth);
      // Tall screens leave room for the section links below the logo.
      const space = isWide(width, height) ? 56 : 98;
      this.headline.resize(width, height, Math.max(space * pixelRatio, height * 0.055));
    }
    this.settled = false;
  }

  /** The menu still works if these files fail to load. It just has no aircraft. */
  private loadMenuAircraft(): void {
    queueAssets(this, MENU_ASSETS);
    this.load.once(Phaser.Loader.Events.COMPLETE, () => {
      const missing = MENU_ASSETS.filter(
        ({ type, key }) => !(type === 'json' ? this.cache.json : this.textures).exists(key),
      );
      if (missing.length > 0) {
        console.warn('[backdrop] The menu aircraft could not be loaded');
        return;
      }
      this.wingman = new AircraftDisplay(this, { view: 'hero', depth: JET_DEPTH - 2, enginesInFront: false });
      this.menuJet = new AircraftDisplay(this, { view: 'hero', depth: JET_DEPTH, enginesInFront: false });
    });
    this.load.start();
  }
}
