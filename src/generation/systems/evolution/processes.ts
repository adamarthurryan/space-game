/**
 * Stage 6's processes (S15-12 in planning/sprint-15.md): what changes steadily, not by chance. Each
 * is a pure function of a body's values, what doesn't change and the step, run before the rules at
 * every step, in the order of `PROCESSES`. They draw nothing (S15-13).
 *
 * In order: heat (S15-19, with tides, S15-24, S16c-6), an icy body's layering (S16c-13), volcanism
 * (S15-20), nitrogen from an icy body's ammonia (S16c-16, `iceOutgassing` in `ices.ts`), escape of
 * hydrogen envelopes (S15-16), air: escape past the cosmic shoreline and Jeans
 * escape (S16c-15), carbonates and freezing out (S15-22), then the surface temperature from the air
 * that is left (S15-21), water and the runaway greenhouse by that temperature (S15-21, S15-23), ice
 * and steam lost where the water's own vapour decides (S16c-14, `ices.ts`: after `water`, so at the
 * step's own temperature and state), whether any air is left (S15-31), and last whether the surface
 * was renewed (S16c-18). The star's brightening and XUV (S15-15) are in the step's context
 * (`star.ts`), and so are an evolved star's radius, temperature and `orbitScale` (S16b-13): every flux is at `a × orbitScale`. The shoreline's XUV
 * fluence stays at `a`, since nearly all of it came on the main sequence. Every flux, the XUV
 * included, is averaged over the body's orbit round the star, `fluxFactor(e)` (S16c-9), but for a
 * thin envelope's radius, which keeps `conditionsOf`'s plain flux as the other stages do.
 *
 * What moves steadily is returned in `set` (logged once, at the present day); each threshold crossed
 * is a `Crossing`, logged with exactly what it changed. Their lines are in `rules/index.ts`.
 */

import { AU_KM, G as G_KM, SECONDS_PER_JULIAN_YEAR } from '../../../foundation/math/units';
import type { AtmosphereGas } from '../../../model/system/body';
import type { HistoryEntry, BodyStateValues } from '../../../model/system/record';
import {
  AIR_TOP,
  EARTH_RADIUS_KM,
  equilibriumTemperatureAt,
  fluxFactor,
  GM_EARTH,
  radiusOf,
} from '../physical';
import { hitSpeed } from '../impactRate';
import { EARTH_MASSES_PER_SUN } from '../spacing';
import {
  luminosityAt,
  orbitScaleAt,
  starRadiusAt,
  starTemperatureAt,
  SUN_XUV_FLUX,
  xuvDose,
} from './star';
import { bombardment } from './craters';
import { condensed } from './condense';
import {
  holdsSteam,
  iceLoss,
  iceOutgassing,
  jeansLambda,
  jeansLeft,
  JEANS_SAFE_LAMBDA,
  BLOWOFF_LAMBDA,
  ownVapour,
} from './ices';
import { MOLAR_MASS } from '../convert';
import {
  EARTH_OCEAN,
  isGiant,
  startOf,
  startingHeat,
  heatSize,
  HEAT_RADIUS_CAP,
  HEAT_TIME,
  OUTGAS_N2,
  tidalHeatAt,
} from './state';
import type { BodyFixed, StepContext } from './state';

/** A threshold a process crossed (S15-9): logged, with exactly the values it changed. */
export interface Crossing {
  /** The history entry's `event`; its line is in `THRESHOLD_TEXT`. */
  id: string;
  changes: Partial<BodyStateValues>;
  /** Years after collapse: when it was really crossed, inside the step (steps 16b and 16c). */
  time: number;
}

type Key = keyof BodyStateValues;

/**
 * A step as it goes, for dating what is crossed inside it (step 16c of sprint 16c): what held at its
 * start, and when what has been logged in it so far happened. `evolveBody` makes one for each step and
 * keeps it up. A process called without one takes the values it is given as the start's.
 */
export interface Step {
  /** The step's start, or when the body joined, or lost its envelope, in it (`StepContext.dt` too). */
  from: number;
  /** The earliest date in it: `from`, but not before the disk's gas has gone, as no planet is in place. */
  floor: number;
  /**
   * The date of a change that nothing steady explains, as what made it held from the start: `floor`, or
   * the last episode of the step, which may have changed the air.
   */
  cause: number;
  /** At the start, after the step's episodes. */
  air: Readonly<Air>;
  heat: number;
  temperature: number;
  waterState: BodyStateValues['waterState'];
  water: number;
  shownCraters: number;
  bareCraters: number;
  clearedAt: number;
  /** When seas were lost in this step, by any way but a snowball. */
  dried: number | undefined;
  /** When each value was last changed in this step by an entry of the log. */
  dates: { [K in Key]?: number };
  /** When, in this step, what kept the ground free of basins stopped, and what kept it free of craters. */
  basinsFrom: number | undefined;
  cratersFrom: number | undefined;
  /** The body's log so far, and its earlier steps' dates and temperatures; none in a step made alone. */
  past: BodyPast | undefined;
}

/** What a body went through before a step: `temperatures` are those at `times`, from the first. */
export interface BodyPast {
  entries: readonly HistoryEntry[];
  times: readonly number[];
  temperatures: readonly number[];
}

/** A step at its beginning, on the values the body has then. */
export function stepOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  past?: BodyPast,
): Step {
  const from = Math.max(f.formedTime, c.time - c.dt);
  const floor = Math.min(c.time, Math.max(from, c.disk.lifetime));
  return {
    from,
    floor,
    cause: floor,
    air: s.air,
    heat: s.heat,
    temperature: s.surfaceTemperature,
    waterState: s.waterState,
    water: s.water,
    shownCraters: s.shownCraters,
    bareCraters: s.bareCraters,
    clearedAt: s.clearedAt,
    dried: undefined,
    dates: {},
    basinsFrom: undefined,
    cratersFrom: undefined,
    past,
  };
}

/** Rounds of halving a step to date a change inside it: to a millionth of it. */
const DATE_ROUNDS = 20;

/**
 * When, between `from` and `to`, `held` stopped holding: for a condition that holds at `from`, no
 * longer at `to`, and changes once. The one way everything steady is dated (step 16c of sprint 16c).
 */
export function lastHeld(held: (time: number) => boolean, from: number, to: number): number {
  let lo = from;
  let hi = to;
  for (let k = 0; k < DATE_ROUNDS; k++) {
    const mid = (lo + hi) / 2;
    if (held(mid)) lo = mid;
    else hi = mid;
  }
  return hi;
}

/**
 * When a threshold was crossed in a step: where `held` stopped holding, or, if it no longer did at the
 * start with the values the body has now, with what changed those: the step's `cause`, or an entry of
 * this step (`changed`, its date), before which it can't be.
 */
const crossedAt = (
  held: (time: number) => boolean,
  step: Pick<Step, 'from' | 'floor' | 'cause'>,
  c: StepContext,
  changed = 0,
): number =>
  held(step.from)
    ? Math.max(step.floor, changed, lastHeld(held, step.from, c.time))
    : Math.max(step.cause, changed);

/** What a process does at one step: values it moves steadily (not logged), and thresholds crossed. */
export interface ProcessResult {
  set?: Partial<BodyStateValues>;
  crossed?: readonly Crossing[];
}

type Air = BodyStateValues['air'];

/**
 * A process: returns what it changes at this step, or undefined for nothing. It must not change
 * its arguments; an object value (`air`) is replaced, never changed in place.
 */
export type Process = (
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
  step?: Step,
) => ProcessResult | undefined;

type Gas = Exclude<AtmosphereGas, 'none'>;

/**
 * The light on a body at a step, F⊕: at `a × orbitScale` (S16b-13), averaged over its orbit round the
 * star (S16c-9; a moon's is its planet's).
 */
export const fluxOf = (
  f: Pick<BodyFixed, 'a' | 'e'>,
  c: Pick<StepContext, 'luminosity' | 'orbitScale'>,
): number => (c.luminosity / (f.a * c.orbitScale) ** 2) * fluxFactor(f.e);

// ---- Heat and volcanism (S15-19, S15-20) ------------------------------------------------------------

/**
 * Volcanoes are active while the heat is at least this, relative to Earth's today. With
 * `HEAT_START`, `HEAT_TIME` and `heatSize` it ends the Moon's at ~1 Gyr, Mercury's at ~1.3, Mars's at
 * ~3, a planet of twice Mars's mass at ~4 to 4.5, and keeps those from about half Earth's mass going
 * past 5 (S15-20; 0.25 before step 7 of sprint 15).
 */
export const VOLCANIC_HEAT = 0.3;
/**
 * Carbon dioxide outgassed, bar per Gyr, per unit of heat, per M⊕ of rock and iron, times g/R²
 * (Earth units: the column of a gas mass goes as M g / R²). With the magma ocean's
 * `MAGMA_OCEAN_CO2`, Venus ends with ~90 bar (11 before step 7 of sprint 15, with no magma ocean's
 * air).
 */
export const OUTGAS_CO2 = 6;

const YEARS_PER_GYR = 1e9;

/**
 * Interior heat at `time`, relative to Earth's today: it falls with time, slower for larger bodies,
 * over a floor of tidal heat (S15-19, S15-24), which dies away after a chain breaks (S16c-6). It never
 * rises.
 */
export function interiorHeat(f: BodyFixed, time: number): number {
  // Made by its rock, so it goes by the body as it joined stage 6, whatever ice it lost (S16c-5).
  const joined = startOf(f);
  const size = Math.min(joined.radius, HEAT_RADIUS_CAP);
  const age = Math.max(0, time - f.formedTime);
  return startingHeat(joined) * Math.exp(-age / (HEAT_TIME * size)) + tidalHeatAt(f, time);
}

/** Heat (S15-19, S15-24, S16c-6), by `interiorHeat`. */
const heat: Process = (s, f, c) => {
  if (isGiant(f)) return undefined;
  const h = interiorHeat(f, c.time);
  return h === s.heat ? undefined : { set: { heat: h } };
};

/**
 * An icy body becomes layered once its tidal heat has held at least this (relative to Earth's
 * interior heat today) for `LAYERING_YEARS` (S16c-13): enough to melt its ice and let the rock sink.
 * Tides only: the heat of its rock is already in its starting melt (aluminium-26, accretion), and
 * on its own it would separate every icy moon early, Callisto too. To tune.
 */
export const LAYERING_HEAT = 0.1;
export const LAYERING_YEARS = 1e8;

/**
 * Layering (S16c-13): an icy body separates fully (`separated`) once its tidal heat has held at
 * least `LAYERING_HEAT` for `LAYERING_YEARS`, or once it has melted through; a mixed one whose ice an
 * impact melted (`melt` partial) separates partly (`partly-separated`). Never back. Tidal heat never
 * rises, so it held that long exactly when it still had it `LAYERING_YEARS` after the body formed:
 * read inside the step (S16c-2), so a step longer than that misses nothing.
 */
export const layering: Process = (s, f, c, step = stepOf(s, f, c)) => {
  const now = s.layering;
  if (now === undefined || now === 'layered') return undefined;
  const heldAt = f.formedTime + LAYERING_YEARS;
  const heated = c.time >= heldAt && tidalHeatAt(f, heldAt) >= LAYERING_HEAT;
  // An impact that melted it did so at its own date.
  const melted = Math.max(step.floor, step.dates.melt ?? 0);
  if (heated || s.melt === 'full') {
    const time = heated ? Math.max(step.floor, heldAt) : melted;
    return { crossed: [{ id: 'separated', changes: { layering: 'layered' }, time }] };
  }
  if (now === 'mixed' && s.melt === 'partial') {
    return {
      crossed: [{ id: 'partly-separated', changes: { layering: 'partial' }, time: melted }],
    };
  }
  return undefined;
};

/** A surface to erupt onto and keep air over: not a giant, and no envelope left. */
export const hasSurface = (s: Readonly<BodyStateValues>, f: BodyFixed): boolean =>
  !isGiant(f) && s.envelope <= 0;

