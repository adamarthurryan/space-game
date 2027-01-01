/**
 * Stage 6, `evolution` (S15-1 in planning/sprint-15.md): each planet and large moon stepped from
 * its formation to the star's present age, through processes and rule tables.
 *
 * - **Steps** (S15-7): `STEP_COUNT` times, evenly in log(time) from `FIRST_STEP` to exactly the
 *   star's age, the same for every body of a system. A body joins at the first step after it
 *   formed.
 * - **Episodes** (S16c-23, `episodes.ts`) begin and end at their own dates, first in each step.
 * - **Processes** (S15-12) run next, in order: pure, and drawing nothing. What they
 *   change steadily is set silently; a threshold they cross is logged.
 * - **Rules** (S15-11, S15-13) then run in table order. Each has its own stream per body,
 *   `purposeRng(stage, body, rule.id)`, made the first time its condition holds; one number is
 *   drawn each time the condition holds, against the odds, and the effect draws after it.
 * - **Life** (S16c-34, `rules/life.ts`) comes last, worked out from the finished log, with no draw.
 * - **The log** (S15-9, S15-10): an entry for each rule that fires and each threshold crossed,
 *   listing exactly the values it changed. What the processes changed silently since is logged
 *   once more at the star's age (`DRIFT_EVENT`), so replaying a body's entries over its starting
 *   state gives its last state exactly (`replay.ts`). A body's entries are kept oldest first.
 */

import { forkThrice, next, type Rng } from '../../../foundation/math/rng';
import type { BodyId } from '../../../model/system/body';
import { purposeRng } from '../seed';
import { AU_KM } from '../../../foundation/math/units';
import { SUN_RADIUS_KM } from '../disk';
import {
  lateOrbitScale,
  lateTrack,
  SUBGIANT_END,
  TIDAL_REACH_SMALL,
  tidalReach,
  todayStar,
} from '../lateStar';
import { fluxFactor, totalMass } from '../physical';
import type {
  EpisodeKind,
  HistoryEntry,
  StarFacts,
  SwallowedBody,
  BodyStateValues,
} from '../../../model/system/record';
import {
  STAR_ID,
  type WorkingBody,
  type WorkingMoon,
  type WorkingSmallBody,
  type WorkingSystem,
} from '../types';
import {
  absorbedLight,
  AFTER_RULES,
  contextAt,
  depthOf,
  fluxOf,
  GIANT_PROCESSES,
  interiorHeat,
  lastHeld,
  layering,
  PROCESSES,
  settled,
  stepOf,
  temperature,
  type BodyPast,
  type Process,
  type Step,
} from './processes';
import { chancePerGyr, MAX_REPEATS, type Rule } from './rule';
import { DRIFT_EVENT, RULES } from './rules';
import { lifeStory, sentientWait, type SentientEvent } from './rules/life';
import { backgroundStep } from './background';
import { beltStep } from './belts';
import { ringStep } from './rings';
import { depositStep } from './deposits/place';
import type { DepositRule } from './deposits/rule';
import { DEPOSIT_RULES } from './deposits/rules';
import { dynamoOf } from './fieldStrength';
import { onceMoltenOf } from './onceMolten';
import { presentDay, type PastSeas } from './presentDay';
import { iceOutgassing } from './ices';
import {
  EPISODE_RULES,
  runEpisodes,
  stripMantle,
  type EpisodeRule,
  type EpisodeTools,
} from './episodes';
import { dutyCycleDraws, traitStep, type SteppedFacts } from './traits';
import { dryOut, evolveSmallBodies } from './smallBodies';
import {
  luminosityAt,
  orbitScaleAt,
  starRadiusAt,
  starTemperatureAt,
  xuvAt,
  xuvFluence,
} from './star';
import {
  bulkOf,
  ICY_SHARE,
  stateBodies,
  tidalHeatAt,
  type BodyFixed,
  type BodyState,
  type StepContext,
  isGiant,
} from './state';

/** Steps from the first to the star's age (S15-7). */
export const STEP_COUNT = 30;
/** Years after collapse: the first step. */
export const FIRST_STEP = 1e7;

/** After turnoff, an evolved star has this many more steps, evenly in time, to its age (S16b-13). */
export const LATE_STEPS = 8;

/**
 * The step times, years after collapse, increasing, the last exactly the star's age (S15-7). An
 * evolved star (S16b-13) has the `STEP_COUNT` up to turnoff, the last exactly there, then
 * `LATE_STEPS` evenly to its age. `finer` cuts each step into that many, for a test of how little the
 * results depend on them.
 */
export function stepTimes(star: Pick<StarFacts, 'age' | 'late'>, finer = 1): number[] {
  const { late } = star;
  if (!late) return logSteps(star.age, finer);
  const times = logSteps(late.turnoff, finer);
  const span = star.age - late.turnoff;
  const count = LATE_STEPS * finer;
  for (let j = 1; j < count; j++) times.push(late.turnoff + (span * j) / count);
  times.push(star.age);
  return times;
}

