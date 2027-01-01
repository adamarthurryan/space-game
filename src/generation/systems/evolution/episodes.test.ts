/** Dated episodes and stripped mantles (S16c-23 to S16c-29 in planning/sprint-16c.md). */

import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import { EPISODE_RULES, episodesOf, LID_YEARS, runEpisodes, type EpisodeRule } from './episodes';
import { evolveBody } from './evolve';
import { isSnowball } from './processes';
import { replay } from './replay';
import { RULES } from './rules';
import type { BodyStateValues } from '../../../model/system/record';
import { bulkOf, startingValues } from './state';
import { EARTH, evolveMade, fixedOf, SUN } from './testBodies';
import { ongoingOf } from './traits';

const [snowball, overturn] = EPISODE_RULES as [EpisodeRule, EpisodeRule];
const VENUS = { mass: 0.815, radius: 0.949, a: 0.723 };

/** One step of `dt` ending at 4.6 Gyr, with a hand-made rule: what it logged, and the values left. */
function step(rule: EpisodeRule, made = EARTH, dt = 1e9, seed = 0, start = {}) {
  const fixed = fixedOf(made);
  const values: BodyStateValues = { ...startingValues(fixed, SUN), ...start };
  const out = evolveMade(made, { rules: [], processes: [] });
  const c = { ...out.contexts.at(-1)!, dt };
  const log: [string, number][] = [];
  runEpisodes([rule], values, c, {
    now: () => fixed,
    log: (event, time, changes) => {
      log.push([event, time]);
      Object.assign(values, changes);
    },
    set: (changes) => Object.assign(values, changes),
    rng: () => createRng(`episode-${seed}`),
  });
  return { values, log, c };
}