/**
 * Water's weight on the rock under it, Pa, at which nothing erupts or reaches the air (S16c-10).
 * Under more water than this, high-pressure ices (ice V and VI, from ~0.35 GPa near 0 °C) lie between
 * the ocean and the rock, as in Ganymede, Titan and Callisto but not Europa or Enceladus (Vance et
 * al. 2018, "Geophysical investigations of habitability in ice-covered ocean worlds"), and the weight
 * of the water above holds the melt down (Noack et al. 2016, "Can the interior structure influence
 * the habitability of a rocky planet?"). Life under ice also needs its ocean under it (`oceanOnRock`).
 */
export const ROCK_FLOOR_PRESSURE = 3.5e8;
/**
 * Volcanoes count at the surface (`WorldFacts.volcanic`, the volcanic surface) while they outgas at
 * least this share of what they would on bare rock (S16c-10).
 */
export const SURFACE_VOLCANISM = 0.5;
const EARTH_G = 9.80665;
/** Avogadro's number, per mol: a molar mass over it is a molecule's. */
const AVOGADRO = 6.02214076e23;
const KG_PER_EARTH_MASS_LIFE = 5.9722e24;
const M_PER_EARTH_RADIUS = 6.371e6;

/** The weight of `water` M⊕ of water spread over a body's surface, Pa (Infinity with no area). */
export function floorPressure(water: number, f: Pick<BodyFixed, 'gravity' | 'radius'>): number {
  const weight = water * KG_PER_EARTH_MASS_LIFE * f.gravity * EARTH_G;
  const area = 4 * Math.PI * (f.radius * M_PER_EARTH_RADIUS) ** 2;
  return area > 0 ? weight / area : Infinity;
}

/**
 * The share of its outgassing a volcanic body's air receives (S16c-10): all of it on bare rock,
 * falling as the weight of its surface water (in any state) nears `ROCK_FLOOR_PRESSURE`, none past it.
 */
export function outgassingShare(s: Readonly<BodyStateValues>, f: BodyFixed): number {
  if (!(s.water > 0)) return 1;
  return Math.max(0, 1 - floorPressure(s.water * EARTH_OCEAN, f) / ROCK_FLOOR_PRESSURE);
}

/**
 * Volcanoes the surface shows (S16c-10): active, and outgassing at least `SURFACE_VOLCANISM` of the
 * bare-rock rate. A body whose volcanoes are under deep water is volcanic only inside.
 */
export const surfaceVolcanic = (s: Readonly<BodyStateValues>, f: BodyFixed): boolean =>
  s.volcanic && outgassingShare(s, f) >= SURFACE_VOLCANISM;

/** The carbon dioxide, bar, volcanoes add in `years` at a heat of `heat` (S15-20, S16c-10). */
const outgassedCo2 = (
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  years: number,
  heat = s.heat,
): number =>
  outgassingShare(s, f) *
  OUTGAS_CO2 *
  heat *
  (f.ingredients.iron + f.ingredients.rock) *
  (f.gravity / f.radius ** 2) *
  (years / YEARS_PER_GYR);

/** `air` with that much carbon dioxide from volcanoes, and the nitrogen that comes with it. */
const withOutgassed = (air: Readonly<Air>, co2: number): Air => ({
  ...air,
  'carbon-dioxide': (air['carbon-dioxide'] ?? 0) + co2,
  nitrogen: (air.nitrogen ?? 0) + OUTGAS_N2 * co2,
});

/**
 * Volcanoes while the heat lasts (S15-20); while active they add carbon dioxide and nitrogen, less
 * under deep water (`outgassingShare`, S16c-10). They begin as soon as there is a surface, since the heat
 * only falls, and end where it passes under `VOLCANIC_HEAT` inside the step.
 */
const volcanism: Process = (s, f, c, step = stepOf(s, f, c)) => {
  if (!hasSurface(s, f)) return undefined;
  const active = s.heat >= VOLCANIC_HEAT;
  if (!active && !s.volcanic && !(step.heat >= VOLCANIC_HEAT)) return undefined;
  const crossed: Crossing[] = [];
  if (!s.volcanic) {
    const time = step.floor;
    const changes = { volcanic: true, volcanicStart: time };
    crossed.push({ id: 'volcanism-began', changes, time });
  }
  let end = c.time;
  if (!active) {
    end = heatFallsUnder((time) => interiorHeat(f, time), VOLCANIC_HEAT, step.from, c.time);
    end = Math.max(step.floor, end);
    crossed.push({
      id: 'volcanism-ended',
      changes: { volcanic: false, volcanicEnd: end },
      time: end,
    });
  }
  const heat = active ? s.heat : VOLCANIC_HEAT;
  const co2 = outgassedCo2(s, f, end - step.floor, heat);
  if (!(co2 > 0)) return crossed.length > 0 ? { crossed } : undefined;
  return { set: { air: withOutgassed(s.air, co2) }, crossed };
};

// ---- Magnetic fields (S16c-27) ----------------------------------------------------------------------

/**
 * A dynamo needs a metal core that separated (`melt` full): iron at least this share of the rock and
 * iron (the Moon's core is 1 to 2% of it, and made a field while it was young: Weiss & Tikoo 2014,
 * Science 346, 1246753)…
 */
export const DYNAMO_IRON = 0.01;
/** …and a core large enough to stir: a body of at least this radius, R⊕ (the Moon's is 0.273). */
export const DYNAMO_RADIUS = 0.25;
/**
 * The core stirs while the mantle draws off more heat than it can conduct, which goes as the gravity
 * (the adiabat's slope: Stevenson 2003, Earth Planet. Sci. Lett. 208, 1). Under one plate the mantle
 * stays hot and draws off little (Nimmo 2002, Geology 30, 987, on why Venus has no field), so this
 * much interior heat is needed for each Earth gravity: fixed by the Moon's strong field ending by
 * 3.56 billion years ago (Weiss & Tikoo 2014). Mars's then ends at about 1.4 Gyr (it was alive
 * between 0.1 and 0.9: Mittelholz et al. 2020, Science Advances 6, eaba0513), and a Venus's before today.
 */
export const DYNAMO_HEAT_LID = 2;
/**
 * …and with plates, which cool it from the top down to its core, this much: Earth's has lasted at
 * least 3.4 billion years and goes on at a heat of 1 (Tarduno et al. 2010, Science 327, 1238), and no
 * plates run under `PLATES_HEAT`, so while they do the core stirs. To tune.
 */
export const DYNAMO_HEAT_PLATES = 0.5;
/**
 * A body this much iron keeps its field, by its core freezing from the inside, long after its rock has
 * cooled: Mercury (70%), whose crust also held one 3.7 billion years ago (Johnson et al. 2015, Science
 * 348, 892).
 */
export const DYNAMO_IRON_RICH = 0.5;
/**
 * An icy moon's core, once separated, stirs while its chain forces tides of at least this much heat:
 * Ganymede (5e-4 here), the one moon with a field, where Titan and Callisto, as large but in no
 * chain, have none (Schubert et al. 1996, Nature 384, 544; Bland, Showman & Tobie 2008, Icarus 198,
 * 384, on what its resonance may have done). Europa, whose rock is hotter, is under `DYNAMO_RADIUS`.
 */
export const DYNAMO_TIDES = 1e-4;

/**
 * Whether a body's core makes a magnetic field (S16c-27). By the heat of its rock alone: tides warm
 * the mantle, which stops the core cooling, so a hotter Io has none (Wienbruch & Spohn 1995, Planet.
 * Space Sci. 43, 1045).
 */
export function makesField(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  time: number,
  heat = s.heat,
): boolean {
  if (!hasSurface(s, f) || f.radius < DYNAMO_RADIUS) return false;
  const { iron, rock } = f.ingredients;
  const share = iron / (iron + rock);
  if (!(share >= DYNAMO_IRON)) return false;
  const tides = tidalHeatAt(f, time);
  if (f.icy && s.layering === 'layered' && f.chain && tides >= DYNAMO_TIDES) return true;
  if (s.melt !== 'full' || (f.icy && s.layering !== 'layered')) return false;
  if (share >= DYNAMO_IRON_RICH) return true;
  const plates = s.tectonics === 'plate';
  const needed = (plates ? DYNAMO_HEAT_PLATES : DYNAMO_HEAT_LID) * f.gravity;
  return tides < VOLCANIC_HEAT && heat - tides >= needed;
}

/**
 * Magnetic fields starting and dying (S16c-27): two thresholds. Air loss doesn't read them. Run after the
 * rules (`AFTER_RULES`), so that plates that began or stopped in the step have been.
 */
export const dynamo: Process = (s, f, c, step = stepOf(s, f, c)) => {
  const on = makesField(s, f, c.time);
  if (on === s.field) return undefined;
  const { tectonics = 0, layering: layered = 0, melt = 0 } = step.dates;
  const was = (time: number) => makesField(s, f, time, interiorHeat(f, time)) !== on;
  const time = crossedAt(was, step, c, Math.max(tectonics, layered, melt));
  return on
    ? { crossed: [{ id: 'field-began', changes: { field: true }, time }] }
    : { crossed: [{ id: 'field-died', changes: { field: false, fieldEnded: time }, time }] };
};

// ---- Escape of hydrogen envelopes (S15-16) ----------------------------------------------------------

/** Energy-limited escape's efficiency (Owen & Wu 2017, arXiv:1705.10810; Lopez & Fortney 2013). */
export const ESCAPE_EFFICIENCY = 0.1;
/** An envelope this thin (share of mass) or less is gone: the planet is its bare core (S15-16). */
export const ENVELOPE_GONE = 0.001;

const KG_PER_EARTH_MASS = GM_EARTH / G_KM;
const G_SI = G_KM * 1e9;

/**
 * Energy-limited escape (Zahnle & Catling 2017, arXiv:1702.03386, eq. 28; Owen & Wu 2017):
 * Ṁ = η π R³ F_xuv / (G M), kg of hydrogen over the step (the XUV integrated over it, `xuvDose`), from
 * a body of `mass` M⊕ and `radiusKm` that takes in XUV over its own disk.
 */
function energyLimitedKg(f: BodyFixed, c: StepContext, mass: number, radiusKm: number): number {
  const fluenceSI =
    ((xuvDose(c.star, c.time - c.dt, c.time) * SUN_XUV_FLUX * SECONDS_PER_JULIAN_YEAR) /
      (f.a * c.orbitScale) ** 2) *
    fluxFactor(f.e);
  const radiusM = radiusKm * 1000;
  return (
    (ESCAPE_EFFICIENCY * Math.PI * radiusM ** 3 * fluenceSI) / (G_SI * mass * KG_PER_EARTH_MASS)
  );
}

/**
 * Escape of a hydrogen envelope (S15-16), at the energy limit over the step with the planet's radius
 * at its start (`radiusOf`, Lopez & Fortney 2014, at the step's flux and age). XUV is taken in some
 * 20% higher, but the efficiency was fitted to losses reckoned from the planet's own radius: Owen & Wu
 * 2017 (§2.2) leave the higher one out for that reason, as "folded into the efficiency". Checked in step
 * 16d of sprint 16c, which gave steam a radius of its own because its bodies' is the bare rock's. With water and ices
 * lost to space (`lost`), the only planet mass stage 6 changes.
 */
const envelopeEscape: Process = (s, f, c, step = stepOf(s, f, c)) => {
  if (isGiant(f) || !(s.envelope > 0)) return undefined;
  const core = f.solidMass;
  const gas = (core * s.envelope) / (1 - s.envelope);
  const mass = core + gas;
  // The radius at the plain flux, as `conditionsOf` gives it to the other stages (S16c-9).
  const flux = c.luminosity / (f.a * c.orbitScale) ** 2;
  const radiusKm = radiusOf({ ...f.ingredients, gas }, { flux, age: c.time }) * EARTH_RADIUS_KM;
  const lostKg = energyLimitedKg(f, c, mass, radiusKm);
  const left = gas - lostKg / KG_PER_EARTH_MASS;
  const envelope = left > 0 ? left / (core + left) : 0;
  if (envelope <= ENVELOPE_GONE) {
    // It falls with the XUV received since the step's start.
    const least = (core * ENVELOPE_GONE) / (1 - ENVELOPE_GONE);
    const start = c.time - c.dt;
    const dose = (xuvDose(c.star, start, c.time) * (gas - least)) / (lostKg / KG_PER_EARTH_MASS);
    const held = (time: number) => xuvDose(c.star, start, time) < dose;
    const time = crossedAt(held, step, c);
    return { crossed: [{ id: 'envelope-lost', changes: { envelope: 0 }, time }] };
  }
  return { set: { envelope } };
};

