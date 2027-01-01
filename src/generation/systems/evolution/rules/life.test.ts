import { describe, expect, it } from 'vitest';
import { createRng } from '../../../../foundation/math/rng';
import type { HistoryEntry, BodyStateValues } from '../../../../model/system/record';
import { replay } from '../replay';
import { startingValues, type BodyFixed } from '../state';
import { EARTH, evolveMade, fixedOf, SUN, type Made } from '../testBodies';
import { EPISODE_RULES } from '../episodes';
import { impactHeat } from '../craters';
import { seasAfter } from './impacts';
import { RULES } from './index';
import {
  LIFE_MAX_TEMPERATURE,
  lifeStory,
  OXYGEN_FADE,
  oxygenFading,
  RESET_WINDOW,
  SENTIENT_WAIT,
  sentientWait,
  swing,
} from './life';

const GYR = 1e9;
const FROM = 1e7;
const AGE = 4.6e9;
const HERE = fixedOf({ ...EARTH, formedTime: FROM });
/** A Europa: an ocean on rock. */
const EUROPA: Made = { mass: 0.008, radius: 0.245, a: 5.2, water: 0.08, role: 'moon' };
const ICY = fixedOf({ ...EUROPA, formedTime: FROM });

/** A temperature at each date, joined by straight lines in log time: 288 K throughout by default. */
type Points = readonly (readonly [time: number, kelvin: number])[];
const STEADY: Points = [
  [FROM, 288],
  [AGE, 288],
];
const entry = (
  time: number,
  event: string,
  changes?: Partial<BodyStateValues>,
  data?: HistoryEntry['data'],
): HistoryEntry => ({
  stage: 'evolution',
  time,
  event,
  ...(changes ? { changes } : {}),
  ...(data ? { data } : {}),
});

interface Story {
  log?: HistoryEntry[];
  points?: Points;
  start?: Partial<BodyStateValues>;
  fixed?: BodyFixed;
  /** Sentient life's waits past `SENTIENT_LIFE_YEARS`, in order: none by default. */
  waits?: number[];
}
/** Life's entries for a hand-made log: seas from the start, unless told otherwise. */
const story = ({ log = [], points = STEADY, start = {}, fixed = HERE, waits = [] }: Story = {}) => {
  const left = [...waits];
  return lifeStory(
    { ...startingValues(fixed, SUN), waterState: 'liquid', envelope: 0, ...start },
    fixed,
    log,
    points.map(([t]) => t),
    points.map(([, k]) => k),
    () => left.shift() ?? 0,
  );
};
/** Each as "date in Gyr: event", with its cause. */
const told = (entries: readonly HistoryEntry[]) =>
  entries.map(
    (e) =>
      `${(e.time / GYR).toFixed(2)} ${e.event}${e.data?.['cause'] ? ` (${String(e.data['cause'])})` : ''}`,
  );
const snowball = (time: number, years = 3e7) => [
  entry(time, 'snowball-began', { waterState: 'ice', snowballUntil: time + years }),
  entry(time + years, 'snowball-ended', { waterState: 'liquid', snowballUntil: 0 }),
];
/** `points` with steps ending every `step` years between them, on the same line. */
const finely = (points: Points, step: number): Points => {
  const out: [number, number][] = [];
  points.forEach(([time, t], k) => {
    const last = points[k - 1];
    if (last) {
      for (let x = last[0] + step; x < time; x += step) {
        const by = Math.log(x / last[0]) / Math.log(time / last[0]);
        out.push([x, last[1] + (t - last[1]) * by]);
      }
    }
    out.push([time, t]);
  });
  return out;
};

