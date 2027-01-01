/**
 * The present day's traits and processes going on today (S16c-19, S16c-20 in
 * planning/sprint-16c.md): what a world's history says that its surface type doesn't.
 *
 * The split with `presentDay.ts`: `presentDay` gives each body's physical facts from its own last
 * values (surface, air, ocean, volcanism, life, surface age) and leaves `traits` and `ongoing`
 * empty; `traitStep`, once every body has its world, gathers both here, reading each body's values,
 * its facts, its last step and its neighbours. It is the one place traits and processes are made.
 *
 * - **Traits** (`traitsOf`), in `WORLD_TRAITS` order: tides (`resonant`, `tidally-heated`,
 *   `heated-once`), layering, coatings (S16c-17: `dark-leading` and `dark-trailing` from
 *   `BodyFixed.coating`, `sulfur-stained` beside a volcanic inner neighbour), `hazy`,
 *   `extreme-seasons` (S16c-21), `thawed` (S16c-15), `ice-stripped` (S16c-14), and the branching
 *   events' (`storyTraits`).
 * - **Processes going on today** (`ongoingOf`), in `ONGOING_PROCESSES` order: the rate-based ones,
 *   from how the last step changed the values, and those drawn by duty cycle (`DUTY_CYCLES`).
 * - **Duty-cycle draws** (S16c-7, S16c-20) are defined here, each on its own stream,
 *   `purposeRng(stage6, body, 'ongoing')` forked by the process, so a draw added later moves nothing
 *   else. Their result is part of the body's state (methane in the air, which the deposits read and
 *   the log must replay), so `evolveBody` makes them after its last step, through `dutyCycleDraws`;
 *   `traitStep` itself draws nothing.
 */

import { DEG } from '../../../foundation/math/units';
import {
  ONGOING_PROCESSES,
  WORLD_TRAITS,
  type BodyId,
  type OngoingProcess,
  type WorldFacts,
  type WorldTrait,
} from '../../../model/system/body';
import { next, type Rng } from '../../../foundation/math/rng';
import type { WorkingSystem } from '../types';
import { basinsOn, floodedShare, isHeavilyBombarded } from './craters';
import {
  HAZE_METHANE,
  hasSeas,
  hasSurface,
  isCryovolcanic,
  isOverturning,
  isSnowball,
  MOLTEN_SURFACE,
  surfaceVolcanic,
} from './processes';
import { methaneToday, ownVapour, THICK_AIR } from './ices';
import { presentDay } from './presentDay';
import { oxygenFading } from './rules/life';
import type { BodyStateValues } from '../../../model/system/record';
import { EARTH_OCEAN, isGiant, startOf, tidalHeatAt, type BodyFixed } from './state';

/** Tidal heat today at least this, relative to Earth's interior heat, makes a body `tidally-heated`. */
export const TIDAL_TRAIT = 0.1;
/**
 * A body that lost at least this share of its starting water and ices to space is `ice-stripped`
 * (S16c-14): rock shows.
 */
export const STRIPPED_SHARE = 0.5;
/**
 * A rate-based process is going on today (S16c-7, S16c-20) while what it takes away is falling and
 * would be gone within this many years at the last step's rate.
 */
export const ONGOING_HORIZON = 5e8;
/**
 * Seasons are extreme (S16c-21) on an orbit at least this eccentric (the light at periapsis
 * (1 + e)² / (1 − e)² = 3.4 times that at apoapsis; Williams & Pollard 2002, Int. J. Astrobiology
 * 1, 61)…
 */
export const SEASONS_E = 0.3;
/**
 * …or with an axial tilt between these, rad (Uranus 98°), so the poles face the star in turn; either
 * under air thinner than `THICK_AIR`, which would carry the heat round (Dressing et al. 2010).
 */
export const SEASONS_TILT: readonly [number, number] = [40 * DEG, 140 * DEG];

/** The last step's start and length (`BodyHistory.last`), and since when its water is as it is, if it
 * changed in it, for the rate-based processes. */