// ---- Surface temperature (S15-21) -------------------------------------------------------------------

/**
 * The greenhouse: a grey atmosphere, T = T_eq (1 + ¾ τ)^¼, with τ = Σ k_gas shape(P_gas), shape(P) =
 * (P^0.3 + P^1.2) / 2 (bar; 1 at 1 bar): shallow for thin air, where the strong bands saturate,
 * steep for thick air, where pressure broadening and collision-induced absorption take over. Fitted
 * through Mars (0.006 bar CO2, +5 K at a Bond albedo of 0.25), Venus (92 bar CO2, 737 K at 0.76),
 * Earth (0.78 bar N2 and liquid water, 288 K at 0.3) and Titan (1.45 bar N2 and 0.08 bar CH4, 94 K
 * at 0.27). N2's k is a choice (its collision-induced absorption matters on Titan); the rest follow.
 * It gives about +35 K for 1 bar of CO2 on Mars (Kasting 1991 has ~+20 to 30 K).
 */
export const GREENHOUSE_EXPONENTS = [0.3, 1.2] as const;
export const GREENHOUSE: Readonly<Record<Gas, number>> = {
  'carbon-dioxide': 1.21,
  water: 1.21,
  nitrogen: 0.25,
  methane: 1.8,
  hydrogen: 0,
  'rock-vapour': 0,
};
const [LOW, HIGH] = GREENHOUSE_EXPONENTS;
/** The greenhouse's shape in pressure, bar: 1 at 1 bar. The high power is the low one's fourth. */
const shape = (p: number) => {
  const low = p ** LOW;
  return (low + low * low * low * low) / 2;
};
/** Water vapour over liquid water: τ at 288 K (Earth's), rising with the temperature (feedback). */
export const VAPOUR_TAU = 0.558;
/** K over which the vapour's τ grows by its own value: a gain of about 0.3, so it settles. */
export const VAPOUR_SPAN = 60;
/**
 * Bond albedos by surface: bare rock, rock under air, open water, ice, and thick cloudy air. An icy
 * body's ice goes by its layering (S16c-13): rock and ice mixed to the surface (Callisto 0.22), or
 * separated (Ganymede 0.43), and separated ice renewed within `OLD_ICE_AGE` is fresh (Europa 0.67,
 * S16c-18). `ice` is the frozen sea of a body that isn't icy.
 */
export const ALBEDO_BY_SURFACE = {
  bareRock: 0.12,
  rockUnderAir: 0.25,
  haze: 0.27,
  ocean: 0.3,
  ice: 0.55,
  mixedIce: 0.25,
  layeredIce: 0.45,
  freshIce: 0.65,
  clouds: 0.75,
} as const;

/**
 * A frozen surface renewed less than this many years ago is young, smooth ice (`icy`); older, it is
 * `cratered-ice` (S16c-4, S16c-18). Europa's surface is 40 to 90 Myr old and Ganymede's grooved
 * terrain about 2 Gyr, Callisto's 4 Gyr (Zahnle et al. 2003, Icarus 163, 263).
 */
export const OLD_ICE_AGE = 1e9;

/**
 * Dust swept up on a locked moon's leading side (S16c-17, `BodyFixed.coating`) takes this off its
 * Bond albedo: Iapetus's dark side (0.03 to 0.05) covers about half its surface, against 0.5 to 0.6
 * on the other (Spencer & Denk 2010, Science 327, 432), about 0.25 over the whole; a source smaller
 * than Phoebe's ring darkens less. To tune.
 */
export const DARK_LEADING_ALBEDO = 0.1;
/** No surface is darker than this, whatever coats it. */
const DARKEST = 0.04;

/**
 * The albedo of a body's ice (S16c-13, S16c-18): an icy body's by its layering, mixed dark and
 * partly or fully layered brighter, and fresh (`freshIce`) when separated and renewed less than
 * `OLD_ICE_AGE` before `time`; a frozen sea's `ice`. A mixed body's renewed ice is as dirty as
 * before: what comes up is the same mix of rock and ice. Without `time` the ice is old.
 */
export function iceAlbedo(s: Readonly<BodyStateValues>, time?: number): number {
  if (s.layering === undefined) return ALBEDO_BY_SURFACE.ice;
  if (s.layering === 'mixed') return ALBEDO_BY_SURFACE.mixedIce;
  return time !== undefined && time - s.renewedAt < OLD_ICE_AGE
    ? ALBEDO_BY_SURFACE.freshIce
    : ALBEDO_BY_SURFACE.layeredIce;
}
/**
 * Methane over this, bar, makes an orange haze that hides the ground (Titan's albedo), and the trait
 * `hazy` (S16c-16).
 */
export const HAZE_METHANE = 0.01;
/** Air under this (bar) leaves rock bare; from 1 bar to `CLOUDS_FULL` clouds take over. */
const THIN_AIR = 0.001;
const CLOUDS_FULL = 30;
/** Water deep enough to cover the surface, km of global layer. */
export const COVERING_DEPTH = 0.1;
/** Liquid water at least this deep, km of global layer, is an ocean world (Earth has 2.7). */
export const OCEAN_WORLD_DEPTH = 5;
/** Km of global layer per Earth ocean on an Earth-sized body (1.4e21 kg over 5.1e14 m²). */
const KM_PER_OCEAN = 2.745;
/**
 * A giant's temperature at 1 bar over its equilibrium one: its own heat (Jupiter 165/110 K, Saturn
 * 134/81, Uranus 76/58, Neptune 72/47). Used for sub-Neptunes' envelopes too.
 */
export const GIANT_1BAR = 1.5;

/** bar, all gases. */
export function pressureOf(air: Readonly<Air>): number {
  let sum = 0;
  for (const gas in air) sum += air[gas as Gas] ?? 0;
  return sum;
}

/** Global layer of a body's water, km. */
export const depthOf = (water: number, f: BodyFixed) => (water * KM_PER_OCEAN) / f.radius ** 2;

/**
 * Water this deep, km of global layer, covers a rocky surface; less fills only the low ground, the
 * share covered going as the depth (Earth's 2.7 km covers 71%). So a little ice on a Mars-like
 * world brightens part of it, not all of it (step 7 of sprint 15).
 */
export const COVER_FULL_DEPTH = 3.8;

/**
 * The Bond albedo of a surface (S15-21) at `time` (years after collapse; for fresh ice, S16c-18,
 * none without it), with a leading side's dust (S16c-17) where the ground shows through the haze.
 */
export function albedoOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  pressure: number,
  time?: number,
): number {
  const land = pressure < THIN_AIR ? ALBEDO_BY_SURFACE.bareRock : ALBEDO_BY_SURFACE.rockUnderAir;
  let base: number = land;
  if ((s.air.methane ?? 0) >= HAZE_METHANE) base = ALBEDO_BY_SURFACE.haze;
  else {
    if (s.waterState === 'ice' || s.waterState === 'liquid') {
      const water = s.waterState === 'ice' ? iceAlbedo(s, time) : ALBEDO_BY_SURFACE.ocean;
      const share = Math.min(1, depthOf(s.water, f) / COVER_FULL_DEPTH);
      base = land + (water - land) * share;
    }
    if (f.coating?.leading) base = Math.max(DARKEST, base - DARK_LEADING_ALBEDO);
  }
  if (pressure <= 1) return base;
  const w = Math.min(1, Math.log(pressure) / Math.log(CLOUDS_FULL));
  return base + (ALBEDO_BY_SURFACE.clouds - base) * w;
}

/**
 * τ of the air's gases, without the vapour over liquid water; with `liquid`, without the air's own
 * steam too, which `vapourTau` counts (a sea under its own steam, S16c-15).
 */
function dryTau(air: Readonly<Air>, liquid = false): number {
  let tau = 0;
  for (const gas in air) {
    if (liquid && gas === 'water') continue;
    const p = air[gas as Gas] ?? 0;
    if (p > 0) tau += GREENHOUSE[gas as Gas] * shape(p);
  }
  return tau;
}

const vapourTau = (t: number) => VAPOUR_TAU * Math.max(0, 1 + (t - 288) / VAPOUR_SPAN);

/** Sunlight at Earth averaged over the whole globe, W/m² (1361 / 4). */
const MEAN_SUNLIGHT = 340.25;
/**
 * The hottest ground under any air (step 16b of sprint 16c), where the grey greenhouse, fitted up to
 * Venus, says far too much. A thick steam atmosphere sends out no more than about 283 W/m² however hot
 * its ground, up to 1 800 K; past that the light of its hot depths gets out, and what it sends out
 * climbs steeply. Boukrouche, Lichtenberg & Pierrehumbert 2021 (ApJ 919, 130, arXiv:2107.14150, §4.3)
 * give, under 260 bar of steam, 1 835 K for 311 W/m² taken in and 2 364 K for 1 343: so the temperature
 * goes as the light to the 0.173. Every other air here is easier for heat to leave than steam. It is
 * itself an upper limit: Selsis et al. 2023 (Nature 620, 287) find steam that doesn't convect all the
 * way down 400 to 1 500 K cooler round a Sun.
 */
export const STEAM_CEILING = { kelvin: 1800, light: 283, exponent: 0.173 } as const;
/**
 * …and no hotter than this, K, the end of their calculations: here molten rock gives off 0.2 bar of
 * its own vapour, 14 at 4 000 K (Visscher & Fegley 2013, ApJL 767, L12, eq. 6), so from here on the
 * light goes into boiling rock rather than warming it. To tune.
 */
export const ROCK_BOILS = 3000;

/** The ground's temperature `t`, K, held under `STEAM_CEILING` and `ROCK_BOILS`; `light` is W/m² taken in. */
function underCeiling(t: number, tEq: number, light: number): number {
  if (t <= STEAM_CEILING.kelvin) return t;
  const ceiling =
    STEAM_CEILING.kelvin * Math.max(1, light / STEAM_CEILING.light) ** STEAM_CEILING.exponent;
  // What the star alone gives is no greenhouse's doing.
  return Math.min(t, Math.max(tEq, Math.min(ceiling, ROCK_BOILS)));
}

/**
 * W/m²: the starlight a body with a surface takes in at `flux` (F⊕), averaged over the globe, as
 * `surfaceTemperatureOf` counts it.
 */
export const absorbedLight = (
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  flux: number,
  time?: number,
): number => (1 - albedoOf(s, f, pressureOf(s.air), time)) * flux * MEAN_SUNLIGHT;

/** x^¼, by two roots: much faster than a power, and stage 6 takes it hundreds of thousands of times. */
const fourthRoot = (x: number): number => Math.sqrt(Math.sqrt(x));

/** K at the surface for a stellar flux (F⊕), a solid body's values and air (S15-21). */
export function surfaceTemperatureOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  flux: number,
  time?: number,
): number {
  const pressure = pressureOf(s.air);
  const albedo = albedoOf(s, f, pressure, time);
  const tEq = 278.6 * fourthRoot((1 - albedo) * flux);
  const liquid = s.waterState === 'liquid';
  const dry = dryTau(s.air, liquid);
  let t = dry > 0 ? tEq * fourthRoot(1 + 0.75 * dry) : tEq;
  if (!liquid) return underCeiling(t, tEq, (1 - albedo) * flux * MEAN_SUNLIGHT);
  // The water vapour's feedback: a few rounds settle it to 0.01 K (its gain is about 0.3).
  for (let k = 0; k < 8; k++) {
    const next = tEq * fourthRoot(1 + 0.75 * (dry + vapourTau(t)));
    if (Math.abs(next - t) < 0.01) return next;
    t = next;
  }
  return t;
}

