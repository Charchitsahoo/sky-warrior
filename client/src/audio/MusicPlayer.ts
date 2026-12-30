import { INSTRUMENTS } from './instruments';
import type { Beat } from './Sequencer';
import { Sequencer } from './Sequencer';
import type { SongName } from './songs';
import { SONGS } from './songs';
import type { SoundBank } from './SoundBank';

/** Notes are planned this many seconds ahead, so a slow frame never delays the beat. */
const AHEAD = 0.2;
const INTERVAL = 50;
/** The bank calculates the instruments one after the other, and this one at the end. */
const LAST_INSTRUMENT = 'instrument brass';
const FADE = 0.9;
/** Loudness of the background while a short piece plays. */
const STEP_BACK = 0.12;

interface Track {
  name: SongName;
  sequencer: Sequencer;
  gain: GainNode;
  nextTime: number;
  ended: boolean;
}

/** Plays the songs note by note, with the instruments from the sound bank. */
export class MusicPlayer {
  private readonly context: AudioContext;
  private readonly output: AudioNode;
  private readonly bank: SoundBank;
  private readonly timer: ReturnType<typeof setInterval>;
  private background: Track | null = null;
  private jingle: Track | null = null;

  constructor(context: AudioContext, output: AudioNode, bank: SoundBank) {
    this.context = context;
    this.output = output;
    this.bank = bank;
    this.timer = setInterval(() => this.plan(), INTERVAL);
  }

  play(name: SongName | null): void {
    if (this.background?.name === name) return;
    // A piece that was played into the silence ends when new music begins.
    if (this.jingle && !this.background && name) {
      this.fadeOut(this.jingle);
      this.jingle = null;
    }
    if (this.background) this.fadeOut(this.background);
    this.background = name && this.start(name, this.jingle ? STEP_BACK : 1);
  }

  /** A short piece once. The background becomes quiet until it is over. */
  playOnce(name: SongName): void {
    if (this.jingle) this.fadeOut(this.jingle);
    this.jingle = this.start(name, 1);
    this.setLevel(this.background, STEP_BACK, 0.12);
  }

  destroy(): void {
    clearInterval(this.timer);
    this.background = null;
    this.jingle = null;
  }

  private start(name: SongName, level: number): Track {
    const gain = this.context.createGain();
    gain.gain.value = level * SONGS[name].level;
    gain.connect(this.output);
    const nextTime = this.context.currentTime + 0.08;
    return { name, sequencer: new Sequencer(SONGS[name]), gain, nextTime, ended: false };
  }

  private setLevel(track: Track | null, level: number, time: number): void {
    if (!track) return;
    track.gain.gain.setTargetAtTime(level * SONGS[track.name].level, this.context.currentTime, time);
  }

  private fadeOut(track: Track): void {
    track.ended = true;
    this.setLevel(track, 0, FADE / 3);
    // Notes that were already planned end by themselves. After that nothing holds the node.
    setTimeout(() => track.gain.disconnect(), FADE * 1000 + 3000);
  }

  private plan(): void {
    if (this.context.state !== 'running' || !this.bank.get(LAST_INSTRUMENT)) return;
    if (this.background) this.planTrack(this.background);
    if (!this.jingle) return;
    this.planTrack(this.jingle);
    if (!this.jingle.ended || this.context.currentTime < this.jingle.nextTime + 0.6) return;
    this.fadeOut(this.jingle);
    this.jingle = null;
    this.setLevel(this.background, 1, 0.5);
  }

  private planTrack(track: Track): void {
    const now = this.context.currentTime;
    // After a break of the browser it goes on from here instead of catching up.
    if (track.nextTime < now) track.nextTime = now + 0.02;
    while (!track.ended && track.nextTime < now + AHEAD) {
      const beats = track.sequencer.next();
      if (!beats) {
        track.ended = true;
        return;
      }
      for (const beat of beats) this.playBeat(beat, track.nextTime, track.gain);
      track.nextTime += track.sequencer.step;
    }
  }

  private playBeat({ instrument, note, length, level }: Beat, time: number, output: AudioNode): void {
    const plan = INSTRUMENTS[instrument];
    const buffer = this.bank.get(`instrument ${instrument}`);
    if (!buffer) return;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    gain.gain.value = plan.level * level;
    source.connect(gain).connect(output);
    source.start(time);
    if (plan.drum) return;
    source.playbackRate.value = 2 ** ((note - plan.base) / 12);
    gain.gain.setTargetAtTime(0, time + length * 0.92, 0.05);
    source.stop(time + length + 0.4);
  }
}
