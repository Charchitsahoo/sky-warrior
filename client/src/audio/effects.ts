import { drive, Filter, glide, hit, noise, pitch, render, seamless, Tone } from './synth';

export type SoundName =
  | 'gun' | 'heavyGun' | 'enemyGun' | 'enemyHeavy' | 'missile' | 'rocket'
  | 'smallExplosion' | 'explosion' | 'largeExplosion' | 'bossExplosion'
  | 'impact' | 'hurt' | 'crash' | 'shieldHit' | 'fizzle'
  | 'powerUp' | 'weaponUp' | 'bonus' | 'emp' | 'shield' | 'strike' | 'refused' | 'overheat'
  | 'siren' | 'charge' | 'lance' | 'dash' | 'stagger' | 'thunder' | 'hullAlarm';

export type LoopName = 'laser' | 'beam' | 'rain' | 'jet';

export interface SoundPlan {
  /** Loudness from 0 to 1, compared with the other sounds. */
  level: number;
  /** Seconds that must pass before it is played again. */
  gap: number;
  /** How much the pitch changes from one time to the next, so it does not sound mechanical. */
  vary?: number;
  make: (rate: number) => Float32Array<ArrayBuffer>;
}

/** Rumble, fire and crackling. The base for every explosion. */
function explosion(rate: number, seconds: number, depth: number, seed: number): Float32Array<ArrayBuffer> {
  const [random, crackle] = [noise(seed), noise(seed + 50)];
  const [fire, rumble] = [new Filter(rate), new Filter(rate)];
  const thump = new Tone(rate);
  let spark = 0;
  return render(rate, seconds, 0.95, (t) => {
    const raw = random();
    const body = fire.feed(raw, glide(t, 5200, 190, seconds * 0.45), 0.1).low * hit(t, 0.003, seconds * 0.2);
    const low = rumble.feed(raw, 95, 0.35).low * 3.4 * hit(t, 0.02, seconds * 0.34);
    const punch = thump.sine(glide(t, depth * 3.4, depth, 0.16)) * hit(t, 0.002, 0.13 + seconds * 0.05);
    if (crackle() > 0.9993) spark = 1;
    spark *= 0.994;
    const debris = raw * spark * 0.4 * Math.exp(-t / (seconds * 0.4));
    return drive(body * 1.5 + low + punch * 1.25 + debris, 1.7);
  });
}

function gun(rate: number, seconds: number, low: number, seed: number): Float32Array<ArrayBuffer> {
  const random = noise(seed);
  const [snap, body] = [new Filter(rate), new Filter(rate)];
  const thump = new Tone(rate);
  return render(rate, seconds, 0.9, (t) => {
    const raw = random();
    const crack = snap.feed(raw, 3600, 0.2).high * hit(t, 0.0006, 0.009);
    const blast = body.feed(raw, glide(t, 2600, 420, seconds), 0.3).low * hit(t, 0.001, seconds * 0.22);
    return drive(crack * 0.7 + blast * 1.7 + thump.sine(glide(t, low * 2.6, low, 0.04)) * hit(t, 0.001, 0.035), 1.8);
  });
}

/** An energy shot. All enemies use this family, so their fire is easy to recognise. */
function pulse(rate: number, seconds: number, from: number, to: number): Float32Array<ArrayBuffer> {
  const [tone, second] = [new Tone(rate), new Tone(rate)];
  const filter = new Filter(rate);
  return render(rate, seconds, 0.8, (t) => {
    const f = glide(t, from, to, seconds * 0.7);
    const raw = tone.square(f, 0.35) + second.saw(f * 1.012) * 0.7;
    return filter.feed(raw, glide(t, 4200, 500, seconds), 0.35).low * hit(t, 0.002, seconds * 0.28);
  });
}

