/**
 * Wide binaries (S16b-2, S16b-6 to S16b-8 in planning/sprint-16b.md): the companion star, drawn
 * last in stage 1 from a stream of its own, the zone round the main star its pull leaves stable,
 * and the Kozai effect it may have on the outermost planet, a step of stage 4.
 *
 * Distances in AU, masses in solar masses, times in years, as in every stage.
 */

import { next, range, type Rng } from '../../foundation/math/rng';
import { TWO_PI } from '../../foundation/math/units';
import type { BodyId } from '../../model/system/body';
import { starFor } from './cloud';
import { purposeRng } from './seed';
import { MIN_ORBIT_GAP_HILL, mutualHillRadius } from './spacing';
import type { CompanionFacts, HistoryEntry, StarFacts, StarType } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/**
 * The chance of a companion between 100 and 1 000 AU, by the main star's type (S16b-2): about 20%
 * of all systems (20.2% by the type mix), more round F stars, fewer round M dwarfs (Raghavan et
 * al. 2010; Moe and Di Stefano 2017). G 0.22 and K 0.18 in the plan, raised to bring the share
 * up from 18.4% (S16b-30).
 */
export const COMPANION_CHANCE: Readonly<Record<StarType, number>> = {
  F: 0.3,
  G: 0.24,
  K: 0.2,
  M: 0.14,
};
/** The mass ratio m_c/m★, uniform: flat for wide pairs (Raghavan 2010). */
export const COMPANION_MASS_RATIO = [0.1, 1] as const;
/**
 * No companion is lighter than this, M☉: the least mass that burns hydrogen (S16b-30). Round the
 * lightest M dwarfs the mass ratio's lower end rises to meet it.
 */
export const MIN_COMPANION_MASS = 0.08;
/** The separation, AU: log-uniform (Öpik's law). */
export const COMPANION_A = [100, 1000] as const;
/** Its eccentricity is uniform in [0, min(this, 1 − MIN_COMPANION_PERIAPSIS / a)]… */
export const MAX_COMPANION_E = 0.7;
/** …so it never comes closer than this, AU, and the stable zone is never under about 10 AU. */
export const MIN_COMPANION_PERIAPSIS = 60;

/** Everything round the main star keeps its whole orbit within this share of the stable limit (S16b-6). */
export const STABLE_SHARE = 0.9;

/** The Kozai effect needs a mutual inclination between this and 180° less it (S16b-8). */
export const KOZAI_MIN_INCLINATION = Math.acos(Math.sqrt(3 / 5));
/** The outermost planet is decoupled from its neighbour at this period ratio or more. */
export const KOZAI_DECOUPLED_RATIO = 4;
/**
 * Where everything else allows it, the effect takes hold at this chance, standing for what
 * suppresses it and isn't modelled: relativity, the star's oblateness, a massive disk.
 */
export const KOZAI_CHANCE = 0.5;
/** The stretched eccentricity stays below this. */
export const MAX_E_KOZAI = 0.9;

// ---- The companion ----------------------------------------------------------------------------

/** The companion's body ID (S16b-9). */
export const COMPANION_ID: BodyId = 'gen-companion';

/** Its name, "<star> B". */
export const companionName = (starName: string) => `${starName} B`;

/** The type of a main-sequence star of this mass (the ranges of S13-10, from below). */
export function starTypeOf(mass: number): StarType {
  if (mass < 0.6) return 'M';
  if (mass < 0.9) return 'K';
  if (mass < 1.06) return 'G';
  return 'F';
}

/**
 * Holman and Wiegert (1999, AJ 117, 621) eq. 1: the critical semi-major axis of S-type orbits
 * round one star of a binary at separation `a` and eccentricity `e`, with μ = m_c/(m★ + m_c), in
 * the units of `a` (S16b-6). Valid for 0.1 ≤ μ ≤ 0.9 and e ≤ 0.8; within 4% of their integrations
 * typically, 11% at worst.
 */
export function stableLimit(a: number, e: number, mu: number): number {
  return a * (0.464 - 0.38 * mu - 0.631 * e + 0.586 * mu * e + 0.15 * e * e - 0.198 * mu * e * e);
}

/** The farthest, AU, any orbit round the main star may reach: `STABLE_SHARE` of the stable limit. */
export function stableReach(star: Pick<StarFacts, 'companion'>): number {
  return star.companion ? STABLE_SHARE * star.companion.stableLimit : Infinity;
}

