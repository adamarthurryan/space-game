/**
 * The features of a surface, placed first, as a list, and drawn second (S16d-20 in
 * planning/sprint-16d.md). Cheap (no pixels): what tests, the developer view and later surveys read.
 * Knows no colour (S16d-9).
 *
 * Built so far: basins, seas, caps and lava plains, for any world with ground, and giants' storms. The rest of the kinds, and
 * the deposits' sites, come with sprint 16d's later steps.
 */

import {
  BASIN_KM,
  drawBasins,
  isIcyBody,
  oldestGround,
  relaxationOf,
  type Crater,
} from './craters';
import { frozenWater } from './frozen';
import type { SurfaceInput } from './input';
import { stormsOf } from './kinds/giantFacts';
import { basinCraters, LEVEL_POINTS } from './kinds/ground';
import { wetGround } from './kinds/wetGround';
import { baseRelief, lowest, lowestOf, type Relief } from './relief';
import { chordOf, directionOf, evenPoints, latitudeOf, longitudeOfDirection } from './sphere';
import type { Vec3 } from '../../foundation/math/vec3';

export type FeatureKind =
  | 'basin'
  | 'lava-plain'
  | 'sea'
  | 'dry-sea'
  | 'salt-flat'
  | 'ice-cap'
  | 'highland'
  | 'volcano'
  | 'rift'
  | 'ice-scar'
  | 'dark-side'
  | 'stained'
  | 'hot-pole'
  /** A giant's, on its clouds. */
  | 'storm';

export interface Feature {
  /** Stable within a body: its kind and number, as `basin-2`. */
  id: string;
  kind: FeatureKind;
  /** Rad. */
  latitude: number;
  /** Rad, east. */
  longitude: number;
  /** km across; absent for one with no single size. */
  diameter?: number;
  /** Years since it formed, where known. */
  age?: number;
  /** A basin lava has filled. */
  flooded?: boolean;
  /**
   * The fact it was drawn from, for tests and the developer view: `cratering.dated[0]`,
   * `trait:two-faced`…
   */
  from: string;
}

/** Where a deposit is (S16d-4): worked out, never stored. */
export interface DepositSite {
  /** Its index in `Body.deposits`. */
  deposit: number;
  /** The `Feature.id` that holds it; null for whole-body settings. */
  feature: string | null;
  /** Rad. */
  latitude: number;
  /** Rad, east. */
  longitude: number;
}

export interface SurfaceFeatures {
  features: Feature[];
  /**
   * One per deposit, in `Body.deposits` order (S16d-4). `feature` is null for whole-body settings.
   * Empty until sprint 16d's step 10 places them.
   */
  sites: DepositSite[];
}

/** The most lava plains listed: the largest low grounds. They are one map's provinces, not all its lava. */
const LISTED_PLAINS = 5;
/** Rad: listed plains are at least this far apart. */
const PLAINS_APART = 0.7;

const placeOf = (d: Vec3) => ({ latitude: latitudeOf(d), longitude: longitudeOfDirection(d) });

/** The world's basins, with the undated ones lava has flooded: the lowest first, as it fills them so. */
function basinsOf(input: SurfaceInput, relief: Relief): Crater[] {
  const basins = drawBasins(input);
  const { dated = [], flooded = 0 } = input.world.cratering ?? {};
  const left = flooded - dated.filter((b) => b.flooded).length;
  const undated = basins
    .slice(dated.length)
    .map((b) => ({ b, height: relief.coarse(b.x, b.y, b.z) }))
    .sort((p, q) => p.height - q.height);
  // Lava filled them, so they are older than the last of it.
  const since = input.world.surfaceAge;
  const oldest = oldestGround(input);
  for (const { b } of undated.slice(0, Math.max(0, left))) {
    b.flooded = true;
    if (b.age < since) b.age = since + (b.age / Math.max(1, since)) * (oldest - since);
  }
  return basins;
}

function basinFeatures(input: SurfaceInput, relief: Relief): Feature[] {
  const { dated = [] } = input.world.cratering ?? {};
  const icy = isIcyBody(input);
  const oldest = oldestGround(input);
  return basinsOf(input, relief).map((b, k): Feature => {
    const scar = icy && relaxationOf(b.diameter, input.gravity, b.age, oldest) > 0.5;
    return {
      id: `${scar ? 'ice-scar' : 'basin'}-${k + 1}`,
      kind: scar ? 'ice-scar' : 'basin',
      ...placeOf(b),
      diameter: b.diameter,
      age: b.age,
      ...(b.flooded ? { flooded: true } : {}),
      from: k < dated.length ? `cratering.dated[${k}]` : 'cratering.basins',
    };
  });
}

