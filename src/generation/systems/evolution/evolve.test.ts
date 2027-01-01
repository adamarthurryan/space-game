import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../../foundation/math/time';
import { AU_KM } from '../../../foundation/math/units';
import { convertSystem } from '../convert';
import { SUN_RADIUS_KM } from '../disk';
import { emptyWorkingSystem, generateSystem, runStages, STAGES, summaryOf } from '../generate';
import { lateTrack, RGB_END } from '../lateStar';
import { MIN_STAR_RADII } from '../smallBodies';
import { stageRng } from '../seed';
import { seedsOf } from '../stats';
import { ruleText } from '../types';
import { createRng, next } from '../../../foundation/math/rng';
import { purposeRng } from '../seed';
import type { WorkingBody, WorkingMoon, WorkingSmallBody, WorkingSystem } from '../types';
import {
  evolutionStage,
  evolveBody,
  FIRST_STEP,
  joiningStep,
  lateStarEntries,
  LATE_STEPS,
  ruleOdds,
  STEP_COUNT,
  stepContexts,
  stepTimes,
  swellingEntry,
} from './evolve';
import { stepOf, type Process } from './processes';
import { replay } from './replay';
import type { Rule } from './rule';
import { DRIFT_EVENT, RULES } from './rules';
import { stateBodies, type BodyState } from './state';
import { DISK, SUN } from './testBodies';

/** The working system as stage 6 gets it. */
function beforeEvolution(seed: string): WorkingSystem {
  let ws = emptyWorkingSystem(seed);
  for (const [name, stage] of STAGES.slice(0, -1)) ws = stage(ws, stageRng(seed, name));
  return ws;
}

/** A toy rule: counts its firings in `impactsApplied`. */
const counter = (id: string, odds: Rule['odds'], once = false): Rule => ({
  id,
  when: () => true,
  odds,
  once,
  effect: (s) => ({ impactsApplied: s.impactsApplied + 1 }),
  time: (_s, _f, c) => c.time,
  log: `Toy rule ${id}`,
});

const ws42 = beforeEvolution('42');
const contexts = stepContexts(ws42.star!, ws42);
/** Seed 42's first planet, formed at time 0 so it joins at the first step. */
const body: BodyState = (() => {
  const b = stateBodies(ws42)[0]!;
  return { ...b, fixed: { ...b.fixed, formedTime: 0 } };
})();
const streams = (n: number) => Array.from({ length: n }, (_, k) => createRng(`toy-${k}`));

