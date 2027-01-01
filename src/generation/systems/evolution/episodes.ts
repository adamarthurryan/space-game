/**
 * Stage 6's dated episodes (S16c-23 in planning/sprint-16c.md): events that begin, last a while and
 * end, at dates of their own inside the steps. `runEpisodes` runs at the start of each step, before
 * the processes, on the values the last step left, so the processes work out the step's end from an
 * episode still going on, and an episode that began and ended inside the step leaves only its lasting
 * marks.
 *
 * - **When they begin**: while a rule's `when` holds, at random at its rate (a Poisson process), the
 *   waiting time drawn from the start of the step or the end of the last one, so several fit in a long
 *   step and the odds don't depend on how the time is cut. Each is drawn from the rule's own stream,
 *   `purposeRng(stage, body, rule.kind)`.
 * - **Going on today**: one that hasn't ended at the star's age. Nothing else decides it, so its
 *   chance is its length over the time it could have begun in (the user's rule).
 * - **The log**: `<kind>-began` and `<kind>-ended` at their dates, with exactly what changed; what a
 *   process also moves (air, craters, the date of the last renewal) drifts into the present day.
 *
 * `blows` are the certain, dated changes that are likewise made before the processes: a mantle
 * stripped by a giant impact (S16c-29).
 */

import { next, range, type Rng } from '../../../foundation/math/rng';
import { strippedOff } from '../giantImpacts';
import type {
  EpisodeFacts,
  EpisodeKind,
  HistoryEntry,
  BodyStateValues,
} from '../../../model/system/record';
import {
  fluxOf,
  hasSurface,
  heatFallsUnder,
  interiorHeat,
  isOverturning,
  isSnowball,
  outgassingShare,
  runawayAt,
  runawayFlux,
  groundTemperature,
} from './processes';
import { MAX_REPEATS } from './rule';
import { PLATES_HEAT, PLATES_MASS } from './rules/interior';
import { isGiant, OUTGAS_N2, type BodyFixed, type StepContext } from './state';

type Changes = Partial<BodyStateValues>;

export interface EpisodeRule {
  kind: EpisodeKind;
  applies: (f: BodyFixed) => boolean;
  /** On the values at the start of the step; `again` when one has just ended inside it. */
  when: (s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext, again: boolean) => boolean;
  /** When, inside the step, `when` stops holding by heat; the step's end if absent. */
  until?: (f: BodyFixed, from: number, to: number) => number;
  /** Years after collapse before which none begins: one drawn earlier is passed over. */
  notBefore?: (f: BodyFixed) => number;
  perGyr: number;
  /** Years, drawn evenly. */
  lasts: readonly [number, number];
  /** Whether one is going on at `time`, and its end. */
  active: (s: Readonly<BodyStateValues>, time: number) => boolean;
  endOf: (s: Readonly<BodyStateValues>) => number;
  /** When an episode going on at the step's end was cut short inside it, if it was. */
  cutShort?: (f: BodyFixed, c: StepContext) => number | undefined;
  /** Logged when it begins and ends; `lasting` is set silently at its end. */
  began: (s: Readonly<BodyStateValues>, start: number, end: number) => Changes;
  ended: () => Changes;
  lasting?: (s: Readonly<BodyStateValues>, f: BodyFixed, end: number) => Changes;
  /** Begins and never ends, instead of an episode (S16c-25). */
  forGood?: {
    event: string;
    when: (s: Readonly<BodyStateValues>, f: BodyFixed) => boolean;
    changes: () => Changes;
  };
}

// ---- Snowballs (S16c-25) ----------------------------------------------------------------------------

/**
 * A world with seas may freeze over while its surface is colder than this, K. Earth froze from climates
 * like today's as its carbon dioxide dipped, and stage 6 holds the mean of a world with plates near
 * `WEATHERING_TEMPERATURE` (288), without the swings round it that tip a real one over: an Earth is
 * at 289 to 292 there, 291.6 at the dates of its own snowballs (2.3 and 3.8 billion years in), so this
 * lets it freeze when it did. (The plan's 285 would never let any world with plates freeze.)
 */
