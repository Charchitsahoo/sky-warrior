import type { SampleKey } from './recipes';
import { RATE } from './recipes';
import type { Sample } from './soundWorker';

/** Calculates every sound once and keeps the result. Playing one costs almost nothing then. */
export class SoundBank {
  private readonly context: BaseAudioContext;
  private readonly buffers = new Map<SampleKey, AudioBuffer>();
  private worker: Worker | null;
  private complete = false;

  constructor(context: BaseAudioContext) {
    this.context = context;
    this.worker = new Worker(new URL('./soundWorker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = ({ data }: MessageEvent<Sample | null>) => this.receive(data);
  }

  /** True once every sound is there. */
  get ready(): boolean {
    return this.complete;
  }

  /** Undefined until it has been calculated. */
  get(key: SampleKey): AudioBuffer | undefined {
    return this.buffers.get(key);
  }

  destroy(): void {
    this.worker?.terminate();
    this.worker = null;
    this.buffers.clear();
  }

  private receive(sample: Sample | null): void {
    if (!sample) {
      this.complete = true;
      this.worker?.terminate();
      this.worker = null;
      return;
    }
    const buffer = this.context.createBuffer(1, sample.samples.length, RATE);
    buffer.copyToChannel(sample.samples, 0);
    this.buffers.set(sample.key, buffer);
  }
}