describe('life at the surface (S16c-34)', () => {
  it('comes after half a billion years of seas, makes oxygen at 1.5, is complex at 2.5, sentient at 3.1 at the soonest', () => {
    expect(told(story())).toEqual([
      '0.51 simple-life',
      '1.51 oxygen-life',
      '1.51 oxidising-by-life',
      '2.51 complex-life',
      '3.11 sentient-life',
    ]);
    expect(story().at(-1)!.changes).toEqual({ life: 'sentient' });
  });

  it('is sentient only after a wait by chance, about 12% in each billion years', () => {
    expect(told(story({ waits: [0.5 * GYR] })).at(-1)).toBe('3.61 sentient-life');
    expect(told(story({ waits: [2 * GYR] })).at(-1)).toBe('2.51 complex-life');
    const rng = createRng('waits');
    const waits = Array.from({ length: 20000 }, () => sentientWait(rng));
    expect(Math.min(...waits)).toBeGreaterThanOrEqual(0);
    expect(waits.reduce((a, b) => a + b, 0) / waits.length / SENTIENT_WAIT).toBeCloseTo(1, 1);
    expect(waits.filter((w) => w < GYR).length / waits.length).toBeCloseTo(0.12, 1);
  });

  it('draws the wait only when complex life comes, and again after each of its extinctions', () => {
    const draws = (log: HistoryEntry[]) => {
      let asked = 0;
      const start = { ...startingValues(HERE, SUN), waterState: 'liquid', envelope: 0 } as const;
      lifeStory(start, HERE, log, [FROM, AGE], [288, 288], () => {
        asked += 1;
        return AGE;
      });
      return asked;
    };
    expect(draws([])).toBe(1);
    expect(draws([entry(2.4 * GYR, 'gone', { waterState: 'none' })])).toBe(0);
    expect(draws(snowball(1.2 * GYR))).toBe(1);
    expect(draws([...snowball(2.8 * GYR), ...snowball(3.2 * GYR)])).toBe(3);
    // The new wait counts, not the first.
    const again = { log: snowball(2.6 * GYR), waits: [GYR, 0.2 * GYR] };
    expect(told(story(again)).at(-1)).toBe('3.40 sentient-life');
  });

  it('counts from when the seas came, or from after a giant impact', () => {
    const later = [entry(GYR, 'water-thawed', { waterState: 'liquid' })];
    expect(told(story({ start: { waterState: 'ice' }, log: later }))[0]).toBe('1.50 simple-life');
    const struck = {
      ...HERE,
      giantImpact: { time: 5e7, share: 0.1 } as NonNullable<BodyFixed['giantImpact']>,
    };
    expect(told(story({ fixed: struck }))[0]).toBe('0.55 simple-life');
  });

  it('says nothing of oxidised water that was already so', () => {
    const own = [entry(1.2e9, 'oxidising-water', { oxidising: true })];
    expect(story({ log: own }).map((e) => e.event)).not.toContain('oxidising-by-life');
  });

  it('is complex whatever the stream: evolved Earths differ only as their logs do, and by the wait', () => {
    const lives = new Set<string>();
    const warm = EPISODE_RULES.filter((r) => r.kind !== 'snowball');
    for (let k = 0; k < 20; k++) {
      const out = evolveMade(EARTH, { rules: RULES, seed: `life-${k}`, episodes: warm });
      if (out.entries.some((e) => e.event === 'water-boiled')) continue;
      expect(out.events).not.toContain('life-reset');
      lives.add(out.values.life);
    }
    expect([...lives].filter((life) => life !== 'sentient')).toEqual(['complex']);
  });

  it('is never in water over 423 K, dies when it passes that, and starts again below it', () => {
    const hot = LIFE_MAX_TEMPERATURE + 1;
    expect(story({ points: STEADY.map(([t]) => [t, hot]) })).toEqual([]);
    // Just under it, life goes the whole way: heat alone sets nothing back.
    expect(story({ points: STEADY.map(([t]) => [t, hot - 2]) })).toHaveLength(5);
    const out = story({
      points: [
        [FROM, 400],
        [GYR, 400],
        [2 * GYR, 446],
        [3 * GYR, 446],
        [AGE, 400],
      ],
    });
    // Halfway from 400 to 446 K in log time: √2 Gyr, inside the step, not at its end.
    expect(told(out).slice(0, 2)).toEqual(['0.51 simple-life', '1.41 life-ended (heat)']);
    expect(out[1]!.time).toBeCloseTo(Math.SQRT2 * GYR, -1);
    expect(out[2]!.event).toBe('simple-life');
    // Halfway back, and half a billion years.
    expect(out[2]!.time).toBeCloseTo(Math.sqrt(3 * 4.6) * GYR + 5e8, -1);
    expect(out[2]!.time).toBeLessThanOrEqual(AGE);
  });

  it.each([
    ['vapour', 'boiled'],
    ['ice', 'froze'],
    ['none', 'dried'],
  ] as const)('ends when its seas are %s', (waterState, cause) => {
    const out = story({ log: [entry(3 * GYR, 'gone', { waterState })] });
    expect(out.at(-1)).toMatchObject({
      time: 3 * GYR,
      event: 'life-ended',
      data: { cause },
      changes: { life: 'none', lifeEnded: 3 * GYR, oxygenLostAt: 3 * GYR },
    });
  });
});

