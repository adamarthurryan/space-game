/**
 * Stage 4, migration: at most one event in the system's early history (S13-19), then the pairs
 * left too close are resolved (S13-20). A rule with odds, not a simulation (decision 592).
 *
 * The events:
 * - `none`: the planets stay where they formed.
 * - `compact-chain`: the planets inside the first giant (gas or ice) that formed within
 *   `CHAIN_REACH` times the water line drift inward
 *   and lock into a chain, each just outside the tightest of a few period ratios that the spacing
 *   rule allows (`CHAIN_WIDE`). Commoner round M dwarfs.
 * - `hot-giant`: the innermost gas giant settles close to the star, and the planets it passes
 *   are thrown out or swallowed.
 * - `grand-tack`: the innermost gas giant moves in and out again, and thins the planets near its
 *   path.
 *
 * After a giant has moved, the survivors' orbits are stirred (S13-21; the baseline e and i come
 * from stage 3). In a binary, every orbit is held inside the companion's stable zone and the outermost
 * planet may be stretched by the Kozai effect (`companion.ts`, S16b-8). Last, the tides round
 * close-in orbits (`roundCloseOrbits`, decision 643). Whether a body is thrown out or swallowed follows the Safronov number of the
 * larger body: Θ = v_esc² / 2v_orb² = (M / M*) (a / R); above 1 it ejects, below it collides,
 * and a collision adds the smaller's ingredients to the larger's.
 *
 * Every system keeps at least `MIN_PLANETS`: an event that would leave fewer is not chosen, the
 * thinning spares the heaviest, and a pair too close in a system of two is pushed apart instead.
 */

import { range, type Rng } from '../../foundation/math/rng';
import { AU_KM, DEG } from '../../foundation/math/units';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import type { BodyId } from '../../model/system/body';
import { holdInStableZone, kozaiStep } from './companion';
import { ECCENTRICITY_SCALE, MIN_PLANETS } from './cores';
import { EARTH_RADIUS_KM, radiusOf } from './physical';
import { bodyRng, purposeRng } from './seed';
import { circularisationTime, tidalRadius } from './tides';
import {
  EARTH_MASSES_PER_SUN,
  eccentricityDamping,
  minOuterDistance,
  spacingViolations,
} from './spacing';
import type { DiskFacts, HistoryEntry, MigrationKind, StarType } from '../../model/system/record';
import type { WorkingBody, WorkingSystem } from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/**
 * The odds of each event (the rest is `none`), by whether the system has a gas giant. Only a
 * system with one can have a giant event. Hot giants come out in about 3% of all systems (step 7b
 * of sprint 15, the user's choice: observed round ~1% of Sun-like stars; ~10% before, at 0.22), and
 * the other events with a giant took up the odds it gave back, in proportion (S13-19).
 */
export const MIGRATION_ODDS: Readonly<
  Record<'withGiant' | 'withoutGiant', Readonly<Partial<Record<MigrationKind, number>>>>
> = {
  withGiant: { 'compact-chain': 0.072, 'hot-giant': 0.065, 'grand-tack': 0.265 },
  withoutGiant: { 'compact-chain': 0.3 },
};
/** Chains are this much commoner round M dwarfs (S13-19). */
export const M_DWARF_CHAIN_BOOST = 1.5;

/** A chain's innermost planet stops this many times the disk's inner edge out. */
const CHAIN_START = [1.1, 1.8] as const;
/** Period ratios of a chain, tightest first; a planet takes the first the spacing rule allows. */
const CHAIN_RESONANCES = [5 / 4, 4 / 3, 3 / 2, 5 / 3, 2] as const;
/** Chance that a planet skips the tightest allowed ratio for the next. */
const CHAIN_SKIP = 0.3;
/**
 * …and ends this share of the ratio wide of it, uniform (step 16d of sprint 16c). Known pairs near a
 * first-order resonance mostly lie a per cent or two outside it, few inside: Kepler's small ones near
 * 3 : 2 crowd between 1.505 and 1.520 (Fabrycky et al. 2014, ApJ 790, 146, §4), as tides or the disk
 * push a pair that loses eccentricity apart (Lithwick & Wu 2012, ApJ 756, L11). A chain at the exact ratios
 * holds only with its angles set too, which these planets' aren't: some came apart within 1 000 years
 * (`npm run orbits`).
 */
