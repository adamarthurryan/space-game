/**
 * The Sun's small bodies outside the two belts, as whole populations (step 16e of sprint 16c), in the
 * sources' units: AU and Earth masses. Counts are of bodies above a RADIUS of 1, 10 and 100 km, as in
 * `belts.ts`; the sources count by diameter, so these are their counts above 2, 20 and 200 km. The
 * generator's rules (`systems/evolution/background.ts`) are tested against these figures.
 *
 * **Drifters: the near-Earth asteroids**
 * - Distances: the semi-major axes of the model below, up to 4.2 AU.
 * - Over 1 km: 830 over 1 km in diameter (± 60), times 0.21 for those over 2 km by the same paper's
 *   slopes, 1.86 and then 2.63 (NEOMOD3, Nesvorný et al. 2024, arXiv:2404.18805, tables 2 and 3).
 * - Over 10 km: one, Ganymed, 37.7 km across, which is the largest (JPL's Small-Body Database, SBDB).
 * - Mass: an estimate, three quarters of it Ganymed's: those sizes at 2.2 g/cm³.
 * - Kinds: 42% silicate (S and Q) and 48% carbonaceous (B, C, P and D) once corrected for what is
 *   easier to see (Marsset et al. 2022, arXiv:2202.13796, sect. 4.1), and 3% M (their table 1's largest
 *   source, 3.3 ± 1.2%). The rest, of melted rock (V, E, A) and others, counts as stony.
 *
 * **Jupiter's Trojans**
 * - Over 1 km: 260 000 over 1 km in diameter (Yoshida, Terai & Ohtsuki 2026, arXiv:2603.16485), at
 *   the slope of 1.85 their surveys found (Uehata et al. 2022, arXiv:2204.08617).
 * - Over 10 km: 555, and over 100 km one, Hektor, 225 km across (SBDB, which is near complete there).
 * - Mass: about 10⁻⁵ (Nesvorný 2018, arXiv:1807.06647, sect. 9: 0.75 to 1 × 10⁻⁵; 1.9 × 10⁻⁵ in
 *   arXiv:1804.09913; older estimates from counts reach 10⁻⁴).
 * - Kinds: all dark C, P and D types (Grav et al. 2012, arXiv:1209.1549), which count as carbon-rich.
 *   No metal one is known.
 *
 * **Neptune's Trojans**
 * - Counts: about 80 over 100 km in diameter: 100 by Nesvorný et al. 2020 (arXiv:2006.01806, sect. 2,
 *   after Lin et al. 2019, Icarus 321, 426), or 2.4 times Jupiter's, 60 (Lin et al. 2021, arXiv:2006.10674). Smaller
 *   ones at a slope of 2, as Jupiter's; good to a factor of a few. None of the lasting ones known is
 *   over 200 km across: the brightest has H = 7.3, some 180 km (SBDB).
 * - Mass: Jupiter's, by that count. Kinds: taken as all icy.
 *
 * **Scattered bodies: the scattered disc and the Centaurs**
 * - Over 1 and 10 km: 2 × 10⁷ (± 0.8) over 10 km in diameter between 50 and 200 AU, and 21 000 (± 8000)
 *   Centaurs, at a slope of 2.1 (Nesvorný et al. 2019, arXiv:1907.10723, sect. 4).
 * - Over 100 km: 90 000 over 100 km in diameter (Lawler et al. 2018, arXiv:1803.07521), a twentieth
 *   of them over 200 km.
 * - Mass: a 300th of the 20 M⊕ they came from, as their number is (Nesvorný et al. 2019).
 * - Largest: Eris, 1 163 km (SBDB; a = 68 AU). Kinds: taken as all icy.
 *
 * All retrieved 2026-12-28.
 */

import type { BackgroundKind, BeltClass } from '../../../model/system/body';

export interface BackgroundRow {
  id: string;
  kind: BackgroundKind;
  planetId?: string;
  /** AU. */
  inner: number;
  outer: number;
  /** Earth masses. */
  mass: number;
  /** By radius. */
  counts: { over1km: number; over10km: number; over100km: number };
  /** Of those over 1 km, the Centaurs. */
  amongPlanets?: number;
  /** km. */
  largestRadius: number;
  composition: Record<BeltClass, number>;
}

/** In the generator's order. */
export const BACKGROUND: readonly BackgroundRow[] = [
  {
    id: 'drifters',
    kind: 'drifters',
    inner: 0.5,
    outer: 4.2,
    mass: 1.4e-8,
    counts: { over1km: 170, over10km: 1, over100km: 0 },
    largestRadius: 18.8,
    composition: { stony: 0.49, carbonaceous: 0.48, metal: 0.03, icy: 0 },
  },
  {
    id: 'trojans-jupiter',
    kind: 'trojans',
    planetId: 'jupiter',
    inner: 5.05,
    outer: 5.35,
    mass: 1e-5,
    counts: { over1km: 72_000, over10km: 555, over100km: 1 },
    largestRadius: 112.5,
    composition: { stony: 0, carbonaceous: 1, metal: 0, icy: 0 },
  },
  {
    id: 'trojans-neptune',
    kind: 'trojans',
    planetId: 'neptune',
    inner: 29.8,
    outer: 30.4,
    mass: 3e-5,
    counts: { over1km: 200_000, over10km: 2_000, over100km: 0 },
    largestRadius: 90,
    composition: { stony: 0, carbonaceous: 0, metal: 0, icy: 1 },
  },
  {
    id: 'scattered',
    kind: 'scattered',
    inner: 5.2,
    outer: 200,
    mass: 0.067,
    counts: { over1km: 590_000_000, over10km: 4_700_000, over100km: 4_600 },
    amongPlanets: 620_000,
    largestRadius: 1163,
    composition: { stony: 0, carbonaceous: 0, metal: 0, icy: 1 },
  },
];
