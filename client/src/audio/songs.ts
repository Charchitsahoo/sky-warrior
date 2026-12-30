export type SongName = 'menu' | 'battle' | 'boss' | 'victory' | 'defeat';

export type Instrument = 'kick' | 'snare' | 'hat' | 'crash' | 'tom' | 'bass' | 'pluck' | 'pad' | 'lead' | 'brass';

/** A melody note: MIDI number, start and length in sixteenths. */
export type Note = readonly [note: number, start: number, length: number];

/** A chord: MIDI number of its root, and the distances of its notes. */
export interface Chord {
  root: number;
  notes: readonly number[];
}

/** One passage. Rhythms are 16 characters per bar: `x` is a hit, `X` a strong one. */
export interface Part {
  chords: readonly Chord[];
  kick?: string;
  snare?: string;
  hat?: string;
  tom?: string;
  /** Starts with a cymbal. */
  crash?: boolean;
  /** Distance from the root in semitones as one character: 0, 7, or c for an octave. */
  bass?: string;
  /** Steps through the notes of the chord: 0, 1, 2, or 3 to 5 for an octave higher. */
  arp?: string;
  pad?: number;
  lead?: readonly Note[];
  brass?: readonly Note[];
}

export interface Song {
  /** Quarter notes per minute. */
  tempo: number;
  /** Loudness. In battle the music stays behind the weapons. */
  level: number;
  parts: readonly Part[];
  /** False for short pieces that are played once. */
  repeat: boolean;
}

const minor = (root: number): Chord => ({ root, notes: [0, 3, 7] });
const major = (root: number): Chord => ({ root, notes: [0, 4, 7] });

// Roots are in the lowest octave of the bass.
const [C, D, E, F, G, A, Bb, B] = [36, 38, 40, 41, 31, 33, 34, 35] as const;

/** The theme. Calm in the menu, fast and loud in battle. 8 bars in D minor. */
const THEME: readonly Note[] = [
  [69, 0, 3], [74, 3, 3], [76, 6, 2], [77, 8, 8],
  [77, 16, 3], [76, 19, 3], [74, 22, 2], [74, 24, 4], [70, 28, 4],
  [72, 32, 3], [77, 35, 3], [79, 38, 2], [81, 40, 8],
  [79, 48, 3], [77, 51, 3], [76, 54, 2], [72, 56, 4], [76, 60, 4],
  [77, 64, 3], [74, 67, 3], [81, 70, 2], [82, 72, 8],
  [81, 80, 3], [79, 83, 3], [77, 86, 2], [74, 88, 8],
  [70, 96, 4], [74, 100, 4], [77, 104, 4], [82, 108, 4],
  [81, 112, 6], [85, 118, 2], [81, 120, 4], [76, 124, 4],
];
const THEME_CHORDS = [minor(D), major(Bb), major(F), major(C), minor(G), minor(D), major(Bb), major(A)];

const ANSWER: readonly Note[] = [
  [86, 0, 6], [84, 6, 2], [81, 8, 8], [82, 16, 6], [81, 22, 2], [77, 24, 8],
  [79, 32, 6], [77, 38, 2], [76, 40, 4], [79, 44, 4], [81, 48, 16],
];
const VERSE = [minor(D), minor(D), major(Bb), major(C)];
const RISE = [minor(G), major(Bb), major(C), major(A)];

const DRIVE_KICK = 'X...x...X...x...';
const DRIVE_SNARE = '....X.......X...';
const DRIVE_HAT = 'x.xxx.xxx.xxx.xx';
const DRIVE_BASS = '0.00c.0000.0c.07';

const battle: Song = {
  tempo: 142,
  level: 0.5,
  repeat: true,
  parts: [
    { chords: VERSE, crash: true, kick: 'X.......X.......', hat: 'x...x...x...x...', bass: '0...0...0...0.0.', arp: '0120312012031201' },
    { chords: VERSE, crash: true, kick: DRIVE_KICK, snare: DRIVE_SNARE, hat: DRIVE_HAT, bass: DRIVE_BASS, arp: '0120312012031201' },
    { chords: RISE, kick: 'X...x.x.X...x.xx', snare: DRIVE_SNARE, hat: DRIVE_HAT, bass: DRIVE_BASS, arp: '0231023102310231', pad: 0.6 },
    { chords: THEME_CHORDS, crash: true, kick: DRIVE_KICK, snare: DRIVE_SNARE, hat: DRIVE_HAT, bass: DRIVE_BASS, pad: 0.8, lead: THEME },
    { chords: [minor(D), major(Bb), major(C), minor(D)], crash: true, kick: 'X..x..X.X..x..X.', snare: DRIVE_SNARE, hat: 'x.x.x.x.x.x.x.x.', bass: '0..0..0.0..0..7.', brass: [[62, 0, 12], [58, 16, 12], [60, 32, 12], [62, 48, 16]] },
    { chords: [minor(G), minor(D), major(Bb), major(A)], pad: 1, arp: '0.1.2.3.4.3.2.1.', hat: '....x.......x...', bass: '0...............', lead: ANSWER },
    { chords: RISE, kick: 'x.x.x.x.x.x.xxxx', snare: '........x.x.xxxx', tom: '........x..x..x.', bass: '0000000000000000', arp: '0231023102310231', pad: 0.7 },
    { chords: THEME_CHORDS, crash: true, kick: 'X...x.x.X...x...', snare: '....X.......X..x', hat: DRIVE_HAT, bass: DRIVE_BASS, arp: '0120312012031201', pad: 0.9, lead: THEME, brass: [[50, 0, 14], [46, 16, 14], [53, 32, 14], [48, 48, 14], [55, 64, 14], [50, 80, 14], [46, 96, 14], [57, 112, 14]] },
  ],
};