/** Air and fire behind something that accelerates. */
function rush(rate: number, seconds: number, low: number, high: number, seed: number): Float32Array<ArrayBuffer> {
  const random = noise(seed);
  const [air, fire] = [new Filter(rate), new Filter(rate)];
  return render(rate, seconds, 0.85, (t) => {
    const raw = random();
    const peak = seconds * 0.22;
    const cutoff = t < peak ? glide(t, low, high, peak) : glide(t - peak, high, low * 1.4, seconds - peak);
    const shape = Math.min(1, t / 0.03) * Math.exp(-Math.max(0, t - peak) / (seconds * 0.3));
    return drive(air.feed(raw, cutoff, 0.45).band * 1.6 + fire.feed(raw, 260, 0.2).low * 2, 1.5) * shape;
  });
}

/** Notes one after the other, like a small bell. */
function chime(rate: number, notes: readonly number[], step: number, ring: number): Float32Array<ArrayBuffer> {
  const tones = notes.map(() => [new Tone(rate), new Tone(rate), new Tone(rate)] as const);
  return render(rate, notes.length * step + ring * 3, 0.7, (t) => {
    let sum = 0;
    notes.forEach((note, i) => {
      const [base, over, high] = tones[i] ?? [];
      const own = t - i * step;
      if (own < 0 || !base || !over || !high) return;
      const f = pitch(note);
      sum += base.sine(f) * hit(own, 0.003, ring) + over.sine(f * 2) * 0.35 * hit(own, 0.002, ring * 0.6)
        + high.sine(f * 3.01) * 0.16 * hit(own, 0.001, ring * 0.3);
    });
    return sum;
  });
}

