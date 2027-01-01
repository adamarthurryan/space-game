/**
 * Physical properties that follow from a body's mass and ingredients (S13-22).
 *
 * Radius, in three regimes. The exponents were checked against Chen & Kipping (2017,
 * "Forecaster"): R ∝ M^0.279 below ~2 M⊕, M^0.589 for Neptunian worlds, M^−0.044 for Jovian.
 * Their Neptunian and Jovian normalisations include inflated hot Jupiters and give ~4.3 R⊕ at
 * 17 M⊕ and ~14 R⊕ near Saturn's mass, so the curves here are anchored to Neptune and Jupiter
 * instead. The solid regime is Zeng et al. (2016): R = (1.07 − 0.21 × core mass fraction) ×
 * M^(1/3.7), so Earth comes out at 1 R⊕ and an iron-rich world smaller; ice puffs it up, to
 * about 1.25× at half ice and 1.5× all ice.
 *
 * Between bare cores and Neptunes, a core with a thin hydrogen envelope (a sub-Neptune, S15-17) is
 * its solid core plus the envelope's thickness, after Lopez & Fortney (2014, ApJ 792, 1,
 * arXiv:1311.0329): their equation 3, R_env = 2.06 R⊕ (M/M⊕)^−0.21 (f_env/5%)^0.59 (F/F⊕)^0.044
 * (age/5 Gyr)^−0.11, with the age exponent of their solar-metallicity models (the text by equation
 * 3; the equation as printed is for enhanced opacity, −0.18). R_env is measured from the core to
 * the radiative-convective boundary (~100 bar); their equation 2 adds the radiative atmosphere
 * above it, ln(P/P') scale heights at the equilibrium temperature. They take it to the transit
 * radius (20 mbar, ~9 H); here it goes to 1 bar (ln 100 ≈ 4.6 H), the level the giants' radii are
 * given at. From an envelope of `ENVELOPE_BLEND_FROM` the radius moves over to the Neptunian curve,
 * which it meets at `ENVELOPE_GAS_FRACTION`, so it doesn't jump there.
 *
 * Moons and small bodies take their radius from a density instead (S14-21): the planets' curve is
 * fitted to worlds of around an Earth mass, and would make a 10¹⁹ kg body about 450 kg/m³.
 *
 * Rotation and atmospheres come with the conversion (S13-23, S13-24).
 */

import { G } from '../../foundation/math/units';
import { AIR_TOP_BAR, MAJOR_MASS_THRESHOLD_KG } from '../../model/system/body';
import { EARTH_MASSES_PER_SUN } from './spacing';
import type { Ingredient, StarFacts } from '../../model/system/record';

/** The Sun's GM, km³/s². */
export const GM_SUN = 1.327_124_400_18e11;
/** Earth's GM, km³/s², consistent with `EARTH_MASSES_PER_SUN`. */
export const GM_EARTH = GM_SUN / EARTH_MASSES_PER_SUN;

/** Earth's mean radius, km. */
export const EARTH_RADIUS_KM = 6371;
/** Earth's mean density, g/cm³. */
export const EARTH_DENSITY = 5.514;

/** Solid worlds (Zeng et al. 2016): R⊕ = (1.07 − 0.21 CMF) × M^SOLID_EXPONENT. */
export const SOLID_EXPONENT = 1 / 3.7;
/** How much ice widens a solid world, per unit ice fraction. */
export const ICE_PUFF = 0.5;
/** Neptunian worlds: R ∝ M^0.589 (Chen & Kipping 2017), through Neptune (17.15 M⊕, 3.88 R⊕). */
export const NEPTUNIAN_EXPONENT = 0.589;
const NEPTUNE = { mass: 17.15, radius: 3.88 } as const;
/** Jovian worlds: R ∝ M^−0.044 (Chen & Kipping 2017), through Jupiter (317.8 M⊕, 11.21 R⊕). */
export const JOVIAN_EXPONENT = -0.044;
const JUPITER = { mass: 317.8, radius: 11.21 } as const;

/** Above this share of gas, a body has a thick envelope and follows the gaseous curves (S15-17). */
export const ENVELOPE_GAS_FRACTION = 0.1;
/**
 * Above this share of gas a body has an envelope at all: a sub-Neptune (S15-14). Below it, it is
 * a solid world.
 */
export const THIN_ENVELOPE_MIN = 0.001;
/** From this share of gas the thin envelope's radius moves over to the Neptunian curve. */
export const ENVELOPE_BLEND_FROM = 0.05;

/** Lopez & Fortney (2014), equation 3: R⊕ at 1 M⊕, 5% H/He, Earth's flux and 5 Gyr. */
const LF_RADIUS = 2.06;
const LF_MASS_EXPONENT = -0.21;
const LF_ENVELOPE_EXPONENT = 0.59;
const LF_FLUX_EXPONENT = 0.044;
/** Solar metallicity (their text by equation 3). */
const LF_AGE_EXPONENT = -0.11;
/** Their fit holds after 100 million years; younger envelopes are taken at that age. */
const LF_MIN_AGE = 1e8;
/** Scale heights from the envelope's top (~100 bar) to 1 bar: ln(100). */
const ATMOSPHERE_SCALE_HEIGHTS = Math.log(100);
/** Mean molecular weight of hydrogen and helium, kg (2.35 u). */
const H_HE_MOLECULE_KG = 2.35 * 1.660_539e-27;
const BOLTZMANN = 1.380_649e-23;
/** Earth's surface gravity, m/s². */
const EARTH_GRAVITY = 9.807;

