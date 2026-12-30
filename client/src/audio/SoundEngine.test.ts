// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RATE, RECIPES } from './recipes';
import { SoundEngine } from './SoundEngine';

/** Keeps what was set, and takes the target of every change at once. */
class Param {
  value = 0;
  setTargetAtTime = (value: number): void => void (this.value = value);
  setValueAtTime = this.setTargetAtTime;
  exponentialRampToValueAtTime = this.setTargetAtTime;
}

class Node {
  gain = new Param();
  frequency = new Param();
  playbackRate = new Param();
  pan = new Param();
  Q = new Param();
  threshold = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  buffer: unknown = null;
  loop = false;
  type = '';
  onended: (() => void) | null = null;
  started = false;
  stopped = false;
  connect = <T>(to: T): T => to;
  disconnect = vi.fn();
  start = (): void => void (this.started = true);
  stop = (): void => {
    // As strict as a real browser.
    if (!this.started) throw new Error('cannot call stop without calling start first');
    this.stopped = true;
  };
}

class Context {
  static all: Context[] = [];
  state = 'suspended';
  currentTime = 0;
  sampleRate = 1000;
  destination = new Node();
  sources: Node[] = [];
  gains: Node[] = [];
  close = vi.fn(async () => void (this.state = 'closed'));

  constructor() {
    Context.all.push(this);
  }

  resume = async (): Promise<void> => void (this.state = 'running');
  suspend = async (): Promise<void> => void (this.state = 'suspended');
  createGain = (): Node => this.keep(this.gains);
  createBufferSource = (): Node => this.keep(this.sources);
  createOscillator = (): Node => new Node();
  createBiquadFilter = (): Node => new Node();
  createStereoPanner = (): Node => new Node();
  createDynamicsCompressor = (): Node => new Node();
  createBuffer = (_channels: number, length: number): unknown => ({
    length,
    copyToChannel: () => {},
    getChannelData: () => new Float32Array(length),
  });

  private keep(list: Node[]): Node {
    const node = new Node();
    list.push(node);
    return node;
  }
}

/** Sends short silent samples instead of calculating the real ones. */
class FakeWorker {
  static all: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  terminate = vi.fn();

  constructor() {
    FakeWorker.all.push(this);
  }

  finish(): void {
    for (const { key } of RECIPES) this.onmessage?.({ data: { key, samples: new Float32Array(RATE / 100) } });
    this.onmessage?.({ data: null });
  }
}

const MIX = { sound: true, volume: 0.5, music: 0.4, effects: 0.8 };
let engine: SoundEngine;
let detach: () => void;

const click = (): boolean => window.dispatchEvent(new Event('pointerdown'));
const context = (): Context => {
  const [first] = Context.all;
  if (!first) throw new Error('No context');
  return first;
};
/** Starts everything, as after the first click and a moment of waiting. */
async function begin(): Promise<Context> {
  click();
  await Promise.resolve();
  FakeWorker.all[0]?.finish();
  return context();
}
/** Effects that were started. Wind and engines begin together with the engine. */
const played = (): Node[] => context().sources.slice(2);

beforeEach(() => {
  Context.all = [];
  FakeWorker.all = [];
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', Context);
  vi.stubGlobal('Worker', FakeWorker);
  engine = new SoundEngine();
  detach = engine.attach();
  engine.configure(MIX);
});

afterEach(() => {
  detach();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SoundEngine', () => {
  it('waits for the first click, as browsers demand, and starts only once', async () => {
    engine.music('menu');
    engine.play('gun');
    engine.select();
    expect(Context.all).toHaveLength(0);
    await begin();
    expect(context().state).toBe('running');
    click();
    window.dispatchEvent(new Event('keydown'));
    expect([Context.all.length, FakeWorker.all.length]).toEqual([1, 1]);
    expect(FakeWorker.all[0]?.terminate).toHaveBeenCalled();
  });

  it('never prepares any sound while the sound is off', () => {
    engine.configure({ ...MIX, sound: false });
    click();
    expect(Context.all).toHaveLength(0);
  });

  it('has separate volumes for everything, music and effects', async () => {
    const { gains } = await begin();
    // In the order in which the engine creates them. The first one is the headroom.
    const levels = (): number[] => gains.slice(1, 5).map(({ gain }) => gain.value);
    expect(levels()).toEqual([0.5, 0.4, 0.8, 0.8]);
    engine.configure({ sound: true, volume: 1, music: 0, effects: 0.3 });
    expect(levels()).toEqual([1, 0, 0.3, 0.3]);
    engine.setPaused(true);
    expect(levels()).toEqual([1, 0, 0.3, 0]);
    engine.configure({ ...MIX, sound: false });
    expect(gains[1]?.gain.value).toBe(0);
    expect(context().state).toBe('suspended');
  });

  it('plays effects, but not the same one twice at once, and never too many', async () => {
    await begin();
    engine.play('gun');
    engine.play('gun');
    expect(played()).toHaveLength(1);
    for (let i = 0; i < 60; i++) {
      context().currentTime += 1;
      engine.play('explosion');
    }
    expect(played()).toHaveLength(26);
    // Sounds that have ended make room for new ones.
    for (const source of played()) source.onended?.();
    engine.play('emp');
    expect(played()).toHaveLength(27);
  });

  it('keeps one source per loop and ends it after the flight', async () => {
    await begin();
    engine.loop('rain', 0);
    expect(played()).toHaveLength(0);
    for (const level of [0.2, 0.5, 1, 0]) engine.loop('rain', level);
    expect(played()).toHaveLength(1);
    expect(played()[0]).toMatchObject({ loop: true, stopped: false });
    engine.stopLoops();
    expect(played()[0]?.stopped).toBe(true);
    engine.loop('rain', 1);
    expect(played()).toHaveLength(2);
  });

  it('plays music, pauses with a hidden page, and leaves nothing behind', async () => {
    engine.music('battle');
    await begin();
    vi.advanceTimersByTime(60);
    const notes = played().length;
    expect(notes).toBeGreaterThan(3);
    context().currentTime += 0.3;
    vi.advanceTimersByTime(60);
    expect(played().length).toBeGreaterThan(notes);

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(context().state).toBe('suspended');
    hidden.mockRestore();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(context().state).toBe('running');

    detach();
    expect(context().close).toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    click();
    expect(Context.all).toHaveLength(1);
  });
});
