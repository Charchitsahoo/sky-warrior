import * as Phaser from 'phaser';
import { createEffectTextures } from '../backdrop/effectTextures';
import { flightMood } from '../backdrop/moods';
import { FLIGHT_SCENERY, SkyLayers } from '../backdrop/SkyLayers';
import { SceneKey } from '../config/constants';
import { FLIGHT } from '../config/flight';
import { Player } from '../entities/Player';
import type { GameEventBus } from '../events/GameEventBus';
import { REFIT_CANVAS } from '../fillCanvas';
import type { FlightLink } from '../FlightLink';
import { FlightControls } from '../input/FlightControls';
import { KeyboardSource } from '../input/KeyboardSource';
import { FlightCamera } from '../systems/FlightCamera';
import type { View } from '../viewport';
import { viewFor } from '../viewport';

/** Speed of the scenery at cruising speed, and how much steering changes it. */
const CRUISE_FLOW = 3.4;
const FLOW_RANGE = 1.5;
const ARRIVAL_FLOW = 5;

/** How far the landscape rises between the highest and lowest position. */
const ALTITUDE_RANGE = 0.42;

/** Free flight: the player, the sky, and nothing to shoot at yet. */
export class FlightScene extends Phaser.Scene {
  private readonly bus: GameEventBus;
  private readonly link: FlightLink;

  // Phaser reuses this object when a flight restarts, so `create` sets every field.
  private view!: View;
  private layers!: SkyLayers;
  private player!: Player;
  private controls!: FlightControls;
  private flightCamera!: FlightCamera;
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
    this.controls = new FlightControls([new KeyboardSource(() => !this.link.paused)]);
    this.flightCamera = new FlightCamera(this.cameras.main);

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
    const seconds = Math.min(delta / 1000, 0.1);
    this.clock += seconds;
    this.player.update(this.controls.read(), seconds);
    this.draw(seconds);
    this.report();
  }

  /** Puts everything on screen. With 0 seconds it only repeats the current moment. */
  private draw(seconds: number): void {
    const { player, view, link } = this;
    const still = link.reducedMotion;
    const { x, y } = player.place;

    const flow = CRUISE_FLOW + FLOW_RANGE * player.speed + ARRIVAL_FLOW * player.arrival;
    this.flow += (flow - this.flow) * (1 - Math.exp(-seconds * 3));
    this.altitude += (y * ALTITUDE_RANGE - this.altitude) * (1 - Math.exp(-seconds * 1.7));

    const mood = flightMood(this.clock);
    const rich = this.quality === 'high' && !still;
    this.layers.update(mood, this.altitude, this.flow, seconds, this.clock, rich);
    player.draw(view, this.clock, seconds, mood.aircraft, still);
    this.flightCamera.update(view, x * 2 - 1, y * 2 - 1, player.speed, seconds, still);
  }

  private report(): void {
    const { lowestFeet, highestFeet, cruiseSpeedKmh, speedRangeKmh } = FLIGHT;
    this.link.report({
      speedKmh: cruiseSpeedKmh + speedRangeKmh * this.player.speed,
      altitudeFeet: highestFeet - (highestFeet - lowestFeet) * this.player.place.y,
      hull: 1,
      score: 0,
    });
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