export const CHAIN_WIDE = [0.01, 0.02] as const;
/**
 * The Rayleigh scale of e in a chain: the gas that moved its planets took most of their eccentricity
 * (stage 3's is drawn at `ECCENTRICITY_SCALE`). Known pairs near resonance have 0.018 (Hadden &
 * Lithwick 2014, ApJ 787, 80).
 */
export const CHAIN_E_SCALE = 0.018;
/**
 * A chain's planet stops where its sphere of influence is still this many times its radius. Closer
 * in, a light planet round a light star would have one smaller than itself, which the model refuses.
 */
export const CHAIN_MIN_SOI_RADII = 1.1;
/** Only planets that formed within this many times the water line join a chain. */
const CHAIN_REACH = 3;

/** A hot giant settles between these distances, AU, and never inside the disk's inner edge. */
const HOT_GIANT_A = [0.03, 0.1] as const;

/** A tacking giant turns round at this share of where it formed… */
const TACK_TURN = [0.25, 0.45] as const;
/** …and ends at this share of it. */
const TACK_FINAL = [0.8, 1.3] as const;
/** Planets between this share of the turning point and the giant's start are near its path… */
const TACK_PATH_INNER = 0.7;
/** …and each is lost with this chance. */
const TACK_THIN_CHANCE = 0.6;

/** Rayleigh scales of the kick to e and i after a giant has moved (S13-21; e 0.06 before step 7b). */
const STIR_E = 0.1;
const STIR_I = 3 * DEG;
/** Eccentricities stay below this (0.25 before step 7b of sprint 15). */
export const MAX_E = 0.3;
/**
 * A system of this many planets or fewer, which no event disturbed, has its stage 3 eccentricities
 * widened to `FEW_PLANETS_E_SCALE` (step 7b): known systems of few planets are more eccentric than
 * crowded ones. The Rayleigh draw is rescaled, so no new draw is made.
 */
export const FEW_PLANETS = 3;
export const FEW_PLANETS_E_SCALE = 0.12;
/**
 * Tides round close-in orbits (decision 643): e is multiplied by exp(−age/τₑ)
 * (`circularisationTime`), but only where that takes off at least 1 − `TIDES_FROM` of it, so far
 * planets keep their e to the last bit…
 */
export const TIDES_FROM = 0.99;
/** …and an e left below this is rounded to 0. */
export const ROUND_E = 1e-3;

// ---- Draws ------------------------------------------------------------------------------------

const logUniform = (rng: Rng, lo: number, hi: number) =>
  Math.exp(range(rng, Math.log(lo), Math.log(hi)));
const rayleigh = (rng: Rng, scale: number) =>
  scale * Math.sqrt(-2 * Math.log(1 - range(rng, 0, 1)));

/** The stage's own draws, all made up front, whatever the event. */
export interface MigrationDraws {
  /** Picks the event. */
  u: number;
  chainStart: number;
  hotA: number;
  tackTurn: number;
  tackFinal: number;
}

export function drawMigration(rng: Rng): MigrationDraws {
  return {
    u: range(rng, 0, 1),
    chainStart: range(rng, ...CHAIN_START),
    hotA: logUniform(rng, ...HOT_GIANT_A),
    tackTurn: range(rng, ...TACK_TURN),
    tackFinal: range(rng, ...TACK_FINAL),
  };
}

/** One body's draws, from its own stream (S13-3), all made up front. */
export interface BodyMigrationDraws {
  chainSkip: number;
  thin: number;
  eKick: number;
  iKick: number;
}

export function drawBodyMigration(rng: Rng): BodyMigrationDraws {
  return {
    chainSkip: range(rng, 0, 1),
    thin: range(rng, 0, 1),
    eKick: rayleigh(rng, STIR_E),
    iKick: rayleigh(rng, STIR_I),
  };
}