/** Bond albedo assumed for equilibrium temperatures. */
export const ALBEDO = 0.3;

/**
 * The top of an atmosphere, bar (S15-32): air thinner than this at the surface is none. The
 * model's `AIR_TOP_BAR`, which a world's listed gases also go by.
 */
export const AIR_TOP = AIR_TOP_BAR;
/** Equilibrium temperature at Earth's flux with no albedo, K. */
const EQUILIBRIUM_1AU = 278.6;

/** Equilibrium temperature, K, at a flux (F⊕), with albedo `ALBEDO`. */
export function equilibriumTemperatureAt(flux: number): number {
  return EQUILIBRIUM_1AU * ((1 - ALBEDO) * flux) ** 0.25;
}

/**
 * The light a body on an orbit of eccentricity `e` receives over a whole orbit, relative to a round
 * orbit of the same semi-major axis: 1/√(1 − e²), since the flux goes as 1/r² and the time spent at
 * r as r² (S16c-9; Williams & Pollard 2002, "Earth-like worlds on eccentric orbits"). Every flux
 * stage 6 computes, the conversion's equilibrium temperatures and small bodies' deposit temperatures
 * take it, so one temperature holds everywhere. A thin envelope's radius (`conditionsOf`) doesn't.
 */
export function fluxFactor(e: number): number {
  return 1 / Math.sqrt(1 - e * e);
}

/**
 * What a thin envelope's size depends on besides the planet (S15-17): the flux it receives, F⊕,
 * and its age, years.
 */
export interface RadiusConditions {
  flux: number;
  age: number;
}

/** Earth's flux at 5 Gyr: where Lopez & Fortney's terms for flux and age are 1. */
export const REFERENCE_CONDITIONS: RadiusConditions = { flux: 1, age: 5e9 };

/** The conditions of a planet at `a` AU round `star` today. */
export function conditionsOf(
  planet: { a: number },
  star: Pick<StarFacts, 'luminosity' | 'age'>,
): RadiusConditions {
  return { flux: star.luminosity / planet.a ** 2, age: star.age };
}

export type Composition = Readonly<Record<Ingredient, number>>;

export function totalMass(m: Composition): number {
  return m.iron + m.rock + m.water + m.ices + m.gas;
}

/** A solid world's radius in R⊕, from its mass (M⊕), iron share of its rock and its ice share. */
export function solidRadius(mass: number, coreFraction: number, iceFraction: number): number {
  return (1.07 - 0.21 * coreFraction) * mass ** SOLID_EXPONENT * (1 + ICE_PUFF * iceFraction);
}

/** A Neptune-like world's radius in R⊕. */
export function neptunianRadius(mass: number): number {
  return NEPTUNE.radius * (mass / NEPTUNE.mass) ** NEPTUNIAN_EXPONENT;
}

/** A gas giant's radius in R⊕: the Neptunian curve until it meets the nearly flat Jovian one. */
export function giantRadius(mass: number): number {
  return Math.min(neptunianRadius(mass), JUPITER.radius * (mass / JUPITER.mass) ** JOVIAN_EXPONENT);
}

/** The radius of a body's solids alone, R⊕, without any gas: the solid curve. */
export function coreRadius(m: Composition): number {
  const solids = m.iron + m.rock + m.water + m.ices;
  if (!(solids > 0)) return 0;
  const metal = m.iron + m.rock;
  const coreFraction = metal > 0 ? m.iron / metal : 0;
  return solidRadius(solids, coreFraction, (m.water + m.ices) / solids);
}

/**
 * A thin hydrogen envelope's thickness above the core, R⊕ (Lopez & Fortney 2014, equation 3, solar
 * metallicity): for a planet of `mass` M⊕ whose envelope is `share` of it.
 */
export function envelopeThickness(
  mass: number,
  share: number,
  { flux, age }: RadiusConditions,
): number {
  return (
    LF_RADIUS *
    mass ** LF_MASS_EXPONENT *
    (share / 0.05) ** LF_ENVELOPE_EXPONENT *
    flux ** LF_FLUX_EXPONENT *
    (Math.max(age, LF_MIN_AGE) / 5e9) ** LF_AGE_EXPONENT
  );
}

/**
 * The radiative atmosphere above the envelope, to 1 bar, R⊕ (Lopez & Fortney 2014, equation 2):
 * ln(100) scale heights of hydrogen and helium at the equilibrium temperature, with the gravity at
 * radius `below` (R⊕) of a planet of `mass` (M⊕).
 */
