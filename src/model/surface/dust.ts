/** How much dust a world's air holds, by its weight and by how much of the ground is dry; no colour, no place. */

import type { WorldFacts } from '../system/body';
import { smoothstep } from './sphere';

/**
 * Dust in the air, optical depth straight up in visible light. Over dry ground: Mars's between its storms (a round figure), and the Earth's
 * over a whole desert, a year's mean (Gkikas et al. 2022, Atmos. Chem. Phys. 22, 3553: the western Sahara 0.30, the Taklamakan 0.25; the
 * 1.2 of the one dustiest hollow, the Bodélé, is no measure of a world). And the whole Earth's, under its 71% of sea (0.030 ± 0.010:
 * Ridley et al. 2016, as Kok et al. 2017 quote it; 0.032 in Gkikas et al.).
 */
const MARS_DUST = { depth: 0.5, bar: 0.0061 };
const DESERT_DUST = { depth: 0.3, bar: 1.013 };
const EARTH_DUST = { depth: 0.03, sea: 0.71 };
/**
 * Between those two deserts, and on past the Earth's, by a power of the pressure: a hundred and seventy times the air holds somewhat less.
 * Denser air lifts dust more easily but its winds are slower; two worlds are all there is to go by.
 */
const DENSER =
  Math.log(DESERT_DUST.depth / MARS_DUST.depth) / Math.log(DESERT_DUST.bar / MARS_DUST.bar);
const dryDust = (bar: number): number => MARS_DUST.depth * (bar / MARS_DUST.bar) ** DENSER;
/** Water binds the ground round it, and its rain washes the air: exponential in the share it covers, by the Earth's. */
const WASHED = Math.log(DESERT_DUST.depth / EARTH_DUST.depth) / EARTH_DUST.sea;

/** bar: past the first a dry world's deck begins to shut its sun out, and under the second, Venus's, the wind near the ground is a metre a second. */
export const CALM = [20, 92] as const;

/** The optical depth of dust, straight up, over ground a wind can lift it from (`airborneDust` in `makeup.ts` says which worlds have such ground). */
export function dustOver({ atmosphere, water }: Pick<WorldFacts, 'atmosphere' | 'water'>): number {
  const bar = atmosphere.pressure ?? 0;
  // Mars's air is about the thinnest that lifts any.
  const lifts = smoothstep(
    Math.log(0.0005),
    Math.log(MARS_DUST.bar),
    Math.log(Math.max(bar, 1e-9)),
  );
  if (lifts === 0) return 0;
  const calm = smoothstep(...CALM, bar);
  return lifts * (1 - calm) * dryDust(bar) * Math.exp(-WASHED * (water?.cover ?? 0));
}