describe('stage 6, evolution (S15-1)', () => {
  it('runs last, after bombardment (S15-1)', () => {
    expect(STAGES.map(([name]) => name)).toEqual([
      'cloud',
      'disk',
      'cores',
      'migration',
      'bombardment',
      'evolution',
    ]);
    expect(STAGES.at(-1)![1]).toBe(evolutionStage);
  });

  it('leaves its input unchanged, and with no rules or processes adds no stepped body entries', () => {
    const ws = beforeEvolution('42');
    const before = structuredClone(ws);
    const out = evolutionStage(ws, stageRng('42', 'evolution'), [], []);
    expect(out).not.toBe(ws);
    expect(ws).toEqual(before);
    // Only the small bodies' pass (S15-30) and the rings (S16b-20, which need no rule) log anything.
    const small = new Set(ws.smallBodies.map((b) => b.id));
    const ring = (h: { event: string }) =>
      h.event === 'rings-formed' || h.event === 'ring-ice-lost';
    for (const [id, entries] of Object.entries(out.history)) {
      if (!small.has(id))
        expect(
          entries.filter((h) => !ring(h)),
          id,
        ).toEqual(before.history[id]);
    }
    // Every planet and moon above the major-body mass has its last values, here its first.
    const bodies = stateBodies(ws);
    expect(Object.keys(out.states).sort()).toEqual(bodies.map((b) => b.id).sort());
    for (const b of bodies) expect(out.states[b.id]).toEqual(b.values);
    expect(bodies.filter((b) => b.fixed.role === 'planet')).toHaveLength(ws.bodies.length);
  });

  it('leaves its input unchanged with toy rules that fire, too', () => {
    const ws = beforeEvolution('42');
    const before = structuredClone(ws);
    const out = evolutionStage(ws, stageRng('42', 'evolution'), [counter('tick', 0.5)]);
    expect(out.history).not.toEqual(before.history);
    expect(ws).toEqual(before);
    expect(Object.values(out.states).some((s) => s.impactsApplied > 0)).toBe(true);
  });

  it('fills the summary’s new fields, and puts each world on its body (S15-31)', () => {
    const ws = runStages('42');
    const {
      system,
      record: { summary },
    } = generateSystem({ seed: '42', epochJd: J2000_JD });
    for (const [id, h] of Object.entries(summary.hidden)) {
      const { lifeUnderIce, lifeEnded } = ws.states[id]!;
      expect(h).toEqual(lifeEnded === undefined ? { lifeUnderIce } : { lifeUnderIce, lifeEnded });
      expect(lifeUnderIce !== 'none' || lifeEnded !== undefined).toBe(true);
    }
    for (const p of summary.planets) {
      // The envelope stage 6 left (S15-16), in the planet's mass too.
      expect(p.envelope).toBe(p.mass.gas / Object.values(p.mass).reduce((t, m) => t + m, 0));
      expect(p.world.temperature).toBe(ws.states[p.id]!.surfaceTemperature);
      expect(system.bodies[p.id]!.world).toEqual(p.world);
      // All but its surface's seed, and its field (S16e-8), which the conversion makes (S16d-10).
      expect({ ...p.world, seed: 0, field: null }).toEqual(ws.worlds[p.id]);
    }
    // Moons above the major-body mass have a world; the others none (S15-2).
    for (const m of summary.moons) {
      expect(m.world, m.id).toEqual(ws.worlds[m.id]);
      expect(system.bodies[m.id]!.world).toEqual(m.world);
      expect(m.world !== undefined).toBe(ws.states[m.id] !== undefined);
    }
    // The small bodies' pass (S15-30): a broken core melted at least partly, and isn't icy.
    for (const b of summary.smallBodies) {
      if (b.brokenCore) expect(b.melt).not.toBe('none');
    }
  });
});

describe('ruleText (S15-11)', () => {
  it('gives a rule’s line, or the id itself when it knows none', () => {
    for (const rule of RULES) expect(ruleText(rule.id)).toBe(rule.log);
    expect(new Set(RULES.map((r) => r.id)).size).toBe(RULES.length);
    expect(ruleText('broken-core')).toMatch(/core/);
    expect(ruleText(DRIFT_EVENT)).toBe('Slow changes up to the present day');
    expect(ruleText('no-such-rule')).toBe('no-such-rule');
  });
});

describe('the steps (S15-7)', () => {
  it('are 30, increasing, from 10 Myr to exactly the star’s age, evenly in log(time)', () => {
    for (const age of [1e9, 4.6e9, 9.87654321e9]) {
      const t = stepTimes({ age });
      expect(t).toHaveLength(STEP_COUNT);
      expect(t[0]).toBe(FIRST_STEP);
      expect(t.at(-1)).toBe(age);
      for (let k = 1; k < t.length; k++) {
        expect(t[k]!).toBeGreaterThan(t[k - 1]!);
        expect(Math.log(t[k]! / t[k - 1]!)).toBeCloseTo(Math.log(age / FIRST_STEP) / 29, 9);
      }
    }
    // A 4.6 Gyr old star: about 2 Myr at first and 0.9 Gyr at the end.
    const t = stepTimes({ age: 4.6e9 });
    expect((t[1]! - t[0]!) / 1e6).toBeCloseTo(2.4, 0);
    expect((t[29]! - t[28]!) / 1e9).toBeCloseTo(0.85, 1);
  });

  it('a body joins at the first step after it formed', () => {
    const t = stepTimes({ age: 4.6e9 });
    expect(joiningStep(t, 3e6)).toBe(0);
    expect(joiningStep(t, FIRST_STEP)).toBe(1);
    expect(joiningStep(t, 1e8)).toBe(t.findIndex((x) => x > 1e8));
    expect(t[joiningStep(t, 1e8) - 1]!).toBeLessThanOrEqual(1e8);
    expect(joiningStep(t, 5e9)).toBe(t.length);
    // Its first step counts from when it formed.
    const seen: number[] = [];
    const watch: Process = (_s, _f, c) => {
      seen.push(c.time - c.dt);
      return undefined;
    };
    const late = { ...body, fixed: { ...body.fixed, formedTime: 1e8 } };
    evolveBody(late, contexts, createRng('x'), [], [watch]);
    expect(seen[0]).toBe(1e8);
    expect(seen).toHaveLength(STEP_COUNT - joiningStep(stepTimes(ws42.star!), 1e8));
  });
});