/** Every sound of the battle. `level` is the mix. */
export const SOUNDS: Readonly<Record<SoundName, SoundPlan>> = {
  gun: { level: 0.32, gap: 0.045, vary: 0.05, make: (rate) => gun(rate, 0.13, 92, 3) },
  heavyGun: { level: 0.4, gap: 0.05, vary: 0.05, make: (rate) => gun(rate, 0.19, 68, 5) },
  enemyGun: { level: 0.2, gap: 0.05, vary: 0.1, make: (rate) => pulse(rate, 0.2, 1150, 260) },
  enemyHeavy: { level: 0.26, gap: 0.07, vary: 0.07, make: (rate) => pulse(rate, 0.36, 480, 85) },
  missile: { level: 0.5, gap: 0.08, vary: 0.05, make: (rate) => rush(rate, 1.15, 320, 2300, 11) },
  rocket: { level: 0.34, gap: 0.08, vary: 0.08, make: (rate) => rush(rate, 0.8, 240, 1500, 13) },
  smallExplosion: { level: 0.36, gap: 0.05, vary: 0.14, make: (rate) => explosion(rate, 0.65, 62, 17) },
  explosion: { level: 0.55, gap: 0.06, vary: 0.1, make: (rate) => explosion(rate, 1.25, 50, 19) },
  largeExplosion: { level: 0.8, gap: 0.1, vary: 0.07, make: (rate) => explosion(rate, 2.2, 38, 23) },
  bossExplosion: {
    level: 1, gap: 1,
    make: (rate) => {
      const [first, second] = [explosion(rate, 4.4, 28, 29), explosion(rate, 3, 36, 31)];
      const delay = Math.round(rate * 0.34);
      return render(rate, 4.4, 1, (t) => {
        const i = Math.round(t * rate);
        return drive((first[i] ?? 0) + 0.8 * (second[i - delay] ?? 0), 1.3);
      });
    },
  },
  impact: {
    level: 0.3, gap: 0.05, vary: 0.2,
    make: (rate) => {
      const random = noise(37);
      const [a, b] = [new Tone(rate), new Tone(rate)];
      return render(rate, 0.12, 0.8, (t) =>
        a.sine(2430) * hit(t, 0.0005, 0.018) + b.sine(3710) * 0.6 * hit(t, 0.0005, 0.012) + random() * hit(t, 0.0005, 0.007));
    },
  },
  hurt: {
    level: 0.62, gap: 0.12, vary: 0.06,
    make: (rate) => {
      const random = noise(41);
      const filter = new Filter(rate);
      const [low, metal] = [new Tone(rate), new Tone(rate)];
      return render(rate, 0.5, 0.95, (t) => drive(
        filter.feed(random(), glide(t, 3200, 240, 0.3), 0.25).low * 1.6 * hit(t, 0.001, 0.09)
          + low.sine(glide(t, 170, 46, 0.12)) * hit(t, 0.001, 0.13)
          + metal.square(331, 0.3) * 0.18 * hit(t, 0.002, 0.07), 2.1));
    },
  },
  crash: { level: 0.95, gap: 1, make: (rate) => explosion(rate, 3, 34, 43) },
  shieldHit: {
    level: 0.34, gap: 0.08, vary: 0.08,
    make: (rate) => {
      const [a, b] = [new Tone(rate), new Tone(rate)];
      return render(rate, 0.42, 0.8, (t) =>
        a.sine(glide(t, 920, 610, 0.3) + b.sine(173) * 210 * hit(t, 0.001, 0.1)) * hit(t, 0.002, 0.11));
    },
  },
  fizzle: { level: 0.1, gap: 0.05, vary: 0.2, make: (rate) => pulse(rate, 0.12, 700, 1900) },
  powerUp: { level: 0.42, gap: 0.05, make: (rate) => chime(rate, [74, 78, 81, 86], 0.055, 0.16) },
  weaponUp: { level: 0.5, gap: 0.05, make: (rate) => chime(rate, [62, 69, 74, 78, 81, 86], 0.06, 0.26) },
  bonus: { level: 0.4, gap: 0.05, make: (rate) => chime(rate, [83, 88], 0.075, 0.2) },
  emp: {
    level: 0.75, gap: 0.2,
    make: (rate) => {
      const random = noise(47);
      const [sweep, low] = [new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      return render(rate, 1.5, 0.95, (t) => drive(
        sweep.saw(glide(t, 1500, 42, 0.55)) * 0.5 * hit(t, 0.004, 0.24)
          + low.sine(glide(t, 130, 30, 0.4)) * 1.2 * hit(t, 0.004, 0.38)
          + filter.feed(random(), glide(t, 6000, 500, 1), 0.5).band * 0.5 * hit(t, 0.004, 0.4), 1.7));
    },
  },
  shield: {
    level: 0.45, gap: 0.2,
    make: (rate) => {
      const tones = [new Tone(rate), new Tone(rate), new Tone(rate)];
      return render(rate, 1, 0.8, (t) => tones.reduce((sum, tone, i) =>
        sum + tone.sine(glide(t, 180, 440, 0.28) * [1, 1.5, 2.01][i]!) * [1, 0.6, 0.4][i]!, 0) * hit(t, 0.09, 0.26));
    },
  },
  strike: { level: 0.55, gap: 0.2, make: (rate) => rush(rate, 1.5, 260, 3200, 53) },
  refused: {
    level: 0.24, gap: 0.2,
    make: (rate) => {
      const tone = new Tone(rate);
      return render(rate, 0.2, 0.7, (t) => tone.square(t < 0.09 ? 196 : 147) * hit(t % 0.09, 0.003, 0.05));
    },
  },
  overheat: {
    level: 0.4, gap: 0.5,
    make: (rate) => {
      const random = noise(59);
      const filter = new Filter(rate);
      return render(rate, 1.1, 0.7, (t) => filter.feed(random(), glide(t, 7200, 2400, 1), 0.2).high * hit(t, 0.02, 0.3));
    },
  },
  siren: {
    level: 0.5, gap: 1,
    make: (rate) => {
      const [a, b] = [new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      return render(rate, 3, 0.85, (t) => {
        const round = t % 1;
        const f = round < 0.72 ? glide(round, 220, 466, 0.6) : 466;
        const loud = Math.min(1, round * 25) * Math.min(1, Math.max(0, (0.88 - round) * 14));
        return filter.feed(a.saw(f) + b.saw(f * 1.008), 1700, 0.3).low * loud * (1 - t * 0.12);
      });
    },
  },
  charge: {
    level: 0.36, gap: 0.3,
    make: (rate) => {
      const [a, b] = [new Tone(rate), new Tone(rate)];
      return render(rate, 1, 0.75, (t) => {
        const f = glide(t, 130, 1050, 0.95);
        return (a.saw(f) * 0.6 + b.sine(f * 2.02)) * (t / 0.95) ** 1.6 * (0.75 + 0.25 * Math.sin(t * 150 * (0.3 + t)));
      });
    },
  },
  lance: {
    level: 0.8, gap: 0.3,
    make: (rate) => {
      const random = noise(61);
      const [a, b] = [new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      return render(rate, 0.95, 0.95, (t) => {
        const f = glide(t, 320, 92, 0.8);
        const hum = a.saw(f) + b.saw(f * 1.5) * 0.7 + random() * 0.7;
        return drive(filter.feed(hum, glide(t, 6200, 900, 0.9), 0.3).low * 1.5, 1.8) * hit(t, 0.004, 0.42);
      });
    },
  },
  dash: { level: 0.85, gap: 0.3, make: (rate) => rush(rate, 1.4, 190, 1700, 67) },
  stagger: { level: 0.9, gap: 0.3, make: (rate) => explosion(rate, 1.9, 44, 71) },
  thunder: {
    level: 0.62, gap: 1, vary: 0.16,
    make: (rate) => {
      const [random, slow] = [noise(73), noise(79)];
      const [crack, roll] = [new Filter(rate), new Filter(rate)];
      let swell = 0;
      return render(rate, 4.2, 0.95, (t) => {
        const raw = random();
        swell += (slow() - swell) * 0.0006;
        const near = crack.feed(raw, glide(t, 3800, 300, 0.6), 0.15).low * hit(t, 0.004, 0.16) * 1.1;
        const far = roll.feed(raw, 118, 0.25).low * 4 * hit(t, 0.16, 1.15) * (1 + swell * 26);
        return drive(near + far, 1.4);
      });
    },
  },
  hullAlarm: {
    level: 0.2, gap: 0.5,
    make: (rate) => {
      const tone = new Tone(rate);
      return render(rate, 0.42, 0.7, (t) => tone.square(t < 0.2 ? 880 : 698, 0.4) * hit(t % 0.2, 0.004, 0.07));
    },
  },
};

/** Sounds that go on for as long as something lasts. `level` is the loudness at full power. */
export const LOOPS: Readonly<Record<LoopName, Pick<SoundPlan, 'level' | 'make'>>> = {
  laser: {
    level: 0.24,
    make: (rate) => {
      const tones = [new Tone(rate), new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      const random = noise(83);
      // Whole numbers of waves fit into one second, so the loop closes by itself.
      return seamless(render(rate, 1.1, 0.8, (t) => {
        const hum = tones[0]!.saw(110) + tones[1]!.saw(220 + 3) * 0.7 + tones[2]!.square(440 - 2, 0.3) * 0.35;
        return filter.feed(hum + random() * 0.5, 2100 + 500 * Math.sin(t * Math.PI * 24), 0.4).low;
      }), Math.round(rate * 0.1));
    },
  },
  beam: {
    level: 0.4,
    make: (rate) => {
      const [a, b] = [new Tone(rate), new Tone(rate)];
      const filter = new Filter(rate);
      const random = noise(89);
      return seamless(render(rate, 1.1, 0.85, () =>
        drive(filter.feed(a.saw(72) + b.saw(108.6) + random() * 0.8, 1500, 0.3).low * 1.6, 1.6)), Math.round(rate * 0.1));
    },
  },
  rain: {
    level: 0.24,
    make: (rate) => {
      const [random, drops] = [noise(97), noise(101)];
      const [body, high] = [new Filter(rate), new Filter(rate)];
      let drop = 0;
      return seamless(render(rate, 3.2, 0.7, () => {
        const raw = random();
        if (drops() > 0.9985) drop = 0.5 + 0.5 * drops();
        drop *= 0.986;
        return body.feed(raw, 1300, 0).band + high.feed(raw, 5200, 0).high * 0.22 + raw * drop * 0.5;
      }), Math.round(rate * 0.2));
    },
  },
  jet: {
    level: 0.3,
    make: (rate) => {
      const random = noise(103);
      const [roar, whine] = [new Filter(rate), new Filter(rate)];
      return seamless(render(rate, 3.2, 0.75, () => {
        const raw = random();
        return roar.feed(raw, 210, 0.2).low * 3 + whine.feed(raw, 1900, 0.86).band * 0.1;
      }), Math.round(rate * 0.2));
    },
  },
};