/**
 * The outer edge of the habitable zone, F⊕ (step 15 of sprint 16c): under this flux no air keeps
 * water liquid. Carbon dioxide warms a cold world only so far: past some 8 bar it scatters more light
 * than the heat it holds, and it freezes out high up (Kasting 1991's early Mars), which the grey
 * greenhouse, fitted at Mars and Venus, knows nothing of. That limit, the "maximum greenhouse", is
 * 0.356 for the Sun; this is the farther, "early Mars" one, 0.32: the light Mars had when its rivers
 * ran 3.8 billion years ago, whatever other gas helped. Kopparapu et al. 2014, arXiv:1404.5292,
 * Table 1, as `RUNAWAY`; the same for every mass.
 */
export const OUTER_EDGE = {
  flux: 0.32,
  a: 5.547e-5,
  b: 1.526e-9,
  c: -2.874e-12,
  d: -5.011e-16,
} as const;

/** The outer edge's flux round a star of `teff` K (`OUTER_EDGE`). */
export const outerEdgeFlux = (teff: number): number =>
  OUTER_EDGE.flux + inStarHeat(OUTER_EDGE, teff);

/**
 * K at the surface at a step: `surfaceTemperatureOf`, but past the outer edge at most water's
 * freezing point there, falling with the light as F^¼.
 */
export function groundTemperature(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): number {
  const flux = fluxOf(f, c);
  const t = surfaceTemperatureOf(s, f, flux, c.time);
  const edge = outerEdgeFlux(c.temperature);
  return flux < edge ? Math.min(t, FREEZING * fourthRoot(flux / edge)) : t;
}

/**
 * A solid surface at least this hot, K, is molten: a lava world (S15-31), with no crust for an
 * impact's hot water (S15-28). Silicate rock melts from about 1 400 K.
 */
export const MOLTEN_SURFACE = 1400;

/** K at 1 bar in a giant, or under a hydrogen envelope. */
const underEnvelope = (f: BodyFixed, c: StepContext): number =>
  GIANT_1BAR * equilibriumTemperatureAt(fluxOf(f, c));

/**
 * The surface temperature, from the brightening star (S15-15) and the greenhouse (S15-21), together
 * with the gases that condense at it (`condensed`). A solid surface that becomes hot enough to melt,
 * or cool enough to set, is a threshold (S15-31's `molten` surface is then traced to a line of the log).
 */
export const temperature: Process = (s, f, c, step = stepOf(s, f, c)) => {
  if (isGiant(f) || s.envelope > 0) {
    const t = underEnvelope(f, c);
    return t === s.surfaceTemperature ? undefined : { set: { surfaceTemperature: t } };
  }
  const { t, set } = condensed(s, f, c);
  if (t === s.surfaceTemperature) return set && { set };
  const molten = t >= MOLTEN_SURFACE;
  if (molten !== s.surfaceTemperature >= MOLTEN_SURFACE) {
    const id = molten ? 'surface-melted' : 'surface-set';
    // Seas that boiled, or steam that went, did it at once; else the star's light and the air.
    const was = (then: StepContext, air: Readonly<Air>) =>
      groundTemperature({ ...s, air }, f, then) >= MOLTEN_SURFACE !== molten;
    const time =
      (molten ? step.dried : undefined) ?? step.dates.waterState ?? whenChanged(s, c, step, was);
    return {
      ...(set ? { set } : {}),
      crossed: [{ id, changes: { surfaceTemperature: t }, time }],
    };
  }
  return { set: { ...set, surfaceTemperature: t } };
};

/**
 * The temperature again, once the water has settled (step 16b of sprint 16c): seas that boiled put
 * their steam in the air, and ice, steam and open water each take in light and hold heat in their own
 * way. So a step ends with its air, its temperature and its water agreeing. Without it a planet whose
 * seas boiled in its last step was shown with 266 bar of steam at 291 K. `evolveBody` leaves it out when
 * neither the air nor the water's state changed since `temperature`, as it would give the same.
 */
export const settled: Process = (s, f, c, step) =>
  hasSurface(s, f) ? temperature(s, f, c, step) : undefined;

// ---- Episodes going on at the end of a step (S16c-23; `episodes.ts`) ---------------------------------

/** Whether the body is frozen over in a snowball at `time` (S16c-25). */
export const isSnowball = (s: Readonly<BodyStateValues>, time: number): boolean =>
  s.snowballUntil > time;
/** Whether its surface is being overturned at `time` (S16c-26). */
export const isOverturning = (s: Readonly<BodyStateValues>, time: number): boolean =>
  s.overturnUntil > time;
/**
 * Whether it has seas at `time`: liquid at the surface, or under a snowball's ice, which is a km or
 * so thick over an ocean that never froze (S16c-25), so its plates, its life and its wet years go on.
 */
export const hasSeas = (s: Readonly<BodyStateValues>, time: number): boolean =>
  s.waterState === 'liquid' || isSnowball(s, time);

// ---- Water and the runaway greenhouse (S15-21, S15-23) ----------------------------------------------

/** Water's triple point, bar and K; critical pressure, bar, and temperature, K. */
export const TRIPLE_PRESSURE = 0.00612;
const FREEZING = 273.15;
const CRITICAL_PRESSURE = 220.6;
export const CRITICAL_TEMPERATURE = 647.1;
/** Clausius–Clapeyron for water: L/R, K (40.65 kJ/mol). */
const WATER_L_OVER_R = 4889;
/** Under a hydrogen envelope, water is liquid up to this, K (S15-18's Hycean range). */
export const HYCEAN_MAX = 400;
/** A Hycean world's solids are at least this share water (S15-18). */
export const HYCEAN_WATER = 0.1;
/** Less water than this (Earth oceans) is gone. */
export const WATER_GONE = 1e-4;
/**
 * An ocean under ice lasts while the heat is at least this, relative to Earth's today (S15-23), and
 * the body is at least partly layered (S16c-13). Low enough for a layered Enceladus's tides (≈ 0.025),
 * high enough that a Ganymede at 4.6 Gyr (≈ 0.01, mostly its rock's) has none (S16c-12; 0.05 before
 * sprint 16c, when every disk moon had Io's forced e).
 */
export const OCEAN_HEAT = 0.015;
/**
 * Heat the rock's long-lived isotopes (uranium, thorium, potassium-40) make today, per area by
 * `heatSize`, as a share of Earth's heat flow (S16c, step 8): Earth's are about 20 of its 44 TW
 * (KamLAND Collaboration 2011, Nature Geoscience 4, 647), 0.45; the chondritic rock of an icy body
 * kept the potassium Earth's mantle lost, about 15% more heat per kg (Lodders 2003's CI abundances).
 * `insulatedOcean` reads it.
 */
export const RADIOGENIC_SHARE = 0.5;
/**
 * Years for that heat to fall by e: about four times today's 4.5 Gyr ago (Turcotte and Schubert
 * 2014, Geodynamics, 3rd ed., §4.6), so 4.5 Gyr / ln 4.
 */
export const RADIOGENIC_TIME = 3.25e9;
/** Years after collapse at which `RADIOGENIC_SHARE` holds: Earth's age. */
const RADIOGENIC_AT = 4.5e9;
/**
 * Heat from the rock's long-lived isotopes alone, relative to Earth's heat flow today (S16c, step
 * 8). Stage 6's `heat` falls faster in a small body (`HEAT_TIME` per radius, set by how long its
 * volcanoes last, S15-20), but what the isotopes make still passes up through an ice shell, which is
 * what keeps an ocean under it (`insulatedOcean`). By the rock the body joined with.
 */
export function radiogenicHeat(f: BodyFixed, time: number): number {
  return (
    RADIOGENIC_SHARE * heatSize(startOf(f)) * Math.exp((RADIOGENIC_AT - time) / RADIOGENIC_TIME)
  );
}
/** Ice's conductivity is this over its temperature, W/m (Klinger 1980; Petrenko and Whitworth 1999). */
export const ICE_CONDUCTIVITY = 651;
/** Earth's heat flow today, W/m² (Pollack, Hurter and Johnson 1993: 44 TW over 5.1 × 10¹⁴ m²). */
export const EARTH_HEAT_FLOW = 0.087;
/**
 * Ice I gives way to ice III under 209.9 MPa (the ice I, ice III and water triple point, at 251 K),
 * so an ice I shell is never thicker than the column weighing this; an ocean lies above it or not at
 * all (Vance et al. 2018). Ganymede's limit is about 160 km down.
 */
export const ICE_I_PRESSURE = 2.1e8;
/** Ice I's density, kg/m³. */
const SHELL_DENSITY = 920;
/**
 * Where water with ammonia freezes, K, by its ammonia's share of the liquid: the liquidus of the
 * ammonia–water system down to its eutectic, 176 K at 32.1% (Kargel 1992, Icarus 100, 556).
 */
export const AMMONIA_LIQUIDUS: readonly (readonly [number, number])[] = [
  [0, 273.15],
  [0.1, 259],
  [0.2, 238],
  [0.3, 189],
  [0.321, 176],
];
/**
 * An ocean left under ice holds the ammonia of the water that froze above it, so as it thins its
 * melting point falls, and a thin ammonia-rich ocean lasts nearly to the eutectic (Grasset and Sotin
 * 1996, Icarus 123, 101; Hussmann, Sohl and Spohn 2006). The thinnest counted is a thirtieth of the
 * water, holding thirty times the ice's share: 1% of ammonia in the ice reaches the eutectic.
 */
export const OCEAN_AMMONIA_GAIN = 30;

/** Where the ocean under an icy body's shell freezes, K (`AMMONIA_LIQUIDUS`). */
export function oceanMeltingPoint(f: BodyFixed): number {
  const c = Math.min(0.321, (f.iceMix?.ammonia ?? 0) * OCEAN_AMMONIA_GAIN);
  for (let k = 1; k < AMMONIA_LIQUIDUS.length; k++) {
    const [c1, t1] = AMMONIA_LIQUIDUS[k]!;
    if (c <= c1) {
      const [c0, t0] = AMMONIA_LIQUIDUS[k - 1]!;
      return t0 + ((t1 - t0) * (c - c0)) / (c1 - c0);
    }
  }
  return AMMONIA_LIQUIDUS[AMMONIA_LIQUIDUS.length - 1]![1];
}

/**
 * The thickest ice I shell an icy body can have, m: its ice spread over it as a shell over the rest
 * (the ice at `SHELL_DENSITY`), but no deeper than `ICE_I_PRESSURE` weighs.
 */
export function thickestShell(f: BodyFixed): number {
  const radiusM = f.radius * M_PER_EARTH_RADIUS;
  if (!(radiusM > 0) || !(f.gravity > 0)) return 0;
  const iceM3 =
    ((f.ingredients.water + f.ingredients.ices) * KG_PER_EARTH_MASS_LIFE) / SHELL_DENSITY;
  const share = Math.min(1, iceM3 / ((4 / 3) * Math.PI * radiusM ** 3));
  const ice = radiusM * (1 - Math.cbrt(1 - share));
  return Math.min(ice, ICE_I_PRESSURE / (SHELL_DENSITY * f.gravity * EARTH_G));
}

/**
 * Whether the rock's own heat keeps an ocean under an icy body's ice (S16c, step 8): a conducting
 * shell over an ocean is ICE_CONDUCTIVITY × ln(T_melt / T_surface) / q thick for a heat flow q
 * (Ojakangas and Stevenson 1989; Hussmann, Sohl and Spohn 2006, Icarus 185, 258), so the ocean holds
 * while that fits within `thickestShell`. Ganymede's, Titan's and probably Callisto's oceans are kept
 * this way, not by tides; ammonia lowers the melting point (`oceanMeltingPoint`). Mid-sized moons
 * (Rhea, Titania) have too little rock for it.
 */
export const insulatedOcean = (
  s: Readonly<Pick<BodyStateValues, 'surfaceTemperature'>>,
  f: BodyFixed,
  time: number,
): boolean => conductingShell(s, f, time) <= thickestShell(f);