// ---- The rules --------------------------------------------------------------------------------

const totalOf = (b: WorkingBody) =>
  b.mass.iron + b.mass.rock + b.mass.water + b.mass.ices + b.mass.gas;
const byDistance = (bodies: readonly WorkingBody[]) => [...bodies].sort((p, q) => p.a - q.a);

/** The Safronov number of `body` at `a` AU round a star of `starMass` M☉. */
export function safronov(body: WorkingBody, a: number, starMass: number): number {
  const radiusAu = (radiusOf(body.mass) * EARTH_RADIUS_KM) / AU_KM;
  return (totalOf(body) / (starMass * EARTH_MASSES_PER_SUN)) * (a / radiusAu);
}

/** Whether `larger` throws out (true) or swallows (false) a body it meets at `a`. */
export function ejects(larger: WorkingBody, a: number, starMass: number): boolean {
  return safronov(larger, a, starMass) > 1;
}

/** The closest to the star, AU, that a planet keeps a sphere of influence of `CHAIN_MIN_SOI_RADII`. */
export function closestWithSoi(body: WorkingBody, starMass: number): number {
  const radiusAu = (radiusOf(body.mass) * EARTH_RADIUS_KM) / AU_KM;
  const soiPerAu = laplaceSoiRadius(1, totalOf(body), starMass * EARTH_MASSES_PER_SUN);
  return (CHAIN_MIN_SOI_RADII * radiusAu) / soiPerAu;
}

/** The index of the innermost gas giant in a list sorted by distance; −1 if there is none. */
function innermostGiant(sorted: readonly WorkingBody[]): number {
  return sorted.findIndex((b) => b.kind === 'gas-giant');
}

/**
 * The planets that would join a compact chain: from the innermost, up to the first giant, that
 * formed within `CHAIN_REACH` times the water line. `sorted` is by distance.
 */
function chainOf(sorted: readonly WorkingBody[], disk: DiskFacts): WorkingBody[] {
  const out: WorkingBody[] = [];
  for (const b of sorted) {
    if (b.kind === 'gas-giant' || b.kind === 'ice-giant') break;
    if (b.formedAt > CHAIN_REACH * disk.iceLines.water) break;
    out.push(b);
  }
  return out;
}

/** Whether `kind` can happen in this system (without leaving fewer than `MIN_PLANETS`). */
export function migrationPossible(
  bodies: readonly WorkingBody[],
  disk: DiskFacts,
  kind: MigrationKind,
): boolean {
  const sorted = byDistance(bodies);
  const g = innermostGiant(sorted);
  switch (kind) {
    case 'none':
      return true;
    case 'compact-chain':
      return chainOf(sorted, disk).length >= 2;
    case 'hot-giant':
      // It clears everything inside it, so something must lie beyond it.
      return g >= 0 && g < sorted.length - 1;
    case 'grand-tack':
      return g >= 1;
  }
}

/**
 * The event for a system, from the stage's draw `u`: by the odds, falling back to `none` when
 * the event can't happen there.
 */
export function chooseMigration(
  type: StarType,
  disk: DiskFacts,
  bodies: readonly WorkingBody[],
  u: number,
): MigrationKind {
  const hasGiant = bodies.some((b) => b.kind === 'gas-giant');
  const odds = MIGRATION_ODDS[hasGiant ? 'withGiant' : 'withoutGiant'];
  const order: MigrationKind[] = ['compact-chain', 'hot-giant', 'grand-tack'];
  let acc = 0;
  for (const kind of order) {
    let p = odds[kind] ?? 0;
    if (kind === 'compact-chain' && type === 'M') p *= M_DWARF_CHAIN_BOOST;
    acc += p;
    if (u < acc) return migrationPossible(bodies, disk, kind) ? kind : 'none';
  }
  return 'none';
}

/** A mutable copy of the working system's bodies and history, for one stage's edits. */
interface Edit {
  bodies: WorkingBody[];
  removed: WorkingBody[];
  history: Record<BodyId, HistoryEntry[]>;
}