describe('episodes (S16c-23)', () => {
  const always = (rule: EpisodeRule, over: Partial<EpisodeRule> = {}): EpisodeRule => ({
    ...rule,
    when: () => true,
    ...over,
  });

  it('one inside a step logs both ends and its lasting marks, and is over at the step’s end', () => {
    let seen = 0;
    for (let seed = 0; seed < 50; seed++) {
      const start = { waterState: 'liquid' as const, volcanic: true };
      const { values, log, c } = step(always(snowball), EARTH, 1e9, seed, start);
      if (log.length !== 2) continue;
      const over = log[1]![1] <= c.time;
      if (log[1]![0] !== 'snowball-ended' || !over) continue;
      seen++;
      expect(log[0]![0]).toBe('snowball-began');
      expect(log[1]![1]).toBeGreaterThan(log[0]![1]);
      expect(values).toMatchObject({ waterState: 'liquid', snowballUntil: 0, snowballs: 1 });
      expect(ongoingOf(values, fixedOf(EARTH), undefined, c.time)).not.toContain('snowball');
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('no overturn begins before there is a lid to turn over', () => {
    const fixed = fixedOf(VENUS);
    let early = 0;
    for (let seed = 0; seed < 300; seed++) {
      const { entries } = evolveMade(VENUS, {
        episodes: [always(overturn, { perGyr: 1 - 1e-9 })],
        seed: `lid-${seed}`,
      });
      for (const e of entries) {
        if (e.event !== 'overturn-began') continue;
        expect(e.time).toBeGreaterThanOrEqual(fixed.formedTime + LID_YEARS);
        early++;
      }
    }
    expect(early).toBeGreaterThan(300);
  });

  it('one still going on at the star’s age is ongoing, and nothing is dated after it', () => {
    let seen = 0;
    for (let seed = 0; seed < 300; seed++) {
      const { values, log, c } = step(always(overturn), VENUS, 1e8, seed);
      for (const [, time] of log) expect(time).toBeLessThanOrEqual(c.time);
      const on = ongoingOf(values, fixedOf(VENUS), undefined, c.time).includes('overturn');
      expect(on).toBe(log.at(-1)?.[0] === 'overturn-began');
      if (on) seen++;
    }
    expect(seen).toBeGreaterThan(5);
  });

  it('is ongoing as often as its length over the time between two, whatever the step', () => {
    // Every 200 Myr for 35 on average, so 35 / (200 + 35) of the time.
    const rule = always(snowball, { perGyr: 5 });
    const expected = 35 / 235;
    for (const dt of [1e9, 2e9]) {
      let on = 0;
      const n = 20_000;
      for (let seed = 0; seed < n; seed++)
        if (step(rule, EARTH, dt, seed, { volcanic: true }).values.snowballUntil) on++;
      expect(Math.abs(on / n / expected - 1)).toBeLessThan(0.1);
    }
  });

  it('an overturn leaves bare ground of its own date, and carbon dioxide', () => {
    for (let seed = 0; seed < 20; seed++) {
      const start = { craters: 0.1, shownCraters: 0.2, bareCraters: 0.2, air: {} };
      const { values, log } = step(always(overturn), VENUS, 2e9, seed, start);
      const last = log.filter(([e]) => e === 'overturn-ended').at(-1);
      if (!last) continue;
      expect(values).toMatchObject({ clearedAt: last[1], renewedAt: last[1], shownCraters: 0 });
      expect(values.air['carbon-dioxide']).toBeGreaterThan(0.4);
    }
  });
});

describe('snowballs (S16c-25)', () => {
  it('freeze an Earth’s seas over an ocean, with its plates, life and wet years going on', () => {
    let on = 0;
    for (let k = 0; k < 400 && on < 3; k++) {
      const out = evolveMade(EARTH, { rules: RULES, seed: `snow-${k}` });
      expect(replay(out.start, out.entries)).toEqual(out.values);
      if (!isSnowball(out.values, SUN.age)) continue;
      on++;
      const { values } = out;
      expect(values).toMatchObject({ waterState: 'ice', tectonics: 'plate' });
      expect(values.surfaceTemperature).toBeLessThan(273);
      expect(values.wetYears).toBeGreaterThan(4e9);
      expect(out.events).not.toContain('life-ended');
      // The volcanoes' carbon dioxide gathers over what weathering leaves.
      expect(values.air['carbon-dioxide']).toBeGreaterThan(1e-3);
    }
    expect(on).toBe(3);
  });

  it('are for good where no volcano breathes into the air', () => {
    const start = {
      waterState: 'liquid',
      surfaceTemperature: 285,
      air: { nitrogen: 1 },
      volcanic: false,
    } as const;
    let froze = 0;
    for (let seed = 0; seed < 200; seed++) {
      const { values, log } = step(snowball, EARTH, 1e9, seed, start);
      expect(log.every(([event]) => event === 'froze-over')).toBe(true);
      expect(log.length).toBeLessThanOrEqual(1);
      expect(values.snowballs).toBe(0);
      if (log.length === 1) froze++;
      expect(values.waterState).toBe(log.length === 1 ? 'ice' : 'liquid');
      // The same world with volcanoes and no plates keeps its carbon dioxide, and never freezes.
      expect(step(snowball, EARTH, 1e9, seed, { ...start, volcanic: true }).log).toEqual([]);
    }
    // 1 − e^−0.5 of them in a billion years.
    expect(Math.abs(froze / 200 - 0.39)).toBeLessThan(0.1);
  });

  it('never on a planet locked to its star, nor in a hot sea', () => {
    expect(snowball.applies({ ...fixedOf(EARTH), locked: true })).toBe(false);
    const hot = { surfaceTemperature: 300, waterState: 'liquid', tectonics: 'plate' } as const;
    expect(step(snowball, EARTH, 2e9, 1, hot).log).toEqual([]);
  });
});

describe('a stripped mantle (S16c-29)', () => {
  it('raises the iron share, lowers mass, radius and heat, and replays', () => {
    const fixed = { giantImpact: { time: 6e7, share: 0.2, stripped: 0.6 } };
    const out = evolveMade(EARTH, { rules: RULES, fixed });
    const whole = evolveMade(EARTH, { rules: RULES });
    const left = bulkOf(out.fixed, out.values);
    expect(out.events.filter((e) => e === 'mantle-stripped')).toHaveLength(1);
    expect(out.entries.find((e) => e.event === 'mantle-stripped')!.time).toBe(6e7);
    expect(left.ingredients.rock).toBeCloseTo(out.fixed.ingredients.rock * 0.4, 12);
    expect(left.ingredients.iron).toBe(out.fixed.ingredients.iron);
    expect(left.ingredients.iron / left.mass).toBeGreaterThan(0.45);
    expect(left.mass).toBeLessThan(0.6);
    expect(left.radius).toBeLessThan(out.fixed.radius);
    expect(out.values.heat).toBeLessThan(whole.values.heat);
    expect(replay(out.start, out.entries)).toEqual(out.values);
  });
});

describe('the log', () => {
  it('gives a body’s episodes back, and each kind draws from its own stream', () => {
    const fixed = fixedOf(EARTH);
    const body = { id: 'test', fixed, values: startingValues(fixed, SUN) };
    const { contexts } = evolveMade(EARTH);
    const run = (episodes: readonly EpisodeRule[], seed: string) =>
      evolveBody(body, contexts, createRng(seed), RULES, undefined, undefined, episodes);
    let compared = 0;
    for (let k = 0; k < 40; k++) {
      const seed = `s${k}`;
      const both = run(EPISODE_RULES, seed);
      const kinds = episodesOf('test', both.entries);
      expect(kinds.length).toBe(both.values.snowballs + both.values.overturns);
      // Its first snowball is the same without overturns, if none came before it to put off its plates.
      const first = kinds[0];
      if (first?.kind === 'snowball') {
        expect(episodesOf('test', run([snowball], seed).entries)[0]!.start).toBe(first.start);
        compared++;
      }
      expect(both.temperatures).toHaveLength(contexts.length);
      expect(both.temperatures.at(-1)).toBe(both.values.surfaceTemperature);
    }
    expect(compared).toBeGreaterThan(0);
  });
});
