/**
 * Craters on a stepped body's surface (S16c-37 to S16c-39 in planning/sprint-16c.md): the
 * `bombardment` process, which gathers them and lets the surface lose them, and what is left today
 * (`crateringOf`). Draws nothing: the rate and the basins are stage 5's (`impactRate.ts`,
 * `BodyFixed.bombarded`).
 *
 * **How a surface loses its craters.**
 * - **At once**, everywhere, basins and all: a molten surface, plates, flowing ice and an Io's lava
 *   (`basinRenewal` in `processes.ts`), and an impact that melts the body. `clearedAt` is the date.
 * - **At once, but for the basins**: seas and weather (`wholeRenewal`), which wear down craters a few
 *   km wide and not Hellas. A sea deeper than the basins hides them while it lasts (`crateringOf`).
 * - **Little by little**, under lava, on a rocky body with one plate: volcanoes flood it bit by bit
 *   (`LAVA_COVER`), faster on a hot, large one. So the Moon keeps its battered highlands though lava
 *   ran until long after them, a Venus loses its craters in half a billion years, and
 *   `surfaceAge` stays the time since the last lava (S16c-18), which the craters are older than.
 * - Craters over `CRATER_CAP` erase as many as they add.
 */

import type { Basin, CrateringLevel, WorldFacts } from '../../../model/system/body';
import {
  BASIN_KM,
  CRATER_SLOPE,
  cratersBetween,
  hitSpeed,
  impactorKm,
  rainAt,
  resizedCrater,
  SIZE_EXPONENT,
  STEADY_RATE,
  widestCrater,
} from '../impactRate';
import { EARTH_RADIUS_KM } from '../physical';
import {
  basinRenewal,
  depthOf,
  hasSurface,
  interiorHeat,
  OCEAN_WORLD_DEPTH,
  outgassingShare,
  pressureOf,
  SURFACE_VOLCANISM,
  surfaceVolcanic,
  weathered,
  type ProcessResult,
  type Step,
} from './processes';
import type { BodyStateValues } from '../../../model/system/record';
import { isGiant, type BodyFixed, type StepContext } from './state';

// ---- Losing craters -----------------------------------------------------------------------------

/**
 * How much of a one-plate surface its lava covers in a billion years, per unit of heat and of gravity
 * (a melt's volume over the area it rises through goes as both, as `OUTGAS_CO2`'s does): the rate at
 * which craters are buried. Set by the Moon alone, whose maria cover 17% of it (Head & Wilson 1992,
 * Geochim. Cosmochim. Acta 56, 2155) after the 0.073 heat × gravity × Gyr stage 6 gives a Moon from
 * when its crust set to its last volcanoes: −ln(0.83) / 0.073. A Venus at 0.8 of Earth's heat then
 * buries its craters in 0.5 Gyr, within the 0.3 to 0.8 found from their number (McKinnon et al. 1997).
 */
export const LAVA_COVER = 2.6;

/**
 * …and a basin fills, and is lost to sight, this many times slower: basins of 300 km and more are 3 to
 * 5 km deep (after Baker et al. 2012, J. Geophys. Res. 117, E00H16), and the maria above are 1.4 km
 * of lava where they lie (10⁷ km³ on 17% of the Moon).
 */
export const BASIN_FILL = 3;

/**
 * The most craters a surface shows, as a share of what would cover it packed edge to edge, 1.54 D⁻²
 * per km² (Gault 1970, Radio Sci. 5, 273: 1 to 10% where new craters erase old ones). The Moon's 43
 * basins are 7%.
 */
export const EQUILIBRIUM_SHARE = 0.1;
/** Craters ≥ 1 km per km² and basins per km² at that limit. */
export const CRATER_CAP = EQUILIBRIUM_SHARE * 1.54;
export const BASIN_CAP = CRATER_CAP / BASIN_KM ** 2;