const GALLOP = '0.000.000.000.00';
const boss: Song = {
  tempo: 164,
  level: 0.4,
  repeat: true,
  parts: [
    { chords: [minor(E), minor(E), major(F), major(F)], crash: true, kick: 'X.....X.X.....X.', tom: 'x..x..x...x..x..', bass: GALLOP, brass: [[52, 0, 14], [52, 16, 6], [55, 22, 10], [53, 32, 14], [53, 48, 6], [57, 54, 10]] },
    { chords: [minor(E), minor(E), major(F), major(F)], crash: true, kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X...', hat: 'x.x.x.x.x.x.x.x.', bass: GALLOP, arp: '0123210012343210', brass: [[52, 0, 14], [52, 16, 6], [55, 22, 10], [53, 32, 14], [53, 48, 6], [57, 54, 10]] },
    { chords: [minor(E), major(C), minor(A), major(B)], crash: true, kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X...', hat: 'xxxxxxxxxxxxxxxx', bass: GALLOP, pad: 0.8,
      lead: [[76, 0, 6], [79, 6, 2], [83, 8, 8], [84, 16, 6], [83, 22, 2], [79, 24, 8], [81, 32, 6], [84, 38, 2], [88, 40, 8], [87, 48, 6], [83, 54, 2], [87, 56, 4], [90, 60, 4]] },
    { chords: [major(F), minor(E), major(F), major(B)], kick: 'X.......X.......', snare: '............X.xx', tom: 'x.x.x...x.x.x...', pad: 1, bass: '0.......0.......', arp: '0.2.1.3.2.4.3.5.', brass: [[53, 0, 16], [52, 16, 16], [57, 32, 16], [59, 48, 16]] },
    { chords: [minor(E), major(C), minor(A), major(B)], crash: true, kick: 'X.xxX.xxX.xxX.xx', snare: '....X.......X..X', hat: 'xxxxxxxxxxxxxxxx', bass: 'c0c0c0c0c0c0c0c0', arp: '0123210012343210', pad: 0.9, brass: [[64, 0, 14], [60, 16, 14], [57, 32, 14], [59, 48, 14]],
      lead: [[88, 0, 3], [87, 3, 3], [88, 6, 2], [83, 8, 8], [84, 16, 3], [83, 19, 3], [84, 22, 2], [79, 24, 8], [81, 32, 4], [83, 36, 4], [84, 40, 4], [88, 44, 4], [87, 48, 16]] },
  ],
};

const CALM = [major(F), major(C), minor(D), major(Bb)];
const menu: Song = {
  tempo: 88,
  level: 0.95,
  repeat: true,
  parts: [
    { chords: CALM, pad: 1, arp: '0...1...2...3...' },
    { chords: CALM, pad: 1, arp: '0.1.2.3.4.3.2.1.', bass: '0...............', kick: 'x...............' },
    { chords: THEME_CHORDS, pad: 1, arp: '0.1.2.3.4.3.2.1.', bass: '0.........0.....', kick: 'x.........x.....', lead: THEME },
    { chords: [minor(G), minor(D), major(Bb), major(C)], pad: 1, arp: '0.2.1.3.2.4.3.5.', bass: '0.......7.......', brass: [[55, 0, 14], [50, 16, 14], [58, 32, 14], [60, 48, 14]] },
  ],
};

const victory: Song = {
  tempo: 132,
  level: 0.6,
  repeat: false,
  parts: [
    { chords: [major(D), major(D)], crash: true, kick: 'X.....X.X.......', snare: '....x..xX.......', pad: 1, bass: '0.....0.c.......',
      brass: [[62, 0, 3], [62, 3, 1], [66, 4, 4], [69, 8, 14]], lead: [[74, 0, 3], [74, 3, 1], [78, 4, 4], [81, 8, 4], [86, 12, 16]] },
  ],
};

const defeat: Song = {
  tempo: 76,
  level: 1,
  repeat: false,
  parts: [
    { chords: [minor(D), major(Bb), minor(G), minor(D)], pad: 1, crash: true, tom: 'X...............', bass: '0...............',
      lead: [[77, 0, 6], [76, 6, 2], [74, 8, 8], [74, 16, 6], [72, 22, 2], [70, 24, 8], [70, 32, 8], [69, 40, 4], [67, 44, 4], [62, 48, 16]] },
  ],
};

export const SONGS: Readonly<Record<SongName, Song>> = { menu, battle, boss, victory, defeat };
