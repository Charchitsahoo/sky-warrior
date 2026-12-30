import type { BattleSounds, PlayOptions } from './BattleSounds';
import type { LoopName, SoundName } from './effects';
import { LOOPS, SOUNDS } from './effects';
import { MusicPlayer } from './MusicPlayer';
import type { SongName } from './songs';
import { SoundBank } from './SoundBank';

export interface Mix {
  sound: boolean;
  /** All volumes run from 0 to 1. */
  volume: number;
  music: number;
  effects: number;
}

/** More than this many sounds at once only become noise. */
const VOICES = 26;
/** Above this the music is heard as in the next room, which is used while paused. */
const OPEN = 18_000;
const MUFFLED = 520;

interface Loop {
  source: AudioBufferSourceNode;
  gain: GainNode;
  level: number;
}

interface Buses {
  master: GainNode;
  music: GainNode;
  musicFilter: BiquadFilterNode;
  effects: GainNode;
  /** Wind, engines and everything else that goes on without an end. */
  loops: GainNode;
}

/**
 * All sound of the game. Every effect and every note is calculated in code, so there is
 * nothing to download or license. One engine lives as long as the page.
 */
export class SoundEngine implements BattleSounds {
  private context: AudioContext | null = null;
  private buses: Buses | null = null;
  private bank: SoundBank | null = null;
  private player: MusicPlayer | null = null;
  private noise: AudioBuffer | null = null;
  private mix: Mix = { sound: false, volume: 0, music: 0, effects: 0 };
  private song: SongName | null = null;
  private paused = false;
  private voices = 0;
  private readonly lastPlayed = new Map<SoundName, number>();
  private readonly running = new Map<LoopName, Loop>();

  /**
   * Browsers only allow sound after the visitor has clicked or pressed a key. The engine is
   * not even created before that, so a page that is only read never prepares any sound.
   */
  private readonly unlock = (): void => {
    if (!this.mix.sound || document.hidden) return;
    if (!this.context) this.start();
    if (this.context?.state === 'suspended') void this.context.resume();
  };

  private readonly followVisibility = (): void => {
    if (document.hidden) void this.context?.suspend();
    else if (this.context) this.unlock();
  };

  /** Starts listening for the first click or key press. Returns a cleanup function. */
  attach(): () => void {
    // Safari accepts the end of a touch, but not its beginning.
    const gestures = ['pointerdown', 'pointerup', 'keydown'] as const;
    for (const gesture of gestures) window.addEventListener(gesture, this.unlock);
    document.addEventListener('visibilitychange', this.followVisibility);
    return () => {
      for (const gesture of gestures) window.removeEventListener(gesture, this.unlock);
      document.removeEventListener('visibilitychange', this.followVisibility);
      this.player?.destroy();
      this.bank?.destroy();
      this.running.clear();
      this.lastPlayed.clear();
      this.voices = 0;
      void this.context?.close();
      this.context = null;
      this.buses = null;
      this.player = null;
      this.bank = null;
    };
  }

  configure(mix: Mix): void {
    this.mix = mix;
    // The switch itself was a click, so sound may start at once.
    if (mix.sound && navigator.userActivation?.hasBeenActive) this.unlock();
    this.applyMix();
    if (!mix.sound) void this.context?.suspend();
  }

  /** Muffles the music and silences the engines while the game stands still. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyMix();
  }

  music(song: SongName | null): void {
    this.song = song;
    this.player?.play(song);
  }

  jingle(song: SongName): void {
    if (this.audible) this.player?.playOnce(song);
  }

  play(name: SoundName, { pan = 0, level = 1 }: PlayOptions = {}): void {
    const { context, buses, bank } = this;
    const buffer = bank?.get(`sound ${name}`);
    if (!this.audible || !context || !buses || !buffer || this.voices >= VOICES) return;
    const plan = SOUNDS[name];
    const now = context.currentTime;
    if (now - (this.lastPlayed.get(name) ?? -1) < plan.gap) return;
    this.lastPlayed.set(name, now);

    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = 1 + (Math.random() * 2 - 1) * (plan.vary ?? 0);
    gain.gain.value = plan.level * level;
    source.connect(gain);
    const place = context.createStereoPanner();
    place.pan.value = Math.min(1, Math.max(-1, pan)) * 0.7;
    gain.connect(place).connect(buses.effects);
    this.voices += 1;
    source.onended = () => {
      this.voices -= 1;
      place.disconnect();
    };
    source.start();
  }

  loop(name: LoopName, level: number): void {
    const { context, buses } = this;
    const running = this.running.get(name);
    if (!context || !buses || (!running && level <= 0)) return;
    // Called on every frame, so small changes are not worth the work.
    if (running && Math.abs(running.level - level) < 0.02 && level > 0) return;
    if (running) {
      if (running.level === level) return;
      running.level = level;
      running.gain.gain.setTargetAtTime(level * LOOPS[name].level, context.currentTime, 0.05);
      return;
    }
    const buffer = this.bank?.get(`loop ${name}`);
    if (!buffer) return;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(level * LOOPS[name].level, context.currentTime, 0.05);
    source.connect(gain).connect(buses.loops);
    source.start();
    this.running.set(name, { source, gain, level });
  }

  /** Ends all endless sounds when a flight is over. */
  stopLoops(): void {
    const { context } = this;
    for (const { source, gain } of this.running.values()) {
      if (!context) break;
      gain.gain.setTargetAtTime(0, context.currentTime, 0.06);
      source.stop(context.currentTime + 0.5);
    }
    this.running.clear();
  }