/**
 * …and the craters of 1 km or more that can be told apart on such ground, per km² (sprint 16d). The limit
 * above is for what has fallen and not been buried, which says how battered a surface is (`crateringLevel`). Far
 * fewer still show: 2.2% of the closest packing, by counts on the Moon (Minton et al. 2019, arXiv:1902.07746, who also
 * give Xiao & Werner 2015's 0.7 to 3.9% and Gault's 1 to 10%). The whole Moon has 1.3 million (Robbins 2019, J.
 * Geophys. Res. 124, 871): 0.034 per km², the very same.
 */
export const CRATERS_SEEN = 0.022 * 1.54;

/**
 * Air stops small impactors: one is broken up once it has met about its own mass of air, so a body
 * d wide needs a column under 3 000 kg/m³ × d. The 40 m one that leaves a 1 km crater on the Moon
 * (Nesvorný et al. 2023,
 * arXiv:2303.17736, sect. 11) needs one under this, kg/m² (Earth's is 10⁴)…
 */
const SHIELD_COLUMN = 1.2e5;
/**
 * …and under more air only larger ones land, whose craters go as d^0.78 and are as rare as the size
 * law says: at Venus's 10⁶ kg/m², craters under about 5 km are missing, and 2% are left (Venus has
 * almost none under 3 km: Schaber et al. 1992).
 */
const SHIELD_EXPONENT = SIZE_EXPONENT * CRATER_SLOPE;
const PA_PER_BAR = 1e5;
const EARTH_G = 9.80665;

/** The share of craters of 1 km or more that air of this pressure (bar) lets form. */
export function airShield(pressure: number, gravity: number): number {
  if (!(pressure > 0) || !(gravity > 0)) return 1;
  const column = (pressure * PA_PER_BAR) / (gravity * EARTH_G);
  return column <= SHIELD_COLUMN ? 1 : (column / SHIELD_COLUMN) ** -SHIELD_EXPONENT;
}

/**
 * The bombardment (S16c-37): `craters` and, for the basins (S16c-39), `shownCraters` and
 * `bareCraters`, over the step, from the body's rate in closed form. Run after `resurfacing`, which
 * tells from when in the step the ground could gather them (`Step.basinsFrom`, `cratersFrom`), so that they
 * agree with the surface's age and not the step's edge.
 */
export function bombardment(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  step?: Step,
): ProcessResult | undefined {
  const b = f.bombarded;
  if (!b || isGiant(f)) return undefined;
  if (!hasSurface(s, f) || basinRenewal(s, f, c.time)) {
    return { set: { craters: 0, shownCraters: 0, bareCraters: 0, clearedAt: c.time } };
  }
  let { craters, shownCraters, bareCraters, clearedAt } = s;
  let from = c.time - c.dt;
  // An overturn ended inside the step (S16c-26): it left the ground bare then (`episodes.ts`).
  if (clearedAt > from) from = clearedAt;
  // What kept it bare of basins and all stopped inside the step (`resurfacing`).
  const basins = step?.basinsFrom;
  if (basins !== undefined && basins >= from && basins > clearedAt) {
    from = basins;
    craters = 0;
    shownCraters = 0;
    bareCraters = 0;
    clearedAt = from;
  }
  // Weather leaves no crater but the basins (`wholeRenewal`, whose `basinRenewal` failed above).
  const shield = weathered(s, f) ? 0 : airShield(pressureOf(s.air), f.gravity);
  if (shield === 0) craters = 0;
  // It wore them down until it stopped inside the step.
  const worn = step?.cratersFrom;
  const calm = worn !== undefined && worn > from ? worn : from;
  if (calm > from) craters = 0;
  // Lava, to the step's end or to when the volcanoes stopped inside it.
  const ended = surfaceVolcanic(s, f)
    ? c.time
    : outgassingShare(s, f) >= SURFACE_VOLCANISM
      ? Math.max(from, s.volcanicEnd ?? 0)
      : from;
  const lavaEnd = f.icy ? from : ended;
  const span = lavaEnd - from;
  if (span > 0) {
    const heat = (interiorHeat(f, from) + interiorHeat(f, lavaEnd)) / 2;
    const loss = (LAVA_COVER * heat * f.gravity) / 1e9;
    const kept = Math.exp(-loss * span);
    const since = Math.max(from, b.from);
    const fresh = cratersBetween(b.rate, since, lavaEnd, loss);
    const filling = loss / BASIN_FILL;
    shownCraters =
      shownCraters * Math.exp(-filling * span) + cratersBetween(b.rate, since, lavaEnd, filling);
    const small =
      calm > from ? cratersBetween(b.rate, Math.max(b.from, calm), lavaEnd, loss) : fresh;
    craters = Math.min(CRATER_CAP, craters * kept + shield * small);
    bareCraters = bareCraters * kept + fresh;
  }
  const fresh = cratersBetween(b.rate, Math.max(lavaEnd, b.from), c.time);
  const small = calm > lavaEnd ? cratersBetween(b.rate, Math.max(calm, b.from), c.time) : fresh;
  return {
    set: {
      craters: Math.min(CRATER_CAP, craters + shield * small),
      shownCraters: shownCraters + fresh,
      bareCraters: bareCraters + fresh,
      clearedAt,
    },
  };
}

