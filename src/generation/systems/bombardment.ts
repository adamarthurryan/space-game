/**
 * Stage 5, the bombardment (S14-1): what reaches the planets after they settle, in order: water,
 * large impacts, moons and small bodies. **It never changes a planet's mass or orbit** (S14-2).
 *
 * - **Water delivery** (S14-7). A rocky planet inside the water line formed dry. Icy bodies thrown
 *   in from beyond the line bring it a little water: more with a gas giant out there to throw
 *   them, and more again after a grand tack. The water is swapped for rock, not added, so the
 *   planet's mass stays and only its radius grows, by a fraction of a percent.
 * - **Large impacts** (S14-8) on solid planets and on moons above the major-body mass. They are
 *   recorded in `impacts` and the history, and change nothing until sprint 15 reads them.
 *
 * Every body draws from streams of its own, one per purpose (`purposeRng`), so adding a step, a
 * body or a draw never changes another body's numbers.
 */

import { fork, next, range, type Rng } from '../../foundation/math/rng';
import { G } from '../../foundation/math/units';
import { MAJOR_MASS_THRESHOLD_KG, type BodyId } from '../../model/system/body';
import { EARTH_RADIUS_KM, GM_EARTH, radiusOf, smallRadiusKm, totalMass } from './physical';
import { bodyRng } from './seed';
import type { HistoryEntry, Impact, WorkingBody, WorkingSystem } from './types';

// ---- Tunable draws ----------------------------------------------------------------------------

/** Delivered water as a share of the planet's mass: log-uniform. (Earth's oceans: 2 × 10⁻⁴.) */
export const WATER_SHARE = [1e-5, 1e-3] as const;
/** Times this with a gas giant beyond the water line… */
export const COLD_GIANT_WATER_BOOST = 3;
/** …and times this (again) after a grand tack… */
export const GRAND_TACK_WATER_BOOST = 3;
/** …but never above this. */
export const MAX_WATER_SHARE = 5e-3;
/** The water arrives this long after the planet settles, years: log-uniform. */
const WATER_DELAY = [1e7, 1e8] as const;

/** A body gets 0 to this many large impacts, each number as likely. */
export const MAX_IMPACTS = 3;
/** Their rate falls by e in this many years, so about 92% fall within the first billion. */
const IMPACT_DECAY = 4e8;
/** Crater widths, km: log-uniform, never wider than the body's radius. */
export const CRATER_KM = [100, 2000] as const;

// ---- Draws and history --------------------------------------------------------------------------

const logUniform = (rng: Rng, lo: number, hi: number) => lo * (hi / lo) ** next(rng);

/** One body's stream for one purpose within the stage, `<stage>/<bodyId>/<purpose>`. */
const purposeRng = (rng: Rng, id: BodyId, purpose: string): Rng => fork(bodyRng(rng, id), purpose);

/**
 * Years: when the body is in place, after the gas is gone and its last event before this stage.
 * This stage's own events don't count, so that one step's dates never move another's.
 */
function settledTime(ws: WorkingSystem, body: { id: BodyId; formedTime: number }): number {
  const last = ws.history[body.id]?.filter((h) => h.stage !== 'bombardment').at(-1)?.time ?? 0;
  return Math.max(ws.disk?.lifetime ?? 0, body.formedTime, last);
}

/** `history` with this stage's `entries` added to a body's, this stage's kept oldest first. */
function withEntries(
  history: WorkingSystem['history'],
  id: BodyId,
  entries: readonly HistoryEntry[],
): WorkingSystem['history'] {
  const all = [...(history[id] ?? []), ...entries];
  const before = all.filter((h) => h.stage !== 'bombardment');
  const during = all.filter((h) => h.stage === 'bombardment').sort((p, q) => p.time - q.time);
  return { ...history, [id]: [...before, ...during] };
}

// ---- Water delivery (S14-7) ---------------------------------------------------------------------

/** How many times more water than usual this system's planets receive. */
export function waterBoost(ws: WorkingSystem): number {
  const line = ws.disk?.iceLines.water ?? Infinity;
  const coldGiant = ws.bodies.some((b) => b.kind === 'gas-giant' && b.a > line);
  return (
    (coldGiant ? COLD_GIANT_WATER_BOOST : 1) *
    (ws.migration === 'grand-tack' ? GRAND_TACK_WATER_BOOST : 1)
  );
}

/**
 * `mass` with `amount` (M⊕) of its rock swapped for water, rounded down to a round binary number
 * (about 10⁻¹² of the total). That keeps the sums free of new rounding, so the total stays the same
 * to the last bit, and μ and the orbit with it (S14-2).
 */