/**
 * Stage 1's last draw (S16b-2), from its own stream `rng` (`purposeRng(stage, STAR_ID,
 * 'companion')`), so a system without a companion is unchanged. Every number is drawn whether or
 * not there is one. `name` is the main star's; `cloudStage` gives it only once there is a companion.
 */
export function drawCompanion(rng: Rng, star: StarFacts, name = ''): CompanionFacts | undefined {
  const has = next(rng) < COMPANION_CHANCE[star.type];
  const qMin = Math.min(1, Math.max(COMPANION_MASS_RATIO[0], MIN_COMPANION_MASS / star.mass));
  const q = range(rng, qMin, COMPANION_MASS_RATIO[1]);
  const [aMin, aMax] = COMPANION_A;
  const a = aMin * (aMax / aMin) ** next(rng);
  const e = next(rng) * Math.min(MAX_COMPANION_E, 1 - MIN_COMPANION_PERIAPSIS / a);
  const i = Math.acos(range(rng, -1, 1));
  const node = range(rng, 0, TWO_PI);
  const periapsis = range(rng, 0, TWO_PI);
  const meanAnomaly = range(rng, 0, TWO_PI);
  if (!has) return undefined;
  const mass = q * star.mass;
  const type = starTypeOf(mass);
  // At the main star's age; lighter, so still on the main sequence.
  const facts = starFor(type, mass, star.age, star.metallicity, star.earlyHeat, star.elements);
  return {
    id: COMPANION_ID,
    name: companionName(name),
    type,
    mass,
    luminosity: facts.luminosity,
    radius: facts.radius,
    temperature: facts.temperature,
    a,
    e,
    i,
    node,
    periapsis,
    meanAnomaly,
    stableLimit: stableLimit(a, e, mass / (star.mass + mass)),
  };
}

// ---- The Kozai effect ---------------------------------------------------------------------------

/** Years for an orbit of `a` AU round `mass` M☉. */
const periodOf = (a: number, mass: number) => Math.sqrt(a ** 3 / mass);

/**
 * The Kozai time, years (Kiseleva, Eggleton and Mikkola 1998; Takeda and Rasio 2005):
 * (2/3π)·(P_b²/P_p)·(M_tot/m_c)·(1 − e_b²)^(3/2), for a planet at `aPlanet` AU round a star of
 * `starMass` with a companion of `companion`.
 */
export function kozaiTime(
  aPlanet: number,
  starMass: number,
  companion: Pick<CompanionFacts, 'a' | 'e' | 'mass'>,
): number {
  const total = starMass + companion.mass;
  const pb = periodOf(companion.a, total);
  const pp = periodOf(aPlanet, starMass);
  return (
    (2 / (3 * Math.PI)) *
    ((pb * pb) / pp) *
    (total / companion.mass) *
    (1 - companion.e ** 2) ** 1.5
  );
}

/** The greatest eccentricity of a Kozai cycle from a round orbit at mutual inclination `iM`. */
export function kozaiMaxEccentricity(iM: number): number {
  return Math.sqrt(Math.max(0, 1 - (5 / 3) * Math.cos(iM) ** 2));
}

type Vec = { x: number; y: number; z: number };
/** The pole of an orbit tilted `i` from the map's plane with its node at `lan`, in map axes. */
const poleOf = (i: number, lan: number): Vec => ({
  x: Math.sin(i) * Math.sin(lan),
  y: -Math.sin(i) * Math.cos(lan),
  z: Math.cos(i),
});
const dot = (p: Vec, q: Vec) => p.x * q.x + p.y * q.y + p.z * q.z;

/**
 * A planet's orbit turned by the Kozai cycle (S16b-8): e from `e0` to `e`, the inclination to the
 * binary's plane moved so that √(1 − e²)·cos i_m is kept, the pole staying on the same side of the
 * binary's pole. Returns the map-frame inclination and node, and the mutual inclinations.
 */