/** That shell's thickness, m: Infinity where the surface is as warm as the ocean, or nothing heats it. */
export function conductingShell(
  s: Readonly<Pick<BodyStateValues, 'surfaceTemperature'>>,
  f: BodyFixed,
  time: number,
): number {
  const melt = oceanMeltingPoint(f);
  if (!(s.surfaceTemperature > 0) || s.surfaceTemperature >= melt) return Infinity;
  const q = radiogenicHeat(f, time) * EARTH_HEAT_FLOW;
  return q > 0 ? (ICE_CONDUCTIVITY * Math.log(melt / s.surfaceTemperature)) / q : Infinity;
}

/**
 * Water from an ocean breaks out through a shell no thicker than this, m, even with no tides to crack
 * it (S16c-45): about Europa's, most likely 24 km thick (Howell 2021, Planet. Sci. J. 2, 129), the thickest with
 * signs of it. To tune.
 */
export const CRYO_SHELL = 3e4;

/**
 * Whether an icy body's ocean breaks out through its ice, as cryovolcanoes (S16c-45): its shell
 * flexed by tides of at least `OCEAN_HEAT` (Enceladus, Europa), or thin (`CRYO_SHELL`).
 */
export const isCryovolcanic = (s: Readonly<BodyStateValues>, f: BodyFixed, time: number): boolean =>
  f.icy &&
  s.subsurfaceOcean &&
  hasSurface(s, f) &&
  (tidalHeatAt(f, time) >= OCEAN_HEAT || conductingShell(s, f, time) <= CRYO_SHELL);

/** bar of steam per Earth ocean, at Earth's g/R² (1.4e21 kg × g over 4πR²). */
const STEAM_BAR_PER_OCEAN = 269;

/**
 * The runaway greenhouse's flux, F⊕ (Kopparapu et al. 2014, arXiv:1404.5292, Table 1): 0.99 for
 * 0.1 M⊕, 1.107 for 1 M⊕, 1.188 for 5 M⊕, so about 1.107 + 0.1165 log₁₀ M; plus their fit in the
 * star's temperature (the 1 M⊕ coefficients, T★ = T_eff − 5780 K, valid 2600 to 7200 K).
 */
export const RUNAWAY = {
  flux: 1.107,
  perDecade: 0.1165,
  a: 1.332e-4,
  b: 1.58e-8,
  c: -8.308e-12,
  d: -1.931e-15,
} as const;

/** How a limit of the habitable zone moves with the star's temperature: their eq. 4, less its flux. */
function inStarHeat({ a, b, c, d }: Record<'a' | 'b' | 'c' | 'd', number>, teff: number): number {
  const t = Math.min(7200, Math.max(2600, teff)) - 5780;
  return t * (a + t * (b + t * (c + t * d)));
}

/** The runaway greenhouse's threshold flux for a planet of `mass` M⊕ round a star of `teff` K. */
export function runawayFlux(mass: number, teff: number): number {
  const m = Math.min(5, Math.max(0.1, mass));
  return RUNAWAY.flux + RUNAWAY.perDecade * Math.log10(m) + inStarHeat(RUNAWAY, teff);
}

/** Water's boiling point at `pressure` bar, K (the critical point above its pressure). */
export function boilingPoint(pressure: number): number {
  if (pressure >= CRITICAL_PRESSURE) return CRITICAL_TEMPERATURE;
  return 1 / (1 / 373.15 - Math.log(pressure / 1.01325) / WATER_L_OVER_R);
}

/**
 * Water's state at the surface, by temperature and the air's pressure (S15-23). With too little
 * other air for liquid water, its own steam decides (S16c-15): a body that holds steam
 * (`holdsSteam`) and has water enough to fill its air to the saturation pressure keeps seas under
 * it, below the critical point; otherwise all of it is vapour.
 */
export function waterStateOf(
  s: Readonly<BodyStateValues>,
  t: number,
  f: BodyFixed,
): BodyStateValues['waterState'] {
  if (!(s.water > 0)) return 'none';
  if (s.runaway) return 'vapour';
  if (t < FREEZING) return 'ice';
  if (s.envelope > 0) return t <= HYCEAN_MAX ? 'liquid' : 'vapour';
  const p = pressureOf(s.air) - (s.air.water ?? 0);
  if (p < TRIPLE_PRESSURE) {
    if (t >= CRITICAL_TEMPERATURE || !holdsSteam(f, t)) return 'vapour';
    return steamOf(s.water, f) > saturationPressure(t) ? 'liquid' : 'vapour';
  }
  return t < boilingPoint(p) ? 'liquid' : 'vapour';
}

/**
 * What a change of the water's state is called in the log. Ice with too little air over it for
 * liquid water turns straight to vapour (S16b-66).
 */
function stateChange(
  s: Readonly<BodyStateValues>,
  from: BodyStateValues['waterState'],
  to: BodyStateValues['waterState'],
) {
  if (to === 'ice') return 'water-froze';
  const pressure = pressureOf(s.air) - (s.air.water ?? 0);
  if (from === 'ice' && to === 'vapour' && s.envelope <= 0 && pressure < TRIPLE_PRESSURE) {
    return 'ice-to-vapour';
  }
  if (to === 'vapour') return 'water-boiled';
  return from === 'ice' ? 'water-thawed' : 'water-condensed';
}

/**
 * The most steam, bar, a body's air holds (S16c-15): a few Earth oceans' worth. More water than that
 * is a deep supercritical layer under the air, part of the body's water, not its air; the grey
 * greenhouse (fitted from Mars's air to Venus's 92 bar, and Earth's runaway at 270 bar) can't speak
 * for it. Without it, a sub-Neptune's core of thousands of oceans, its envelope gone, made
 * 7 × 10⁵ bar of air and 20 000 K. Above the critical pressure, so a sea's saturation is unchanged.
 */
export const STEAM_MAX = 1000;

/** bar of steam all of a body's `water` (Earth oceans) makes, up to `STEAM_MAX`. */
export const steamOf = (water: number, f: BodyFixed) =>
  Math.min(STEAM_MAX, (STEAM_BAR_PER_OCEAN * water * f.gravity) / f.radius ** 2);

/**
 * Water's saturation vapour pressure over liquid water at `t` K, bar (Murphy & Koop 2005, "Review of
 * the vapour pressures of ice and supercooled water for atmospheric applications", eq. 10; fitted
 * from 123 to 332 K, within about 1.5% of IAPWS-95 to 400 K). Held at the critical point above it.
 */
export function saturationPressure(t: number): number {
  const T = Math.min(t, CRITICAL_TEMPERATURE);
  const ln =
    54.842763 -
    6763.22 / T -
    4.21 * Math.log(T) +
    0.000367 * T +
    Math.tanh(0.0415 * (T - 218.8)) * (53.878 - 1331.22 / T - 9.44523 * Math.log(T) + 0.014025 * T);
  return Math.min(CRITICAL_PRESSURE, Math.exp(ln) / 1e5);
}

/** Hydrogen's share of water's mass: what escapes when sunlight splits steam (S16c-42). */
const HYDROGEN_IN_WATER = 2.016 / 18.015;
/**
 * Hydrogen's binary diffusion through oxygen, b = 4.8 × 10¹⁹ T^0.75 per m per s (Zahnle, Kasting and
 * Pollack 1986, as Luger & Barnes 2015, Astrobiology 15, 119, eq. 13), at the 400 K they take for the
 * thermosphere's base. The limit goes as T^−0.25, so the temperature hardly matters.
 */
const ESCAPE_LAYER_T = 400;
const HYDROGEN_DIFFUSION = 4.8e19 * ESCAPE_LAYER_T ** 0.75;
const BOLTZMANN_SI = 1.380649e-23;
const HYDROGEN_ATOM = 1.674e-27;
/** An oxygen atom's mass less a hydrogen atom's, kg. */
const OXYGEN_EXCESS = 2.49e-26;

/**
 * How far steam reaches (step 16d of sprint 16c). Turbet et al. 2020 (A&A 638, A41, arXiv:1911.08878,
 * eqs. 2 and 3, Table 2) fit their steam atmospheres, up to 27 kbar, by one isothermal air of `T_eff`
 * under a gravity that falls with height: 1/r = 1/R − ln(P_s / P) k T_eff / (m g R²), and T_eff by a
 * polynomial in x = log₁₀ of the steam's share of the mass, y = log₁₀ g (m/s²) and z = log₁₀ of the
 * light (F⊕), each less the first number here and over the second. Good to 10% for 1 to 30 F⊕ and 0.2 to
 * 6 g, and held at those ends but for stronger light, with which T_eff goes on rising as its 0.14th power.
 */
const STEAM_REACH = { x: [-3.55, 1.31], y: [1.099, 0.4683], z: [0.7664, 0.4224] } as const;
const STEAM_FIT = {
  light: 1,
  gravity: [0.2, 6],
  /** bar: all of a body's water to their most, not `STEAM_MAX`, which is only what the greenhouse can use. */
  pressure: [2.7, 27_000],
} as const;
/**
 * XUV is taken in where the air is this thin, Pa: 1 nanobar, where the air above one atom's cross-section
 * of some 5 × 10⁻²² m² weighs as much (Murray-Clay et al. 2009, ApJ 693, 23; the same in Krenn et al.
 * 2021, arXiv:2105.05858, eq. 31). Turbet et al. stop at 0.1 Pa, what a transit shows.
 */
const XUV_PRESSURE = 1e-4;
const GAS_CONSTANT = 8.314462618;
/** kg/m³, as the body's own radius counts its water (ice). */
const WATER_DENSITY = 1000;

/**
 * The radius at which a body's `oceans` of water, all steam, take in XUV, over the solid body's (step 16d
 * of sprint 16c): about 1.1 for an Earth under one ocean, 2 to 3 for a hot planet of a third of its mass with
 * a deep layer of water under its steam. That water is in the body's own radius as if it were cold, so what the
 * steam stands on is less by as much. No farther than where so hot a gas flows away by itself
 * (G M m / 2 k T, the sonic point), as no air stands still beyond it, nor than the body's Hill radius from its star.
 */
export function steamRadius(oceans: number, f: BodyFixed, c: StepContext): number {
  const g = f.gravity * EARTH_G;
  const radius = f.radius * M_PER_EARTH_RADIUS;
  const scaled = ([middle, span]: readonly [number, number], v: number) =>
    (Math.log10(v) - middle) / span;
  const [least, most] = STEAM_FIT.pressure;
  const pa = Math.min(most, (STEAM_BAR_PER_OCEAN * oceans * f.gravity) / f.radius ** 2) * 1e5;
  // The steam's share of the mass, from its weight: P = g² x / (1 − x) / 4πG.
  const ratio = (4 * Math.PI * G_SI * Math.max(least * 1e5, pa)) / (g * g);
  const [lightest, heaviest] = STEAM_FIT.gravity;
  const x = scaled(STEAM_REACH.x, ratio / (1 + ratio));
  const y = scaled(STEAM_REACH.y, Math.min(heaviest, Math.max(lightest, f.gravity)) * EARTH_G);
  const z = scaled(STEAM_REACH.z, Math.max(STEAM_FIT.light, fluxOf(f, c)));
  const log =
    2.846 +
    x * (0.1555 + 0.01143 * y + 0.03393 * y * y + x * (0.04314 * y + 0.01859 * x)) +
    y * (0.08777 + y * (0.01736 - 0.01034 * y * y)) +
    0.06045 * z;
  // k T / m, over G M: one over a length.
  const perMetre = (GAS_CONSTANT * 10 ** log) / (MOLAR_MASS.water * g * radius * radius);
  const base = Math.max(radius / 2, radius - pa / (WATER_DENSITY * g));
  const inverse = 1 / base - Math.max(0, Math.log(pa / XUV_PRESSURE)) * perMetre;
  const still = inverse > 0 ? 1 / inverse : Infinity;
  const hill =
    f.a *
    c.orbitScale *
    AU_KM *
    1000 *
    Math.cbrt(f.mass / (3 * c.star.mass * EARTH_MASSES_PER_SUN));
  return Math.max(1, Math.min(still, 1 / (2 * perMetre), hill) / radius);
}