/**
 * A surface made anew everywhere at `time`, inside a step that ends at `end` (an impact that melted the
 * body, `rules/impacts.ts`): the values it sets, with the craters since.
 */
export function clearedAtDate(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  time: number,
  end: number,
): Partial<BodyStateValues> {
  if (time <= s.clearedAt) return {};
  const b = f.bombarded;
  const fresh = b ? cratersBetween(b.rate, Math.max(time, b.from), end) : 0;
  const shield = airShield(pressureOf(s.air), f.gravity);
  return {
    clearedAt: time,
    craters: Math.min(CRATER_CAP, shield * fresh),
    shownCraters: fresh,
    bareCraters: fresh,
  };
}

// ---- Basins (S16c-38, S16c-39) --------------------------------------------------------------------

/** The share of the basins on a surface that lava has flooded, but not buried. */
export const floodedShare = (s: Readonly<BodyStateValues>): number =>
  s.shownCraters > 0 ? Math.min(1, Math.max(0, 1 - s.bareCraters / s.shownCraters)) : 0;

/**
 * The basins on the surface: those of stage 5's number that fell since it was last cleared, by the
 * rate, and that lava hasn't buried; at least the dated ones by `time`, the largest and deepest.
 * `age` is the star's, up to which stage 5 counted.
 */
export function basinsOn(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  time: number,
  age: number,
): number {
  const b = f.bombarded;
  if (!b || b.basins === 0) return 0;
  let dated = 0;
  for (const i of f.impacts) if (i.time > s.clearedAt && i.time <= time) dated++;
  if (!(s.shownCraters > 0)) return dated;
  return Math.max(
    dated,
    Math.round((b.basins * s.shownCraters) / cratersBetween(b.rate, b.from, age)),
  );
}

/**
 * How cratered a surface is, by the craters ≥ 1 km per km² that fell on it and weren't buried, after the Moon's own eras in Neukum's
 * chronology: `light` under its youngest maria's (3 Gyr old), `moderate` to its Imbrium basin's
 * (3.9 Gyr), `heavy` to its Nectaris basin's (4.1 Gyr) and `saturated` past it, as its highlands.
 */
export const CRATER_LEVELS: readonly (readonly [CrateringLevel, number])[] = [
  ['light', 2.5e-3],
  ['moderate', 0.03],
  ['heavy', 0.12],
  ['saturated', Infinity],
];

export const crateringLevel = (craters: number): CrateringLevel =>
  CRATER_LEVELS.find(([, under]) => craters < under)![0];