export function kozaiTilt(
  planet: { i: number; lan: number; e0: number; e: number },
  binary: { i: number; node: number },
): { i: number; lan: number; iMutual0: number; iMutual: number } {
  const b = poleOf(binary.i, binary.node);
  const p = poleOf(planet.i, planet.lan);
  const c0 = Math.max(-1, Math.min(1, dot(p, b)));
  const c = Math.max(
    -1,
    Math.min(1, (Math.sqrt(1 - planet.e0 ** 2) * c0) / Math.sqrt(1 - planet.e ** 2)),
  );
  // The planet's pole, less its part along the binary's: the direction it tilts towards.
  let u = { x: p.x - c0 * b.x, y: p.y - c0 * b.y, z: p.z - c0 * b.z };
  const len = Math.hypot(u.x, u.y, u.z);
  if (len < 1e-12) {
    // Along the binary's pole: no Kozai cycle, so no tilt to keep. Any direction will do.
    const ref = Math.abs(b.z) < 0.9 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
    u = {
      x: ref.x - b.x * dot(ref, b),
      y: ref.y - b.y * dot(ref, b),
      z: ref.z - b.z * dot(ref, b),
    };
  }
  const n = Math.hypot(u.x, u.y, u.z);
  const s = Math.sqrt(1 - c * c);
  const q = {
    x: c * b.x + (s * u.x) / n,
    y: c * b.y + (s * u.y) / n,
    z: c * b.z + (s * u.z) / n,
  };
  const i = Math.acos(Math.max(-1, Math.min(1, q.z)));
  const lan = Math.atan2(q.x, -q.y);
  return { i, lan: lan < 0 ? lan + TWO_PI : lan, iMutual0: Math.acos(c0), iMutual: Math.acos(c) };
}

/**
 * Every planet's whole orbit inside the stable zone (S16b-6, S16b-33), in stage 4 after
 * `settleEccentricities`: the disk ends at `stableReach`, but a planet that formed near the edge, or
 * moved out, may reach past it. Its e is lowered to fit (logged `held`, with e before and after), or
 * if even a round orbit wouldn't fit it is thrown out by the companion (`companion-ejected`), unless
 * only `minPlanets` remain, when it is moved in to fit (`held`, with a before and after). No draws.
 */
export function holdInStableZone(ws: WorkingSystem, minPlanets = 2): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('holdInStableZone: the star and disk are not made yet');
  const reach = stableReach(star);
  if (!ws.bodies.some((b) => b.a * (1 + b.e) > reach)) return ws;
  const fit = 1 - 1e-9;
  const history = { ...ws.history };
  const log = (id: BodyId, e: HistoryEntry) => {
    history[id] = [...(history[id] ?? []), e];
  };
  let bodies = [...ws.bodies].sort((p, q) => p.a - q.a);
  const removed = [...ws.removed];
  // Outermost first, so a throw-out counts against the planets that remain.
  for (const b of [...bodies].reverse()) {
    if (b.a * (1 + b.e) <= reach) continue;
    const time = Math.max(disk.lifetime, b.formedTime);
    let next: WorkingBody | null;
    if (b.a * fit < reach) {
      const e = (reach / b.a - 1) * fit;
      log(b.id, entry(time, 'held', { eFrom: b.e, eTo: e, limit: reach }));
      next = { ...b, e };
    } else if (bodies.length > minPlanets) {
      log(b.id, entry(time, 'companion-ejected', { a: b.a, limit: reach }));
      removed.push(b);
      next = null;
    } else {
      const a = (reach / (1 + b.e)) * fit;
      log(b.id, entry(time, 'held', { aFrom: b.a, aTo: a, limit: reach }));
      next = { ...b, a };
    }
    bodies = next ? bodies.map((x) => (x === b ? next : x)) : bodies.filter((x) => x !== b);
  }
  return { ...ws, bodies, removed, history };
}

const totalOf = (b: WorkingBody) =>
  b.mass.iron + b.mass.rock + b.mass.water + b.mass.ices + b.mass.gas;

/** The outermost planet's Kozai draws (S16b-8), from `purposeRng(stage, planet, 'kozai')`. */
export interface KozaiDraws {
  /** Against `KOZAI_CHANCE`. */
  u: number;
  /** The cycle's phase. */
  phase: number;
  /** The planet's node in the map's frame, which the mutual inclination needs (S16b-31). */
  lan: number;
}

export function drawKozai(rng: Rng): KozaiDraws {
  return { u: next(rng), phase: range(rng, 0, TWO_PI), lan: range(rng, 0, TWO_PI) };
}

const entry = (
  time: number,
  event: string,
  data: NonNullable<HistoryEntry['data']>,
): HistoryEntry => ({
  stage: 'migration',
  time,
  event,
  data,
});

/**
 * Stage 4's Kozai step (S16b-8), after `settleEccentricities` and before `roundCloseOrbits`. Only
 * in a binary, and only for the outermost planet, which takes its node from this step (S16b-31).
 * When its mutual inclination with the companion lies between 39.2° and 140.8°, it is decoupled
 * from its neighbour (period ratio ≥ `KOZAI_DECOUPLED_RATIO`), the Kozai time is under the star's
 * age and the draw succeeds, its e is set to a phase of the cycle, `e_max·|sin φ|` (at most
 * `MAX_E_KOZAI`), its tilt following. If its whole orbit then comes within `MIN_ORBIT_GAP_HILL` of
 * its neighbour's, or leaves the stable zone, it is ejected (`kozai-ejected`); in a system of
 * `minPlanets` its e is instead cut to the most that fits (S16b-32). A cycle that wouldn't raise e
 * changes nothing. `rng` is the stage's stream. Bodies must go outward.
 */