export function swapRockForWater(mass: WorkingBody['mass'], amount: number): WorkingBody['mass'] {
  const step = 2 ** (Math.ceil(Math.log2(totalMass(mass))) - 40);
  const swapped = Math.floor(Math.min(amount, mass.rock) / step) * step;
  return { ...mass, rock: mass.rock - swapped, water: mass.water + swapped };
}

export function deliverWater(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { disk } = ws;
  if (!disk) throw new Error('deliverWater: the disk is not made yet (stage 2)');
  const boost = waterBoost(ws);
  let { history } = ws;
  const bodies = ws.bodies.map((b) => {
    if (b.kind !== 'rocky' || b.a >= disk.iceLines.water) return b;
    const own = purposeRng(rng, b.id, 'water');
    const share = Math.min(logUniform(own, ...WATER_SHARE) * boost, MAX_WATER_SHARE);
    const time = settledTime(ws, b) + logUniform(own, ...WATER_DELAY);
    const amount = share * totalMass(b.mass);
    history = withEntries(history, b.id, [
      { stage: 'bombardment', time, event: 'water-delivered', data: { mass: amount } },
    ]);
    return { ...b, mass: swapRockForWater(b.mass, amount) };
  });
  return { ...ws, bodies, history };
}

// ---- Large impacts (S14-8) ----------------------------------------------------------------------

/** One body's large impacts, oldest first, between the years `from` and `until`. */
export function drawImpacts(rng: Rng, radiusKm: number, from: number, until: number): Impact[] {
  const count = Math.floor(range(rng, 0, MAX_IMPACTS + 1));
  const widest = Math.min(CRATER_KM[1], radiusKm);
  const narrowest = Math.min(CRATER_KM[0], widest);
  // An exponential decay, cut off at the star's age.
  const reach = 1 - Math.exp(-Math.max(until - from, 0) / IMPACT_DECAY);
  return Array.from({ length: count }, () => ({
    time: from - IMPACT_DECAY * Math.log(1 - reach * next(rng)),
    craterKm: logUniform(rng, narrowest, widest),
  })).sort((p, q) => p.time - q.time);
}

/** Adds the large impacts of `targets` to the working system. */
function strike(
  ws: WorkingSystem,
  rng: Rng,
  targets: readonly { id: BodyId; formedTime: number; radiusKm: number }[],
): WorkingSystem {
  const { star } = ws;
  if (!star) throw new Error('bombardment: the star is not made yet (stage 1)');
  const impacts = { ...ws.impacts };
  let { history } = ws;
  for (const target of targets) {
    const from = settledTime(ws, target);
    const own = purposeRng(rng, target.id, 'impacts');
    const hits = drawImpacts(own, target.radiusKm, from, star.age);
    if (hits.length === 0) continue;
    impacts[target.id] = hits;
    history = withEntries(
      history,
      target.id,
      hits.map(({ time, craterKm }) => ({
        stage: 'bombardment',
        time,
        event: 'large-impact',
        data: { craterKm },
      })),
    );
  }
  return { ...ws, impacts, history };
}

/** The solid planets' large impacts. */
export function strikePlanets(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const solid = ws.bodies.filter((b) => b.kind === 'rocky' || b.kind === 'icy');
  return strike(
    ws,
    rng,
    solid.map((b) => ({ ...b, radiusKm: radiusOf(b.mass) * EARTH_RADIUS_KM })),
  );
}

/** The large impacts of the moons above the major-body mass. */
export function strikeMoons(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const major = ws.moons.filter(
    (m) => (totalMass(m.mass) * GM_EARTH) / G >= MAJOR_MASS_THRESHOLD_KG,
  );
  return strike(
    ws,
    rng,
    major.map((m) => ({ ...m, radiusKm: smallRadiusKm(m.mass) })),
  );
}

// ---- The stage ----------------------------------------------------------------------------------

/**
 * The steps in order (S14-1), each given the stage's stream and forking its bodies' from it. The
 * moons go before `strikeMoons`, and the small bodies last (sprint 14, steps 2 and 3).
 */
const STEPS: readonly ((ws: WorkingSystem, rng: Rng) => WorkingSystem)[] = [
  deliverWater,
  strikePlanets,
  strikeMoons,
];

/** Stage 5. Needs `star`, `disk` and the planets as migration left them. */
export function bombardmentStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  return STEPS.reduce((acc, step) => step(acc, rng), ws);
}