/**
 * Earth oceans of water left of `oceans` of steam after a step (S16c-42; the radius and the dragged
 * oxygen, step 16d of sprint 16c): sunlight splits the steam, its hydrogen escapes, and the oxygen
 * that stays behind is drawn down into the rock (not followed: `oxidising` is the rules').
 * - **Energy**: gas at `energyLimitedKg`, from the radius at which the steam takes in XUV
 *   (`steamRadius`), whose cube the loss goes by (Luger et al. 2015, Astrobiology 15, 57, eq. 17): for a
 *   light planet under hot steam several times the solid body's. While only hydrogen leaves, that is
 *   nine times its mass in water.
 * - **Diffusion**: hydrogen has to rise through the heavier gas (Hunten 1973; Luger & Barnes 2015),
 *   b g (m_O − m_H) / kT × x, with x hydrogen's share of the upper air: 2/3 in pure steam, falling as
 *   the steam thins out in the rest of the air (each water molecule split into three atoms, the other
 *   gases whole): x = 2w / (d + 3w), with d the rest of the air in oceans of water of as many
 *   molecules. Over a body's whole surface it is the same at any height.
 * - **Drag**: XUV stronger than that carries oxygen off too (Hunten, Pepin & Walker 1987). With η the
 *   share of the oxygen that leaves, (X − 1) / (X + 8) for X times the XUV that diffusion can use,
 *   the water lost is 9 / (1 + 8η) of the gas (Luger & Barnes 2015, eqs. 8 to 12 and A9), which is
 *   D x + (E − D x) / 9: what is over the diffusion limit takes whole water. In other air it lifts
 *   the heavy gases alike, and only the oxygen's share of them, w / (d + w), is water.
 *
 * So the rate goes by w alone: the time from one amount to another is ∫ dw / rate, taken over cells
 * of ln w that lie at the same places whatever the step, so 30 steps are as good as many (to a part in a thousand). Under
 * `WATER_GONE` it is gone (0). A Venus with an Earth's seas dries in some 55 Myr.
 */
export function steamLeft(
  oceans: number,
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): number {
  if (!(oceans > 0) || !(f.radius > 0) || !(c.dt > 0)) return oceans;
  return steamRun(oceans, s, f, c).left;
}

/**
 * Oceans a step at the energy limit from the solid body's radius, and at the diffusion limit with
 * x = 1, and the rest of the air, d, all as `steamLeft` tells.
 */
function steamPace(s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext) {
  const perOcean = EARTH_OCEAN * KG_PER_EARTH_MASS * HYDROGEN_IN_WATER;
  const energy = energyLimitedKg(f, c, f.mass, f.radius * EARTH_RADIUS_KM) / perOcean;
  const area = 4 * Math.PI * (f.radius * M_PER_EARTH_RADIUS) ** 2;
  const flux =
    (HYDROGEN_DIFFUSION * f.gravity * EARTH_G * OXYGEN_EXCESS) / (BOLTZMANN_SI * ESCAPE_LAYER_T);
  const diffusion = (flux * HYDROGEN_ATOM * area * c.dt * SECONDS_PER_JULIAN_YEAR) / perOcean;
  let moles = 0;
  for (const gas in s.air) {
    if (gas !== 'water') moles += (s.air[gas as Gas] ?? 0) / MOLAR_MASS[gas as Gas];
  }
  const d = (moles * MOLAR_MASS.water * f.radius ** 2) / (STEAM_BAR_PER_OCEAN * f.gravity);
  return { energy, diffusion, d };
}

/** Of a cell of `steamRun`, in ln w. */
const STEAM_CELL = Math.LN2;

/**
 * Steam through a step (`steamLeft`): what is left of `oceans`, and after how much of the step (at most
 * 1) it has gone, if it has.
 */
function steamRun(
  oceans: number,
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): { left: number; gone: number } {
  if (!(oceans > WATER_GONE)) return { left: 0, gone: 0 };
  const { energy, diffusion, d } = steamPace(s, f, c);
  if (!(energy > 0) || !(diffusion > 0)) return { left: oceans, gone: 1 };
  /** Steps to lose a share of w at w = e^y: w over the rate. */
  const slowness = (y: number): number => {
    const w = Math.exp(y);
    const e = energy * steamRadius(w, f, c) ** 3;
    const risen = (diffusion * 2 * w) / (d + 3 * w);
    return w / (e <= risen ? e : risen + ((e - risen) / 9) * (w / (d + w)));
  };
  const end = Math.log(WATER_GONE);
  let y = Math.log(oceans);
  let at = slowness(y);
  let passed = 0;
  while (y > end) {
    const lower = Math.max(end, STEAM_CELL * (Math.ceil(y / STEAM_CELL - 1e-9) - 1));
    const middle = slowness((y + lower) / 2);
    const bottom = slowness(lower);
    // Simpson's rule down to `y − span`, through the parabola of the cell's three values.
    const span = y - lower;
    const curve = 2 * (at + bottom - 2 * middle);
    const slope = bottom - at - curve;
    const taken = (u: number) => span * u * (at + u * (slope / 2 + (u * curve) / 3));
    if (passed + taken(1) > 1) {
      let lo = 0;
      let hi = 1;
      for (let k = 0; k < 40; k++) {
        const u = (lo + hi) / 2;
        if (passed + taken(u) < 1) lo = u;
        else hi = u;
      }
      return { left: Math.exp(y - span * lo), gone: 1 };
    }
    passed += taken(1);
    y = lower;
    at = bottom;
  }
  return { left: 0, gone: passed };
}

/** The share of the step after which `steamLeft` has none left, by the same pace: at most 1. */
export function steamGoneAfter(
  oceans: number,
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  c: StepContext,
): number {
  return oceans > WATER_GONE && c.dt > 0 ? steamRun(oceans, s, f, c).gone : 0;
}

/** The star's side of a step's context at another `time`: what the flux on a body goes by, and its size. */
export const contextAt = (c: StepContext, time: number): StepContext => ({
  ...c,
  time,
  luminosity: luminosityAt(c.star, time),
  radius: starRadiusAt(c.star, time),
  temperature: starTemperatureAt(c.star, time),
  orbitScale: orbitScaleAt(c.star, time),
});

/** When, inside a step, the star's light on a body reached the runaway greenhouse's. */
export const runawayAt = (
  f: BodyFixed,
  c: StepContext,
  step: Pick<Step, 'from' | 'floor' | 'cause'> = {
    from: c.time - c.dt,
    floor: c.time - c.dt,
    cause: c.time - c.dt,
  },
): number =>
  crossedAt(
    (time) => {
      const then = contextAt(c, time);
      return fluxOf(f, then) < runawayFlux(f.mass, then.temperature);
    },
    step,
    c,
  );

/**
 * When, inside a step, `held` stopped holding (step 16b of sprint 16c), as the star changed by its own
 * law and the air evenly from the start's, with everything else as it is at the step's end. If it had
 * stopped by the start, what changed at once did it: the step's `cause`.
 */
function whenChanged(
  s: Readonly<BodyStateValues>,
  c: StepContext,
  step: Step,
  held: (then: StepContext, air: Readonly<Air>) => boolean,
): number {
  const heldAt = (time: number): boolean => {
    const share = c.dt > 0 ? (time - step.from) / c.dt : 1;
    const air: Air = {};
    for (const gas in { ...step.air, ...s.air }) {
      const from = step.air[gas as Gas] ?? 0;
      const p = from + ((s.air[gas as Gas] ?? 0) - from) * share;
      if (p > 0) air[gas as Gas] = p;
    }
    return held(contextAt(c, time), air);
  };
  return crossedAt(heldAt, step, c);
}

/**
 * Water (S15-21, S15-23): the runaway greenhouse past its threshold flux; liquid, ice or vapour by
 * temperature and pressure; vapour lost to space; years wet; an ocean under the ice of an icy body
 * with enough heat inside. A change of state is dated inside the step, by the star's light and the air
 * (`whenChanged`): the last steps are a fifth of the age long, so seas that boiled hundreds of
 * millions of years ago would otherwise have boiled today.
 */
const water: Process = (s, f, c, step = stepOf(s, f, c)) => {
  if (isGiant(f) || s.waterState === 'none') return undefined;
  const crossed: Crossing[] = [];
  let w = s.water;
  let state: BodyStateValues['waterState'] = s.waterState;
  /** When its state changed, and whether by a runaway, whose steam then goes with its line. */
  let turned: number | undefined;
  let ranAway: Crossing | undefined;

  const runsAway = (then: StepContext) => fluxOf(f, then) >= runawayFlux(f.mass, then.temperature);
  if (!s.runaway && w > 0 && state === 'liquid' && s.envelope <= 0 && runsAway(c)) {
    turned = Math.max(runawayAt(f, c, step), step.dates.waterState ?? 0);
    ranAway = {
      id: 'runaway-greenhouse',
      changes: { runaway: true, waterState: 'vapour' },
      time: turned,
    };
    if (s.subsurfaceOcean) ranAway.changes.subsurfaceOcean = false;
    crossed.push(ranAway);
    state = 'vapour';
  }
  // Under the runaway's flux a thick steam can't last (that is what the limit means), so steam under
  // other air condenses once the air without it would be cool enough (S16c-42).
  const steamy = !s.runaway && state === 'vapour' && s.air.water !== undefined && !ownVapour(s, f);
  // A snowball holds its ice whatever its rising carbon dioxide, until it ends (S16c-25).
  const frozen = isSnowball(s, c.time);
  const was = state;
  const stateAt = (then: StepContext, air: Readonly<Air>) => {
    let t = s.surfaceTemperature;
    if (then !== c) {
      t = s.envelope > 0 ? underEnvelope(f, then) : groundTemperature({ ...s, air }, f, then);
    }
    if (steamy && !runsAway(then)) {
      const dry = { ...air };
      delete dry.water;
      t = groundTemperature({ ...s, air: dry }, f, then);
    }
    return waterStateOf(then === c ? s : { ...s, air }, t, f);
  };
  const next = ranAway ? state : frozen ? 'ice' : stateAt(c, s.air);
  if (next !== state && w > 0) {
    const changes: Partial<BodyStateValues> = { waterState: next };
    // Ice that melted or boiled leaves its ocean open: it didn't freeze.
    if (s.subsurfaceOcean) changes.subsurfaceOcean = false;
    if (steamy) {
      changes.air = { ...s.air };
      delete changes.air.water;
    }
    turned = Math.max(
      whenChanged(s, c, step, (then, air) => stateAt(then, air) === was),
      step.dates.waterState ?? 0,
    );
    crossed.push({ id: stateChange(s, was, next), changes, time: turned });
    state = next;
  }
  /** The part of the step in its last state. */
  const since = turned === undefined ? c : { ...c, dt: c.time - turned };

  const set: Partial<BodyStateValues> = {};
  // Wet for the part of the step it was. Seas that froze for good did so before the processes ran.
  const wasWet = s.waterState === 'liquid';
  const iced = !frozen && step.waterState === 'liquid' ? step.dried : undefined;
  if (frozen || (state === 'liquid' && turned === undefined))
    set.wetYears = s.wetYears + (c.time - step.floor);
  else if (wasWet) set.wetYears = s.wetYears + (turned! - step.floor);
  else if (state === 'liquid') set.wetYears = s.wetYears + since.dt;
  else if (iced !== undefined) set.wetYears = s.wetYears + (iced - step.floor);
  // Vapour escapes (on a body with a surface; an envelope keeps it), under air (S16c-42), and is part
  // of the air while it lasts: where its own vapour decides, `iceLoss` takes it (S16c-14). An icy
  // body's water is all at its surface, so what it loses is lost from its mass (S16c-5).
  if (state === 'vapour' && s.envelope <= 0 && w > 0 && (ranAway || !ownVapour(s, f))) {
    const full = w;
    w = steamLeft(w, s, f, since);
    const icy = startOf(f).icy;
    if (w < WATER_GONE) {
      const changes: Partial<BodyStateValues> = { water: 0, waterState: 'none' };
      const from = c.time - since.dt;
      const time = Math.max(step.floor, from + since.dt * steamGoneAfter(full, s, f, since));
      if (s.wetYears > 0) changes.driedAt = time;
      if (icy) changes.lost = { ...s.lost, water: startOf(f).ingredients.water };
      const left = { ...s.air };
      if (left.water !== undefined) {
        delete left.water;
        changes.air = left;
      }
      crossed.push({ id: 'water-lost', changes, time });
      return { set, crossed };
    }
    if (w !== s.water) {
      set.water = w;
      if (icy) set.lost = { ...s.lost, water: (s.lost.water ?? 0) + (s.water - w) * EARTH_OCEAN };
    }
    const air = { ...s.air, water: steamOf(w, f) };
    if (ranAway) ranAway.changes.air = air;
    else set.air = air;
  }
  // An ocean needs the ice above the rock, at least partly separated (S16c-13).
  const ocean =
    f.icy &&
    state === 'ice' &&
    s.layering !== 'mixed' &&
    (s.heat >= OCEAN_HEAT || insulatedOcean(s, f, c.time));
  // As the heat inside fell and the ground warmed or cooled over the step.
  const kept = (time: number): boolean => {
    const share = c.dt > 0 ? (time - step.from) / c.dt : 1;
    const t = step.temperature + (s.surfaceTemperature - step.temperature) * share;
    return (
      interiorHeat(f, time) >= OCEAN_HEAT || insulatedOcean({ surfaceTemperature: t }, f, time)
    );
  };
  if (ocean && !s.subsurfaceOcean) {
    // Seas that froze over are that ocean from the same date.
    const from = Math.max(step.dates.waterState ?? 0, step.dates.layering ?? 0);
    const time = turned ?? crossedAt((then) => !kept(then), step, c, from);
    crossed.push({
      id: 'ocean-under-ice',
      changes: { subsurfaceOcean: true, oceanSince: time },
      time,
    });
  } else if (!ocean && s.subsurfaceOcean && state === 'ice') {
    crossed.push({
      id: 'ocean-under-ice-froze',
      changes: { subsurfaceOcean: false },
      time: crossedAt(kept, step, c),
    });
  }
  return crossed.length > 0 ? { set, crossed } : { set };
};

