/**
 * The disk of gas and dust round a forming giant, which its own moons are made in (S16c-43 in
 * planning/sprint-16c.md): its temperature, and so which ices its moons hold. Pure.
 *
 * The temperature has two parts, added as fluxes (T⁴), since each heats the same dust:
 *
 * - **the giant's own**, from the gas falling in: a disk through which mass flows inward steadily
 *   gives off 3GMṀ / 8πr³ per area (Canup & Ward 2002, AJ 124, 3404), so T ∝ (GMṀ)^¼ r^−¾. The gas
 *   that makes the moons falls in at a rate that goes as the giant's mass (Canup & Ward 2006, Nature
 *   441, 834), so with r in planet radii T = `GIANT_DISK_T` (M²/R³)^¼ (r/R)^−¾, Jupiter's 1;
 * - **the surroundings**: a giant's disk is no colder than the star's disk round it, which by then is
 *   a thin, quiet one heated only by starlight grazing its surface (`quietDiskTemperature`). The
 *   planets' own ice lines (`disk.ts`) are the young, transparent disk's, warmer by a half.
 *
 * Checked on the real moons round a Sun (`giantDisk.test.ts`): Io (260 K) dry, Europa (185 K) about
 * 8% water (6 to 8% in truth), Ganymede and Callisto icy (133 and 95 K) with no more than a trace of
 * ammonia, Titan (72 K) with ammonia and carbon dioxide, and a trace of methane. Enceladus (219 K)
 * comes out dry: it and its neighbours are thought to be younger, made from Saturn's rings.
 */

import { distanceAtTemperature, ICE_LINE_TEMPERATURE } from './disk';
import type { DiskFacts, StarFacts } from '../../model/system/record';

const JUPITER_MASS = 317.8;
/** Earth radii: Jupiter's mean radius (69 911 km). */
const JUPITER_RADIUS = 10.973;

/**
 * K at Jupiter's radius, from the gas falling in (S16c-43). It puts the ice line (170 K) at 10.7
 * radii, between Europa (9.6) and Ganymede (15.3), where Jupiter's was: the two bound it between 920
 * and 1 300 K. As an inflow it is Jupiter's mass in about 50 Myr, a tenth of the rate Canup & Ward
 * (2002) take for the moons' growth: the last moons form as the gas wanes (`DISK_MOON_TIME`).
 */
export const GIANT_DISK_T = 1000;

/**
 * A quiet disk's midplane temperature at `a` AU, K: heated only by starlight that grazes its flared
 * surface, 150 K (a/AU)^−3/7 round a young Sun (Chiang & Goldreich 1997, ApJ 490, 368), going as
 * L^2/7 M^−1/7 by the same balance.
 */
export function quietDiskTemperature(star: Pick<StarFacts, 'luminosity' | 'mass'>, a: number) {
  return 150 * star.luminosity ** (2 / 7) * star.mass ** (-1 / 7) * a ** (-3 / 7);
}

/**
 * K in the disk of a giant of `mass` M⊕ and `radius` R⊕ at `distance` planet radii from it, in
 * surroundings at `around` K.
 */
export function giantDiskTemperature(
  mass: number,
  radius: number,
  distance: number,
  around: number,
): number {
  const own =
    GIANT_DISK_T *
    ((mass / JUPITER_MASS) ** 2 / (radius / JUPITER_RADIUS) ** 3) ** 0.25 *
    distance ** -0.75;
  return (own ** 4 + around ** 4) ** 0.25;
}

/** Water ice's heat of sublimation over the gas constant, K (51.06 kJ/mol). */
const SUBLIMATION = 6141;

/**
 * The share of its ice that dust drifting into a disk at `t` K keeps (S16c-43): all of it up to the
 * ice line, and inside it falling as the ice's vapour pressure rises, by e every 5 K. So Europa's
 * place keeps a few per cent, from solids only partly dried on their way in (Ronnet, Mousis and
 * Vernazza 2017, ApJ 845, 92), and Io's nothing.
 */
export function iceKept(t: number): number {
  const line = ICE_LINE_TEMPERATURE.water;
  return t <= line ? 1 : Math.exp(-SUBLIMATION * (1 / line - 1 / t));
}

/**
 * What a giant's moon at `t` K takes its ices by (S16c-43): `kept`, how much of the water ice it has,
 * and `iceFrom`, the distance from the star, AU, at which the star's disk was as cold, to read against
 * the ice lines (never inside the water line: what ice there is, is water).
 */
export function moonIces(
  star: Pick<StarFacts, 'luminosity'>,
  disk: Pick<DiskFacts, 'iceLines'>,
  t: number,
): { kept: number; iceFrom: number } {
  const iceFrom = Math.max(disk.iceLines.water, distanceAtTemperature(star.luminosity, t));
  return { kept: iceKept(t), iceFrom };
}