export function kozaiStep(ws: WorkingSystem, rng: Rng, minPlanets = 2): WorkingSystem {
  const outer = [...ws.bodies].sort((p, q) => p.a - q.a).at(-1);
  if (!ws.star?.companion || !outer) return ws;
  return applyKozai(ws, drawKozai(purposeRng(rng, outer.id, 'kozai')), minPlanets);
}

/** `kozaiStep` with its draws given, for tests. */
export function applyKozai(ws: WorkingSystem, d: KozaiDraws, minPlanets = 2): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('kozaiStep: the star and disk are not made yet');
  const companion = star.companion;
  const sorted = [...ws.bodies].sort((p, q) => p.a - q.a);
  const outer = sorted.at(-1);
  if (!companion || !outer) return ws;
  const placed: WorkingBody = { ...outer, lan: d.lan };
  const bodies = sorted.map((b) => (b === outer ? placed : b));
  const done = (): WorkingSystem => ({ ...ws, bodies });

  const inner = sorted.at(-2);
  const tilt0 = kozaiTilt(
    { i: outer.i, lan: d.lan, e0: outer.e, e: outer.e },
    { i: companion.i, node: companion.node },
  );
  const iM = tilt0.iMutual0;
  if (iM < KOZAI_MIN_INCLINATION || iM > Math.PI - KOZAI_MIN_INCLINATION) return done();
  const ratio = inner ? (outer.a / inner.a) ** 1.5 : Infinity;
  if (ratio < KOZAI_DECOUPLED_RATIO) return done();
  const tau = kozaiTime(outer.a, star.mass, companion);
  if (!(disk.lifetime + tau < star.age)) return done();
  if (!(d.u < KOZAI_CHANCE)) return done();
  let e = Math.min(MAX_E_KOZAI, kozaiMaxEccentricity(iM) * Math.abs(Math.sin(d.phase)));
  if (!(e > outer.e)) return done();

  // The most e that keeps the gap to the neighbour and the whole orbit in the stable zone.
  const reach = stableReach(star);
  const fits = (x: number) => {
    if (outer.a * (1 + x) > reach) return false;
    if (!inner) return true;
    const hill = mutualHillRadius(inner.a, totalOf(inner), outer.a, totalOf(outer), star.mass);
    return outer.a * (1 - x) - inner.a * (1 + inner.e) >= MIN_ORBIT_GAP_HILL * hill;
  };
  // A slow drift, which doesn't put off stage 5 (`settledTime`, S16b-61).
  const time = Math.min(star.age, Math.max(disk.lifetime, outer.formedTime) + tau);
  const history = { ...ws.history };
  if (!fits(e)) {
    if (ws.bodies.length > minPlanets) {
      history[outer.id] = [
        ...(history[outer.id] ?? []),
        entry(time, 'kozai-ejected', { from: outer.e, to: e, timescale: tau }),
      ];
      return {
        ...ws,
        bodies: bodies.filter((b) => b !== placed),
        removed: [...ws.removed, placed],
        history,
      };
    }
    const hill = inner
      ? mutualHillRadius(inner.a, totalOf(inner), outer.a, totalOf(outer), star.mass)
      : 0;
    const byGap = inner
      ? 1 - (inner.a * (1 + inner.e) + MIN_ORBIT_GAP_HILL * hill) / outer.a
      : Infinity;
    e = Math.min(e, byGap, reach / outer.a - 1) * (1 - 1e-9);
    if (!(e > outer.e)) return done();
  }
  const tilt = kozaiTilt(
    { i: outer.i, lan: d.lan, e0: outer.e, e },
    { i: companion.i, node: companion.node },
  );
  history[outer.id] = [
    ...(history[outer.id] ?? []),
    entry(time, 'kozai', {
      eFrom: outer.e,
      eTo: e,
      iFrom: outer.i,
      iTo: tilt.i,
      mutualFrom: tilt.iMutual0,
      mutualTo: tilt.iMutual,
      timescale: tau,
    }),
  ];
  const stretched: WorkingBody = { ...placed, e, i: tilt.i, lan: tilt.lan };
  return {
    ...ws,
    bodies: bodies.map((b) => (b === placed ? stretched : b)),
    history,
    kozai: outer.id,
  };
}