describe('extinctions (S16c-30)', () => {
  it('start the clock again: 100 million years short of complex life, it takes the whole billion', () => {
    const out = story({ log: snowball(2.41 * GYR) });
    expect(told(out)).toEqual([
      '0.51 simple-life',
      '1.51 oxygen-life',
      '1.51 oxidising-by-life',
      '2.41 life-reset (snowball)',
      '3.41 complex-life',
      '4.01 sentient-life',
    ]);
    // Life is where it was, and so is its oxygen.
    expect(out[3]!.data).toEqual({ cause: 'snowball', life: 'oxygen-making' });
    expect(out[3]!.changes).toEqual({ lifeResets: 1 });
  });

  it('delay simple life’s next stage too, and are only logged at the last', () => {
    expect(told(story({ log: snowball(1.2 * GYR) }))).toEqual([
      '0.51 simple-life',
      '1.20 life-reset (snowball)',
      '2.20 oxygen-life',
      '2.20 oxidising-by-life',
      '3.20 complex-life',
      '3.80 sentient-life',
    ]);
    expect(told(story({ log: snowball(2.9 * GYR) })).slice(3)).toEqual([
      '2.51 complex-life',
      '2.90 life-reset (snowball)',
      '3.50 sentient-life',
    ]);
    const late = story({ log: [4.1, 4.5].flatMap((t) => snowball(t * GYR)) });
    expect(told(late).slice(3)).toEqual([
      '2.51 complex-life',
      '3.11 sentient-life',
      '4.10 life-reset (snowball)',
      '4.50 life-reset (snowball)',
    ]);
    expect(late.at(-1)!.changes).toEqual({ lifeResets: 2 });
  });

  it('are nothing before there is life', () => {
    expect(told(story({ log: snowball(0.3 * GYR) }))[0]).toBe('0.51 simple-life');
    // 60 K of cooling, done as life begins; the same after it counts.
    const cooling = (from: number): Points => [
      [FROM, 360],
      [from, 360],
      [from + 1e8, 300],
      [AGE, 300],
    ];
    const resets = (points: Points) => told(story({ points })).filter((e) => e.includes('reset'));
    expect(resets(cooling(4e8))).toEqual([]);
    expect(resets(cooling(8e8))).toHaveLength(1);
  });

  it('come one to a date: an impact that freezes the seas too is one', () => {
    const hit = entry(3 * GYR, 'large-impact', undefined, { craterKm: 1500, seas: 'scalded' });
    const out = story({ log: [hit, ...snowball(3 * GYR)] });
    expect(told(out).filter((e) => e.includes('reset'))).toEqual(['3.00 life-reset (impact)']);
  });

  it('may come more than once, each in the log', () => {
    const out = story({ log: [0.9, 2, 2.4, 3.6].flatMap((t) => snowball(t * GYR)) });
    expect(told(out).filter((e) => !e.includes('oxidising'))).toEqual([
      '0.51 simple-life',
      '0.90 life-reset (snowball)',
      '1.90 oxygen-life',
      '2.00 life-reset (snowball)',
      '2.40 life-reset (snowball)',
      '3.40 complex-life',
      '3.60 life-reset (snowball)',
      '4.20 sentient-life',
    ]);
    expect(out.at(-2)!.changes!.lifeResets).toBe(4);
  });

  it('come from 60 K within 200 million years, up or down, not from 60 K over 2 billion', () => {
    const change = (years: number, by: number): Points => [
      [FROM, 300],
      [3 * GYR, 300],
      [3 * GYR + years, 300 + by],
      [AGE, 300 + by],
    ];
    for (const by of [60, -60]) {
      const out = story({ points: change(2e8, by), waits: [GYR] });
      const reset = out.find((e) => e.event === 'life-reset')!;
      expect(reset.data).toEqual({ cause: 'temperature', life: 'complex' });
      // When 50 of the 60 K had passed.
      expect(reset.time).toBeCloseTo(3 * GYR * (3.2 / 3) ** (50 / 60), -3);
      expect(out.filter((e) => e.event === 'life-reset')).toHaveLength(1);
      const slow = story({ points: change(1.6e9, by) });
      expect(slow.map((e) => e.event)).not.toContain('life-reset');
      expect(swing(change(2e9, by), 3 * GYR, 5 * GYR, 0)).toBeUndefined();
    }
    // Each 50 K counts once: twice in 120.
    const far = told(story({ points: change(2e8, 120) })).filter((e) => e.includes('reset'));
    expect(far).toHaveLength(2);
  });

  it('count an overturn’s carbon dioxide at its own date', () => {
    const points: Points = [
      [FROM, 300],
      [2.4 * GYR, 300],
      [AGE, 360],
    ];
    const jump = (warmed: number) => [entry(3 * GYR, 'overturn-ended', {}, { warmed })];
    const resets = (s: Story) => told(story(s)).filter((e) => e.includes('reset'));
    expect(resets({ points })).toEqual([]);
    expect(resets({ points, log: jump(55) })).toEqual(['3.00 life-reset (temperature)']);
  });

  it('are not the end of oxygen: life’s end is, in a hundred million years', () => {
    const at = { life: 'none', airless: false, oxygenLostAt: 3 * GYR } as BodyStateValues;
    expect(oxygenFading(at, 3 * GYR + OXYGEN_FADE - 1)).toBe(true);
    expect(oxygenFading(at, 3 * GYR + OXYGEN_FADE)).toBe(false);
    expect(oxygenFading({ ...at, life: 'oxygen-making' }, 3 * GYR)).toBe(false);
    expect(oxygenFading({ ...at, airless: true }, 3 * GYR)).toBe(false);
  });

  it('come of impacts that boil the seas’ top, and all life ends if they boil away', () => {
    const struck = (seas: string, time = 3) =>
      story({ log: [entry(time * GYR, 'large-impact', undefined, { craterKm: 1500, seas })] });
    expect(told(struck('scalded', 2)).slice(3)).toEqual([
      '2.00 life-reset (impact)',
      '3.00 complex-life',
      '3.60 sentient-life',
    ]);
    // The steam rains out at once: the clock to simple life starts again.
    expect(told(struck('boiled', 2.8)).slice(4)).toEqual([
      '2.80 life-ended (impact)',
      '3.30 simple-life',
      '4.30 oxygen-life',
    ]);
  });

  it('boil Earth’s seas under a body of some 440 km, and their top under 190 (Sleep et al. 1989)', () => {
    const seas: BodyStateValues = {
      ...startingValues(HERE, SUN),
      waterState: 'liquid',
      melt: 'none',
      water: 1,
    };
    // J, from the crater's heat per kg of Earth.
    const energy = (km: number) => impactHeat(HERE, km, 1) * 5.9722e24;
    const least = (what: string) => {
      let km = 100;
      while (seasAfter(seas, HERE, km, 1) !== what) km += 10;
      return energy(km);
    };
    // Sleep's 2e28 J and more to boil them all, and about 7e26 to 1e27 for the sunlit top.
    expect(least('boiled')).toBeGreaterThan(1e28);
    expect(least('boiled')).toBeLessThan(3e28);
    expect(least('scalded')).toBeGreaterThan(5e26);
    expect(least('scalded')).toBeLessThan(2e27);
    expect(seasAfter({ ...seas, waterState: 'ice' }, HERE, 5000, 1)).toBeUndefined();
  });
});