/** `STEP_COUNT` times evenly in log(time) from `FIRST_STEP` to exactly `age`. */
function logSteps(age: number, finer: number): number[] {
  if (!(age > FIRST_STEP)) return [age];
  const ratio = age / FIRST_STEP;
  const last = (STEP_COUNT - 1) * finer;
  const times = Array.from({ length: last + 1 }, (_, k) => FIRST_STEP * ratio ** (k / last));
  times[last] = age;
  return times;
}

/** The index of the first step after `formedTime`, or `times.length` if none. */
export function joiningStep(times: readonly number[], formedTime: number): number {
  const k = times.findIndex((t) => t > formedTime);
  return k < 0 ? times.length : k;
}

/**
 * The context at each step: the star's brightening, XUV and XUV received so far (S15-15), and its
 * radius, temperature and how far orbits have widened (S16b-13).
 */
export function stepContexts(
  star: StarFacts,
  ws: Pick<WorkingSystem, 'disk'>,
  finer = 1,
): StepContext[] {
  const { disk } = ws;
  if (!disk) throw new Error('stepContexts: the disk is not made yet');
  const times = stepTimes(star, finer);
  return times.map((time, k) => ({
    time,
    dt: time - (k > 0 ? times[k - 1]! : 0),
    luminosity: luminosityAt(star, time),
    xuv: xuvAt(star, time),
    fluence: xuvFluence(star, time),
    radius: starRadiusAt(star, time),
    temperature: starTemperatureAt(star, time),
    orbitScale: orbitScaleAt(star, time),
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
  step: Step,
): number {
  const { odds } = rule;
  if (typeof odds === 'number') return odds;
  if (typeof odds === 'function') return odds(s, f, c, step);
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
  oxygenLostAt: undefined,
  layering: undefined,
  fieldEnded: undefined,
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

/** `Object.assign` for a few values, faster for being plain code. */
function assign(values: BodyStateValues, set: Partial<BodyStateValues>): void {
  const target = values as unknown as Record<string, unknown>;
  for (const key in set) target[key] = set[key as Key];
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

/**
 * What `evolveBody` returns: the last values and the body's stage 6 entries, oldest first, the
 * values after the step `snapshot` asked for (the turnoff's, S16b-15), if it reached it, and the
 * last step's start (`last`).
 */
export interface BodyHistory {
  values: BodyStateValues;
  entries: HistoryEntry[];
  at?: BodyStateValues;
  /**
   * The values at the start of the last step and its length, years: how fast things were changing
   * at the end, for the processes going on today (S16c-20); and if the water changed state in it, the
   * years since. Values are replaced, never changed in place, so a shallow copy holds.
   */
  last?: { values: BodyStateValues; dt: number; turned?: number };
  /**
   * The surface temperature, K, at the end of each step the body took, the last ones of `contexts`
   * (`lifeStory` measures S16c-30's extinctions from them); of a step in which the seas went, the
   * seas' own, not their steam's or their ice's.
   */
  temperatures: number[];
  /**
   * The seas it has had since its ground was last made anew (`clearedAt`), if any (S16d-13 in
   * planning/sprint-16d.md): km, the deepest they were as a layer over the whole globe, and years after
   * collapse, when the last of them left the surface (undefined while they are there). The log
   * holds the water's amount only where an event set it, so it is noted here.
   */
  seas?: PastSeas;
}

/**
 * One body through stage 6: its starting state stepped through `contexts` from the first after it
 * formed, with the processes and then the rules at each step. Pure: `body` is left unchanged, and
 * every draw comes from `stage` forked per rule. The dated `episodes` (S16c-23) and a mantle's
 * stripping (S16c-29) come first in each step; a hand-made table of rules has no episodes by default,
 * nor life, which reads them.
 */
export function evolveBody(
  body: BodyState,
  contexts: readonly StepContext[],
  stage: Rng,
  rules: readonly Rule[] = RULES,
  processes: readonly Process[] = PROCESSES,
  snapshot?: number,
  episodes: readonly EpisodeRule[] = rules === RULES ? EPISODE_RULES : [],
): BodyHistory {
  const { id, fixed } = body;
  let at: BodyStateValues | undefined;
  let last: BodyHistory['last'];
  // Every optional value present from the start (undefined until set), so the object keeps one
  // shape through the steps.
  const values: BodyStateValues = {
    ...OPTIONAL_VALUES,
    ...body.values,
    air: { ...body.values.air },
    lost: { ...body.values.lost },
  };
  const logged: BodyStateValues = {
    ...OPTIONAL_VALUES,
    ...body.values,
    air: { ...body.values.air },
    lost: { ...body.values.lost },
  };
  // The body as it is now (S16c-5): what the processes and rules see, made again only when `lost`
  // changes (it is replaced, never changed in place), and `fixed` itself while nothing is lost.
  let lostNow = values.lost;
  let bulk = bulkOf(fixed, values);
  const now = (): BodyFixed => {
    if (values.lost !== lostNow) {
      lostNow = values.lost;
      bulk = bulkOf(fixed, values);
    }
    return bulk;
  };
  const entries: HistoryEntry[] = [];
  /** `BodyHistory.seas`, brought up to date whenever the water changes state or the ground is renewed. */
  let shore: PastSeas | undefined;
  let cleared = values.clearedAt;
  /** While there are seas: those before them. */
  let open: { before: PastSeas | undefined } | undefined;
  const noteSeas = (time: number) => {
    if (values.waterState === 'liquid') {
      open ??= { before: shore };
      // Water only falls, so seas are deepest as they form.
      const depth = Math.max(open.before?.depth ?? 0, depthOf(values.water, now()));
      shore = { depth, goneAt: undefined };
    } else if (open) {
      // Without a wet year they never were: a starting state its first light boiled or froze at once.
      shore = values.wetYears > 0 ? { depth: shore!.depth, goneAt: time } : open.before;
      open = undefined;
    }
  };
  noteSeas(fixed.formedTime);
  let step: Step | undefined;
  const log = (
    event: string,
    time: number,
    changes: Partial<BodyStateValues>,
    data?: Record<string, number | string>,
  ) => {
    entries.push(
      data
        ? { stage: 'evolution', time, event, data, changes }
        : { stage: 'evolution', time, event, changes },
    );
    assign(logged, changes);
    if (changes.waterState !== undefined) noteSeas(time);
    if (!step) return;
    const { dates } = step;
    if (event === 'froze-over') step.dried = time;
    for (const key in changes) dates[key as Key] = time;
  };

  const applicable: { rule: Rule; stream: Rng | undefined; fired: boolean }[] = [];
  const dataRules: Rule[] = [];
  for (const rule of rules) {
    if (rule.applies && !rule.applies(fixed)) continue;
    applicable.push({ rule, stream: undefined, fired: false });
    if (rule.data) dataRules.push(rule);
  }

  const dated = episodes.filter((r) => r.applies(fixed));
  const stripped = episodes.length > 0 && fixed.giantImpact?.stripped !== undefined;
  const tools: EpisodeTools = {
    now,
    log: (event, time, changes, data) => log(event, time, apply(values, changes) ?? {}, data),
    set: (changes) => assign(values, changes),
    rng: (kind) => (episodeStreams[kind] ??= purposeRng(stage, id, kind)),
  };
  const episodeStreams: Partial<Record<EpisodeKind, Rng>> = {};

  // A giant has no surface, interior or water to follow: only its temperature.
  const steps = processes === PROCESSES && isGiant(fixed) ? GIANT_PROCESSES : processes;
  const during = steps.filter((p) => !AFTER_RULES.has(p));
  const after = steps.filter((p) => AFTER_RULES.has(p));
  const times = contexts.map((c) => c.time);
  const first = joiningStep(times, fixed.formedTime);
  const temperatures: number[] = [];
  const past: BodyPast = { entries, times: times.slice(first), temperatures };
  /** Runs a process, logging what it crossed. */
  let c: StepContext;
  const run = (process: Process): void => {
    const out = process(values, now(), c, step);
    if (out?.set) assign(values, out.set);
    if (!out?.crossed) return;
    for (const { id: event, changes, time } of out.crossed) {
      // Never before an entry of the same step that already set one of its values, so that the entries
      // still replay in order of time.
      let date = time;
      for (const key in changes) date = Math.max(date, step!.dates[key as Key] ?? 0);
      date = Math.min(date, c.time);
      if (changes.waterState !== undefined && values.waterState === 'liquid') {
        if (!(values.envelope > 0)) seas = values.surfaceTemperature;
        step!.dried = date;
      }
      log(event, date, apply(values, changes) ?? {});
      // What an envelope hid begins when it is gone: the step's processes then start from there.
      if (changes.envelope === 0) bareFrom(date);
    }
  };
  const bareFrom = (date: number) => {
    c = { ...c, dt: c.time - date };
    step!.from = date;
    step!.floor = date;
    step!.cause = date;
    step!.basinsFrom = date;
    step!.heat = interiorHeat(now(), date);
  };
  /** Runs what a rule brings with it (`Rule.then`), over the rest of the step from `date`. */
  const follow = (then: readonly Process[], date: number) => {
    const whole = c;
    const at = step!;
    c = { ...c, dt: c.time - date };
    const { from, floor, cause, air, heat, basinsFrom, cratersFrom } = at;
    Object.assign(at, {
      from: date,
      floor: date,
      cause: date,
      air: values.air,
      basinsFrom: undefined,
      cratersFrom: undefined,
    });
    for (const process of then) run(process);
    Object.assign(at, { from, floor, cause, air, heat, basinsFrom, cratersFrom });
    c = whole;
  };
  /** The seas' temperature, if they went in this step. */
  let seas: number | undefined;
  for (let k = first; k < contexts.length; k++) {
    c = contexts[k]!;
    // The first step is from the body's formation.
    if (k === first) {
      const since = Math.max(k > 0 ? contexts[k - 1]!.time : 0, fixed.formedTime);
      if (since !== c.time - c.dt) c = { ...c, dt: c.time - since };
    }
    // The values at the start of the step, for an entry dated inside it (`Rule.data`): copied only
    // when a rule with `data` already holds then (as an impact due in this step does). Processes
    // replace `air`, never change it in place, so a shallow copy holds.
    if (k === contexts.length - 1) last = { values: { ...values }, dt: c.dt };
    let start: BodyStateValues | undefined;
    step = stepOf(values, now(), c, past);
    for (const r of dataRules) {
      if (r.when(values, now(), c, step)) {
        start = { ...values };
        break;
      }
    }
    if (stripped) stripMantle(values, now(), c, tools);
    if (dated.length > 0) runEpisodes(dated, values, c, tools);
    // They came before all else in the step, and what they left is what it starts from.
    for (const key in step.dates) step.cause = Math.max(step.cause, step.dates[key as Key]!);
    step.air = values.air;
    seas = undefined;
    // The air and the water's state the temperature was worked out from.
    let airThen = values.air;
    let stateThen = values.waterState;
    for (const process of during) {
      if (process === settled && values.air === airThen && values.waterState === stateThen)
        continue;
      run(process);
      if (process === temperature) {
        airThen = values.air;
        stateThen = values.waterState;
      }
    }
    for (const tried of applicable) {
      const { rule } = tried;
      for (let n = 0; n < (rule.again ? MAX_REPEATS : 1); n++) {
        if (rule.once && tried.fired) break;
        const f = now();
        if (!rule.when(values, f, c, step)) break;
        // Always one draw while the condition holds, so the odds can change without moving the
        // stream; but a certain rule (odds 1) draws nothing, and its stream is made only if its
        // effect takes one, its fourth argument (each rule's stream is its own, so no other rule's
        // draws move).
        const certain = rule.odds === 1;
        const draws = !certain || rule.effect.length >= 4;
        const rng = draws ? (tried.stream ??= purposeRng(stage, id, rule.id)) : undefined;
        if (!certain && !(next(rng!) < ruleOdds(rule, values, f, c, step))) break;
        tried.fired = true;
        const time = Math.min(c.time, rule.time(values, f, c, step, rng));
        const data = rule.data?.(values, f, c, start ?? values);
        log(rule.id, time, apply(values, rule.effect(values, f, c, rng!)) ?? {}, data);
        if (rule.then) follow(rule.then(), time);
      }
    }
    // An impact that melted it separates it at once.
    if (step.dates.melt !== undefined && steps.includes(layering)) run(layering);
    for (const process of after) run(process);
    if (values.clearedAt !== cleared) {
      cleared = values.clearedAt;
      // What older seas left went with the ground.
      if (open) {
        open = { before: undefined };
        noteSeas(c.time);
      } else if (shore && shore.goneAt! <= cleared) shore = undefined;
    }
    if (last && step.dates.waterState !== undefined) last.turned = c.time - step.dates.waterState;
    temperatures.push(seas ?? values.surfaceTemperature);
    if (k === snapshot) at = { ...values, air: { ...values.air } };
  }

  // The duty-cycle draws at the star's age (S16c-7, S16c-20; `DUTY_CYCLES` in `traits.ts`), each
  // from `<body>/ongoing/<process>`, after the last step, so they change nothing that came before;
  // what they change (methane in the air, S16c-16) is logged with the rest of the drift. They go
  // with air from ices (`iceOutgassing`): without that process nothing comes up from inside.
  const end = contexts.at(-1);
  if (
    end &&
    end.time === end.star.age &&
    first < contexts.length &&
    processes.includes(iceOutgassing)
  ) {
    const changes = dutyCycleDraws(
      values,
      now(),
      (process) => forkThrice(stage, id, 'ongoing', process),
      end.time,
    );
    if (changes) assign(values, changes);
  }

  // What the processes changed without a threshold, logged once at the end (S15-10).
  const drift: Record<string, unknown> = {};
  const v = values as unknown as Record<string, unknown>;
  const l = logged as unknown as Record<string, unknown>;
  // `values` has every key `logged` has.
  for (const key in v) {
    if (!same(v[key], l[key])) drift[key] = copied(v[key]);
  }
  if (Object.keys(drift).length > 0) {
    log(DRIFT_EVENT, contexts.at(-1)!.time, drift as Partial<BodyStateValues>);
  }
  // Oldest first: a rule with its own date (an impact) is logged after the step's processes, at an
  // earlier time. The sort is stable, and no entry dated inside a step sets a value that one logged
  // before it in the same step also sets, so the entries still replay to the last state (S15-10).
  entries.sort((p, q) => p.time - q.time);
  // Last, life (S16c-34), from the finished log: nothing above reads it. After what caused it, where
  // they share a date.
  if (episodes.length > 0 && temperatures.length > 0) {
    const waits: Partial<Record<SentientEvent, Rng>> = {};
    const story = lifeStory(
      body.values,
      fixed,
      entries,
      times.slice(first),
      temperatures,
      (event) => sentientWait((waits[event] ??= purposeRng(stage, id, event))),
    );
    if (story.length > 0) {
      for (const { changes } of story) assign(values, changes!);
      const oxidised = story.find((e) => e.event === 'oxidising-by-life');
      if (oxidised) {
        // Life saw to it first, or in the step that had tried its own chance.
        const late = entries.findIndex((e) => e.event === 'oxidising-water');
        if (late >= 0) entries.splice(late, 1);
      }
      entries.push(...story);
      entries.sort((p, q) => p.time - q.time);
    }
  }
  return {
    values,
    entries,
    temperatures,
    ...(at ? { at } : {}),
    ...(last ? { last } : {}),
    ...(shore ? { seas: shore } : {}),
  };
}

/** What `evolveAll` gives for each stepped body: its history, fixed facts, and when it was swallowed. */
export interface EvolvedBody extends BodyHistory {
  fixed: BodyFixed;
  /** Years after collapse: when a red giant swallowed it, or its planet (S16b-13). */
  swallowed?: number;
}

/** The star's radius in AU per solar radius. */
const SOLAR_RADIUS_AU = SUN_RADIUS_KM / AU_KM;

/** When a red giant's reach came to a body, and the first step after it. */
interface Swallowing {
  step: number;
  time: number;
}

/**
 * When, after turnoff, a body at `a` AU with eccentricity `e` and `mass` M⊕ came
 * within the star's reach (S16b-13): periapsis × `orbitScale` under the star's radius ×
 * `tidalReach(mass)`. Undefined if it never does, and always on the main sequence.
 */
export function swallowing(
  contexts: readonly StepContext[],
  a: number,
  e: number,
  mass: number,
): Swallowing | undefined {
  const late = contexts[0]?.star.late;
  if (!late) return undefined;
  const periapsis = a * (1 - e);
  const reach = tidalReach(mass) * SOLAR_RADIUS_AU;
  const clear = (c: StepContext) => !(periapsis * c.orbitScale < c.radius * reach);
  const step = contexts.findIndex((c) => c.time > late.turnoff && !clear(c));
  if (step < 0) return undefined;
  const c = contexts[step]!;
  return { step, time: lastHeld((time) => clear(contextAt(c, time)), c.time - c.dt, c.time) };
}

/**
 * An evolved star's light has "grown" once a planet gets at least this many times its light at
 * turnoff (S16b-62): more than the 1.4 times of the whole main sequence (`BRIGHTENING`), which the
 * log doesn't mention either. Below it neither the star's last entry nor its planets' is logged.
 */
export const SWELLING_GAIN = 1.5;
/** Mass lost by the star, and the orbits it widened, are told from this share (S16b-62). */
export const MASS_LOSS_TOLD = 0.01;

/**
 * The evolved star's own entries (S16b-62), oldest first: leaving the main sequence, the start of
 * the giant branch, and at its age how far it has swollen. Changes nothing, draws nothing.
 */
export function lateStarEntries(star: StarFacts): HistoryEntry[] {
  const { late } = star;
  if (!late) return [];
  const entry = (time: number, event: string, data: Record<string, number>): HistoryEntry => ({
    stage: 'evolution',
    time,
    event,
    data,
  });
  const out = [
    entry(late.turnoff, 'left-main-sequence', { luminosity: star.luminosity, radius: star.radius }),
  ];
  if (late.phase === 'red-giant') {
    const base = lateTrack(star, SUBGIANT_END);
    out.push(
      entry(late.turnoff + SUBGIANT_END * star.lifetime, 'giant-branch', {
        luminosity: base.luminosity,
        radius: base.radius,
      }),
    );
  }
  if (late.luminosity >= SWELLING_GAIN * star.luminosity) {
    const lost = 1 - late.mass / star.mass;
    out.push(
      entry(star.age, 'star-swollen', {
        luminosityFrom: star.luminosity,
        luminosityTo: late.luminosity,
        radiusFrom: star.radius,
        radiusTo: late.radius,
        ...(lost >= MASS_LOSS_TOLD ? { massLost: lost } : {}),
      }),
    );
  }
  return out;
}

/**
 * What the star's swelling did to a surviving planet or large moon (S16b-62), at the star's age: the
 * light on it (relative to Earth's today) and its temperature at turnoff and today, and a planet's
 * orbit if it widened by `MASS_LOSS_TOLD`. `turnoff` and `today` are its last values at each.
 * Undefined while the light grew less than `SWELLING_GAIN`. Changes nothing, draws nothing.
 */
export function swellingEntry(
  star: StarFacts,
  fixed: Pick<BodyFixed, 'role' | 'a' | 'e'>,
  turnoff: Pick<BodyStateValues, 'surfaceTemperature'>,
  today: Pick<BodyStateValues, 'surfaceTemperature'>,
): HistoryEntry | undefined {
  const { late } = star;
  if (!late) return undefined;
  const scale = lateOrbitScale(star);
  // Averaged over the orbit (S16c-9), as stage 6 stepped it.
  const lightFrom = (star.luminosity / fixed.a ** 2) * fluxFactor(fixed.e);
  const lightTo = (late.luminosity / (fixed.a * scale) ** 2) * fluxFactor(fixed.e);
  if (lightTo < SWELLING_GAIN * lightFrom) return undefined;
  const widened = fixed.role === 'planet' && scale >= 1 + MASS_LOSS_TOLD;
  return {
    stage: 'evolution',
    time: star.age,
    event: 'star-swelling',
    data: {
      lightFrom,
      lightTo,
      temperatureFrom: turnoff.surfaceTemperature,
      temperatureTo: today.surfaceTemperature,
      ...(widened ? { aFrom: fixed.a, aTo: fixed.a * scale } : {}),
    },
  };
}

/**
 * Every stepped body's history (S15-2), by id: planets, then moons above the major-body mass.
 * `rules` and `processes` are there for the tests' toy tables. Round an evolved star, a planet the
 * star swallows (`swallowing`) and its moons stop at the step before (S16b-13), and each body's
 * values at turnoff are kept in `at` (S16b-15).
 */
export function evolveAll(
  ws: WorkingSystem,
  rng: Rng,
  rules: readonly Rule[] = RULES,
  processes: readonly Process[] = PROCESSES,
  finer = 1,
): Map<BodyId, EvolvedBody> {
  const { star } = ws;
  if (!star) throw new Error('evolutionStage: the star is not made yet');
  const contexts = stepContexts(star, ws, finer);
  const ends = new Map<BodyId, Swallowing>();
  if (star.late) {
    for (const b of ws.bodies) {
      const end = swallowing(contexts, b.a, b.e, totalMass(b.mass));
      if (end) ends.set(b.id, end);
    }
  }
  const snapshot = star.late ? (STEP_COUNT - 1) * finer : undefined;
  const out = new Map<BodyId, EvolvedBody>();
  for (const body of stateBodies(ws, rng)) {
    const planetId =
      ends.size === 0
        ? undefined
        : body.fixed.role === 'planet'
          ? body.id
          : ws.moons.find((m) => m.id === body.id)?.planetId;
    const end = planetId !== undefined ? ends.get(planetId) : undefined;
    const steps = end === undefined ? contexts : contexts.slice(0, end.step);
    const history = evolveBody(body, steps, rng, rules, processes, snapshot);
    out.set(body.id, {
      ...history,
      fixed: body.fixed,
      ...(end !== undefined ? { swallowed: end.time } : {}),
    });
  }
  return out;
}

/**
 * Stage 6 (its stream is `stageRng(seed, 'evolution')`): every planet and moon above the
 * major-body mass, stepped, then the small bodies' one pass (S15-30), then the deposits (S16-7).
 * Returns a new working system with `states` (each stepped body's last values), `worlds` (each
 * one's present day, S15-31, with its traits and processes going on today from `traitStep`,
 * S16c-19), the small bodies' melt and broken cores, the bodies' stage 6 entries
 * and `deposits`; leaves its input unchanged. `deposits` is the deposit rules' table, or null to
 * skip the deposit step (so the tests can check it changes nothing else).
 *
 * Round an evolved star (S16b-13 to S16b-15): planets it swallowed, with their moons, and small
 * bodies inside its reach leave their lists (a planet into `removed`), logged and listed in
 * `swallowed`; comets and icy small bodies its heat reached dry out; then every orbit round the star
 * widens by the mass it lost (planets, small bodies, belts' edges, the companion), before the
 * deposits. The star's log tells its late track (`lateStarEntries`), and each surviving stepped
 * body's what it did there (`swellingEntry`, S16b-62). `thawed` lists bodies frozen at turnoff that have had liquid
 * water since.
 */
export function evolutionStage(
  ws: WorkingSystem,
  rng: Rng,
  rules: readonly Rule[] = RULES,
  processes: readonly Process[] = PROCESSES,
  deposits: readonly DepositRule[] | null = DEPOSIT_RULES,
): WorkingSystem {
  const star = ws.star!;
  const states: WorkingSystem['states'] = {};
  const heat: WorkingSystem['heat'] = {};
  let worlds: WorkingSystem['worlds'] = {};
  // The light worlds with seas take in, for their polar caps (S16d-12).
  const sunlight: WorkingSystem['sunlight'] = {};
  const dynamos: WorkingSystem['dynamos'] = {};
  const light = { luminosity: todayStar(star).luminosity, orbitScale: lateOrbitScale(star) };
  let history = ws.history;
  const addEntries = (id: BodyId, entries: readonly HistoryEntry[]) => {
    if (entries.length === 0) return;
    if (history === ws.history) history = { ...ws.history };
    history[id] = [...(history[id] ?? []), ...entries];
  };
  const fixedById = new Map<BodyId, BodyFixed>();
  const swallowedAt = new Map<BodyId, number>();
  const thawed: BodyId[] = [];
  const stepped = new Map<BodyId, SteppedFacts>();
  for (const [id, { values, entries, fixed, at, last, seas, swallowed }] of evolveAll(
    ws,
    rng,
    rules,
    processes,
  )) {
    if (swallowed !== undefined) {
      addEntries(id, entries);
      if (fixed.role === 'planet') swallowedAt.set(id, swallowed);
      continue;
    }
    // The body as stage 6 left it (S16c-5): what the present day and the deposits read.
    const bulk = bulkOf(fixed, values);
    fixedById.set(id, bulk);
    states[id] = values;
    if (!isGiant(fixed)) heat[id] = { total: values.heat, tidal: tidalHeatAt(fixed, star.age) };
    const world = {
      ...presentDay(values, bulk, star.age, seas),
      onceMolten: onceMoltenOf(values, bulk, star.age, star.mass, entries),
    };
    worlds[id] = world;
    const dynamo = dynamoOf(values, bulk, star.age);
    if (dynamo) dynamos[id] = dynamo;
    if (world.ocean === 'surface' || world.ocean === 'small-seas') {
      sunlight[id] = absorbedLight(values, bulk, fluxOf(bulk, light), star.age);
    }
    stepped.set(id, { fixed: bulk, ...(last ? { last } : {}) });
    // A thaw (S16c-15): ice at turnoff, seas since, even if they boiled later (S16c-47; the trait
    // `thawed` where it shows).
    if (at?.waterState === 'ice') {
      const { turnoff } = star.late!;
      const melted = entries.some((e) => e.time > turnoff && e.changes?.waterState === 'liquid');
      if (melted) thawed.push(id);
    }
    // The swelling before what it caused at the same date (S16c-47); it changes nothing itself, so
    // the entries replay as they did.
    const swelling = at && swellingEntry(star, fixed, at, values);
    const from = swelling ? entries.findIndex((e) => e.time >= swelling.time) : -1;
    addEntries(
      id,
      !swelling
        ? entries
        : from < 0
          ? [...entries, swelling]
          : [...entries.slice(0, from), swelling, ...entries.slice(from)],
    );
  }
  // Every world's traits and processes going on today (S16c-19), once all have their world: they
  // read the neighbours. Before the planets' masses change, so `ws.moons` still holds every moon.
  ({ worlds } = traitStep(
    { ...ws, states, worlds, ...(thawed.length > 0 ? { thawed } : {}) },
    stepped,
  ));
  if (!star.late) {
    // The main sequence: nothing swallowed, dried or widened.
    const smallBodies = evolveSmallBodies(ws.smallBodies, star, rng).map(({ body, entries }) => {
      addEntries(body.id, entries);
      return body;
    });
    const settled: WorkingSystem = {
      ...ws,
      history,
      states,
      heat,
      worlds,
      sunlight,
      dynamos,
      bodies: ws.bodies.map((b) => withLost(withEnvelope(b, states[b.id]), states[b.id])),
      moons: ws.moons.map((m) => withLost(m, states[m.id])),
      smallBodies,
    };
    // The belts' populations (S16b-16), which change nothing but `belts`, the asteroids outside them,
    // nothing but `background`, and the planets' rings (S16b-20), nothing but `rings` and the planets'
    // logs.
    const evolved = ringStep(backgroundStep(beltStep(settled, rng), rng), rng, stepTimes(star));
    // Last, the deposits (S16-7): they read the evolved system and change nothing but `deposits`.
    return deposits ? depositStep(evolved, rng, deposits, fixedById) : evolved;
  }

  addEntries(STAR_ID, lateStarEntries(star));
  const contexts = stepContexts(star, ws);
  const swallowed: SwallowedBody[] = [];
  const swallow = (body: SwallowedBody, event: string, data: Record<string, number | string>) => {
    swallowed.push(body);
    addEntries(body.id, [{ stage: 'evolution', time: body.time, event, data }]);
  };
  for (const b of ws.bodies) {
    const time = swallowedAt.get(b.id);
    if (time === undefined) continue;
    swallow({ id: b.id, role: 'planet', a: b.a, time }, 'swallowed', {
      starRadius: starRadiusAt(star, time),
      reach: tidalReach(totalMass(b.mass)),
    });
    for (const m of ws.moons) {
      if (m.planetId !== b.id) continue;
      swallow({ id: m.id, role: 'moon', planetId: b.id, a: b.a, time }, 'swallowed-with-planet', {
        planet: b.id,
      });
    }
  }
  // Small bodies inside the reach, at the end of the stage (S16b-13).
  const kept: WorkingSmallBody[] = [];
  for (const b of ws.smallBodies) {
    const end = swallowing(contexts, b.a, b.e, totalMass(b.mass));
    if (!end) {
      kept.push(b);
      continue;
    }
    const { time } = end;
    swallow({ id: b.id, role: 'small-body', group: b.group, a: b.a, time }, 'swallowed', {
      starRadius: starRadiusAt(star, time),
      reach: tidalReach(totalMass(b.mass)),
    });
  }
  // The small bodies' one pass (S15-30), then drying out (S16b-14).
  const turnoff = star.late.turnoff;
  const smallBodies = evolveSmallBodies(kept, star, rng).map(({ body, entries }) => {
    const dried = dryOut(body, contexts, turnoff);
    addEntries(body.id, [...entries, ...dried.entries]);
    return dried.body;
  });

  // Orbits widen by the mass the star lost (S16b-13, decision 653): the one orbit change stage 6
  // makes. Moons keep their orbits about their planets.
  const scale = lateOrbitScale(star);
  const reach = star.late.radius * SOLAR_RADIUS_AU * TIDAL_REACH_SMALL;
  const gone = new Set(swallowed.map((b) => b.id));
  const companion = star.companion;
  const widened: WorkingSystem = {
    ...ws,
    star: companion
      ? {
          ...star,
          companion: {
            ...companion,
            a: companion.a * scale,
            stableLimit: companion.stableLimit * scale,
          },
        }
      : star,
    history,
    states,
    heat,
    worlds,
    sunlight,
    dynamos,
    bodies: ws.bodies
      .filter((b) => !gone.has(b.id))
      .map((b) => ({ ...withLost(withEnvelope(b, states[b.id]), states[b.id]), a: b.a * scale })),
    removed: [...ws.removed, ...ws.bodies.filter((b) => gone.has(b.id))],
    moons: ws.moons.filter((m) => !gone.has(m.id)).map((m) => withLost(m, states[m.id])),
    smallBodies: smallBodies.map((b) => ({ ...b, a: b.a * scale })),
    // A belt keeps only what lies outside the star's reach (S16b-36).
    belts: ws.belts
      .filter((belt) => belt.outer * scale > reach)
      .map((belt) => ({
        ...belt,
        inner: Math.max(belt.inner * scale, reach),
        outer: belt.outer * scale,
      })),
    ...(swallowed.length > 0 ? { swallowed } : {}),
    ...(thawed.length > 0 ? { thawed } : {}),
  };
  const evolved = ringStep(
    backgroundStep(beltStep(widened, rng), rng),
    rng,
    contexts.map((c) => c.time),
  );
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

/**
 * A planet or moon with the water and ices it lost to space taken off its mass (S16c-5), as
 * `bulkOf` took them off in stage 6, so the conversion, the summary, the spacing and the deposits see
 * the smaller body. A planet whose ice falls under `ICY_SHARE` of its solids is `'rocky'`. Unchanged
 * (the same object) when it lost nothing.
 */
export function withLost<T extends WorkingBody | WorkingMoon>(
  b: T,
  values: Pick<BodyStateValues, 'lost'> | undefined,
): T {
  const lost = values?.lost;
  if (!lost || !Object.values(lost).some((x) => (x ?? 0) > 0)) return b;
  const mass = { ...b.mass };
  for (const k of Object.keys(lost) as (keyof typeof mass)[]) {
    const x = lost[k];
    if (x !== undefined && x > 0) mass[k] = Math.max(0, mass[k] - x);
  }
  if (!('kind' in b) || b.kind !== 'icy') return { ...b, mass };
  const solids = mass.iron + mass.rock + mass.water + mass.ices;
  const icy = solids > 0 && (mass.water + mass.ices) / solids >= ICY_SHARE;
  return { ...b, mass, kind: icy ? 'icy' : 'rocky' };
}