describe('the engine (S15-11 to S15-13)', () => {
  it('a rule fires at its odds over many streams', () => {
    let fired = 0;
    const runs = streams(400);
    for (const rng of runs) {
      fired += evolveBody(body, contexts, rng, [counter('toy', 0.2)], []).values.impactsApplied;
    }
    expect(fired / (runs.length * STEP_COUNT)).toBeCloseTo(0.2, 1.5);
  });

  it('odds per billion years follow dt, so a once rule fires by the end at 1 − (1 − p)^span', () => {
    const p = 0.3;
    const span = (ws42.star!.age - 0) / 1e9;
    let fired = 0;
    const runs = streams(1000);
    for (const rng of runs) {
      fired += evolveBody(body, contexts, rng, [counter('toy', { perGyr: p }, true)], []).values
        .impactsApplied;
    }
    expect(fired / runs.length).toBeCloseTo(1 - (1 - p) ** span, 1);
    const c = { ...contexts[5]!, dt: 5e8 };
    const step = stepOf(body.values, body.fixed, c);
    expect(ruleOdds(counter('t', { perGyr: 0.36 }), body.values, body.fixed, c, step)).toBeCloseTo(
      0.2,
      9,
    );
    expect(
      ruleOdds(
        counter('t', () => 0.7),
        body.values,
        body.fixed,
        c,
        step,
      ),
    ).toBe(0.7);
  });

  it('a once rule fires once, and is logged with the values it changed', () => {
    const { values, entries } = evolveBody(
      body,
      contexts,
      createRng('once'),
      [counter('toy', 1, true)],
      [],
    );
    expect(values.impactsApplied).toBe(1);
    expect(entries).toEqual([
      { stage: 'evolution', time: contexts[0]!.time, event: 'toy', changes: { impactsApplied: 1 } },
    ]);
  });

  it('draws each rule from its own stream, so adding a rule leaves the first’s draws unchanged', () => {
    const marks: Rule = {
      id: 'marks',
      when: () => true,
      odds: 0.3,
      effect: (s, _f, c, rng) => ({ wetYears: s.wetYears + c.time * next(rng) }),
      time: (_s, _f, c) => c.time,
      log: 'Marks',
    };
    const other: Rule = {
      id: 'other',
      when: () => true,
      odds: 0.5,
      effect: (_s, _f, _c, rng) => ({ heat: next(rng) }),
      time: (_s, _f, c) => c.time,
      log: 'Other',
    };
    for (const rng of streams(20)) {
      const alone = evolveBody(body, contexts, rng, [marks], []);
      const both = evolveBody(body, contexts, rng, [other, marks], []);
      const of = (h: typeof alone) => h.entries.filter((e) => e.event === 'marks');
      expect(of(both)).toEqual(of(alone));
      expect(both.values.wetYears).toBe(alone.values.wetYears);
    }
    // The stream is the body's, per rule.
    const rng = createRng('s');
    const first = evolveBody(body, contexts, rng, [{ ...marks, odds: 0.999999 }], []).entries[0]!;
    const expected = purposeRng(rng, body.id, 'marks');
    next(expected); // the odds' draw
    expect(first.changes!.wetYears).toBe(contexts[0]!.time * next(expected));
    // A certain rule (odds 1) draws nothing for its odds: its effect gets the stream fresh.
    const certain = evolveBody(body, contexts, rng, [{ ...marks, odds: 1 }], []).entries[0]!;
    const fresh = purposeRng(rng, body.id, 'marks');
    expect(certain.changes!.wetYears).toBe(contexts[0]!.time * next(fresh));
  });

  it('logs the thresholds processes cross, and what they move steadily once at the end', () => {
    const warm: Process = (s, _f, c) => ({
      set: { surfaceTemperature: s.surfaceTemperature + 1 },
      crossed:
        c.time > 1e9 && s.waterState !== 'vapour'
          ? [{ id: 'boiled', changes: { waterState: 'vapour' }, time: c.time }]
          : [],
    });
    const { values, entries } = evolveBody(body, contexts, createRng('p'), [], [warm]);
    expect(entries.map((e) => e.event)).toEqual(['boiled', DRIFT_EVENT]);
    expect(entries[0]!.changes).toEqual({ waterState: 'vapour' });
    expect(entries[1]!.changes).toEqual({ surfaceTemperature: values.surfaceTemperature });
    expect(values.surfaceTemperature).toBe(body.values.surfaceTemperature + STEP_COUNT);
    expect(replay(body.values, entries)).toEqual(values);
  });

  it('replaying a body’s entries over its starting state gives its last state (S15-10)', () => {
    const airy: Rule = {
      id: 'airy',
      when: () => true,
      odds: 0.3,
      effect: (s, _f, _c, rng) => ({
        air: { ...s.air, nitrogen: next(rng) },
        volcanic: !s.volcanic,
      }),
      time: (_s, _f, c) => c.time,
      log: 'Air',
    };
    const out = evolutionStage(ws42, stageRng('42', 'evolution'), [airy, counter('tick', 0.1)]);
    for (const b of stateBodies(ws42)) {
      const entries = out.history[b.id]!.filter((e) => e.stage === 'evolution');
      expect(entries.length).toBeGreaterThan(0);
      expect(replay(b.values, entries)).toEqual(out.states[b.id]);
    }
  });
});