describe('life under the ice (S16c-34)', () => {
  const ocean = { waterState: 'ice', subsurfaceOcean: true } as const;
  const below = (log: HistoryEntry[] = []) => story({ fixed: ICY, start: ocean, log });

  it('is simple at 0.5 billion years, complex at 2.5 and sentient from 3.1, and never makes oxygen', () => {
    expect(told(below())).toEqual([
      '0.51 life-under-ice',
      '2.51 complex-under-ice',
      '3.11 sentient-under-ice',
    ]);
    expect(below().at(-1)!.changes).toEqual({ lifeUnderIce: 'sentient' });
    const late = story({ fixed: ICY, start: ocean, waits: [2 * GYR] });
    expect(told(late).at(-1)).toBe('2.51 complex-under-ice');
  });

  it('needs the ocean to touch rock, and ends with it', () => {
    const deep = fixedOf({ mass: 0.0248, radius: 0.413, a: 5.2, water: 0.46, role: 'moon' });
    expect(story({ fixed: deep, start: ocean })).toEqual([]);
    const froze = entry(2 * GYR, 'ocean-under-ice-froze', { subsurfaceOcean: false });
    expect(told(below([froze]))).toEqual(['0.51 life-under-ice', '2.00 life-under-ice-ended']);
  });

  it('is as under ice under hydrogen, where the ocean touches rock (step 16d of sprint 16c)', () => {
    const under = { waterState: 'liquid', envelope: 0.01 } as const;
    // No generated Hycean world is so light, so its tenth of water never touches its rock.
    const light = { mass: 0.008, radius: 0.245, a: 1, formedTime: FROM };
    const shallow = fixedOf({ ...light, water: 0.11 });
    const run = (fixed: BodyFixed, log: HistoryEntry[] = []) =>
      told(story({ fixed, start: under, log }));
    expect(run(shallow)).toEqual([
      '0.51 life-under-hydrogen',
      '2.51 complex-under-hydrogen',
      '3.11 sentient-under-hydrogen',
    ]);
    expect(run(fixedOf({ mass: 5, radius: 2, a: 1, water: 0.11 }))).toEqual([]);
    // Too little water for a Hycean world, whose ocean isn't shown.
    expect(run(fixedOf({ ...light, water: 0.05 }))).toEqual([]);
    expect(run(shallow, [entry(2 * GYR, 'water-boiled', { waterState: 'vapour' })])).toEqual([
      '0.51 life-under-hydrogen',
      '2.00 life-under-hydrogen-ended',
    ]);
    expect(run(shallow, [entry(2 * GYR, 'envelope-lost', { envelope: 0 })]).slice(1, 3)).toEqual([
      '2.00 life-uncovered',
      '3.00 oxygen-life',
    ]);
  });

  it('comes up with a thaw as simple life, and goes under when the seas freeze', () => {
    const thaw = entry(2.8 * GYR, 'water-thawed', { waterState: 'liquid', subsurfaceOcean: false });
    expect(told(below([thaw]))).toEqual([
      '0.51 life-under-ice',
      '2.51 complex-under-ice',
      '2.80 life-surfaced',
      '3.80 oxygen-life',
      '3.80 oxidising-by-life',
    ]);
    const froze = entry(2 * GYR, 'water-froze', ocean);
    const out = story({ fixed: ICY, log: [froze] });
    expect(told(out).slice(3)).toEqual(['2.00 life-went-under', '4.50 complex-under-ice']);
  });
});