export type LastStep = { values: Readonly<BodyStateValues>; dt: number; turned?: number };

/** What a body's neighbours and the system's history say of it: `traitStep` works these out. */
export interface Surroundings {
  /** Its nearest stepped inner neighbour round the same planet is volcanic today (S16c-17). */
  sulfurStained?: boolean;
  /** Frozen at turnoff, liquid at some time since (`ws.thawed`, S16c-15, S16c-47). */
  thawed?: boolean;
}

const LAYERING_TRAIT = {
  mixed: 'unlayered',
  partial: 'partly-layered',
  layered: 'layered',
} as const satisfies Record<NonNullable<BodyStateValues['layering']>, WorldTrait>;

/**
 * Whether a body's air holds a methane haze today (S16c-16): methane of at least `HAZE_METHANE`, the
 * same haze that darkens its albedo, over a surface that keeps air.
 */
export const isHazy = (s: Readonly<BodyStateValues>): boolean =>
  !s.airless && s.envelope <= 0 && (s.air.methane ?? 0) >= HAZE_METHANE;

/**
 * Whether a body lost at least `STRIPPED_SHARE` of the water and ices it started with to space
 * (S16c-14). `f` may be the body now (`bulkOf`) or as it joined.
 */
export function isIceStripped(s: Readonly<BodyStateValues>, f: BodyFixed): boolean {
  // A stripped mantle's water went with its rock (S16c-29).
  if ((s.lost.rock ?? 0) > 0) return false;
  const { water, ices } = startOf(f).ingredients;
  const lost = (s.lost.water ?? 0) + (s.lost.ices ?? 0);
  return water + ices > 0 && lost >= STRIPPED_SHARE * (water + ices);
}

/**
 * Whether a body has extreme seasons (S16c-21): a solid surface under air thinner than `THICK_AIR`,
 * on an orbit round the star of e ≥ `SEASONS_E` (a moon's planet's, `BodyFixed.e`) or with a tilt
 * in `SEASONS_TILT`. A locked body's tilt is 0, and so is a large moon's (`BodyFixed.tilt`).
 */
export function hasExtremeSeasons(world: WorldFacts, f: BodyFixed): boolean {
  if (world.surface === 'gaseous' || world.surface === 'hycean') return false;
  if (!((world.atmosphere.pressure ?? 0) < THICK_AIR)) return false;
  const [from, to] = SEASONS_TILT;
  return f.e >= SEASONS_E || (f.tilt >= from && f.tilt <= to);
}

/**
 * A body's traits today (S16c-19), in `WORLD_TRAITS` order, from its last values, its facts (`f`,
 * the body now), its world and `around`: `resonant` in a chain that holds; `tidally-heated` with
 * tidal heat today of at least `TIDAL_TRAIT`; `heated-once` if it had that much until its chain
 * broke, and has no longer; an icy body's layering, but not under an envelope, nor on a body stripped
 * to rock (S16c-47); its coatings (S16c-17), but under a haze, which
 * hides the ground; `hazy`; `extreme-seasons`; `thawed` without an envelope; `ice-stripped`. `age`
 * is the star's. Pure.
 */
export function traitsOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  world: WorldFacts,
  age: number,
  around: Surroundings = {},
): WorldTrait[] {
  const has = new Set<WorldTrait>();
  const brokenAt = f.chain?.brokenAt;
  if (f.chain && brokenAt === undefined) has.add('resonant');
  const heated = tidalHeatAt(f, age) >= TIDAL_TRAIT;
  if (heated) has.add('tidally-heated');
  if (!heated && brokenAt !== undefined && tidalHeatAt(f, brokenAt) >= TIDAL_TRAIT) {
    has.add('heated-once');
  }
  const stripped = isIceStripped(s, f);
  // Rock left by itself has no layers of rock and ice, and nobody sees those under an envelope.
  if (s.layering !== undefined && s.envelope <= 0 && !(stripped && !f.icy)) {
    has.add(LAYERING_TRAIT[s.layering]);
  }
  const hazy = isHazy(s);
  const ground = !isGiant(f) && s.envelope <= 0 && !hazy;
  if (ground && f.coating?.leading) has.add('dark-leading');
  if (ground && f.coating?.trailing) has.add('dark-trailing');
  if (ground && around.sulfurStained) has.add('sulfur-stained');
  if (hazy) has.add('hazy');
  if (hasExtremeSeasons(world, f)) has.add('extreme-seasons');
  if (around.thawed && s.envelope <= 0) has.add('thawed');
  if (stripped) has.add('ice-stripped');
  for (const t of storyTraits(s, f, age)) has.add(t);
  return WORLD_TRAITS.filter((t) => has.has(t));
}

