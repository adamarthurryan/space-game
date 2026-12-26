/**
 * Stage 6, `evolution` (S15-1 in planning/sprint-15.md): each planet and large moon stepped from
 * its formation to the star's present age, through processes and rule tables.
 *
 * - **Steps** (S15-7): `STEP_COUNT` times, evenly in log(time) from `FIRST_STEP` to exactly the
 *   star's age, the same for every body of a system. A body joins at the first step after it
 *   formed.
 * - **Processes** (S15-12) run first at each step, in order: pure, and drawing nothing. What they
 *   change steadily is set silently; a threshold they cross is logged.
 * - **Rules** (S15-11, S15-13) then run in table order. Each has its own stream per body,
 *   `purposeRng(stage, body, rule.id)`, made the first time its condition holds; one number is
 *   drawn each time the condition holds, against the odds, and the effect draws after it.
 * - **The log** (S15-9, S15-10): an entry for each rule that fires and each threshold crossed,
 *   listing exactly the values it changed. What the processes changed silently since is logged
 *   once more at the star's age (`DRIFT_EVENT`), so replaying a body's entries over its starting
 *   state gives its last state exactly (`replay.ts`). A body's entries are kept oldest first.
 */

import { fork, next, type Rng } from '../../../foundation/math/rng';
import type { BodyId } from '../../../model/system/body';
import { bodyRng } from '../seed';
import type { HistoryEntry, StarFacts, WorkingBody, WorkingSystem } from '../types';
import { PROCESSES, type Process } from './processes';
import { chancePerGyr, MAX_REPEATS, type Rule } from './rule';
import { DRIFT_EVENT, RULES } from './rules';
import { depositStep } from './deposits/place';
import type { DepositRule } from './deposits/rule';
import { DEPOSIT_RULES } from './deposits/rules';
import { presentDay } from './presentDay';
import { evolveSmallBodies } from './smallBodies';
import { luminosityAt, xuvAt, xuvFluence } from './star';
import {
  ICY_SHARE,
  stateBodies,
  type BodyFixed,
  type BodyState,
  type BodyStateValues,
  type StepContext,
} from './state';

/** Steps from the first to the star's age (S15-7). */
export const STEP_COUNT = 30;
/** Years after collapse: the first step. */
export const FIRST_STEP = 1e7;

/** The step times, years after collapse, increasing, the last exactly `age` (S15-7). */
export function stepTimes(age: number): number[] {
  if (!(age > FIRST_STEP)) return [age];
  const ratio = age / FIRST_STEP;
  const times = Array.from(
    { length: STEP_COUNT },
    (_, k) => FIRST_STEP * ratio ** (k / (STEP_COUNT - 1)),
  );
  times[STEP_COUNT - 1] = age;
  return times;
}

/** The index of the first step after `formedTime`, or `times.length` if none. */
export function joiningStep(times: readonly number[], formedTime: number): number {
  const k = times.findIndex((t) => t > formedTime);
  return k < 0 ? times.length : k;
}

/** The context at each step: the star's brightening, XUV and XUV received so far (S15-15). */
export function stepContexts(star: StarFacts, ws: Pick<WorkingSystem, 'disk'>): StepContext[] {
  const { disk } = ws;
  if (!disk) throw new Error('stepContexts: the disk is not made yet');
  const times = stepTimes(star.age);
  return times.map((time, k) => ({
    time,
    dt: time - (k > 0 ? times[k - 1]! : 0),
    luminosity: luminosityAt(star, time),
    xuv: xuvAt(star, time),
    fluence: xuvFluence(star, time),
    star,
    disk,
  }));
}

/** The chance a rule fires at this step (S15-11): `perGyr` is a chance per billion years. */
export function ruleOdds(
  rule: Rule,
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): number {
  const { odds } = rule;
  if (typeof odds === 'number') return odds;
  if (typeof odds === 'function') return odds(s, f, c);
  return chancePerGyr(odds.perGyr, c.dt);
}

type Key = keyof BodyStateValues;

/** The optional values of the state, all undefined. */
const OPTIONAL_VALUES: Readonly<Record<string, undefined>> = {
  meltTime: undefined,
  volcanicStart: undefined,
  volcanicEnd: undefined,
  driedAt: undefined,
  oceanSince: undefined,
  lifeEnded: undefined,
};

/** Whether two values of the state are the same (`air` by gas). */
function same(p: unknown, q: unknown): boolean {
  if (p === q) return true;
  if (typeof p !== 'object' || typeof q !== 'object' || p === null || q === null) return false;
  const a = p as Record<string, unknown>;
  const b = q as Record<string, unknown>;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  return ka.every((k) => a[k] === b[k]);
}

/** Copies a value of the state, so an entry never shares an object with it. */
const copied = <T>(x: T): T => (typeof x === 'object' && x !== null ? { ...x } : x);

