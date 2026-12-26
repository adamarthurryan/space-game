/**
 * A star's facts in words (S13-30 in planning/sprint-13.md, S16b-25 in planning/sprint-16b.md),
 * shared by the inspector and the system browser. Pure.
 */

import { AU_KM } from '../../../foundation/math/units';
import { SUN_RADIUS_KM } from '../../../generation/systems/disk';
import type { StarInfo, StarPhase } from '../../../model/system/body';
import { STAR_TYPE_NAME } from './bodyDetails';

/** A star past the main sequence (S16b-29). */
export const PHASE_NAME: Readonly<Record<StarPhase, string>> = {
  subgiant: 'subgiant',
  'red-giant': 'red giant',
};

/** "G (yellow dwarf)", or "G (red giant)" once it has left the main sequence. */
export const starTypeText = (type: StarInfo['type'], phase?: StarPhase) =>
  `${type} (${phase ? PHASE_NAME[phase] : STAR_TYPE_NAME[type]})`;

/** Solar radii, and AU too once it is a fair part of a planet's orbit. */
export const starRadiusText = (suns: number) => {
  const au = (suns * SUN_RADIUS_KM) / AU_KM;
  return `${suns >= 100 ? suns.toFixed(0) : suns.toPrecision(3)} R☉${au >= 0.05 ? ` (${au.toFixed(au < 0.1 ? 3 : 2)} AU)` : ''}`;
};

/** What an evolved star has shed, in solar masses: under a thousandth is "almost none". */
export const massLostText = (suns: number) =>
  suns < 0.001 ? 'almost none' : `${suns.toFixed(3)} M☉`;

/**
 * The browser's tooltip on a star type's filter: "Show M stars (red dwarfs)". A G or F star may have
 * left the main sequence, and is then no dwarf (S16b-10).
 */
export const showStarsText = (type: StarInfo['type']) =>
  `Show ${type} stars (${STAR_TYPE_NAME[type]}s${type === 'G' || type === 'F' ? ', and any now subgiants or red giants' : ''})`;
