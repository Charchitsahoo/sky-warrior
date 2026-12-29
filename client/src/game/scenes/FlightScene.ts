import * as Phaser from 'phaser';
import { createEffectTextures } from '../backdrop/effectTextures';
import { flightMood } from '../backdrop/moods';
import { FLIGHT_SCENERY, SkyLayers } from '../backdrop/SkyLayers';
import type { BossKind } from '../config/bosses';
import { BOSSES } from '../config/bosses';
import { SceneKey } from '../config/constants';
import { FLIGHT } from '../config/flight';
import { CombatDisplay } from '../effects/CombatDisplay';
import { Player } from '../entities/Player';
import type { GameEventBus } from '../events/GameEventBus';
import { REFIT_CANVAS } from '../fillCanvas';
import type { FlightLink } from '../FlightLink';
import { ButtonSource } from '../input/ButtonSource';
import { NO_COMMANDS } from '../input/ControlSource';
import { FlightControls } from '../input/FlightControls';
import { KeyboardSource } from '../input/KeyboardSource';
import { Combat } from '../systems/Combat';
import { FlightCamera } from '../systems/FlightCamera';
import type { View } from '../viewport';
import { viewFor } from '../viewport';

/** Speed of the scenery at cruising speed, and how much steering changes it. */
const CRUISE_FLOW = 3.4;
const FLOW_RANGE = 1.5;
const ARRIVAL_FLOW = 5;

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

  // Phaser reuses this object when a flight restarts, so `create` sets every field.
  private view!: View;
  private layers!: SkyLayers;
  private player!: Player;
  private controls!: FlightControls;
  private flightCamera!: FlightCamera;
  private combat!: Combat;
  private display!: CombatDisplay;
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
    this.view = viewFor(this.scale.width, this.scale.height);
    this.layers = new SkyLayers(this, FLIGHT_SCENERY);
    this.player = new Player(this, this.view, this.link.reducedMotion);
    this.altitude = this.player.place.y * ALTITUDE_RANGE;
    this.controls = new FlightControls([
      new KeyboardSource(() => !this.link.paused && !this.link.result),
      new ButtonSource(this.link),
    ]);
    this.flightCamera = new FlightCamera(this.cameras.main);
    this.display = new CombatDisplay(this, this.player, {
      shake: (strength) => this.flightCamera.shake(strength),
      hurtPlayer: () => this.player.takeHit(),
    });
    this.combat = new Combat(this.display);

    const stopListening = this.link.onStateChange(() => this.followLink());
    this.scale.on(Phaser.Scale.Events.RESIZE, this.layout, this);
    const cleanUp = (): void => {
      stopListening();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.layout, this);
      this.controls.destroy();
      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanUp);
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanUp);
    };
    // A restart ends in SHUTDOWN. Leaving the game goes straight to DESTROY.
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanUp);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanUp);

    this.layout();
    this.cameras.main.fadeIn(450, 10, 26, 48);
    this.bus.emit('ready');
  }

  override update(_time: number, delta: number): void {
    if (this.link.paused) {
      this.scene.pause();
      return;
    }
    if (this.link.quality !== this.quality) {
      this.quality = this.link.quality;
      this.game.events.emit(REFIT_CANVAS);
    }
    const real = Math.min(delta / 1000, 0.1);
    const seconds = real * this.display.tempo(real);
    this.clock += seconds;
    // Always read, so that nothing pressed after the end is kept for later.
    const pressed = this.controls.read();
    // After the player is destroyed, nobody holds the stick any more.
    const commands = this.combat.health.destroyed ? NO_COMMANDS : pressed;
    this.player.update(commands, seconds, this.clock, this.link.reducedMotion);
    this.combat.update(commands, this.player, this.view, seconds);
    this.draw(seconds);
    this.report();
  }

  /** Puts everything on screen. With 0 seconds it only repeats the current moment. */
  private draw(seconds: number): void {
    const { player, combat, view, link } = this;
    const still = link.reducedMotion;
    const { x, y } = player.place;

    const flow = CRUISE_FLOW + FLOW_RANGE * player.speed + ARRIVAL_FLOW * player.arrival;
    this.flow += (flow - this.flow) * (1 - Math.exp(-seconds * 3));
    this.altitude += (y * ALTITUDE_RANGE - this.altitude) * (1 - Math.exp(-seconds * 1.7));

    const mood = flightMood(this.clock);
    const rich = this.quality === 'high' && !still;
    this.layers.update(mood, this.altitude, this.flow, seconds, this.clock, rich);
    player.draw(this.clock, seconds, mood.aircraft, still, combat.health);
    this.display.update(combat, seconds, {
      clock: this.clock,
      tint: mood.aircraft,
      rich,
      still,
      width: view.width,
      height: view.height,
    });
    this.flightCamera.update(view, x * 2 - 1, y * 2 - 1, player.speed, seconds, still);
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
      },
      warning: warning && { name: bossName(warning.boss, warning.tier), title: BOSSES[warning.boss].title },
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
    this.player.setView(this.view);
    // Also needed while paused, when `update` does not run.
    this.draw(0);
  }

  private followLink(): void {
    if (this.link.flightNumber !== this.flightNumber) this.scene.restart();
    else if (this.link.paused) this.scene.pause();
    else this.scene.resume();
  }
}