// ---- Keeping air (S15-22) ---------------------------------------------------------------------------

/**
 * The cosmic shoreline (Zahnle & Catling 2017, arXiv:1702.03386, Fig. 2): a body keeps air while
 * the XUV it has received, relative to Earth's, is under (v_esc / `SHORELINE_SPEED`)⁴. Read from
 * their line, drawn by eye through Mars: I_xuv = 10⁻⁶ at 0.2 km/s, so 6.3 km/s at I = 1.
 */
export const SHORELINE_SPEED = 6.32;
/** Past the shoreline, air falls by e in this many years divided by how far past it is (x − 1). */
export const ESCAPE_TIME = 2e7;
/** The most `x − 1` counts for: the Moon is at ~50. */
export const ESCAPE_MAX = 50;
/**
 * Carbonates (S15-22): with liquid water and plate tectonics, carbon dioxide is locked into rock
 * until the surface is at `WEATHERING_TEMPERATURE` (the carbonate–silicate thermostat, Walker et al.
 * 1981), with this e-folding time. Not without plates (the plan's rule).
 */
export const LOCKING_TIME = 1e7;
export const WEATHERING_TEMPERATURE = 288;
/** Carbon dioxide the weathering leaves, bar (Earth's pre-industrial ~3e-4). */
export const CO2_FLOOR = 3e-4;
/** A gas under this, bar, is gone. */
export const GAS_GONE = 1e-9;
/** How far past the cosmic shoreline a body is: its XUV received over the line's (< 1 keeps air). */
export function shorelineRatio(f: BodyFixed, fluence: number): number {
  const line = (f.escapeSpeed / SHORELINE_SPEED) ** 4;
  return line > 0 ? ((fluence / f.a ** 2) * fluxFactor(f.e)) / line : Infinity;
}

/**
 * The impact shoreline (S16c-16; Zahnle & Catling 2017, arXiv:1702.03386, their impact-erosion
 * line): a moon keeps air while the typical speed of impacts on it is under this many times its
 * escape speed. Titan (about 10.5 km/s of impacts on 2.64 km/s of escape) keeps its air; Ganymede
 * (about 20 on 2.74) and Callisto (about 15 on 2.44) don't, which is why they have none (Zahnle,
 * Korycansky and Nixon 2014, "Transient climate effects of large impacts on Titan", Icarus 229, 378:
 * impact erosion against delivery). Moons only: round the star, the XUV shoreline is the one
 * planets are fitted to. To tune.
 */
export const IMPACT_SHORELINE = 5.5;
/**
 * The typical speed of impacts on a moon, km/s (S16c-16; `hitSpeed`): about 20 km/s for Ganymede, 15
 * for Callisto, 10.5 for Titan. Undefined for a planet.
 */
export function impactSpeed(
  f: Pick<BodyFixed, 'orbitSpeed' | 'a' | 'escapeSpeed'>,
  starMass: number,
): number | undefined {
  if (f.orbitSpeed === undefined || !(f.a > 0)) return undefined;
  return hitSpeed({ a: f.a, orbitSpeed: f.orbitSpeed, escapeSpeed: f.escapeSpeed }, starMass);
}

/**
 * How far past the impact shoreline a moon is (S16c-16): (v_imp / `IMPACT_SHORELINE` v_esc)⁴, on the
 * XUV shoreline's scale (< 1 keeps air); 0 for a planet.
 */
export function impactRatio(
  f: Pick<BodyFixed, 'orbitSpeed' | 'a' | 'escapeSpeed'>,
  starMass: number,
): number {
  const v = impactSpeed(f, starMass);
  if (v === undefined) return 0;
  return f.escapeSpeed > 0 ? (v / (IMPACT_SHORELINE * f.escapeSpeed)) ** 4 : Infinity;
}

/**
 * How fast air falls past either shoreline, the XUV's or a moon's impacts' (S16c-16): by e this many
 * times a year.
 */
function airPace(f: BodyFixed, c: StepContext): number {
  const past = (r: number) => (r > 1 ? Math.min(ESCAPE_MAX, r - 1) : 0);
  return (past(shorelineRatio(f, c.fluence)) + past(impactRatio(f, c.star.mass))) / ESCAPE_TIME;
}

/** Log₁₀ of the pressure whose `shape` is `y`, by Newton's method: a guide for `shapeInverse`. */
function shapeRoot(y: number): number {
  let x = Math.log10(2 * y) / (y >= 1 ? HIGH : LOW);
  for (let k = 0; k < 30; k++) {
    const p = 10 ** x;
    const low = p ** LOW;
    const high = low * low * low * low;
    const step = ((low + high) / 2 - y) / ((Math.LN10 * (LOW * low + HIGH * high)) / 2);
    x = Math.min(6, Math.max(-12, x - step));
    if (Math.abs(step) < 1e-12) break;
  }
  return x;
}

/** How far from Newton's root (log₁₀ bar) the bisection must still evaluate `shape`. */
const ROOT_MARGIN = 1e-9;

/**
 * The pressure, bar, whose `shape` is `y` (bisection in log P; 0 for y ≤ 0). Newton's root tells
 * which way each step goes when it is far from the root, so `shape` is evaluated only near it; the
 * steps, and so the result, are those of the plain bisection (checked at both sides of the margin,
 * else every step is evaluated).
 */
function shapeInverse(y: number): number {
  if (!(y > 0)) return 0;
  const root = shapeRoot(y);
  const guided = shape(10 ** (root - ROOT_MARGIN)) < y && !(shape(10 ** (root + ROOT_MARGIN)) < y);
  let lo = -12;
  let hi = 6;
  for (let k = 0; k < 40; k++) {
    const mid = (lo + hi) / 2;
    const below =
      guided && mid < root - ROOT_MARGIN
        ? true
        : guided && mid > root + ROOT_MARGIN
          ? false
          : shape(10 ** mid) < y;
    if (below) lo = mid;
    else hi = mid;
  }
  return 10 ** ((lo + hi) / 2);
}

/** The carbon dioxide (bar) that would leave the surface at `WEATHERING_TEMPERATURE`. */
function weatheredCo2(s: Readonly<BodyStateValues>, f: BodyFixed, flux: number): number {
  const others: Air = { ...s.air };
  delete others['carbon-dioxide'];
  const rest = pressureOf(others);
  const tauRest = dryTau(others, s.waterState === 'liquid') + vapourTau(WEATHERING_TEMPERATURE);
  // The albedo depends on the pressure left: a few rounds settle it.
  let co2 = s.air['carbon-dioxide'] ?? 0;
  let albedo = NaN;
  for (let k = 0; k < 3; k++) {
    const next = albedoOf(s, f, rest + co2);
    // The same albedo gives the same answer again.
    if (next === albedo) break;
    albedo = next;
    const tEq = 278.6 * ((1 - albedo) * flux) ** 0.25;
    const tau = ((WEATHERING_TEMPERATURE / tEq) ** 4 - 1) / 0.75 - tauRest;
    co2 = Math.max(CO2_FLOOR, shapeInverse(tau / GREENHOUSE['carbon-dioxide']));
  }
  return co2;
}

/**
 * Air lost past the shoreline (and, for a moon, past the impact shoreline, S16c-16), and locked as
 * carbonates (S15-22). What condenses goes with the temperature (`condensed`).
 */
const keepingAir: Process = (s, f, c) => {
  if (!hasSurface(s, f)) return undefined;
  const gases = Object.keys(s.air) as Gas[];
  if (gases.length === 0) return undefined;
  let ground = s.co2Ground;
  const pace = airPace(f, c);
  const kept = pace > 0 ? Math.exp(-c.dt * pace) : 1;
  const locking = hasSeas(s, c.time) && s.tectonics === 'plate';
  // Under a snowball's ice no rain weathers the rock (S16c-25), so what the volcanoes breathed out
  // since it began stays in the air: the greenhouse that ends it (Hoffman et al. 1998).
  const iced = isSnowball(s, c.time)
    ? Math.min(c.dt, c.time - Math.max(s.snowballSince, c.time - c.dt))
    : 0;
  const air: Air = {};
  let changed = false;
  for (const gas of gases) {
    let p = s.air[gas] ?? 0;
    // Steam is the water's own (the water process and `iceLoss` set it).
    if (gas !== 'water') {
      if (gas === 'carbon-dioxide' && ground > 0 && kept < 1) {
        // Carbon dioxide on the ground keeps the air full while it escapes.
        ground = Math.max(0, ground - p * (-Math.log(kept) - (1 - kept)));
      }
      p *= kept;
      // Jeans escape (S16c-15): blown off within the step, or lost at its rate.
      const lambda = jeansLambda(f.escapeSpeed, MOLAR_MASS[gas] / AVOGADRO, s.surfaceTemperature);
      if (lambda < BLOWOFF_LAMBDA) p = 0;
      else if (lambda < JEANS_SAFE_LAMBDA) {
        p = jeansLeft(
          p,
          MOLAR_MASS[gas] / AVOGADRO,
          s.surfaceTemperature,
          f.gravity * EARTH_G,
          lambda,
          c.dt,
        );
      }
      if (gas === 'carbon-dioxide' && locking) {
        const sealed = iced > 0 && s.volcanic ? Math.min(p, outgassedCo2(s, f, iced)) : 0;
        p -= sealed;
        const wet = iced > 0 ? ({ ...s, waterState: 'liquid' } as const) : s;
        const slowed = Math.exp(-(c.dt - iced) / LOCKING_TIME);
        const floor = weatheredCo2({ ...wet, air: { ...s.air, [gas]: p } }, f, fluxOf(f, c));
        if (p > floor) p = floor + (p - floor) * slowed;
        p += sealed;
        // What lies on the ground goes the same way, as it makes up for what the air loses.
        ground *= slowed;
      }
      if (!(p >= GAS_GONE)) {
        changed = true;
        continue;
      }
    }
    if (p !== s.air[gas]) changed = true;
    air[gas] = p;
  }
  const set: Partial<BodyStateValues> = {};
  if (changed) set.air = air;
  if (ground !== s.co2Ground) set.co2Ground = ground;
  return changed || ground !== s.co2Ground ? { set } : undefined;
};