export function radiativeAtmosphere(mass: number, below: number, flux: number): number {
  const gravity = (EARTH_GRAVITY * mass) / below ** 2;
  const scaleHeightKm =
    (BOLTZMANN * equilibriumTemperatureAt(flux)) / (H_HE_MOLECULE_KG * gravity) / 1000;
  return (ATMOSPHERE_SCALE_HEIGHTS * scaleHeightKm) / EARTH_RADIUS_KM;
}

/** A thin envelope's planet: core, envelope and radiative atmosphere, R⊕ (S15-17). */
export function thinEnvelopeRadius(m: Composition, conditions: RadiusConditions): number {
  const total = totalMass(m);
  const below = coreRadius(m) + envelopeThickness(total, m.gas / total, conditions);
  return below + radiativeAtmosphere(total, below, conditions.flux);
}

/**
 * Radius in Earth radii from mass by ingredient (S13-22, S15-17). Solid below
 * `THIN_ENVELOPE_MIN` of gas, a core and thin envelope up to `ENVELOPE_GAS_FRACTION`, moving over
 * to the Neptunian curve from `ENVELOPE_BLEND_FROM`, and the giants' curves above. `conditions`
 * (the planet's flux and age) matter only to thin envelopes.
 */
export function radiusOf(m: Composition, conditions = REFERENCE_CONDITIONS): number {
  const total = totalMass(m);
  if (!(total > 0)) return 0;
  const share = m.gas / total;
  // Neptune's curve, until it meets the giants'.
  if (share >= ENVELOPE_GAS_FRACTION) return giantRadius(total);
  if (share > THIN_ENVELOPE_MIN) {
    const thin = thinEnvelopeRadius(m, conditions);
    if (share <= ENVELOPE_BLEND_FROM) return thin;
    // Linear in log(share), from the thin envelope's radius to the Neptunian one at the top.
    const w =
      Math.log(share / ENVELOPE_BLEND_FROM) / Math.log(ENVELOPE_GAS_FRACTION / ENVELOPE_BLEND_FROM);
    return (1 - w) * thin + w * giantRadius(total);
  }
  const metal = m.iron + m.rock;
  const coreFraction = metal > 0 ? m.iron / metal : 0;
  const iceFraction = (m.water + m.ices) / total;
  return solidRadius(total, coreFraction, iceFraction);
}

// ---- Moons and small bodies (S14-21) ------------------------------------------------------------

/** The density of each solid ingredient, g/cm³. Moons and small bodies hold no gas. */
export const INGREDIENT_DENSITY: Readonly<Record<Exclude<Ingredient, 'gas'>, number>> = {
  iron: 7.8,
  rock: 3.3,
  water: 0.95,
  ices: 1.0,
};
/** Bodies under the major-body mass (10¹⁹ kg) are rubble, with this share of empty space. */
export const RUBBLE_POROSITY = 0.2;

export const KG_PER_EARTH_MASS = GM_EARTH / G;
const KG_PER_KM3 = 1e12; // of 1 g/cm³

/** The solid volume of `m`, km³, without any empty space. */
function solidVolumeKm3(m: Composition): number {
  const d = INGREDIENT_DENSITY;
  const parts = m.iron / d.iron + m.rock / d.rock + m.water / d.water + m.ices / d.ices;
  return (parts * KG_PER_EARTH_MASS) / KG_PER_KM3;
}

/** A moon's or small body's radius, km, from its mass by ingredient in M⊕ (S14-21). */
export function smallRadiusKm(m: Composition): number {
  const rubble = totalMass(m) * KG_PER_EARTH_MASS < MAJOR_MASS_THRESHOLD_KG;
  const volume = solidVolumeKm3(m) / (rubble ? 1 - RUBBLE_POROSITY : 1);
  return Math.cbrt((3 * volume) / (4 * Math.PI));
}

/**
 * The inverse of `smallRadiusKm`: the mass by ingredient, M⊕, of a body of this radius and make-up
 * (`makeUp` in any unit; only its proportions count). A body too light to be solid is rubble.
 */
export function smallMassOf(makeUp: Composition, radiusKm: number): Record<Ingredient, number> {
  const volume = (4 / 3) * Math.PI * radiusKm ** 3;
  const solid = volume / solidVolumeKm3(makeUp);
  const rubble = totalMass(makeUp) * solid * KG_PER_EARTH_MASS < MAJOR_MASS_THRESHOLD_KG;
  return scaleMass(makeUp, solid * (rubble ? 1 - RUBBLE_POROSITY : 1));
}

/** Every ingredient times `factor`. */
export function scaleMass(m: Composition, factor: number): Record<Ingredient, number> {
  return {
    iron: m.iron * factor,
    rock: m.rock * factor,
    water: m.water * factor,
    ices: m.ices * factor,
    gas: m.gas * factor,
  };
}

/** Bulk density in g/cm³, from mass in M⊕ and radius in R⊕. */
export function densityOf(mass: number, radius: number): number {
  return (EARTH_DENSITY * mass) / radius ** 3;
}

/** Surface gravity relative to Earth's, from mass in M⊕ and radius in R⊕. */
export function surfaceGravityOf(mass: number, radius: number): number {
  return mass / radius ** 2;
}
