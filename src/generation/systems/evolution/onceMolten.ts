/**
 * Whether a world was once molten all over, and when its surface last set (S16e-8 in
 * planning/sprint-16e.md). Read from what stage 6 and its history already hold; draws nothing.
 *
 * - **The heat of forming:** a body that melted through as it formed (`meltOf`), or a moon made of what
 *   a giant impact threw off.
 * - **A giant impact** by an embryo large enough to melt the whole crust (over `TWO_FACED_MOST`), or a
 *   smaller impact that melts rock through (`meltsThrough`).
 * - **A lost envelope:** hydrogen keeps the rock under it molten for billions of years (Vazan
 *   et al. 2018, Astrophys. J. 869, 163), so it is taken to set
 *   once that is gone. Not all do (Breza, Nixon & Kempton 2025, arXiv:2509.20429).
 * - **Its star's heat:** lava that set as it cooled, or is molten today.
 *
 * Tides aren't among them: even Io, the most heated, has no ocean of magma (Park et al. 2025, Nature 638, 69).
 */

import type { OnceMolten } from '../../../model/system/body';
import type { BodyStateValues, HistoryEntry } from '../../../model/system/record';
import { TWO_FACED_MOST } from '../giantImpacts';
import { MOLTEN_SURFACE } from './processes';
import { meltsThrough } from './rules/impacts';
import { isGiant, type BodyFixed } from './state';

/**
 * Years a magma ocean takes to set at the top: 98% of it is solid in under 5 million years, on an Earth or a
 * Mars, however deep it was (Elkins-Tanton 2008, Earth Planet. Sci. Lett. 271, 181), and water can rain out in
 * 0.1 to 10 (Lebrun et al. 2013, J. Geophys. Res. Planets 118, 1155). The Moon's went on under its crust for
 * 150 to 200 million more (`CRUST_DELAY`).
 */
export const SETTING_YEARS = 5e6;

/** When a stepped body's surface last set, or null if it never melted, or lies under hydrogen. */
export function onceMoltenOf(
  s: Readonly<BodyStateValues>,
  f: BodyFixed,
  age: number,
  starMass: number,
  entries: readonly HistoryEntry[],
): OnceMolten | null {
  if (isGiant(f) || s.envelope > 0) return null;
  if (s.surfaceTemperature >= MOLTEN_SURFACE) return { until: age };
  let melted = -Infinity;
  let set = 0;
  const at = (time: number) => (melted = Math.max(melted, time));
  const blow = f.giantImpact;
  if (s.melt === 'full' || f.origin === 'impact') at(f.formedTime);
  if (blow && blow.share > TWO_FACED_MOST) at(blow.time);
  // An icy body's ice melts, not its rock.
  if (!f.icy) {
    for (const { time, craterKm } of f.impacts) {
      if (time <= age && meltsThrough(f, craterKm, starMass)) at(time);
    }
  }
  for (const { event, time } of entries) {
    if (event === 'envelope-lost') at(time);
    else if (event === 'surface-set') set = Math.max(set, time);
  }
  const until = Math.min(age, Math.max(set, melted + SETTING_YEARS));
  return until > 0 ? { until } : null;
}