describe('the steps and the log', () => {
  /** Two short freezes and an impact, late in Earth's life. */
  const log = [
    ...snowball(1.7 * GYR),
    ...snowball(1.8 * GYR),
    entry(3.9 * GYR, 'large-impact', undefined, { craterKm: 1500, seas: 'scalded' }),
  ];
  const points: Points = [
    [FROM, 300],
    [2.4 * GYR, 290],
    [AGE, 310],
  ];

  it('several short episodes in one long step do what they do over short ones', () => {
    const long = story({ log, points });
    for (const step of [5e6, 3.7e7, 1.1e8]) {
      const short = story({ log, points: finely(points, step) });
      expect(told(short)).toEqual(told(long));
      short.forEach((e, k) => expect(e.time / long[k]!.time).toBeCloseTo(1, 9));
    }
    expect(told(long).filter((e) => !e.includes('oxidising'))).toEqual([
      '0.51 simple-life',
      '1.51 oxygen-life',
      '1.70 life-reset (snowball)',
      '1.80 life-reset (snowball)',
      '2.80 complex-life',
      '3.40 sentient-life',
      '3.90 life-reset (impact)',
    ]);
  });

  it('a swift change is found at one date, whatever the steps', () => {
    const swift: Points = [
      [FROM, 300],
      [3 * GYR, 300],
      [3 * GYR + RESET_WINDOW, 380],
      [AGE, 380],
    ];
    const date = (p: Points) => story({ points: p }).find((e) => e.event === 'life-reset')!.time;
    for (const step of [1e7, 9e7])
      expect(date(finely(swift, step)) / date(swift)).toBeCloseTo(1, 6);
  });

  it('an evolved body’s log is in order, none after its age, and replays to its last state', () => {
    let resets = 0;
    for (let k = 0; k < 40; k++) {
      const out = evolveMade(EARTH, { rules: RULES, seed: `replay-${k}` });
      const times = out.entries.map((e) => e.time);
      expect(times).toEqual([...times].sort((p, q) => p - q));
      expect(Math.max(...times)).toBeLessThanOrEqual(SUN.age);
      expect(replay(out.start, out.entries)).toEqual(out.values);
      resets += out.values.lifeResets;
    }
    expect(resets).toBeGreaterThan(5);
  });
});
