import * as Phaser from 'phaser';
import { createEffectTextures } from '../backdrop/effectTextures';
import { Atmosphere } from '../backdrop/Atmosphere';
import { FLIGHT_SCENERY, SkyLayers } from '../backdrop/SkyLayers';
import type { BossKind } from '../config/bosses';
import { BOSSES } from '../config/bosses';
import { SceneKey } from '../config/constants';
import { FLIGHT } from '../config/flight';
import { CombatDisplay } from '../effects/CombatDisplay';
import { WeatherDisplay } from '../effects/WeatherDisplay';
import { Player } from '../entities/Player';
import type { GameEventBus } from '../events/GameEventBus';
import { REFIT_CANVAS } from '../fillCanvas';
import type { FlightLink, Telemetry } from '../FlightLink';
import { ButtonSource } from '../input/ButtonSource';
import { NO_COMMANDS } from '../input/ControlSource';
import { FlightControls } from '../input/FlightControls';
import { KeyboardSource } from '../input/KeyboardSource';
import { broadcast } from '../systems/broadcast';
import { Combat } from '../systems/Combat';
import { CombatSounds } from '../systems/CombatSounds';
import { FlightCamera } from '../systems/FlightCamera';
import { FrameGuard } from '../systems/FrameGuard';
import type { View } from '../viewport';
import { viewFor } from '../viewport';
import { warmUp } from '../warmUp';

/** Speed of the scenery at cruising speed, and how much steering changes it. */
const CRUISE_FLOW = 3.4;
const FLOW_RANGE = 1.5;
const ARRIVAL_FLOW = 5;

/** After a pause, time starts slowly, so nobody is hit before they have looked. */
const RESUME = { time: 0.6, tempo: 0.15 } as const;
/** Seconds for which a victory is celebrated. */
const VICTORY_TIME = 4.2;

/** How far the landscape rises between the highest and lowest position. */
const ALTITUDE_RANGE = 0.42;

const marksOf = (kind: BossKind): readonly number[] => BOSSES[kind].phases.slice(1).map(({ below }) => below);
const MARKS = { ironclad: marksOf('ironclad'), obsidian: marksOf('obsidian') } as const;

/** A boss that returns has a number after its name. */
const bossName = (kind: BossKind, tier: number): string =>
  tier > 0 ? `${BOSSES[kind].name} Mk ${tier + 1}` : BOSSES[kind].name;

/** The battle in the sky. `Combat` has the rules, this connects them to the screen. */
export class FlightScene extends Phaser.Scene {
  private readonly bus: GameEventBus;
  private readonly link: FlightLink;
  /** Stays for all flights, because the computer stays the same as well. */
  private readonly guard = new FrameGuard();
  /** True after the first flight. A restart needs no preparation. */
  private warm = false;

  // Phaser reuses this object when a flight restarts, so `create` sets every field.
  private view!: View;
  private layers!: SkyLayers;
  private atmosphere!: Atmosphere;
  private weather!: WeatherDisplay;
  private player!: Player;
  private controls!: FlightControls;
  private flightCamera!: FlightCamera;
  private combat!: Combat;
  private display!: CombatDisplay;
  private sounds!: CombatSounds;
  private victory: Telemetry['victory'] = null;
  private victoryTime = 0;
  private resuming = 0;
  /** Phaser pauses with the next frame, so `isPaused` would be wrong until then. */
  private halted = false;
  private flightNumber = 0;
  private quality = '';
  /** Seconds of flying. Stands still while paused, and so does everything drawn from it. */
  private clock = 0;
  private flow = CRUISE_FLOW;
  private altitude = 0;

  constructor(bus: GameEventBus, link: FlightLink) {
    super(SceneKey.Flight);
    this.bus = bus;
    this.link = link;
  }