function log(edit: Edit, id: BodyId, entry: HistoryEntry): void {
  edit.history[id] = [...(edit.history[id] ?? []), entry];
}

const entry = (time: number, event: string, data?: HistoryEntry['data']): HistoryEntry =>
  data ? { stage: 'migration', time, event, data } : { stage: 'migration', time, event };

/** A core may finish after the gas has gone: nothing happens to it before (S16b-61). */
const onceFormed = (time: number, b: WorkingBody) => Math.max(time, b.formedTime);

/** `smaller` leaves: thrown out or swallowed by `larger`, whose ingredients gain its mass. */
function lose(
  edit: Edit,
  smaller: WorkingBody,
  larger: WorkingBody,
  time: number,
  starMass: number,
) {
  const ejected = ejects(larger, smaller.a, starMass);
  edit.bodies = edit.bodies.filter((b) => b !== smaller);
  edit.removed.push(smaller);
  log(edit, smaller.id, entry(time, ejected ? 'ejected' : 'collided', { by: larger.id }));
  if (!ejected) {
    for (const k of Object.keys(larger.mass) as (keyof WorkingBody['mass'])[]) {
      larger.mass[k] += smaller.mass[k];
    }
    log(edit, larger.id, entry(time, 'absorbed', { body: smaller.id, mass: totalOf(smaller) }));
  }
}

function move(edit: Edit, body: WorkingBody, to: number, from: number, event = 'migrated') {
  const time = onceFormed(from, body);
  log(edit, body.id, entry(time, event, { from: body.a, to }));
  body.a = to;
}

/** Stirs the orbits of all bodies but `except`, after a giant has moved (S13-21). */
function stir(
  edit: Edit,
  draws: (id: BodyId) => BodyMigrationDraws,
  except: WorkingBody,
  from: number,
) {
  for (const b of edit.bodies) {
    if (b === except) continue;
    const d = draws(b.id);
    b.e = Math.min(MAX_E, Math.hypot(b.e, d.eKick));
    b.i = Math.hypot(b.i, d.iKick);
    const time = onceFormed(from, b);
    log(edit, b.id, entry(time, 'stirred', { e: b.e, i: b.i }));
  }
}

/**
 * Applies `kind` to the system, without resolving the pairs. `rng` is the stage's stream; the
 * bodies' draws come from streams forked from it.
 */
