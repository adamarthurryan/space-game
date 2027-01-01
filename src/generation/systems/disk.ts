/**
 * Stage 2, the disk: its mass, lifetime, edges, temperature and ice lines (S13-14, S13-15).
 *
 * The temperature falls as 280 K × L^¼ / √(distance in AU), so every line scales with √L.
 */

import { AU_KM } from '../../foundation/math/units';
import { normal, range, type Rng } from '../../foundation/math/rng';
import { stableReach } from './companion';
import type { DiskFacts, IceLines } from '../../model/system/record';
import { STAR_ID, type WorkingSystem } from './types';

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

// ---- Observed disk inputs (S16c-48) ------------------------------------------------------------
//
// The disk's mass and lifetime are taken from surveys of real protoplanetary disks, not tuned
// toward any share of planets (decision 667).

/**
 * The disk's mass as a share of its star's, at 1 M☉: log-normal around 1%. ALMA surveys of 1 to
 * 3 Myr old (Class II) disks find dust masses of a few to a few tens of M⊕ round Sun-like stars
 * (Ansdell et al. 2016, ApJ 828, 46; Pascucci et al. 2016, ApJ 831, 125), a few tenths of a per
 * cent of the star with the usual 100 : 1 of gas to dust. But those disks are already old: younger,
 * embedded (Class 0 and I) disks hold several times more dust (Tychoniec et al. 2020, A&A 640, A19:
 * medians of about 50 to 150 M⊕), and the planets found round stars hold more solids than Class II
 * disks seem to (Manara et al. 2018, A&A 618, L3, the "mass budget problem"), since mm fluxes miss
 * what has already grown past pebbles and what is optically thick. Our cores grow from the start,
 * so the disk is the young one, about 1%: the old 1% (S13-14) is kept as its median, now with a
 * reason. Its solids are `DUST_TO_GAS` (1%) × the star's metal content of it (`cores.ts`).
 */
export const DISK_SHARE_MEDIAN = 0.01;
/**
 * The share scales as M★^0.6: disk dust masses go as M★^1.3 to 1.9 in surveys of young regions
 * (Andrews et al. 2013, ApJ 771, 129; Ansdell et al. 2016; Pascucci et al. 2016; Andrews 2020,
 * ARA&A 58, 483), so the disk's mass as about M★^1.6 and its share as M★^0.6. (The steeper slope of
 * older regions, Upper Sco, is put down to dust drifting in, which is not the disk's starting mass.)
 */
export const DISK_SHARE_STAR_EXPONENT = 0.6;
/**
 * The spread of disk masses round a star of a given mass, dex: surveys find 0.7 to 0.8 dex in mm
 * dust masses (Andrews et al. 2013; Pascucci et al. 2016; Andrews 2020); part of that is dust
 * evolution and age within a region, so 0.6 for the starting disk (S13-14's 0.3 was too narrow).
 */
export const DISK_SHARE_SD_DEX = 0.6;
/**
 * The share is kept within these. Above about 10% of its star a disk is self-gravitating and
 * fragments or spreads (Kratter & Lodato 2016, ARA&A 54, 271); the floor only keeps the far tail
 * (2.5 spreads below the median of the lightest stars) from leaving a disk with nothing in it.
 */
export const DISK_SHARE_RANGE = [3e-4, 0.1] as const;
/**
 * The gas's lifetime, years: the share of young stars with a disk falls by e every 2.5 Myr in
 * clusters of different ages (Haisch et al. 2001, ApJ 553, L153; Mamajek 2009, AIP Conf. Proc.
 * 1158, 3; Ribas et al. 2014, A&A 561, A54: about 2 Myr), so each disk's lifetime is drawn from
 * an exponential of that mean. Some argue for longer, 5 to 10 Myr, as nearby clusters are a biased
 * sample (Pfalzner et al. 2022, ApJL 939, L10); the usual figure is kept. No disk goes before the
 * embedded phase, about 0.5 Myr (Evans et al. 2009, ApJS 181, 321; Dunham et al. 2014), and the
 * longest observed live to about 20 Myr. How it depends on the star's mass is mixed (M dwarfs may
 * keep theirs longer, stars over 2 M☉ lose theirs sooner, Ribas et al. 2015), so it is left out.
 * Replaces S13-14's log-uniform 1 to 10 Myr, from the same single draw.
 */
export const LIFETIME_EFOLD = 2.5e6;
export const LIFETIME_RANGE = [5e5, 2e7] as const;
// The inner edge is where the dust is too hot to survive, at 1 000 to 1 400 K, but at least 5
// stellar radii out; the outer edge is 30 to 80 AU scaled by √(star mass) (S13-14).
const INNER_EDGE_T_RANGE = [1000, 1400] as const;
const INNER_EDGE_MIN_STAR_RADII = 5;
const OUTER_EDGE_RANGE = [30, 80] as const;

/** The disk's share of its star's mass, from one standard normal draw `z` (S16c-48). Pure. */
export function diskShare(starMass: number, z: number): number {
  const dex =
    Math.log10(DISK_SHARE_MEDIAN) +
    DISK_SHARE_STAR_EXPONENT * Math.log10(starMass) +
    DISK_SHARE_SD_DEX * z;
  return Math.min(DISK_SHARE_RANGE[1], Math.max(DISK_SHARE_RANGE[0], 10 ** dex));
}

/** The gas's lifetime, years, from one uniform draw `u` in [0, 1) (S16c-48). Pure. */
export function diskLifetime(u: number): number {
  const t = -LIFETIME_EFOLD * Math.log(1 - u);
  return Math.min(LIFETIME_RANGE[1], Math.max(LIFETIME_RANGE[0], t));
}

/** Stage 2. Needs `star`. Returns a new working system with `disk` set. */
export function diskStage(ws: WorkingSystem, rng: Rng): WorkingSystem {
  const { star } = ws;
  if (!star) throw new Error('diskStage: the star is not made yet (stage 1)');
  const { luminosity } = star;

  // The same two draws, in the same order, as before S16c-48.
  const share = diskShare(star.mass, normal(rng, 0, 1));
  const lifetime = diskLifetime(range(rng, 0, 1));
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