/**
 * What plates that began or stopped inside a step did to the air since then (step 16c of sprint 16c; run by
 * their rules, `Rule.then`, over the rest of the step): once going they lock carbon dioxide away, as
 * `keepingAir` does; once stopped, what the volcanoes breathed out since stays, which `keepingAir`, run
 * while they still went, had locked away.
 */
export const platesAir: Process = (s, f, c) => {
  if (s.tectonics === 'plate') {
    if (!hasSeas(s, c.time) || isSnowball(s, c.time)) return undefined;
    const p = s.air['carbon-dioxide'] ?? 0;
    const floor = weatheredCo2(s, f, fluxOf(f, c));
    const slowed = Math.exp(-c.dt / LOCKING_TIME);
    const co2Ground = s.co2Ground * slowed;
    if (!(p > floor)) return { set: { co2Ground } };
    return {
      set: { co2Ground, air: { ...s.air, 'carbon-dioxide': floor + (p - floor) * slowed } },
    };
  }
  const end = s.volcanic ? c.time : (s.volcanicEnd ?? 0);
  const co2 = outgassedCo2(s, f, Math.max(0, end - (c.time - c.dt)));
  return co2 > 0 ? { set: { air: withOutgassed(s.air, co2) } } : undefined;
};

/**
 * Whether a body with a surface has air at the end of the step (S15-31): a threshold, at `AIR_TOP`
 * bar, so gaining air (from volcanoes or boiled seas) and losing all of it are lines of the log.
 * Run last, once the other processes have changed the air for this step.
 */
export const airCover: Process = (s, f, c, step = stepOf(s, f, c)) => {
  if (!hasSurface(s, f)) return undefined;
  const now = pressureOf(s.air);
  const airless = now < AIR_TOP;
  if (airless === s.airless) return undefined;
  const changes: Partial<BodyStateValues> = { airless, air: { ...s.air } };
  const { volcanic = 0, waterState = 0, envelope } = step.dates;
  // The steam an envelope held down, or of seas that boiled, is air at once.
  const steam = envelope !== undefined && step.waterState === 'vapour' ? envelope : undefined;
  const base =
    (airless ? undefined : (steam ?? step.dried)) ?? Math.max(step.cause, volcanic, waterState);
  const before = pressureOf(step.air);
  // Air comes evenly, from volcanoes or at once from boiled seas; it goes by a share of what is left,
  // past the shorelines at their pace.
  let share = 0;
  if (steam !== undefined) share = airless ? 1 : 0;
  else if (!airless && before < AIR_TOP) share = (AIR_TOP - before) / (now - before);
  else if (airless && before > AIR_TOP) {
    const all = Math.log(before / Math.max(now, GAS_GONE));
    const paced = airPace(f, c) * (c.time - base);
    share = Math.min(1, Math.log(before / AIR_TOP) / Math.max(all, paced));
  }
  const time = base + (c.time - base) * share;
  return { crossed: [{ id: airless ? 'air-lost' : 'air-gathered', changes, time }] };
};

// ---- Resurfacing (S16c-18) ---------------------------------------------------------------------------

/**
 * An icy body's ice moves and erases its craters while its heat is at least this, relative to Earth's
 * interior heat today (S16c-18): a Europa (tides ≈ 0.19, S16c-12) stays young, while a Callisto's or
 * Ganymede's rock falls under it within its first one to two Gyr. The same level as `LAYERING_HEAT`
 * and the trait `tidally-heated`. To tune.
 */
export const ICE_RENEW_HEAT = 0.1;
/**
 * Liquid water under at least this much air, bar, has weather that erases craters within a step
 * (S16c-18): Earth's and early Mars's, not a near-vacuum's.
 */
export const WEATHERING_AIR = 0.1;

/**
 * Whether a body's surface is being renewed at the end of a step (S16c-18): molten, volcanic at the
 * surface (`surfaceVolcanic`), with plates, icy with heat of at least `ICE_RENEW_HEAT`, or with
 * liquid water under at least `WEATHERING_AIR`. A large impact that melts the body renews it too,
 * at its own date (`rules/impacts.ts`). Since sprint 16c's step 8 also an icy shell over an ocean
 * flexed by tides of at least `OCEAN_HEAT` (`flexedShell`), as Enceladus's south is (tides ≈ 0.025).
 * And an ocean world whatever its air (S16c-47): its surface is its sea.
 */
export const renewedNow = (s: Readonly<BodyStateValues>, f: BodyFixed, time: number): boolean =>
  hasSurface(s, f) && (surfaceVolcanic(s, f) || wholeRenewal(s, f, time));

/**
 * Whether what renews the surface (`renewedNow`) does so everywhere at once and leaves no crater
 * (S16c-37): all of it but the lava of a rocky body with one plate, which covers it bit by bit
 * (`LAVA_COVER` in `craters.ts`). Its basins may outlast it (`basinRenewal`).
 */
export const wholeRenewal = (s: Readonly<BodyStateValues>, f: BodyFixed, time: number): boolean =>
  basinRenewal(s, f, time) || weathered(s, f);

/**
 * Seas under air, whose weather wears down everything smaller than a basin (S16c-37), or a sea that
 * covers it all, whatever the air (S16c-47).
 */
export const weathered = (
  s: Readonly<Pick<BodyStateValues, 'waterState' | 'water' | 'air'>>,
  f: BodyFixed,
): boolean =>
  s.waterState === 'liquid' &&
  s.water > 0 &&
  (pressureOf(s.air) >= WEATHERING_AIR || depthOf(s.water, f) >= OCEAN_WORLD_DEPTH);

/**
 * Whether the renewal takes the basins too (sprint 16c's step 12): the ground itself is made anew.
 * - Molten rock, plates, and an Io's lava: where tides alone keep the volcanoes going the heat comes
 *   out as lava everywhere, covering Io with about 1 cm a year, and not one crater is known there
 *   (Johnson et al. 1979, Nature 280, 746).
 * - An icy body's seas, which are its melted surface.
 * - An overturn (S16c-26): the crust itself sinks or is buried, everywhere, while it lasts.
 * - Water from a shallow ocean breaking out over the ice (`isCryovolcanic`, S16c-45).
 * - Flowing ice, by the rock's heat or by tides over an ocean. Ice that has only softened keeps a
 *   basin as a flat ring (Ganymede's palimpsests; Callisto's Valhalla), but ice moving over the whole
 *   body doesn't: Europa has no basin, and Ganymede and Callisto have far fewer than fell on them
 *   (Passey & Shoemaker 1982; Zahnle et al. 2003, Icarus 163, 263). `ICE_RENEW_HEAT` stands between
 *   the two, so a Callisto keeps the few that fell after its ice came to rest.
 *
 * Weather doesn't: it has worn Mars's oldest ground down by a few hundred metres to kilometres
 * (Robbins & Hynek 2012), against basins 3 to 9 km deep, and Hellas, Argyre and Isidis are older than
 * its rivers.
 */
export const basinRenewal = (s: Readonly<BodyStateValues>, f: BodyFixed, time: number): boolean =>
  s.surfaceTemperature >= MOLTEN_SURFACE ||
  s.tectonics === 'plate' ||
  isOverturning(s, time) ||
  (surfaceVolcanic(s, f) && tidalHeatAt(f, time) >= VOLCANIC_HEAT) ||
  (f.icy &&
    ((s.waterState === 'liquid' && s.water > 0) ||
      s.heat >= ICE_RENEW_HEAT ||
      isCryovolcanic(s, f, time)));

/** When, between `from` and `to`, `heatAt` (which only falls) passes under `level`. */
export const heatFallsUnder = (
  heatAt: (time: number) => number,
  level: number,
  from: number,
  to: number,
): number => lastHeld((time) => heatAt(time) >= level, from, to);

/**
 * Resurfacing (S16c-18): `renewedAt` set to the step's time while the surface is renewed
 * (`renewedNow`), silently, so it drifts into the present day. A renewal that ended inside the step is
 * dated at its end, the latest of what renewed it (S16c-2; all of it since step 16c): the last steps are
 * a fifth of the age long, too coarse for `OLD_ICE_AGE`. Run on the step's final state, before only
 * `bombardment` (`craters.ts`), which reads from the step when the ground was last free of basins and of
 * craters.
 */
export const resurfacing: Process = (s, f, c, step = stepOf(s, f, c)) => {
  if (!hasSurface(s, f)) return undefined;
  const now = renewedNow(s, f, c.time);
  const { from } = step;
  // Renewed at the step's start (the last step's end, or the body's forming), to rounding, or since,
  // by an overturn that ended inside it.
  if (s.renewedAt >= from - 1e-9 * c.time && !basinRenewal(s, f, c.time)) {
    // What takes the basins too (`basinRenewal`)…
    let basins = 0;
    const passed = (heatAt: (time: number) => number, level: number) => {
      if (heatAt(from) >= level && heatAt(c.time) < level) {
        basins = Math.max(basins, heatFallsUnder(heatAt, level, from, c.time));
      }
    };
    const tides = (time: number) => tidalHeatAt(f, time);
    const { dates } = step;
    if (step.temperature >= MOLTEN_SURFACE && s.surfaceTemperature < MOLTEN_SURFACE) {
      basins = Math.max(basins, dates.surfaceTemperature ?? 0);
    }
    if (f.icy) {
      if (step.waterState === 'liquid') basins = Math.max(basins, step.dried ?? 0);
      passed((time) => interiorHeat(f, time), ICE_RENEW_HEAT);
      // Water that broke out through the ice: until its shell grew too thick, a broken chain's tides
      // no longer flexed it, or its ocean froze.
      const ocean = s.subsurfaceOcean ? undefined : dates.subsurfaceOcean;
      if (s.subsurfaceOcean || ocean !== undefined) {
        const shown = { ...s, subsurfaceOcean: true };
        const breaks = (time: number) => isCryovolcanic(shown, f, time);
        if (breaks(from)) {
          const end = breaks(c.time) ? c.time : lastHeld(breaks, from, c.time);
          basins = Math.max(basins, Math.min(end, ocean ?? c.time));
        }
      }
    } else if (f.chain?.brokenAt !== undefined && outgassingShare(s, f) >= SURFACE_VOLCANISM) {
      passed(tides, VOLCANIC_HEAT);
    }
    if (basins > from) step.basinsFrom = basins;
    // …and what leaves them: weather, whose air may have thinned, and lava.
    let craters = basins;
    if (weathered(step, f) && !weathered(s, f)) {
      const before = pressureOf(step.air);
      const after = pressureOf(s.air);
      const gone = step.dried ?? (isSnowball(s, c.time) ? s.snowballSince : undefined);
      if (gone !== undefined) craters = Math.max(craters, gone);
      else if (before >= WEATHERING_AIR && after < WEATHERING_AIR) {
        const share =
          Math.log(before / WEATHERING_AIR) / Math.log(before / Math.max(after, GAS_GONE));
        craters = Math.max(craters, from + c.dt * share);
      }
    }
    if (craters > from) step.cratersFrom = craters;
    if (!now) {
      const lava = s.volcanicEnd !== undefined && outgassingShare(s, f) >= SURFACE_VOLCANISM;
      const renewedAt = Math.max(s.renewedAt, craters, lava ? s.volcanicEnd! : 0);
      return renewedAt === s.renewedAt ? undefined : { set: { renewedAt } };
    }
  }
  return !now || s.renewedAt === c.time ? undefined : { set: { renewedAt: c.time } };
};

/** Every process, in the order they run at each step. */
export const PROCESSES: readonly Process[] = [
  heat,
  envelopeEscape,
  layering,
  volcanism,
  iceOutgassing,
  keepingAir,
  temperature,
  water,
  iceLoss,
  settled,
  airCover,
  resurfacing,
  bombardment,
  dynamo,
];

/** Those that wait until a step's rules have run: `dynamo` goes by plates, and nothing goes by it. */
export const AFTER_RULES: ReadonlySet<Process> = new Set([dynamo]);

/** Those that do anything to a giant: the rest leave it alone. */
export const GIANT_PROCESSES: readonly Process[] = [temperature];