export const SNOWBALL_NEAR = 292;
/** Such freezes per billion years: Earth's two or three in 4.5 (Hoffman et al. 1998; Kopp et al. 2005). */
export const SNOWBALL_PER_GYR = 0.5;
/**
 * Years: from the Marinoan's 5 to 15 million to the Sturtian's 57 (Hoffman et al. 1998, Science 281,
 * 1342; Rooney et al. 2015, Geology 43, 459).
 */
export const SNOWBALL_YEARS = [1e7, 6e7] as const;
const FREEZING = 273.15;

/** Volcanoes that breathe into the air: without them no snowball thaws. */
const breathes = (s: Readonly<BodyStateValues>, f: BodyFixed) =>
  s.volcanic && outgassingShare(s, f) > 0;

/**
 * Whether a world can freeze over (S16c-25): a rocky body with seas near freezing, whose own ice would
 * then keep it frozen under the air it has (its thick air or little water may not let it), and whose
 * air plates hold down, or no volcano fills. Not a planet locked to its star, whose day side keeps an
 * opening and thaws as smoothly as it froze (Checlair, Menou & Abbot 2017, ApJ 845, 132). `again`: just
 * out of one, hot under the carbon dioxide that ended it, which the plates draw down again in some
 * 10 million years (`LOCKING_TIME`), back to where it froze from.
 */
export function canFreezeOver(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  again = false,
): boolean {
  if (s.waterState !== 'liquid' || !hasSurface(s, f)) return false;
  if (s.tectonics !== 'plate' && breathes(s, f)) return false;
  if (again) return true;
  if (!(s.surfaceTemperature < SNOWBALL_NEAR)) return false;
  return groundTemperature({ ...s, waterState: 'ice' }, f, c) < FREEZING;
}

const snowball: EpisodeRule = {
  kind: 'snowball',
  applies: (f) => !isGiant(f) && !f.icy && !(f.role === 'planet' && f.locked),
  when: canFreezeOver,
  perGyr: SNOWBALL_PER_GYR,
  lasts: SNOWBALL_YEARS,
  active: isSnowball,
  endOf: (s) => s.snowballUntil,
  cutShort: (f, c) =>
    fluxOf(f, c) >= runawayFlux(f.mass, c.temperature) ? runawayAt(f, c) : undefined,
  began: (s, start, end) => ({
    waterState: 'ice',
    snowballSince: start,
    snowballUntil: end,
    snowballs: s.snowballs + 1,
  }),
  ended: () => ({ waterState: 'liquid', snowballSince: 0, snowballUntil: 0 }),
  forGood: {
    event: 'froze-over',
    when: (s, f) => !breathes(s, f),
    changes: () => ({ waterState: 'ice' }),
  },
};

// ---- Overturns (S16c-26) ----------------------------------------------------------------------------

/**
 * A lid over a mantle still hot enough to have driven plates may founder whole (as may have been so
 * on Venus some 0.3 to 0.75 billion years ago).
 */
export const OVERTURN_HEAT = PLATES_HEAT;
/**
 * Overturns per billion years, and how long each takes, years: Venus's craters lie evenly, few of them
 * touched, so its surface was made anew at once, in 10 to 100 million years, some 0.5 billion years
 * ago (Schaber et al. 1992; Strom, Schaber & Dawson 1994, J. Geophys. Res. 99, 10899).
 */
export const OVERTURN_PER_GYR = 1;
export const OVERTURN_YEARS = [1e7, 1e8] as const;
/**
 * Carbon dioxide an overturn breathes out, bar per Earth gravity: the plains it leaves are 2 km of lava
 * or so (Strom et al. 1994: 1 to 3), 2 900 kg/m³, with 0.1% of its weight in carbon dioxide (Lourenço
 * et al. 2016 take as much): 2 000 × 2 900 × 0.001 × 9.81 Pa. With the volcanoes' nitrogen,
 * `OUTGAS_N2`.
 */
