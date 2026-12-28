/**
 * How far down the polar caps of a world with seas reach (`ice.capEdge`, S16d-12 in
 * planning/sprint-16d.md): the lowest latitude from which the year's mean temperature is below
 * freezing all the way to the pole. Pure, and drawing nothing. The conversion calls it, as only there
 * are a body's pole and spin settled; where thin frozen water lies on a world without seas is
 * worked out from its saved facts (`model/surface/frozen.ts`).
 *
 * The temperature by latitude is the standard solution of a linear energy-balance model (North
 * 1975): sunlight warms each latitude, the air carries heat between them, and the ground sends out
 * more light the warmer it is. With y = sin(latitude), T₀ the world's mean temperature and F the
 * light it takes in, averaged over the globe:
 *
 *     T(y) = T₀ + Σ F qₙ Pₙ(y) / (B + n(n+1) D),  n = 2, 4, 6
 *
 * - qₙ, the year's mean sunlight by latitude for a tilt β: q₂ = −⅝ P₂(cos β), q₄ = −9/64 P₄(cos β),
 *   q₆ = −65/1024 P₆(cos β) (Nadeau & McGehee 2017, Icarus 291, 46, arXiv:1510.04542, eq. 3).
 * - B, W/m² per K: how much more light leaves as the ground warms, the slope of the generator's own
 *   grey greenhouse (`GREENHOUSE`), the vapour over the seas included, which makes it shallower.
 * - D, W/m² per K: how well the air carries heat (`HEAT_CARRIED`).
 *
 * Weak points: the frozen limit decides Earth (263 K, where models with the ice's own brightness
 * put the edge, would leave it no cap); ice doesn't brighten the ground, and there are no seasons,
 * sea currents or land; D by the spin is doubtful for slow spinners; and whether snow reaches the pole
 * of a world with small seas isn't asked.
 */

import { TWO_PI } from '../../../foundation/math/units';
import type { AtmosphereGas, WorldFacts } from '../../../model/system/body';
import { MOLAR_MASS } from '../convert';
import { VAPOUR_SPAN, VAPOUR_TAU } from './processes';

/** K: water's freezing point, the caps' edge. */
export const CAP_FREEZING = 273.15;
/**
 * W/m² per K: how well Earth's air carries heat from one latitude to the next, and how it goes with a
 * world's own: as its pressure and heat capacity, and as the molar mass and the spin to the −2
 * (Williams & Kasting 1997, as given by Vladilo et al. 2013, ApJ 767, 65, arXiv:1302.4566, eq. A4).
 */
export const HEAT_CARRIED = 0.6;
/** Earth's air and spin, which `HEAT_CARRIED` is for: bar, J/(kg K), kg/mol, rad/s. */
const EARTH_AIR = {
  pressure: 1.013,
  heatCapacity: 1005,
  molarMass: 0.02897,
  spin: TWO_PI / 86_164,
};
/** J/(kg K) at constant pressure, near 300 K; rock vapour's (silicon monoxide) is 7R/2 per mole. */
const HEAT_CAPACITY: Readonly<Record<Exclude<AtmosphereGas, 'none'>, number>> = {
  hydrogen: 14_300,
  'carbon-dioxide': 844,
  nitrogen: 1040,
  methane: 2220,
  water: 1864,
  'rock-vapour': 660,
};
/** Stefan and Boltzmann's constant, W/(m² K⁴). */
const STEFAN = 5.670374e-8;

export interface CapInput {
  /** K, mean, at the surface. */
  temperature: number;
  atmosphere: Pick<WorldFacts['atmosphere'], 'pressure' | 'gases'>;
  /** W/m²: the starlight it takes in, averaged over the globe and the year (`absorbedLight`). */
  sunlight: number;
  /** Rad: its pole against that of its orbit round the star (a moon's: its planet's orbit). */
  tilt: number;
  /** Rad/s against the stars, either way round. */
  spin: number;
}

const P2 = (x: number) => (3 * x ** 2 - 1) / 2;
const P4 = (x: number) => (35 * x ** 4 - 30 * x ** 2 + 3) / 8;
const P6 = (x: number) => (231 * x ** 6 - 315 * x ** 4 + 105 * x ** 2 - 5) / 16;

/** D: how well the air carries heat between latitudes, W/m² per K; none without air. */
function heatCarried({ atmosphere: { pressure = 0, gases }, spin }: CapInput): number {
  let moles = 0;
  let mass = 0;
  let heat = 0;
  for (const gas in gases) {
    const p = gases[gas as keyof typeof HEAT_CAPACITY] ?? 0;
    const m = p * MOLAR_MASS[gas as keyof typeof HEAT_CAPACITY];
    moles += p;
    mass += m;
    heat += m * HEAT_CAPACITY[gas as keyof typeof HEAT_CAPACITY];
  }
  if (!(moles > 0)) return 0;
  return (
    (HEAT_CARRIED * (pressure / EARTH_AIR.pressure) * (heat / mass / EARTH_AIR.heatCapacity)) /
    ((mass / moles / EARTH_AIR.molarMass) ** 2 * (spin / EARTH_AIR.spin) ** 2)
  );
}

/** K: the year's mean at sin(latitude) `y`, on a world with liquid water. */
export function temperatureAcross(input: CapInput): (y: number) => number {
  const { temperature: mean, sunlight: light, tilt } = input;
  const c = Math.cos(tilt);
  const vapour = VAPOUR_TAU / VAPOUR_SPAN;
  const b = (4 * light) / mean - (0.75 * vapour * light ** 2) / (STEFAN * mean ** 4);
  const d = heatCarried(input);
  const k2 = (light * (-5 / 8) * P2(c)) / (b + 6 * d);
  const k4 = (light * (-9 / 64) * P4(c)) / (b + 20 * d);
  const k6 = (light * (-65 / 1024) * P6(c)) / (b + 42 * d);
  return (y) => mean + k2 * P2(y) + k4 * P4(y) + k6 * P6(y);
}

/**
 * Degrees of latitude the caps reach down to, for a world with seas that isn't locked to its star
 * (there the cold is on the night side, not at the poles). Undefined where the pole is above freezing,
 * tilted worlds' among them, or where every latitude is below it.
 */
export function capEdgeOf(input: CapInput): number | undefined {
  const across = temperatureAcross(input);
  const frozen = (latitude: number) => across(Math.sin((latitude * Math.PI) / 180)) < CAP_FREEZING;
  if (!frozen(90)) return undefined;
  let cold = 90;
  while (cold > 0 && frozen(cold - 1)) cold--;
  if (cold === 0) return undefined;
  let warm = cold - 1;
  for (let k = 0; k < 40; k++) {
    const middle = (warm + cold) / 2;
    if (frozen(middle)) cold = middle;
    else warm = middle;
  }
  return cold;
}