/** Plains in the lowest ground outside the basins, whose lava is the basins' own. */
function plainFeatures(input: SurfaceInput, relief: Relief, basins: readonly Feature[]): Feature[] {
  const c = input.world.cratering;
  // On ice there is none to see: a frozen-over world's lies under it.
  if (!c || !(c.lavaCover > 0) || input.world.ice.global) return [];
  const holes = basins.map((b) => ({
    at: directionOf(b.latitude, b.longitude),
    reach: chordOf((b.diameter ?? BASIN_KM) / 2 / input.radius) ** 2,
  }));
  const outside = evenPoints(1500).filter((p) =>
    holes.every(({ at, reach }) => 2 - 2 * (p.x * at.x + p.y * at.y + p.z * at.z) > reach),
  );
  const listed = Math.ceil(c.lavaCover * LISTED_PLAINS);
  return lowest(outside, relief.coarse, listed, PLAINS_APART).map((p, k) => ({
    id: `lava-plain-${k + 1}`,
    kind: 'lava-plain',
    ...placeOf(p),
    age: input.world.surfaceAge,
    from: 'cratering.lavaCover',
  }));
}

const hasSeas = ({ world: { ocean, water } }: SurfaceInput): boolean =>
  water !== undefined && (ocean === 'surface' || ocean === 'small-seas');

/**
 * The deepest part of the sea; for small seas, the few deepest hollows, each a lake; and the lava plains
 * on the dry ground. All from the ground as it is drawn (`wetGround`), so that each lies in what it names.
 */
function seaFeatures(input: SurfaceInput, basins: readonly Crater[]): Feature[] {
  const { cratering, ocean, surfaceAge } = input.world;
  const { heights, orders, seaLevel, lavaLevel, drowned } = wetGround(input, basins, 128);
  const pick = (values: Float64Array, is: (k: number) => boolean, count: number) => {
    const at = new Map<Vec3, number>();
    LEVEL_POINTS.forEach((p, k) => is(k) && at.set(p, values[k]!));
    return lowestOf(at, count, PLAINS_APART);
  };
  const seas = pick(heights, (k) => drowned || heights[k]! < seaLevel, ocean === 'surface' ? 1 : 3);
  const plains = pick(
    orders,
    (k) => !drowned && heights[k]! >= seaLevel && orders[k]! < lavaLevel && orders[k]! > -5,
    Math.ceil((cratering?.lavaCover ?? 0) * LISTED_PLAINS),
  );
  return [
    ...plains.map((p, k): Feature => ({
      id: `lava-plain-${k + 1}`,
      kind: 'lava-plain',
      ...placeOf(p),
      age: surfaceAge,
      from: 'cratering.lavaCover',
    })),
    ...seas.map((p, k): Feature => ({
      id: `sea-${k + 1}`,
      kind: 'sea',
      ...placeOf(p),
      from: 'water.cover',
    })),
  ];
}

const stormFeatures = (input: SurfaceInput): Feature[] =>
  stormsOf(input).map(({ latitude, longitude, half, long }, k) => ({
    id: `storm-${k + 1}`,
    kind: 'storm',
    latitude,
    longitude,
    diameter: 2 * half * long * input.radius,
    from: 'seed',
  }));

function capFeatures(input: SurfaceInput): Feature[] {
  const ice = frozenWater(input);
  if (!ice) return [];
  const cap = (k: number, latitude: number, longitude: number, radius?: number): Feature => ({
    id: `ice-cap-${k}`,
    kind: 'ice-cap',
    latitude,
    longitude,
    ...(radius === undefined ? {} : { diameter: 2 * radius * input.radius }),
    from: input.world.ice.capEdge === undefined ? 'water.cover' : 'ice.capEdge',
  });
  switch (ice.kind) {
    case 'caps': {
      const radius = Math.PI / 2 - ice.edge;
      return [cap(1, Math.PI / 2, 0, radius), cap(2, -Math.PI / 2, 0, radius)];
    }
    case 'night-side': {
      const { longitude } = placeOf(directionOf(0, (input.frame.facing ?? 0) + Math.PI));
      return [cap(1, 0, longitude, ice.radius)];
    }
    case 'belt':
      // All the way round, so of no one size.
      return [cap(1, 0, 0)];
    case 'everywhere':
    case 'polar-craters':
      return [];
  }
}

export function surfaceFeatures(input: SurfaceInput): SurfaceFeatures {
  if (input.world.surface === 'gaseous') return { features: stormFeatures(input), sites: [] };
  const relief = baseRelief(input);
  const basins = basinFeatures(input, relief);
  return {
    features: [
      ...basins,
      ...(hasSeas(input)
        ? seaFeatures(input, basinCraters({ features: basins, sites: [] }))
        : plainFeatures(input, relief, basins)),
      ...capFeatures(input),
    ],
    sites: [],
  };
}