export const OVERTURN_CO2 = 0.57;
/**
 * Years a new planet needs before it has a lid to overturn: its magma ocean freezes in less than some
 * 5 to 10 million years outside the runaway greenhouse's reach (Elkins-Tanton 2008, Earth Planet. Sci.
 * Lett. 271, 181; Hamano, Abe & Genda 2013, Nature 497, 607).
 */
export const LID_YEARS = 1e7;

const overturn: EpisodeRule = {
  kind: 'overturn',
  applies: (f) => f.role === 'planet' && !isGiant(f) && !f.icy && f.solidMass >= PLATES_MASS[0],
  when: (s, f) => s.tectonics === 'stagnant' && hasSurface(s, f) && s.heat >= OVERTURN_HEAT,
  until: (f, from, to) =>
    interiorHeat(f, to) >= OVERTURN_HEAT
      ? to
      : heatFallsUnder((time) => interiorHeat(f, time), OVERTURN_HEAT, from, to),
  notBefore: (f) => f.formedTime + LID_YEARS,
  perGyr: OVERTURN_PER_GYR,
  lasts: OVERTURN_YEARS,
  active: isOverturning,
  endOf: (s) => s.overturnUntil,
  began: (s, _start, end) => ({ overturnUntil: end, overturns: s.overturns + 1 }),
  ended: () => ({ overturnUntil: 0 }),
  // New ground everywhere, bare of craters and basins, and what its lava breathed out.
  lasting: (s, f, end) => {
    const co2 = OVERTURN_CO2 * f.gravity;
    return {
      renewedAt: Math.max(s.renewedAt, end),
      clearedAt: end,
      craters: 0,
      shownCraters: 0,
      bareCraters: 0,
      air: {
        ...s.air,
        'carbon-dioxide': (s.air['carbon-dioxide'] ?? 0) + co2,
        nitrogen: (s.air.nitrogen ?? 0) + OUTGAS_N2 * co2,
      },
    };
  },
};

export const EPISODE_RULES: readonly EpisodeRule[] = [snowball, overturn];

// ---- Running them -----------------------------------------------------------------------------------

/** What the engine asks of `evolveBody`: to change the values, logged at a date or silently. */
export interface EpisodeTools {
  now: () => BodyFixed;
  /** Logs `event` at `time` with what `changes` changed. */
  log: (event: string, time: number, changes: Changes, data?: Record<string, number>) => void;
  /** Changes values without a line. */
  set: (changes: Changes) => void;
  rng: (kind: EpisodeKind) => Rng;
}

const YEARS_PER_GYR = 1e9;

/** An overturn's line tells how far its carbon dioxide warmed a world with seas from this, K. */
const WARMED_TOLD = 1;

/** How much warmer `air` leaves the surface than the air it has, K, for life (`rules/life.ts`). */
const warming = (
  s: Readonly<BodyStateValues>,
  air: BodyStateValues['air'],
  f: BodyFixed,
  c: StepContext,
) => groundTemperature({ ...s, air }, f, c) - groundTemperature(s, f, c);

/** Ends an episode at `end`: its line, and what it leaves. */
function finish(
  rule: EpisodeRule,
  s: Readonly<BodyStateValues>,
  c: StepContext,
  end: number,
  years: number | undefined,
  { now, log, set }: EpisodeTools,
): void {
  const lasting = rule.lasting?.(s, now(), end);
  const warmed = lasting?.air && s.waterState === 'liquid' ? warming(s, lasting.air, now(), c) : 0;
  const data = {
    ...(years !== undefined ? { years } : {}),
    ...(warmed >= WARMED_TOLD ? { warmed } : {}),
  };
  log(`${rule.kind}-ended`, end, rule.ended(), Object.keys(data).length > 0 ? data : undefined);
  if (lasting) set(lasting);
}