/**
 * Applies `changes` to `values` in place, and returns those that differ from what was there, copied
 * (an entry's `changes`), or undefined when none does.
 */
function apply(
  values: BodyStateValues,
  changes: Partial<BodyStateValues>,
): Partial<BodyStateValues> | undefined {
  let changed: Record<string, unknown> | undefined;
  const target = values as unknown as Record<string, unknown>;
  for (const key of Object.keys(changes) as Key[]) {
    const x = changes[key];
    if (same(target[key], x)) continue;
    target[key] = copied(x);
    (changed ??= {})[key] = copied(x);
  }
  return changed as Partial<BodyStateValues> | undefined;
}

/** What `evolveBody` returns: the last values and the body's stage 6 entries, oldest first. */
export interface BodyHistory {
  values: BodyStateValues;
  entries: HistoryEntry[];
}

/**
 * One body through stage 6: its starting state stepped through `contexts` from the first after it
 * formed, with the processes and then the rules at each step. Pure: `body` is left unchanged, and
 * every draw comes from `stage` forked per rule.
 */
export function evolveBody(
  body: BodyState,
  contexts: readonly StepContext[],
  stage: Rng,
  rules: readonly Rule[] = RULES,
  processes: readonly Process[] = PROCESSES,
): BodyHistory {
  const { id, fixed } = body;
  // Every optional value present from the start (undefined until set), so the object keeps one
  // shape through the steps.
  const values: BodyStateValues = {
    ...OPTIONAL_VALUES,
    ...body.values,
    air: { ...body.values.air },
  };
  const logged: BodyStateValues = { ...body.values, air: { ...body.values.air } };
  const entries: HistoryEntry[] = [];
  const log = (
    event: string,
    time: number,
    changes: Partial<BodyStateValues>,
    data?: Record<string, number | string>,
  ) => {
    entries.push({ stage: 'evolution', time, event, ...(data ? { data } : {}), changes });
    Object.assign(logged, changes);
  };

  const applicable = rules.filter((r) => !r.applies || r.applies(fixed));
  const streams: (Rng | undefined)[] = applicable.map(() => undefined);
  const fired: boolean[] = applicable.map(() => false);
  const dataRules = applicable.filter((r) => r.data);
  const certainOf = applicable.map((r) => r.odds === 1);
  /** Whether a rule's effect takes its stream (its fourth argument). */
  const drawsOf = applicable.map((r) => r.effect.length >= 4);
  // `purposeRng(stage, id, rule.id)`, with the body's stream made once for all its rules.
  let own: Rng | undefined;
  const streamOf = (k: number): Rng =>
    (streams[k] ??= fork((own ??= bodyRng(stage, id)), applicable[k]!.id));

  const times = contexts.map((c) => c.time);
  const first = joiningStep(times, fixed.formedTime);
  for (let k = first; k < contexts.length; k++) {
    let c = contexts[k]!;
    // The first step is from the body's formation.
    if (k === first) {
      const since = Math.max(k > 0 ? contexts[k - 1]!.time : 0, fixed.formedTime);
      if (since !== c.time - c.dt) c = { ...c, dt: c.time - since };
    }
    // The values at the start of the step, for an entry dated inside it (`Rule.data`): copied only
    // when a rule with `data` already holds then (as an impact due in this step does). Processes
    // replace `air`, never change it in place, so a shallow copy holds.
    let start: BodyStateValues | undefined;
    for (const r of dataRules) {
      if (r.when(values, fixed, c)) {
        start = { ...values };
        break;
      }
    }
    for (const process of processes) {
      const out = process(values, fixed, c);
      if (!out) continue;
      if (out.set) Object.assign(values, out.set);
      if (out.crossed) {
        for (const crossing of out.crossed) {
          log(crossing.id, c.time, apply(values, crossing.changes) ?? {});
        }
      }
    }
    for (let r = 0; r < applicable.length; r++) {
      const rule = applicable[r]!;
      for (let n = 0; n < (rule.again ? MAX_REPEATS : 1); n++) {
        if (rule.once && fired[r]) break;
        if (!rule.when(values, fixed, c)) break;
        // Always one draw while the condition holds, so the odds can change without moving the
        // stream; but a certain rule (odds 1) draws nothing, and its stream is made only if its
        // effect takes one (each rule's stream is its own, so no other rule's draws move).
        const certain = certainOf[r]!;
        const rng = certain && !drawsOf[r] ? undefined : streamOf(r);
        if (!certain && !(next(rng!) < ruleOdds(rule, values, fixed, c))) break;
        fired[r] = true;
        const time = rule.time ? rule.time(values, fixed, c) : c.time;
        const data = rule.data?.(values, fixed, c, start ?? values);
        log(rule.id, time, apply(values, rule.effect(values, fixed, c, rng!)) ?? {}, data);
      }
    }
  }

  // What the processes changed without a threshold, logged once at the end (S15-10).
  const drift: Record<string, unknown> = {};
  const v = values as unknown as Record<string, unknown>;
  const l = logged as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(v), ...Object.keys(l)])) {
    if (!same(v[key], l[key])) drift[key] = copied(v[key]);
  }
  if (Object.keys(drift).length > 0) {
    log(DRIFT_EVENT, contexts.at(-1)!.time, drift as Partial<BodyStateValues>);
  }
  // Oldest first: a rule with its own date (an impact) is logged after the step's processes, at an
  // earlier time. The sort is stable, and no entry dated inside a step sets a value that one logged
  // before it in the same step also sets, so the entries still replay to the last state (S15-10).
  entries.sort((p, q) => p.time - q.time);
  return { values, entries };
}