/**
 * The craters on a surface today (S16c-37 to S16c-39): undefined with no surface. The basins are those
 * since the ground was last made anew, no more than `BASIN_CAP` allows, and the largest of them: a dated one, or
 * the law's likely largest where the dated ones are gone.
 *
 * **Their widths are read again for the body as it is** (S16d-7 in planning/sprint-16d.md). Stage 5 drew
 * them for the body as it formed. An icy one that lost its ice is much smaller (half as wide, if all
 * of it went), mostly before the basins that still show fell on it, so a crater near the old limit
 * would be wider than the body allows. `resizedCrater` takes the same draw from the law up to
 * today's limit. The log keeps the widths stage 5 drew.
 *
 * `dated` are the dated ones of those (S16d-14), largest first. As many are flooded as the share of
 * all the basins is, the oldest first, since lava has had the longest at them; rounded, so never more
 * than `flooded`. `lavaCover` is that same share (S16d-15): of the ground, how much lava reached.
 */
export function crateringOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
): WorldFacts['cratering'] {
  if (!f.bombarded || !hasSurface(s, f)) return undefined;
  const { starMass, widest: drawnTo } = f.bombarded;
  const level = crateringLevel(s.craters);
  const density = Math.min(s.craters, CRATERS_SEEN);
  const share = floodedShare(s);
  const radiusKm = f.radius * EARTH_RADIUS_KM;
  const area = 4 * Math.PI * radiusKm ** 2;
  const widest = widestCrater(f, radiusKm, starMass);
  // Under a sea deeper than they are, they don't show; a body worn too small has room for none.
  const none =
    (s.waterState === 'liquid' && depthOf(s.water, f) >= OCEAN_WORLD_DEPTH) || widest <= BASIN_KM;
  const formed = none ? 0 : basinsOn(s, f, age, age);
  // Oldest first, as stage 5 left them.
  const kept = none ? [] : f.impacts.filter((i) => i.time > s.clearedAt);
  const basins = Math.max(Math.min(formed, Math.floor(BASIN_CAP * area)), kept.length);
  if (basins === 0) {
    return { level, density, basins: 0, flooded: 0, dated: [], lavaCover: share };
  }
  const width = (craterKm: number) => resizedCrater(craterKm, drawnTo, widest);
  const floodedDated = Math.round(share * kept.length);
  const dated = kept
    .map((i, k): Basin => ({
      diameter: width(i.craterKm),
      age: age - i.time,
      flooded: k < floodedDated,
    }))
    .sort((p, q) => q.diameter - p.diameter);
  const largestBasin =
    dated[0]?.diameter ??
    Math.min(
      width(Math.min(...f.impacts.map((i) => i.craterKm))),
      BASIN_KM * (formed / Math.LN2) ** (1 / CRATER_SLOPE),
    );
  const flooded = Math.round(basins * share);
  return { level, density, basins, largestBasin, flooded, dated, lavaCover: share };
}

// ---- Going on now (S16c-40) -----------------------------------------------------------------------

/** Heavy bombardment is going on while the rain is over this many times the Moon's today. */
export const HEAVY_NOW = 10;

/**
 * Whether a body is heavily bombarded at `time`: by the rain where it is, not by how strongly its own
 * or its planet's gravity gathers it, which would keep every inner moon of an old giant under fire.
 */
export const isHeavilyBombarded = (f: BodyFixed, time: number): boolean =>
  f.bombarded !== undefined && rainAt(f.bombarded.rate, time) > HEAVY_NOW * STEADY_RATE;

// ---- An impact's heat -----------------------------------------------------------------------------

/**
 * J per kg that heat rock from cold to melting (1 100 K at 1 kJ/kg/K) and melt it (4 × 10⁵), and that
 * melt ice from 120 K (150 K at 2 kJ/kg/K, and 3.3 × 10⁵).
 */
export const MELT_ROCK = 1.5e6;
export const MELT_ICE = 6.3e5;

/** The energy an impact that leaves this crater brings, J per kg of the body, at the body's density. */
export function impactHeat(f: BodyFixed, craterKm: number, starMass: number): number {
  const speed = hitSpeed(f, starMass) * 1000;
  const share = (impactorKm(craterKm, f, starMass) / (2 * f.radius * EARTH_RADIUS_KM)) ** 3;
  return (share * speed ** 2) / 2;
}