  create(): void {
    createEffectTextures(this);
    this.flightNumber = this.link.flightNumber;
    this.quality = this.link.quality;
    this.clock = 0;
    this.flow = CRUISE_FLOW;
    this.victory = null;
    this.resuming = 0;
    this.halted = false;
    this.view = viewFor(this.scale.width, this.scale.height);
    this.layers = new SkyLayers(this, FLIGHT_SCENERY);
    this.atmosphere = new Atmosphere();
    this.weather = new WeatherDisplay(this);
    this.player = new Player(this, this.view, this.link.reducedMotion);
    this.altitude = this.player.place.y * ALTITUDE_RANGE;
    this.controls = new FlightControls([
      new KeyboardSource(() => !this.link.paused && !this.link.result),
      new ButtonSource(this.link),
      this.link.touch,
    ]);
    this.flightCamera = new FlightCamera(this.cameras.main);
    this.sounds = new CombatSounds(this.link.sounds, () => this.view.width);
    this.display = new CombatDisplay(this, this.player, {
      shake: (strength) => this.flightCamera.shake(strength),
      hurtPlayer: () => this.player.takeHit(),
      exploded: (kind, x) => this.sounds.exploded(kind, x),
      bossGone: (kind, tier) => this.celebrate(kind, tier),
    });
    this.combat = new Combat(broadcast(this.display, this.sounds));

    const stopListening = this.link.onStateChange(() => this.followLink());
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    const cleanUp = (): void => {
      stopListening();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.controls.destroy();
      this.sounds.destroy();
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanUp);
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanUp);
    };
    // A restart ends in SHUTDOWN. Leaving the game goes straight to DESTROY.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanUp);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanUp);

    this.layout();
    this.cameras.main.fadeIn(450, 10, 26, 48);
    if (this.warm) return;
    this.warm = true;
    warmUp(this, () => this.bus.emit('ready'));
  }

  override update(_time: number, delta: number): void {
    if (this.link.paused) {
      this.halt();
      return;
    }
    if (this.link.quality !== this.quality) {
      this.quality = this.link.quality;
      this.game.events.emit(REFIT_CANVAS);
    }
    this.watchFrameRate(delta);
    const real = Math.min(delta / 1000, 0.1);
    const seconds = real * this.display.tempo(real) * this.resumeTempo(real);
    this.victoryTime -= real;
    if (this.victoryTime <= 0) this.victory = null;
    this.clock += seconds;
    // Always read, so that nothing pressed after the end is kept for later.
    const pressed = this.controls.read();
    // After the player is destroyed, nobody holds the stick any more.
    const commands = this.combat.health.destroyed ? NO_COMMANDS : pressed;
    this.player.update(commands, seconds, this.clock, this.link.reducedMotion);
    this.combat.update(commands, this.player, this.view, seconds);
    this.draw(seconds);
    this.sounds.update(this.combat, this.atmosphere.weather, this.player.speed, seconds);
    this.report();
  }

  /** Runs from slow to normal in the first moment after a pause. */
  private resumeTempo(seconds: number): number {
    if (this.resuming <= 0) return 1;
    this.resuming -= seconds;
    const share = 1 - Math.max(0, this.resuming) / RESUME.time;
    return RESUME.tempo + (1 - RESUME.tempo) * share * share;
  }

  private watchFrameRate(delta: number): void {
    this.guard.update(delta);
    if (this.link.overloaded === this.guard.overloaded) return;
    this.link.overloaded = this.guard.overloaded;
    this.game.events.emit(REFIT_CANVAS);
  }

  private celebrate(kind: BossKind, tier: number): void {
    this.sounds.bossGone();
    if (this.combat.health.destroyed) return;
    this.victory = { name: bossName(kind, tier), points: BOSSES[kind].score };
    this.victoryTime = VICTORY_TIME;
  }

  /** Puts everything on screen. With 0 seconds it only repeats the current moment. */
  private draw(seconds: number): void {
    const { player, combat, view, link } = this;
    const still = link.reducedMotion;
    const { x, y } = player.place;

    const flow = CRUISE_FLOW + FLOW_RANGE * player.speed + ARRIVAL_FLOW * player.arrival;
    this.flow += (flow - this.flow) * (1 - Math.exp(-seconds * 3));
    this.altitude += (y * ALTITUDE_RANGE - this.altitude) * (1 - Math.exp(-seconds * 1.7));

    const { atmosphere, clock } = this;
    const rich = this.quality === 'high' && !still && !link.overloaded;
    const { dyingBoss } = this.display;
    const boss = combat.warning?.boss ?? combat.boss?.kind ?? dyingBoss;
    atmosphere.update(clock, seconds, boss);
    const { mood } = atmosphere;
    const wind = this.flow * atmosphere.weather.wind;
    this.layers.update(mood, this.altitude, wind, seconds, clock, rich);
    this.weather.update(atmosphere, view, wind, seconds, { clock, rich, still });
    player.draw(this.clock, seconds, mood.aircraft, still, combat.health);
    this.display.update(combat, seconds, {
      clock: this.clock,
      tint: mood.aircraft,
      rich,
      still,
      width: view.width,
      height: view.height,
    });
    const focused = dyingBoss !== null;
    this.flightCamera.update(view, { x: x * 2 - 1, y: y * 2 - 1, speed: player.speed, focused, still }, seconds);
  }

  private report(): void {
    const { player, combat, link } = this;
    const { lowestFeet, highestFeet, cruiseSpeedKmh, speedRangeKmh } = FLIGHT;
    const { score, kills, wave, gun, rack, health, buffs, boss, warning } = combat;
    link.report({
      speedKmh: cruiseSpeedKmh + speedRangeKmh * player.speed,
      altitudeFeet: highestFeet - (highestFeet - lowestFeet) * player.place.y,
      hull: health.level,
      hurt: player.hurt,
      score,
      kills,
      wave,
      boss: boss && {
        name: bossName(boss.kind, boss.tier),
        health: boss.health,
        marks: MARKS[boss.kind],
        entering: boss.entering,
        staggered: boss.staggered,
      },
      warning: warning && { name: bossName(warning.boss, warning.tier), title: BOSSES[warning.boss].title },
      victory: this.victory,
      cinema: warning !== null || (boss?.entering ?? false) || this.display.dyingBoss !== null,
      gun: gun.status,
      heat: gun.heat,
      missiles: rack.left,
      missileReady: rack.readiness,
      level: combat.level,
      buffs: { shield: buffs.state('shield'), rapid: buffs.state('rapid'), double: buffs.state('double') },
      abilities: combat.abilities,
      pickup: combat.pickup,
      refusal: combat.refusal,
    });
    if (combat.over) link.finish({ score, kills, wave, bosses: combat.bossesDefeated });
  }

  private layout(): void {
    this.view = viewFor(this.scale.width, this.scale.height);
    this.layers.resize(this.view.width, this.view.height);
    this.weather.resize(this.view.width, this.view.height);
    this.player.setView(this.view);
    // Also needed while paused, when `update` does not run.
    this.draw(0);
  }

  private halt(): void {
    this.halted = true;
    this.scene.pause();
  }

  private followLink(): void {
    if (this.link.flightNumber !== this.flightNumber) this.scene.restart();
    else if (this.link.paused) this.halt();
    else if (this.halted) {
      this.halted = false;
      this.resuming = RESUME.time;
      this.scene.resume();
    }
  }
}