export function applyMigration(
  ws: WorkingSystem,
  kind: MigrationKind,
  d: MigrationDraws,
  rng: Rng,
): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('applyMigration: the star and disk are not made yet');
  if (!migrationPossible(ws.bodies, disk, kind)) {
    throw new Error(`applyMigration: '${kind}' can't happen in this system`);
  }
  const edit: Edit = {
    bodies: byDistance(ws.bodies).map((b) => ({ ...b, mass: { ...b.mass } })),
    removed: ws.removed.map((b) => ({ ...b, mass: { ...b.mass } })),
    history: { ...ws.history },
  };
  const draws = (id: BodyId) => drawBodyMigration(bodyRng(rng, id));
  const time = disk.lifetime;
  const g = innermostGiant(edit.bodies);
  const giant = g >= 0 ? edit.bodies[g]! : undefined;

  if (kind === 'compact-chain') {
    const chain = chainOf(edit.bodies, disk);
    let prev: WorkingBody | undefined;
    for (const b of chain) {
      let target = disk.innerEdge * d.chainStart;
      if (prev) {
        const need = minOuterDistance({ a: prev.a, mass: totalOf(prev) }, totalOf(b), star.mass);
        const allowed = CHAIN_RESONANCES.map((p) => prev!.a * p ** (2 / 3)).filter((x) => x > need);
        const skip = draws(b.id).chainSkip < CHAIN_SKIP ? 1 : 0;
        const locked = allowed[Math.min(skip, allowed.length - 1)];
        const wide = 1 + range(purposeRng(rng, b.id, 'chain-wide'), ...CHAIN_WIDE);
        target = locked !== undefined ? locked * wide ** (2 / 3) : need * (1 + 1e-9);
      }
      target = Math.max(target, closestWithSoi(b, star.mass));
      // A chain only drifts inward.
      if (target < b.a) {
        move(edit, b, target, time);
        b.e *= CHAIN_E_SCALE / ECCENTRICITY_SCALE;
      }
      prev = b;
    }
  } else if (kind === 'hot-giant' && giant) {
    for (const b of edit.bodies.slice(0, g)) lose(edit, b, giant, time, star.mass);
    const to = Math.min(Math.max(d.hotA, disk.innerEdge), 0.5 * giant.a);
    move(edit, giant, to, time);
    // Its eccentricity is left to the tides (`roundCloseOrbits`, decision 643).
    stir(edit, draws, giant, time);
  } else if (kind === 'grand-tack' && giant) {
    const turn = giant.formedAt * d.tackTurn;
    const near = edit.bodies.filter(
      (b) => b !== giant && b.a >= TACK_PATH_INNER * turn && b.a < giant.a,
    );
    let lost = near.filter((b) => draws(b.id).thin < TACK_THIN_CHANCE);
    // Spare the heaviest until enough planets remain.
    const spare = edit.bodies.length - lost.length - MIN_PLANETS;
    if (spare < 0) {
      const heaviestFirst = [...lost].sort((p, q) => totalOf(q) - totalOf(p));
      const kept = new Set(heaviestFirst.slice(0, -spare));
      lost = lost.filter((b) => !kept.has(b));
    }
    for (const b of lost) lose(edit, b, giant, time, star.mass);
    log(edit, giant.id, entry(time, 'tacked', { turn }));
    move(edit, giant, giant.formedAt * d.tackFinal, time);
    stir(edit, draws, giant, time);
  }

  return {
    ...ws,
    bodies: byDistance(edit.bodies),
    removed: edit.removed,
    history: edit.history,
    migration: kind,
    ...(giant && (kind === 'hot-giant' || kind === 'grand-tack')
      ? { migrationGiant: giant.id }
      : {}),
  };
}

/**
 * Resolves every pair closer than the spacing rule (S13-20), the closest first: the smaller is
 * thrown out or swallowed by the larger. In a system of `MIN_PLANETS`, the outer one is pushed
 * out to the nearest spaced orbit instead ('scattered'). Never retries with another seed.
 */
export function resolvePairs(ws: WorkingSystem): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('resolvePairs: the star and disk are not made yet');
  const edit: Edit = {
    bodies: byDistance(ws.bodies).map((b) => ({ ...b, mass: { ...b.mass } })),
    removed: [...ws.removed],
    history: { ...ws.history },
  };
  // Each round removes or moves a body out of reach, so this ends; the bound is a guard.
  for (let round = 0; round <= 2 * ws.bodies.length; round++) {
    const spaced = edit.bodies.map((b) => ({ a: b.a, mass: totalOf(b) }));
    const worst = spacingViolations(spaced, star.mass).sort(
      (p, q) => p.separation - q.separation,
    )[0];
    if (!worst) break;
    const inner = edit.bodies[worst.inner]!;
    const outer = edit.bodies[worst.outer]!;
    const time = Math.max(disk.lifetime, inner.formedTime, outer.formedTime);
    if (edit.bodies.length <= MIN_PLANETS) {
      const to = minOuterDistance({ a: inner.a, mass: totalOf(inner) }, totalOf(outer), star.mass);
      if (Number.isFinite(to)) {
        move(edit, outer, to * (1 + 1e-9), time, 'scattered');
        continue;
      }
    }
    const [smaller, larger] = totalOf(inner) < totalOf(outer) ? [inner, outer] : [outer, inner];
    lose(edit, smaller, larger, time, star.mass);
  }
  return { ...ws, bodies: edit.bodies, removed: edit.removed, history: edit.history };
}