/**
 * A planet knocked over by its giant impact shows it from this tilt, rad: more than a planet spinning
 * up quietly gets (its tilts are normal with a spread of 12°, so 1% of them are past this).
 */
export const KNOCKED_TILT = 30 * DEG;
/** This many years of seas, and none today, make a body `once-wet` (S16c-46). */
export const ONCE_WET_YEARS = 1e8;
/**
 * A locked moon whose basins are mostly on one side is `two-faced` (S16c-39): the ground facing its
 * planet stayed hot under the young planet's glow and kept a thinner crust, so lava filled its basins
 * and not the far side's (Roy, Wright & Sigurdsson 2014, ApJ 788, L42, on the Moon). So a moon a giant
 * impact threw off, melted through, with at least this many basins flooded; fewer may lie anywhere.
 */
export const TWO_FACED_BASINS = 3;

/**
 * The traits of sprint 16c's branching events (S16c-25 to S16c-29, S16c-45, S16c-46): what a giant
 * impact left, while the ground it left is still there; tilts; snowballs and overturns that ended;
 * fields; cryovolcanoes; a wet past; and extinctions.
 */
function storyTraits(s: Readonly<BodyStateValues>, f: BodyFixed, age: number): WorldTrait[] {
  const out: WorldTrait[] = [];
  if (isGiant(f)) return out;
  const left = f.giantImpact?.outcome;
  if (left === 'stripped-mantle') out.push('stripped-mantle');
  if (left === 'knocked-over' && !f.locked && f.tilt >= KNOCKED_TILT) out.push('knocked-over');
  if (f.chaoticTilt) out.push('chaotic-tilt');
  if (!hasSurface(s, f)) return out;
  if (left === 'two-faced' && s.clearedAt <= f.giantImpact!.time) out.push('two-faced');
  const nearSide = f.role === 'moon' && f.origin === 'impact' && f.locked && s.melt === 'full';
  if (nearSide && !f.icy && basinsOn(s, f, age, age) * floodedShare(s) >= TWO_FACED_BASINS) {
    out.push('two-faced');
  }
  const frozen = isSnowball(s, age);
  if (s.snowballs > (frozen ? 1 : 0)) out.push('snowball-past');
  if (s.overturns > (isOverturning(s, age) ? 1 : 0)) out.push('overturned');
  if (s.field) out.push('magnetic-field');
  else if (s.fieldEnded !== undefined) out.push('dead-field');
  if (isCryovolcanic(s, f, age)) out.push('cryovolcanic');
  if (s.wetYears >= ONCE_WET_YEARS && !hasSeas(s, age)) out.push('once-wet');
  if (s.lifeResets > 0) out.push('life-reset');
  return out;
}

// ---- Processes going on today (S16c-7, S16c-20) -----------------------------------------------------

/**
 * A process drawn by duty cycle at the present day (S16c-7): `draw` changes the body's values, or
 * not, from the stream it is given (made only if it draws), and `on` says from the last values
 * whether it is going on.
 */
export interface DutyCycle {
  process: OngoingProcess;
  draw(
    s: Readonly<BodyStateValues>,
    f: BodyFixed,
    rng: () => Rng,
    age: number,
  ): Partial<BodyStateValues> | undefined;
  on(s: Readonly<BodyStateValues>): boolean;
}

