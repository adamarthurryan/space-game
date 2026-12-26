import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../../foundation/math/time';
import { emptyWorkingSystem, generateSystem, runStages, STAGES } from '../generate';
import { stageRng } from '../seed';
import { ruleText } from '../types';
import { createRng, next } from '../../../foundation/math/rng';
import { purposeRng } from '../seed';
import type { WorkingSystem } from '../types';
import {
  evolutionStage,
  evolveBody,
  FIRST_STEP,
  joiningStep,
  ruleOdds,
  STEP_COUNT,
  stepContexts,
  stepTimes,
} from './evolve';
import type { Process } from './processes';
import { replay } from './replay';
import type { Rule } from './rule';
import { DRIFT_EVENT, RULES } from './rules';
import { stateBodies, type BodyState } from './state';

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
    // Only the small bodies' pass (S15-30) logs anything.
    const small = new Set(ws.smallBodies.map((b) => b.id));
    for (const [id, entries] of Object.entries(out.history)) {
      if (!small.has(id)) expect(entries, id).toEqual(before.history[id]);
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
    const { summary, system } = generateSystem({ seed: '42', epochJd: J2000_JD });
    for (const [id, h] of Object.entries(summary.hidden)) {
      const { lifeUnderIce, lifeEnded } = ws.states[id]!;
      expect(h).toEqual(lifeEnded === undefined ? { lifeUnderIce } : { lifeUnderIce, lifeEnded });
      expect(lifeUnderIce || lifeEnded !== undefined).toBe(true);
    }
    for (const p of summary.planets) {
      // The envelope stage 6 left (S15-16), in the planet's mass too.
      expect(p.envelope).toBe(p.mass.gas / Object.values(p.mass).reduce((t, m) => t + m, 0));
      expect(p.world.temperature).toBe(ws.states[p.id]!.surfaceTemperature);
      expect(system.bodies[p.id]!.world).toEqual(p.world);
      expect(p.world).toEqual(ws.worlds[p.id]);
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
      const t = stepTimes(age);
      expect(t).toHaveLength(STEP_COUNT);
      expect(t[0]).toBe(FIRST_STEP);
      expect(t.at(-1)).toBe(age);
      for (let k = 1; k < t.length; k++) {
        expect(t[k]!).toBeGreaterThan(t[k - 1]!);
        expect(Math.log(t[k]! / t[k - 1]!)).toBeCloseTo(Math.log(age / FIRST_STEP) / 29, 9);
      }
    }
    // A 4.6 Gyr old star: about 2 Myr at first and 0.9 Gyr at the end.
    const t = stepTimes(4.6e9);
    expect((t[1]! - t[0]!) / 1e6).toBeCloseTo(2.4, 0);
    expect((t[29]! - t[28]!) / 1e9).toBeCloseTo(0.85, 1);
  });

  it('a body joins at the first step after it formed', () => {
    const t = stepTimes(4.6e9);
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
    expect(seen).toHaveLength(STEP_COUNT - joiningStep(stepTimes(ws42.star!.age), 1e8));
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
    expect(ruleOdds(counter('t', { perGyr: 0.36 }), body.values, body.fixed, c)).toBeCloseTo(
      0.2,
      9,
    );
    expect(
      ruleOdds(
        counter('t', () => 0.7),
        body.values,
        body.fixed,
        c,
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
      log: 'Marks',
    };
    const other: Rule = {
      id: 'other',
      when: () => true,
      odds: 0.5,
      effect: (_s, _f, _c, rng) => ({ heat: next(rng) }),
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
          ? [{ id: 'boiled', changes: { waterState: 'vapour' } }]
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