  /** A light tick when the pointer or focus reaches a control. */
  hover(): void {
    this.tone(2100, 1700, 0.035, 0.035, 'sine');
  }

  /** A short two-note confirmation. */
  select(): void {
    this.tone(720, 760, 0.07, 0.09, 'triangle');
    this.tone(1080, 1120, 0.11, 0.08, 'triangle', 0.06);
  }

  back(): void {
    this.tone(760, 520, 0.1, 0.07, 'triangle');
  }

  /** Afterburner rush for the change between landing page and menu. */
  boost(): void {
    const { context } = this;
    const master = this.buses?.effects;
    if (!this.audible || !context || !master) return;
    const now = context.currentTime;
    const source = this.createNoise(context);
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    filter.type = 'bandpass';
    filter.Q.value = 0.6;
    filter.frequency.setValueAtTime(180, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.55);
    filter.frequency.exponentialRampToValueAtTime(160, now + 1.9);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.7, now + 0.4);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2);
    source.connect(filter).connect(gain).connect(master);
    source.start(now);
    source.stop(now + 2.1);
  }

  private get audible(): boolean {
    return this.mix.sound && this.mix.volume > 0 && this.context?.state === 'running';
  }

  private applyMix(): void {
    const { context, buses, mix, paused } = this;
    if (!context || !buses) return;
    const set = (node: GainNode, value: number, time = 0.12): void => {
      node.gain.setTargetAtTime(value, context.currentTime, time);
    };
    set(buses.master, mix.sound ? mix.volume : 0);
    set(buses.effects, mix.effects);
    set(buses.loops, paused ? 0 : mix.effects);
    set(buses.music, mix.music * (paused ? 0.6 : 1));
    buses.musicFilter.frequency.setTargetAtTime(paused ? MUFFLED : OPEN, context.currentTime, 0.1);
  }

  private start(): void {
    // Without sound support the game simply stays silent.
    if (!('AudioContext' in window)) return;
    const context = new AudioContext();
    const bus = (to: AudioNode): GainNode => {
      const node = context.createGain();
      node.gain.value = 0;
      node.connect(to);
      return node;
    };
    // Holds back the peaks when many explosions meet.
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -14;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    // The limiter reacts a moment late, so the first peak needs some room.
    const headroom = context.createGain();
    headroom.gain.value = 0.78;
    limiter.connect(headroom).connect(context.destination);
    const master = bus(limiter);
    const musicFilter = context.createBiquadFilter();
    musicFilter.type = 'lowpass';
    musicFilter.frequency.value = OPEN;
    musicFilter.connect(master);
    this.context = context;
    this.buses = { master, musicFilter, music: bus(musicFilter), effects: bus(master), loops: bus(master) };
    this.bank = new SoundBank(context);
    this.player = new MusicPlayer(context, this.buses.music, this.bank);
    this.player.play(this.song);
    this.applyMix();
    this.startWind(context, this.buses.loops);
  }

  private startWind(context: AudioContext, master: AudioNode): void {
    // Wind around the canopy, slowly rising and falling.
    const wind = this.createNoise(context);
    const windFilter = context.createBiquadFilter();
    const windGain = context.createGain();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 0.5;
    windGain.gain.value = 0.1;
    const swell = context.createOscillator();
    const swellDepth = context.createGain();
    swell.frequency.value = 0.09;
    swellDepth.gain.value = 190;
    swell.connect(swellDepth).connect(windFilter.frequency);
    wind.connect(windFilter).connect(windGain).connect(master);

    // Distant engines.
    const engine = this.createNoise(context);
    const engineFilter = context.createBiquadFilter();
    const engineGain = context.createGain();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 95;
    engineGain.gain.value = 0.34;
    engine.connect(engineFilter).connect(engineGain).connect(master);

    wind.start();
    swell.start();
    engine.start();
  }

  private createNoise(context: AudioContext): AudioBufferSourceNode {
    if (!this.noise) {
      const length = context.sampleRate * 4;
      this.noise = context.createBuffer(1, length, context.sampleRate);
      const data = this.noise.getChannelData(0);
      let last = 0;
      for (let i = 0; i < length; i++) {
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.02;
        data[i] = last * 6;
      }
      // Blend the end into the start, so the loop has no click.
      const overlap = Math.floor(context.sampleRate * 0.25);
      for (let i = 0; i < overlap; i++) {
        const t = i / overlap;
        const end = length - overlap + i;
        data[end] = (data[end] ?? 0) * (1 - t) + (data[i] ?? 0) * t;
      }
    }
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    source.loopStart = 0.25;
    return source;
  }

  private tone(
    from: number,
    to: number,
    duration: number,
    level: number,
    type: OscillatorType,
    delay = 0,
  ): void {
    const { context } = this;
    const master = this.buses?.effects;
    if (!this.audible || !context || !master) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
    gain.gain.setValueAtTime(level, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.02);
  }
}