/**
 * The episodes of one step, for the rules that apply to the body: `s` is its values, which `tools`
 * changes. One begun in an earlier step first ends at its date if that has come; then, if the rule's
 * `when` holds, new ones begin and end as drawn. One going on at the end of the step is left for the
 * processes to work out, and for the next step to end.
 */
export function runEpisodes(
  rules: readonly EpisodeRule[],
  s: Readonly<BodyStateValues>,
  c: StepContext,
  tools: EpisodeTools,
): void {
  const from = c.time - c.dt;
  for (const rule of rules) {
    let t = from;
    if (rule.active(s, from)) {
      const end = rule.endOf(s);
      if (end > c.time) {
        const cut = rule.cutShort?.(tools.now(), c);
        if (cut !== undefined) finish(rule, s, c, cut, undefined, tools);
        continue;
      }
      finish(rule, s, c, end, undefined, tools);
      t = end;
    }
    if (!rule.when(s, tools.now(), c, t > from)) continue;
    const rng = tools.rng(rule.kind);
    const earliest = rule.notBefore?.(tools.now()) ?? 0;
    const to = rule.until ? rule.until(tools.now(), t, c.time) : c.time;
    for (let n = 0; n < MAX_REPEATS; n++) {
      const start = t - (Math.log(1 - next(rng)) * YEARS_PER_GYR) / rule.perGyr;
      const years = range(rng, ...rule.lasts);
      if (!(start < to)) break;
      if (start < earliest) {
        t = start;
        continue;
      }
      if (rule.forGood?.when(s, tools.now())) {
        tools.log(rule.forGood.event, start, rule.forGood.changes());
        break;
      }
      const end = start + years;
      tools.log(`${rule.kind}-began`, start, rule.began(s, start, end));
      if (end > c.time) break;
      finish(rule, s, c, end, years, tools);
      t = end;
    }
  }
}

// ---- Dated blows (S16c-29) --------------------------------------------------------------------------

/**
 * A mantle stripped by a giant impact, if its date has come (S16c-29): `lost` takes the rock and water
 * off the body (`bulkOf`), its surface water and air go in the same share, and its ground is new.
 */
export function stripMantle(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  { log }: Pick<EpisodeTools, 'log'>,
): void {
  const blow = f.giantImpact;
  if (blow?.stripped === undefined || blow.time > c.time || (s.lost.rock ?? 0) > 0) return;
  const kept = 1 - blow.stripped;
  const air: BodyStateValues['air'] = {};
  for (const gas of Object.keys(s.air) as (keyof typeof air)[]) air[gas] = s.air[gas]! * kept;
  const off = strippedOff(f.ingredients, blow.stripped);
  // A body that joined after the blow is stripped from the start.
  const time = Math.max(blow.time, c.time - c.dt);
  log(
    'mantle-stripped',
    time,
    {
      lost: { ...s.lost, ...off },
      water: s.water * kept,
      air,
      co2Ground: s.co2Ground * kept,
      renewedAt: time,
      clearedAt: time,
      craters: 0,
      shownCraters: 0,
      bareCraters: 0,
    },
    { stripped: blow.stripped },
  );
}

// ---- The summary's list -----------------------------------------------------------------------------

/** A body's episodes, from its log (S16c-23), oldest first. */
export function episodesOf(
  bodyId: EpisodeFacts['bodyId'],
  entries: readonly HistoryEntry[],
): EpisodeFacts[] {
  const out: EpisodeFacts[] = [];
  for (const { event, time, stage } of entries) {
    if (stage !== 'evolution') continue;
    for (const { kind } of EPISODE_RULES) {
      if (event === `${kind}-began`) out.push({ bodyId, kind, start: time });
      else if (event === `${kind}-ended`) {
        const open = out.find((e) => e.kind === kind && e.end === undefined);
        if (open) open.end = time;
      }
    }
  }
  return out;
}