/**
 * Every stepped body's history (S15-2), by id: planets, then moons above the major-body mass.
 * `rules` and `processes` are there for the tests' toy tables.
 */
export function evolveAll(
  ws: WorkingSystem,
  rng: Rng,
  rules: readonly Rule[] = RULES,
  processes: readonly Process[] = PROCESSES,
): Map<BodyId, BodyHistory & { fixed: BodyFixed }> {
  const { star } = ws;
  if (!star) throw new Error('evolutionStage: the star is not made yet');
  const contexts = stepContexts(star, ws);
  const out = new Map<BodyId, BodyHistory & { fixed: BodyFixed }>();
  for (const body of stateBodies(ws)) {
    out.set(body.id, { ...evolveBody(body, contexts, rng, rules, processes), fixed: body.fixed });
  }
  return out;
}

/**
 * Stage 6 (its stream is `stageRng(seed, 'evolution')`): every planet and moon above the
 * major-body mass, stepped, then the small bodies' one pass (S15-30), then the deposits (S16-7).
 * Returns a new working system with `states` (each stepped body's last values), `worlds` (each
 * one's present day, S15-31), the small bodies' melt and broken cores, the bodies' stage 6 entries
 * and `deposits`; leaves its input unchanged. `deposits` is the deposit rules' table, or null to
 * skip the deposit step (so the tests can check it changes nothing else).
 */
export function evolutionStage(
  ws: WorkingSystem,
  rng: Rng,
  rules: readonly Rule[] = RULES,
  processes: readonly Process[] = PROCESSES,
  deposits: readonly DepositRule[] | null = DEPOSIT_RULES,
): WorkingSystem {
  const states: WorkingSystem['states'] = {};
  const worlds: WorkingSystem['worlds'] = {};
  let history = ws.history;
  const addEntries = (id: BodyId, entries: readonly HistoryEntry[]) => {
    if (entries.length === 0) return;
    if (history === ws.history) history = { ...ws.history };
    history[id] = [...(history[id] ?? []), ...entries];
  };
  const fixedById = new Map<BodyId, BodyFixed>();
  for (const [id, { values, entries, fixed }] of evolveAll(ws, rng, rules, processes)) {
    fixedById.set(id, fixed);
    states[id] = values;
    worlds[id] = presentDay(values, fixed);
    addEntries(id, entries);
  }
  // The small bodies' one pass (S15-30).
  const smallBodies = evolveSmallBodies(ws.smallBodies, ws.star!, rng).map(({ body, entries }) => {
    addEntries(body.id, entries);
    return body;
  });
  const evolved: WorkingSystem = {
    ...ws,
    history,
    states,
    worlds,
    bodies: ws.bodies.map((b) => withEnvelope(b, states[b.id])),
    smallBodies,
  };
  // Last, the deposits (S16-7): they read the evolved system and change nothing but `deposits`.
  return deposits ? depositStep(evolved, rng, deposits, fixedById) : evolved;
}

/**
 * A planet with the envelope stage 6 left it (S15-16): the only mass stage 6 changes. A sub-Neptune
 * whose envelope is gone is its bare core, `'icy'` or `'rocky'` by its solids (`BodyFixed.icy`).
 */
export function withEnvelope(b: WorkingBody, values: BodyStateValues | undefined): WorkingBody {
  if (b.kind !== 'sub-neptune' || !values) return b;
  const solids = b.mass.iron + b.mass.rock + b.mass.water + b.mass.ices;
  const share = values.envelope;
  if (share === b.mass.gas / (solids + b.mass.gas)) return b;
  const gas = share > 0 ? (solids * share) / (1 - share) : 0;
  const icy = (b.mass.water + b.mass.ices) / solids >= ICY_SHARE;
  return {
    ...b,
    mass: { ...b.mass, gas },
    kind: share > 0 ? 'sub-neptune' : icy ? 'icy' : 'rocky',
  };
}