/**
 * Flood basalts (S16c-26): the share of the time one is erupting on a rocky body whose volcanoes reach
 * its surface. Earth has had one every 25 million years or so, most of its lava out within a million
 * (Courtillot & Renne 2003, C. R. Geoscience 335, 113).
 */
export const FLOOD_BASALT_DUTY = 1 / 25;
/**
 * Plumes (S16c-45): the share of the time a cryovolcanic body has one, from the only count there is:
 * Hubble saw signs of one on Europa in 3 of 10 transits (Sparks et al. 2016, ApJ 829, 121; doubted
 * since). Enceladus's have been there at every look since 2005, so they may be commoner. To tune.
 */
export const PLUME_DUTY = 0.3;

/** The duty-cycle processes, in `ONGOING_PROCESSES` order. */
export const DUTY_CYCLES: readonly DutyCycle[] = [
  {
    // Methane resupplied from inside (S16c-16): nothing else puts methane in stage 6's air.
    process: 'methane-outgassing',
    draw: (s, f, rng) => {
      const air = methaneToday(s, f, rng);
      return air ? { air } : undefined;
    },
    on: (s) => (s.air.methane ?? 0) > 0,
  },
  {
    process: 'flood-basalt',
    draw: (s, f, rng) =>
      !f.icy && surfaceVolcanic(s, f) && s.surfaceTemperature < MOLTEN_SURFACE
        ? next(rng()) < FLOOD_BASALT_DUTY
          ? { floodBasalt: true }
          : undefined
        : undefined,
    on: (s) => s.floodBasalt,
  },
  {
    process: 'plumes',
    draw: (s, f, rng, age) =>
      isCryovolcanic(s, f, age) && next(rng()) < PLUME_DUTY ? { plumes: true } : undefined,
    on: (s) => s.plumes,
  },
];

/**
 * The duty-cycle draws at the present day (S16c-20), on a body's last values: each process's from
 * `streamOf(process)`, which `evolveBody` makes as `<body>/ongoing/<process>`. Returns what they
 * changed, or undefined.
 */
export function dutyCycleDraws(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  streamOf: (process: OngoingProcess) => Rng,
  age: number,
): Partial<BodyStateValues> | undefined {
  let changes: Partial<BodyStateValues> | undefined;
  for (const duty of DUTY_CYCLES) {
    const out = duty.draw({ ...s, ...changes }, f, () => streamOf(duty.process), age);
    if (out) changes = { ...changes, ...out };
  }
  return changes;
}

/** Whether `now` is falling from `before` fast enough to be gone within `ONGOING_HORIZON`. */
function goingSoon(before: number, now: number, dt: number): boolean {
  if (!(now > 0) || !(before > now) || !(dt > 0)) return false;
  return now / ((before - now) / dt) < ONGOING_HORIZON;
}

/**
 * The processes going on today (S16c-7, S16c-20), in `ONGOING_PROCESSES` order. Rate-based, from
 * how the values changed over the last step (`last`: its start and length), each only while it
 * would be gone within `ONGOING_HORIZON` at that rate:
 * - `ice-vaporising`: surface ice and the `ices` left, on a body whose own vapour decides its water's
 *   fate (`ownVapour`), falling;
 * - `water-escaping`: water as vapour or seas, falling (steam escaping, an ocean boiling away);
 * - `envelope-escaping`: a hydrogen envelope, falling.
 * `heavy-bombardment` (S16c-40) while the rain where the body is at `age`, the star's, is over
 * `HEAVY_NOW` times the Moon's today (`isHeavilyBombarded`). `snowball` and `overturn` (S16c-23) while
 * the episode that began last has not ended at `age`. Each of `DUTY_CYCLES` that is on. And
 * `oxygen-fading` (S16c-30) while the oxygen of life that has ended is still in the air.
 */
