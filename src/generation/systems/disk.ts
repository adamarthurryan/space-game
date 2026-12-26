/**
 * Stage 2, the disk: its mass, lifetime, edges, temperature and ice lines (S13-14, S13-15).
 *
 * The temperature falls as 280 K × L^¼ / √(distance in AU), so every line scales with √L.
 */

import { AU_KM } from '../../foundation/math/units';
import { normal, range, type Rng } from '../../foundation/math/rng';
import { stableReach } from './companion';
import { STAR_ID, type DiskFacts, type IceLines, type WorkingSystem } from './types';

/** K at 1 AU from a star of the Sun's luminosity (S13-14). */
export const DISK_T_1AU = 280;

/** The temperatures of the ice lines, K (S13-15). */
export const ICE_LINE_TEMPERATURE: Readonly<Record<keyof IceLines, number>> = {
  water: 170,
  ammonia: 85,
  carbonDioxide: 80,
  methane: 30,
};

/** The Sun's radius, km. */
export const SUN_RADIUS_KM = 695_700;
const SOLAR_RADIUS_AU = SUN_RADIUS_KM / AU_KM;

/** The disk's temperature at `distance` AU from a star of `luminosity`, K. */
export function diskTemperature(luminosity: number, distance: number): number {
  return (DISK_T_1AU * luminosity ** 0.25) / Math.sqrt(distance);
}

/** The distance in AU at which the disk's temperature is `temperature` K. */
export function distanceAtTemperature(luminosity: number, temperature: number): number {
  return (DISK_T_1AU / temperature) ** 2 * Math.sqrt(luminosity);
}

export function iceLinesFor(luminosity: number): IceLines {
  const at = (k: keyof IceLines) => distanceAtTemperature(luminosity, ICE_LINE_TEMPERATURE[k]);
  return {
    water: at('water'),
    ammonia: at('ammonia'),
    carbonDioxide: at('carbonDioxide'),
    methane: at('methane'),
  };
}

// Tunable draws. The disk's mass is a share of the star's, around 1% (spread 0.3 dex, kept
// within 0.2% and 10%); its lifetime log-uniform over 1 to 10 million years (S13-14). The inner
// edge is where the dust is too hot to survive, at 1 000 to 1 400 K, but at least 5 stellar
// radii out; the outer edge is 30 to 80 AU scaled by √(star mass).
const DISK_SHARE_MEDIAN = 0.01;
const DISK_SHARE_SD_DEX = 0.3;
const DISK_SHARE_RANGE = [0.002, 0.1] as const;
const LIFETIME_RANGE = [1e6, 10e6] as const;
const INNER_EDGE_T_RANGE = [1000, 1400] as const;
const INNER_EDGE_MIN_STAR_RADII = 5;
const OUTER_EDGE_RANGE = [30, 80] as const;

/** Stage 2. Needs `star`. Returns a new working system with `disk` set. */
export function diskStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star } = ws;
  if (!star) throw new Error('diskStage: the star is not made yet (stage 1)');
  const { luminosity } = star;

  const dex = normal(rng, Math.log10(DISK_SHARE_MEDIAN), DISK_SHARE_SD_DEX);
  const share = Math.min(DISK_SHARE_RANGE[1], Math.max(DISK_SHARE_RANGE[0], 10 ** dex));
  const lifetime = Math.exp(range(rng, Math.log(LIFETIME_RANGE[0]), Math.log(LIFETIME_RANGE[1])));
  const innerEdge = Math.max(
    distanceAtTemperature(luminosity, range(rng, ...INNER_EDGE_T_RANGE)),
    INNER_EDGE_MIN_STAR_RADII * star.radius * SOLAR_RADIUS_AU,
  );
  const drawnEdge = range(rng, ...OUTER_EDGE_RANGE) * Math.sqrt(star.mass);
  // A companion cuts the disk at `STABLE_SHARE` of its stable limit (S16b-7, S16b-33); no draw
  // changes.
  const limit = stableReach(star);
  const outerEdge = Math.min(drawnEdge, limit);

  const disk: DiskFacts = {
    mass: share * star.mass,
    lifetime,
    innerEdge,
    outerEdge,
    iceLines: iceLinesFor(luminosity),
  };
  return {
    ...ws,
    disk,
    history: {
      ...ws.history,
      [STAR_ID]: [
        ...(ws.history[STAR_ID] ?? []),
        { stage: 'disk', time: 0, event: 'disk-formed', data: { mass: disk.mass } },
        ...(drawnEdge > limit
          ? [
              {
                stage: 'disk' as const,
                time: 0,
                event: 'truncated',
                data: { what: 'disk', limit, removed: drawnEdge },
              },
            ]
          : []),
        { stage: 'disk', time: lifetime, event: 'gas-dispersed' },
      ],
    },
  };
}
