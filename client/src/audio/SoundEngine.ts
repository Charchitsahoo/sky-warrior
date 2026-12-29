/**
 * Menu sounds made in code, so there is nothing to download or license.
 * Phase 9 adds music and combat sounds.
 */
export class SoundEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private enabled = false;
  private volume = 0;

  /** Browsers only allow sound after the visitor has clicked or pressed a key. */
  private readonly unlock = (): void => {
    if (this.enabled && !document.hidden) void this.context?.resume();
  };

  private readonly followVisibility = (): void => {
    if (document.hidden) void this.context?.suspend();
    else this.unlock();
  };

  /** Starts listening for the first click or key press. Returns a cleanup function. */
  attach(): () => void {
    window.addEventListener('pointerdown', this.unlock);
    window.addEventListener('keydown', this.unlock);
    document.addEventListener('visibilitychange', this.followVisibility);
    return () => {
      window.removeEventListener('pointerdown', this.unlock);
      window.removeEventListener('keydown', this.unlock);
      document.removeEventListener('visibilitychange', this.followVisibility);
      void this.context?.close();
      this.context = null;
      this.master = null;
    };
  }

  configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    // Without sound support the game simply stays silent.
    if (enabled && !this.context && 'AudioContext' in window) this.start();
    if (!this.context || !this.master) return;
    this.master.gain.setTargetAtTime(enabled ? volume : 0, this.context.currentTime, 0.12);
    this.unlock();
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
    const { context, master } = this;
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
    return this.enabled && this.volume > 0 && this.context?.state === 'running';
  }

  private start(): void {
    const context = new AudioContext();
    const master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);
    this.context = context;
    this.master = master;

    // Wind around the canopy, slowly rising and falling.
    const wind = this.createNoise(context);
    const windFilter = context.createBiquadFilter();
    const windGain = context.createGain();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 460;
    windFilter.Q.value = 0.5;
    windGain.gain.value = 0.12;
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
    engineGain.gain.value = 0.5;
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
    const { context, master } = this;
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