/**
 * The eccentricities after the event and the pairs (S13-21, step 7b of sprint 15). In a system of
 * `FEW_PLANETS` or fewer that no event disturbed, stage 3's eccentricities are widened from
 * `ECCENTRICITY_SCALE` to `FEW_PLANETS_E_SCALE` (at most `MAX_E`). Then, inner pair first, each
 * pair whose orbits come within `MIN_ORBIT_GAP_HILL` mutual Hill radii (`spacing.ts`: the outer's
 * periapsis against the inner's apoapsis) has both eccentricities scaled down by the one factor that leaves
 * exactly that gap. Damping only lowers e, so a later pair never undoes an earlier one: one pass
 * settles them all. Deterministic, without draws; no planet moves. Bodies sorted by distance.
 */
export function settleEccentricities(ws: WorkingSystem): WorkingSystem {
  const { star } = ws;
  if (!star) throw new Error('settleEccentricities: the star is not made yet');
  const widen = ws.migration === 'none' && ws.bodies.length <= FEW_PLANETS;
  const bodies = byDistance(ws.bodies).map((b) =>
    widen ? { ...b, e: Math.min(MAX_E, (b.e * FEW_PLANETS_E_SCALE) / ECCENTRICITY_SCALE) } : b,
  );
  for (let k = 1; k < bodies.length; k++) {
    const p = bodies[k - 1]!;
    const q = bodies[k]!;
    const f = eccentricityDamping(
      { a: p.a, e: p.e, mass: totalOf(p) },
      { a: q.a, e: q.e, mass: totalOf(q) },
      star.mass,
    );
    if (f === 1) continue;
    bodies[k - 1] = { ...p, e: p.e * f };
    bodies[k] = { ...q, e: q.e * f };
  }
  return { ...ws, bodies };
}

/**
 * Tides raised in each planet by the star round its orbit over the star's age (decision 643): e
 * is multiplied by exp(−age/τₑ), τₑ from `circularisationTime` at the planet's radius today (a
 * sub-Neptune's core, as for locking). Where that keeps at least `TIDES_FROM` of e nothing changes;
 * an e left under `ROUND_E` becomes 0. a stays (no planet moves, so the spacing holds; strictly the
 * orbit would shrink to a(1 − e²)). A planet whose e changed is logged `rounded`, with e before and
 * after and τₑ, dated when e had fallen by a factor e since its last event (at most the star's age).
 * That is a slow drift, which doesn't put off stage 5 (`settledTime`, S16b-61). Deterministic,
 * without draws. Last in stage 4, after every rule that sets e.
 */
export function roundCloseOrbits(ws: WorkingSystem): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) throw new Error('roundCloseOrbits: the star and disk are not made yet');
  const history = { ...ws.history };
  const bodies = ws.bodies.map((b) => {
    if (!(b.e > 0)) return b;
    const tau = circularisationTime(b, b.a, tidalRadius(b, star), star.mass);
    const keep = Math.exp(-star.age / tau);
    if (keep >= TIDES_FROM) return b;
    const e = b.e * keep < ROUND_E ? 0 : b.e * keep;
    const before = history[b.id] ?? [];
    const from = Math.max(disk.lifetime, b.formedTime, before.at(-1)?.time ?? 0);
    const time = Math.min(star.age, from + tau);
    history[b.id] = [...before, entry(time, 'rounded', { from: b.e, to: e, timescale: tau })];
    return { ...b, e };
  });
  return { ...ws, bodies, history };
}

/** Stage 4. Needs `star`, `disk` and the cores. */
export function migrationStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star, disk } = ws;
  if (!star || !disk) {
    throw new Error('migrationStage: the star and disk are not made yet (stages 1, 2)');
  }
  const d = drawMigration(rng);
  const kind = chooseMigration(star.type, disk, ws.bodies, d.u);
  const settled = settleEccentricities(resolvePairs(applyMigration(ws, kind, d, rng)));
  // Before the tides, so a planet driven close in can be rounded (S16b-8).
  return roundCloseOrbits(kozaiStep(holdInStableZone(settled, MIN_PLANETS), rng, MIN_PLANETS));
}