describe('a red giant’s late steps (S16b-13)', () => {
  it('keeps a main-sequence star’s steps to the bit; an evolved one has 30 to turnoff, then 8', () => {
    for (const age of [1e9, 4.6e9, 9.87654321e9]) {
      // The rule of S15-7, as it was before sprint 16b.
      const ratio = age / FIRST_STEP;
      const old = Array.from({ length: STEP_COUNT }, (_, k) => FIRST_STEP * ratio ** (k / 29));
      old[STEP_COUNT - 1] = age;
      expect(stepTimes({ age })).toEqual(old);
    }
    const star = { ...SUN, age: SUN.lifetime * 1.1, late: lateTrack(SUN, 0.1) };
    const t = stepTimes(star);
    expect(t).toHaveLength(STEP_COUNT + LATE_STEPS);
    expect(t[STEP_COUNT - 1]).toBe(star.late.turnoff);
    expect(t.slice(0, STEP_COUNT)).toEqual(stepTimes({ age: star.late.turnoff }));
    expect(t.at(-1)).toBe(star.age);
    for (let k = STEP_COUNT; k < t.length; k++) {
      expect(t[k]! - t[k - 1]!).toBeCloseTo((star.age - star.late.turnoff) / LATE_STEPS, 0);
    }
    // The contexts: the main-sequence star to turnoff, today's star at the last step.
    const c = stepContexts(star, { disk: DISK });
    expect(c[STEP_COUNT - 1]!).toMatchObject({ radius: SUN.radius, orbitScale: 1 });
    expect(c[STEP_COUNT - 1]!.luminosity).toBeCloseTo(SUN.luminosity, 12);
    expect(c.at(-1)!).toMatchObject({
      luminosity: star.late.luminosity,
      radius: star.late.radius,
      temperature: star.late.temperature,
      orbitScale: SUN.mass / star.late.mass,
    });
    // Main sequence: radius, temperature and scale fixed.
    for (const x of stepContexts(SUN, { disk: DISK })) {
      expect([x.radius, x.temperature, x.orbitScale]).toEqual([1, SUN.temperature, 1]);
    }
  });

  /** A system round a star at the giant branch's tip, with a planet at 0.5 AU with a moon and one at 5 AU. */
  function giantSystem(): WorkingSystem {
    const base = beforeEvolution('42');
    const sun = { ...SUN, elements: base.star!.elements };
    const star = { ...sun, age: sun.lifetime * (1 + RGB_END), late: lateTrack(sun, RGB_END) };
    const rocky = { iron: 0.3, rock: 0.7, water: 0.001, ices: 0, gas: 0 };
    const planet = (id: string, a: number): WorkingBody => ({
      id,
      kind: 'rocky',
      mass: { ...rocky },
      a,
      e: 0.02,
      i: 0.01,
      formedAt: a,
      formedTime: 5e6,
    });
    const moon: WorkingMoon = {
      id: 'gen-p1-m1',
      planetId: 'gen-p1',
      origin: 'impact',
      mass: { iron: 0.001, rock: 0.01, water: 0, ices: 0, gas: 0 },
      a: 0.001,
      e: 0,
      i: 0,
      plane: 'map',
      formedAt: 0.5,
      formedTime: 5e7,
    };
    const icy = { iron: 0, rock: 1e-9, water: 1e-9, ices: 5e-10, gas: 0 };
    const comet: WorkingSmallBody = {
      id: 'gen-c1',
      group: 'comet',
      mass: icy,
      a: 20,
      e: 0.9,
      i: 0.2,
      formedAt: 30,
      formedTime: 1e8,
    };
    return {
      ...base,
      star,
      bodies: [planet('gen-p1', 0.5), planet('gen-p2', 5)],
      moons: [moon],
      belts: [{ group: 'inner-belt', inner: 0.3, outer: 0.6 }],
      smallBodies: [comet],
      impacts: {},
      removed: [],
      history: {},
    };
  }

  it('swallows a 0.5 AU planet with its moon, keeps a 5 AU one, and logs both', () => {
    const before = giantSystem();
    const ws = evolutionStage(before, stageRng('giant', 'evolution'));
    expect(ws.bodies.map((b) => b.id)).toEqual(['gen-p2']);
    expect(ws.removed.map((b) => b.id)).toEqual(['gen-p1']);
    expect(ws.moons).toEqual([]);
    expect(ws.swallowed!.map((b) => [b.id, b.role])).toEqual([
      ['gen-p1', 'planet'],
      ['gen-p1-m1', 'moon'],
    ]);
    expect(ws.history['gen-p1']!.at(-1)!.event).toBe('swallowed');
    expect(ws.history['gen-p1-m1']!.at(-1)!.event).toBe('swallowed-with-planet');
    expect(ruleText('swallowed')).not.toBe('swallowed');
    // The swallowed keep their history, up to then; the survivor has a state and a world.
    expect(ws.history['gen-p1']!.length).toBeGreaterThan(1);
    expect(ws.states['gen-p1']).toBeUndefined();
    expect(ws.worlds['gen-p2']).toBeDefined();
    expect(ws.history['gen-p2']!.some((h) => h.event.startsWith('swallowed'))).toBe(false);
    // Its belt was inside the reach too; the comet dried out.
    expect(ws.belts).toEqual([]);
    expect(ws.smallBodies[0]!.dried).toBe(true);
    expect(ws.history['gen-c1']!.map((h) => h.event)).toContain('dried-out');
    // The summary names them.
    const g = generateFrom(ws);
    expect(g.swallowed.map((b) => b.name)).toEqual([`${g.name} lost I`, `${g.name} lost I a`]);
  });

  it('widens orbits by the mass lost: a × M is kept, and moons’ orbits are untouched', () => {
    const before = giantSystem();
    const star = before.star!;
    const ws = evolutionStage(
      { ...before, moons: [{ ...before.moons[0]!, planetId: 'gen-p2', formedAt: 5 }] },
      stageRng('giant', 'evolution'),
    );
    const p2 = ws.bodies.find((b) => b.id === 'gen-p2')!;
    expect(p2.a * star.late!.mass).toBeCloseTo(5 * star.mass, 12);
    expect(p2.e).toBe(0.02);
    expect(ws.moons[0]!.a).toBe(0.001);
    expect(ws.smallBodies[0]!.a * star.late!.mass).toBeCloseTo(20 * star.mass, 12);
    // Every survivor stays outside the star's reach.
    const radiusAU = (star.late!.radius * SUN_RADIUS_KM) / AU_KM;
    expect(p2.a * (1 - p2.e)).toBeGreaterThan(MIN_STAR_RADII * radiusAU);
  });

  it('tells of the star’s swelling once the light has grown by half (S16b-62)', () => {
    const at = (tau: number) => ({
      ...SUN,
      age: SUN.lifetime * (1 + tau),
      late: lateTrack(SUN, tau),
    });
    const names = (tau: number) => lateStarEntries(at(tau)).map((e) => e.event);
    expect(lateStarEntries(SUN)).toEqual([]);
    expect(names(0.01)).toEqual(['left-main-sequence']);
    expect(names(0.06)).toEqual(['left-main-sequence', 'star-swollen']);
    expect(names(0.11)).toEqual(['left-main-sequence', 'giant-branch', 'star-swollen']);

    const tell = (tau: number, role: 'planet' | 'moon') =>
      swellingEntry(
        at(tau),
        { role, a: 2, e: 0 },
        { surfaceTemperature: 200 },
        { surfaceTemperature: 300 },
      );
    expect(
      swellingEntry(
        SUN,
        { role: 'planet', a: 2, e: 0 },
        { surfaceTemperature: 1 },
        { surfaceTemperature: 2 },
      ),
    ).toBeUndefined();
    expect(tell(0.01, 'planet')).toBeUndefined();
    // A subgiant has lost no mass, so no orbit widened.
    expect(tell(0.06, 'planet')!.data).not.toHaveProperty('aTo');
    const tip = at(RGB_END);
    const { time, data, changes } = tell(RGB_END, 'planet')!;
    expect([time, changes]).toEqual([tip.age, undefined]);
    expect(data!['aTo']).toBeCloseTo((2 * tip.mass) / tip.late.mass, 12);
    expect(data!['lightFrom']).toBe(SUN.luminosity / 4);
    expect(data!['lightTo']).toBeCloseTo(tip.late.luminosity / Number(data!['aTo']) ** 2, 9);
    expect(data).toMatchObject({ temperatureFrom: 200, temperatureTo: 300 });
    // A moon's own orbit doesn't widen.
    expect(tell(RGB_END, 'moon')!.data).not.toHaveProperty('aTo');
  });

  it('replays every stepped body’s entries to its last state, late steps included (S15-10)', () => {
    // The first four evolved stars.
    let evolved = 0;
    for (const seed of seedsOf({ prefix: 'seed-', from: 1, count: 1000 })) {
      if (!STAGES[0]![1](emptyWorkingSystem(seed), stageRng(seed, STAGES[0]![0])).star!.late)
        continue;
      if (++evolved > 4) break;
      const before = beforeEvolution(seed);
      const ws = evolutionStage(before, stageRng(seed, 'evolution'));
      for (const b of stateBodies(before)) {
        if (!ws.states[b.id]) continue;
        const entries = (ws.history[b.id] ?? []).filter((h) => h.stage === 'evolution');
        expect(replay(b.values, entries), `${seed} ${b.id}`).toEqual(ws.states[b.id]);
      }
    }
    expect(evolved).toBeGreaterThanOrEqual(4);
  });
});

/** The summary of a working system after stage 6. */
function generateFrom(ws: WorkingSystem) {
  return summaryOf(ws, convertSystem(ws, J2000_JD));
}