export function ongoingOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  last: LastStep | undefined,
  age?: number,
): OngoingProcess[] {
  const has = new Set<OngoingProcess>();
  if (age !== undefined && hasSurface(s, f) && isHeavilyBombarded(f, age)) {
    has.add('heavy-bombardment');
  }
  if (last) {
    const { values: b, dt, turned = dt } = last;
    const { ices } = startOf(f).ingredients;
    const iceOf = (v: Readonly<BodyStateValues>) =>
      (v.waterState === 'ice' ? v.water * EARTH_OCEAN : 0) + Math.max(0, ices - (v.lost.ices ?? 0));
    if (s.waterState === 'ice' && ownVapour(s, f) && goingSoon(iceOf(b), iceOf(s), dt)) {
      has.add('ice-vaporising');
    }
    const wet = s.waterState === 'vapour' || s.waterState === 'liquid';
    if (wet && goingSoon(b.water, s.water, turned)) has.add('water-escaping');
    if (goingSoon(b.envelope, s.envelope, dt)) has.add('envelope-escaping');
  }
  if (age !== undefined && isSnowball(s, age)) has.add('snowball');
  if (age !== undefined && isOverturning(s, age)) has.add('overturn');
  for (const duty of DUTY_CYCLES) if (duty.on(s)) has.add(duty.process);
  if (age !== undefined && oxygenFading(s, age)) has.add('oxygen-fading');
  return ONGOING_PROCESSES.filter((p) => has.has(p));
}

/**
 * `world` with its traits and processes going on today (S16c-19, S16c-20), for one body alone or
 * with what `traitStep` found round it.
 */
export function withStory(
  world: WorldFacts,
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
  last?: LastStep,
  around: Surroundings = {},
): WorldFacts {
  return {
    ...world,
    traits: traitsOf(s, f, world, age, around),
    ongoing: ongoingOf(s, f, last, age),
  };
}

/**
 * A body's present-day world alone (S15-31, S16c-19): `presentDay` with the traits and processes it
 * has without its neighbours. For the tests and hand-made bodies.
 */
export function worldAlone(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
  last?: LastStep,
): WorldFacts {
  return withStory(presentDay(s, f, age), s, f, age, last);
}

/** What `traitStep` needs of each stepped body beside its values: the body now, and its last step. */
export interface SteppedFacts {
  fixed: BodyFixed;
  last?: LastStep;
}

/**
 * The traits step (S16c-19), after every stepped body has its present-day world: each world gains
 * its traits and processes going on today, from its values (`ws.states`), `bodies` (each one's
 * facts now and last step), `ws.thawed` and its neighbours: a moon whose nearest stepped inner
 * neighbour round the same planet is volcanic today is `sulfur-stained` (Europa beside Io: Carlson
 * et al. 2009). Changes nothing but `worlds`; draws nothing.
 */
export function traitStep(
  ws: WorkingSystem,
  bodies: ReadonlyMap<BodyId, SteppedFacts>,
): WorkingSystem {
  const age = ws.star!.age;
  const thawed = new Set(ws.thawed ?? []);
  // Stepped moons with a world, by planet, outward.
  const byPlanet = new Map<BodyId, { id: BodyId; a: number }[]>();
  for (const m of ws.moons) {
    if (!ws.worlds[m.id]) continue;
    const list = byPlanet.get(m.planetId) ?? [];
    list.push({ id: m.id, a: m.a });
    byPlanet.set(m.planetId, list);
  }
  const innerOf = new Map<BodyId, BodyId>();
  for (const list of byPlanet.values()) {
    list.sort((p, q) => p.a - q.a);
    for (let k = 1; k < list.length; k++) innerOf.set(list[k]!.id, list[k - 1]!.id);
  }
  const worlds: WorkingSystem['worlds'] = {};
  for (const [id, world] of Object.entries(ws.worlds) as [BodyId, WorldFacts][]) {
    const facts = bodies.get(id);
    const s = ws.states[id];
    if (!facts || !s) {
      worlds[id] = world;
      continue;
    }
    const inner = innerOf.get(id);
    const around: Surroundings = {
      sulfurStained: inner !== undefined && ws.worlds[inner]!.volcanic,
      thawed: thawed.has(id),
    };
    worlds[id] = withStory(world, s, facts.fixed, age, facts.last, around);
  }
  return { ...ws, worlds };
}
