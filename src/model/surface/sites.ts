/**
 * Where each deposit lies (S16d-4 in planning/sprint-16d.md): worked out from the features and the ground as it is drawn,
 * never stored, and never shown to a player who hasn't found it. For the developer view, surveys and landing sites.
 *
 * A deposit's `setting` says what must hold it, so places are tried where a feature of that kind lies, and the first whose
 * ground is right by `surfaceAt` is taken. Apart from `surfaceFeatures`, as no map needs it and it asks for the finest
 * ground: some tenths of a second on a world not yet drawn.
 */

import { createRng, fork, next, range, type Rng } from '../../foundation/math/rng';
import type { Vec3 } from '../../foundation/math/vec3';
import type { Deposit } from '../system/body';
import {
  hasSeas,
  LISTED_SALT,
  surfaceFeatures,
  type Feature,
  type FeatureKind,
  type SurfaceFeatures,
} from './features';
import { frozenWater } from './frozen';
import type { SurfaceInput } from './input';
import { drawCraters, drawPlace, isIcyBody, isTrap, trapShare } from './craters';
import { basinCraters, leastCrater } from './kinds/ground';
import { beside } from './kinds/salt';
import { seaShare, sheetOf } from './kinds/wetGround';
import { familyOf, FINEST_WIDTH, surfaceAt, type SurfacePoint, type SurfaceUnit } from './layers';
import { directionOf, evenPoints, latitudeOf, longitudeOfDirection } from './sphere';

export interface DepositSite {
  /** Its index in `Body.deposits`. */
  deposit: number;
  /** The `Feature.id` that holds it; null for a whole body's, and where it lies on plain ground of its own kind. */
  feature: string | null;
  /** Rad. */
  latitude: number;
  /** Rad, east. */
  longitude: number;
  /** What holds it on the ground there, or the clouds; null for a kind of world that isn't drawn. */
  on: SurfaceUnit | null;
  /**
   * It can't be seen: ground made anew since has buried it, as most volcanic worlds' old sea basins and lava plains, whose
   * facts keep no more than the deposit; or, liquid carbon dioxide, it has sunk under the ice.
   */
  buried?: true;
}

type Units = ReadonlySet<SurfaceUnit>;
const LAVA: Units = new Set(['lava', 'new-lava']);
const WATER: Units = new Set(['water', 'plankton', 'sea-ice']);
const ICE: Units = new Set(['water-ice', 'new-ice', 'brine-ice', 'volatile-ice', 'tholin', 'snow']);
const ROCK: Units = new Set(['bare-rock', 'regolith', 'soil', 'pale-crust', 'dunes', 'crust']);
const PALE: Units = new Set(['pale-crust']);
const SALT: Units = new Set(['salt']);
const BED: Units = new Set(['salt', 'sea-bed']);
const BRINE: Units = new Set(['salt', 'brine-ice']);
const STRIPES: Units = new Set(['new-ice']);

/** The ice a deposit of it lies in: what to look for first. */
const ICE_OF: Partial<Record<Deposit['material'], Units>> = {
  'water-ice': new Set(['water-ice', 'new-ice', 'brine-ice']),
  nitrogen: new Set(['volatile-ice']),
  'carbon-dioxide': new Set(['volatile-ice']),
  methane: new Set(['tholin', 'volatile-ice']),
};

/** How much of a place one of these is, 0 to 1. */
export const holds = ({ unit, other }: SurfacePoint, units: Units): number =>
  (units.has(unit) ? 1 - (other?.share ?? 0) : 0) +
  (other && units.has(other.unit) ? other.share : 0);

/** The same, but on a shore, where lava and the ground round it fade into each other, a place that is mostly the one counts for whole. */
const ashore = (p: SurfacePoint, units: Units, beside: Units): number =>
  holds(p, units) +
  (units.has(p.unit) && p.other && p.other.share < 0.3 && beside.has(p.other.unit)
    ? p.other.share
    : 0);

/** A feature with no width of its own is looked over this far from its middle, rad: `inside` holds its sites to it. */
const LOOKED_OVER = 0.12;
/** …and one with a width out to this much of its radius: a basin's floor, not its rim. */
const FLOOR = 0.6;

/** Rad: how far from a feature's middle its sites may lie. */
export const reachOf = ({ diameter, kind }: Feature, radius: number): number =>
  diameter === undefined
    ? LOOKED_OVER
    : kind === 'ice-cap'
      ? // Thin ice lies in patches, not to a line.
        Math.max(LOOKED_OVER, 0.95 * Math.min(Math.PI, diameter / 2 / radius))
      : FLOOR * Math.min(Math.PI, diameter / 2 / radius);

/** Places tried in each feature, and over the whole world for want of one. */
const TRIED = 40;
const ANYWHERE = 400;
/** As much of a place as makes it a place of that kind. */
const ENOUGH = 0.5;

interface Found {
  at: Vec3;
  point: SurfacePoint;
  feature: Feature | null;
  /** How good it is: 1 for all that is asked. */
  score: number;
}

/** A wet world's salt pan is listed where this much of its ground is salt: on lava it is no more than a crust. */
const PAN_SHOWS = 0.2;
/** How far round a sink its salt is looked for, rad, and in how many places. */
const PAN_ROUND = 0.03;
const PAN_TRIES = 12;

/**
 * Where a wet world's land drains to and no farther, and the water has left its salt, the most salt first. Listed by the
 * ground as drawn, since a lake, ice or lava may lie over any of them.
 */
function saltPans(input: SurfaceInput, known: SurfaceFeatures): Feature[] {
  if (!hasSeas(input) || seaShare(input) >= 1) return [];
  const { points, sinks } = sheetOf(input, basinCraters(known), FINEST_WIDTH);
  const rng = fork(createRng(input.world.seed), 'salt-pans');
  return sinks
    .map((k) => {
      const sink = { x: points.x[k]!, y: points.y[k]!, z: points.z[k]! };
      let best = { at: sink, salt: -1 };
      for (let n = 0; n < PAN_TRIES; n++) {
        const off = n === 0 ? 0 : PAN_ROUND * Math.sqrt(next(rng));
        const at = n === 0 ? sink : beside(sink, off, range(rng, -Math.PI, Math.PI));
        const point = surfaceAt(input, known, latitudeOf(at), longitudeOfDirection(at));
        const salt = holds(point, SALT);
        if (salt > best.salt) best = { at, salt };
      }
      return best;
    })
    .filter(({ salt }) => salt >= PAN_SHOWS)
    .sort((a, b) => b.salt - a.salt)
    .slice(0, LISTED_SALT)
    .map(({ at }, n) => ({
      id: `salt-flat-${n + 1}`,
      kind: 'salt-flat',
      ...placed(at),
      from: 'water.cover',
    }));
}

export interface SurfaceSurvey {
  /** Those of `surfaceFeatures`, and wet worlds' salt pans. */
  features: Feature[];
  sites: DepositSite[];
}

/** All there is to tell of a drawn world's surface: its features, and where its deposits lie. */
export function surfaceSurvey(input: SurfaceInput): SurfaceSurvey {
  const known = surfaceFeatures(input);
  const features = [...known.features, ...saltPans(input, known)];
  return { features, sites: depositSites(input, known, features) };
}

/** `features` are those that may hold them, if more than the ground was made with. */
export function depositSites(
  input: SurfaceInput,
  known: SurfaceFeatures,
  features: readonly Feature[] = known.features,
): DepositSite[] {
  const { deposits, world, radius } = input;
  if (deposits.length === 0) return [];
  const drawn = familyOf(world) !== null;
  const root = fork(createRng(world.seed), 'sites');
  const ofKind = (...kinds: FeatureKind[]) =>
    kinds.flatMap((kind) => features.filter((f) => f.kind === kind));
  const look = ({ x, y, z }: Vec3): SurfacePoint =>
    surfaceAt(input, known, latitudeOf({ x, y, z }), longitudeOfDirection({ x, y, z }));

  /** The best of places in these features, in their order, by how good each place's ground is; null if none is any good. */
  const within = (
    rng: Rng,
    list: readonly Feature[],
    score: (p: SurfacePoint) => number,
  ): Found | null => {
    for (const feature of list) {
      const middle = directionOf(feature.latitude, feature.longitude);
      const reach = reachOf(feature, radius);
      let best: Found | null = null;
      for (let k = 0; k < TRIED; k++) {
        // The middle itself first: a feature with no width was found by its very place.
        const off = k === 0 ? 0 : reach * Math.sqrt(next(rng));
        const at = k === 0 ? middle : beside(middle, off, range(rng, -Math.PI, Math.PI));
        const point = look(at);
        const found = { at, point, feature, score: score(point) };
        // Not at the very middle where all of it is as good.
        if (!best || found.score > best.score || found.score >= 1) best = found;
        if (found.score >= 1 && k > 0) break;
      }
      if (best && best.score >= ENOUGH) return best;
    }
    return null;
  };
  let spread: { at: Vec3; point: SurfacePoint }[] | null = null;
  /** …and of places all over the world, begun at any one of them. */
  const anywhere = (rng: Rng, score: (p: SurfacePoint) => number): Found => {
    spread ??= evenPoints(ANYWHERE).map((at) => ({ at, point: look(at) }));
    const from = Math.floor(next(rng) * ANYWHERE);
    let best: Found | null = null;
    for (let k = 0; k < ANYWHERE; k++) {
      const { at, point } = spread[(from + 157 * k) % ANYWHERE]!;
      const found = { at, point, feature: null, score: score(point) };
      if (!best || found.score > best.score) best = found;
      if (found.score >= 1) break;
    }
    return best!;
  };

  /** In the shade of a polar crater, on a dry airless world: a listed one, or any smaller, as those may be battered by newer ones. */
  const trapped = (rng: Rng): Found | null => {
    const icy = (p: SurfacePoint) => holds(p, ICE);
    const listed = within(rng, ofKind('polar-crater'), icy);
    if (listed) return listed;
    if (isIcyBody(input) || world.atmosphere.main !== 'none') return null;
    const share = trapShare(input);
    const lava = world.ice.global ? 0 : (world.cratering?.lavaCover ?? 0);
    for (const c of drawCraters(input, leastCrater(input, FINEST_WIDTH), lava)) {
      if (!isTrap(c.z, share)) continue;
      const at = beside(c, (0.15 * c.diameter) / radius, range(rng, -Math.PI, Math.PI));
      const point = look(at);
      if (icy(point) >= ENOUGH) return { at, point, feature: null, score: 1 };
    }
    return null;
  };

  /** Ice round the equator of a world on its side may be a few patches, all the way round. */
  const inBelt = (rng: Rng, score: (p: SurfacePoint) => number): Found | null => {
    const ice = frozenWater(input);
    if (ice?.kind !== 'belt') return null;
    const feature = ofKind('ice-cap')[0] ?? null;
    for (let k = 0; k < ANYWHERE; k++) {
      const off = range(rng, -1, 1) * Math.min(1, ice.edge + 0.04);
      const at = directionOf(off, range(rng, -Math.PI, Math.PI));
      const point = look(at);
      if (score(point) >= ENOUGH) return { at, point, feature, score: 1 };
    }
    return null;
  };

  const place = (d: Deposit, rng: Rng): Found & { buried?: true; on?: Units } => {
    const dry = (p: SurfacePoint) => 1 - holds(p, WATER);
    switch (d.setting) {
      case 'polar': {
        const icy = (p: SurfacePoint) => holds(p, ICE);
        // Under air it is frost on the cold poles' ground, and on a world of ice any crater there will do.
        const poles: Vec3[] = [];
        for (let k = 0; k < TRIED; k++) {
          const z = range(rng, 0.985, 0.999) * (next(rng) < 0.5 ? -1 : 1);
          poles.push(directionOf(Math.asin(z), range(rng, -Math.PI, Math.PI)));
        }
        return (
          trapped(rng) ??
          poles
            .map((at) => ({ at, point: look(at), feature: null }))
            .map((f) => ({ ...f, score: icy(f.point) }))
            .reduce((a, b) => (b.score > a.score ? b : a))
        );
      }
      case 'basin': {
        const salty = (p: SurfacePoint) => holds(p, SALT);
        const salt = d.material === 'salts' ? within(rng, ofKind('salt-flat'), salty) : null;
        // Where the sea still stands, on its shore, which it has left and will again.
        const seas = ofKind('dry-sea', 'salt-flat', 'sea', 'basin');
        const bed = (p: SurfacePoint) => (holds(p, BED) > 0.2 ? 1 : 0);
        const crusted = (p: SurfacePoint) => (holds(p, SALT) >= PAN_SHOWS ? 1 : 0);
        const seen =
          salt ??
          (d.material === 'salts' ? within(rng, ofKind('salt-flat'), crusted) : null) ??
          within(rng, seas, bed);
        if (seen) return { ...seen, on: BED };
        // Where a sea stands, on its shore or its floor; and an old one's bed may lie under lava that came since.
        const found = within(rng, seas, (p) => 0.6 + 0.4 * dry(p)) ?? anywhere(rng, dry);
        const gone = found.feature?.kind !== 'sea' && found.feature?.kind !== 'salt-flat';
        return gone ? { ...found, buried: true } : found;
      }
      case 'crater': {
        // A great body's own metal lies in the greatest basin there is; springs rose in any.
        const basins = [...ofKind('basin', 'ice-scar')].sort((a, b) => b.diameter! - a.diameter!);
        const from = d.rule.startsWith('impactor') ? 0 : Math.floor(next(rng) * basins.length);
        return within(rng, [...basins.slice(from), ...basins], dry) ?? anywhere(rng, dry);
      }
      case 'lava-plains': {
        // Rich in titanium, it is the darkest.
        const dark = d.grade === 'rich';
        const lava = (p: SurfacePoint) => ashore(p, LAVA, ROCK) * (dark ? 0.6 + 0.5 * p.mix : 1);
        const plains = ofKind('lava-plain', 'volcano');
        const bed = within(rng, plains, lava) ?? { ...anywhere(rng, lava) };
        return holds(bed.point, LAVA) >= ENOUGH
          ? bed
          : { ...(bed.score > 0 ? bed : anywhere(rng, dry)), buried: true };
      }
      case 'surface-ice': {
        const own = ICE_OF[d.material] ?? ICE;
        const icy = (p: SurfacePoint) => holds(p, own);
        const found =
          within(rng, ofKind('ice-cap'), icy) ??
          inBelt(rng, icy) ??
          (d.material === 'water-ice' ? trapped(rng) : null) ??
          anywhere(rng, icy);
        if (found.score >= ENOUGH) return found;
        const any = (p: SurfacePoint) => holds(p, ICE);
        const under = within(rng, ofKind('ice-cap'), any) ?? anywhere(rng, any);
        return d.rule === 'fallen-co2' ? { ...under, buried: true } : under;
      }
      case 'brine': {
        // Under jets' snow, the clear ice of the stripes they come from.
        const jets = world.ongoing.includes('plumes') ? 0.9 : 0;
        const salty = (p: SurfacePoint) =>
          Math.max(holds(p, SALT), holds(p, BRINE), jets * p.mix * holds(p, STRIPES));
        return within(rng, ofKind('salt-flat'), salty) ?? anywhere(rng, salty);
      }
      case 'crust': {
        const pale = d.material === 'light-metal-ore' && d.grade === 'rich';
        const highlands = ofKind('highland').filter((f) => f.from === 'crust:pale');
        const found = pale ? within(rng, highlands, (p) => holds(p, PALE)) : null;
        // Else rock of any kind, or on ice the ground with the most of it.
        return (
          found ??
          anywhere(rng, (p) =>
            Math.max(
              ashore(p, ROCK, LAVA),
              holds(p, ICE) * (0.2 + 0.6 * p.mix),
              0.5 * holds(p, LAVA),
            ),
          )
        );
      }
      case 'ocean':
        return anywhere(rng, (p) => holds(p, WATER));
      default: {
        // The whole body, all its air or all under its soil: any place.
        const at = drawPlace(rng);
        return { at, point: look(at), feature: null, score: 1 };
      }
    }
  };

  return deposits.map((d, deposit): DepositSite => {
    const rng = fork(root, `${deposit}`);
    if (!drawn) {
      const at = drawPlace(rng);
      return { deposit, feature: null, ...placed(at), on: null };
    }
    const { at, point, feature, buried, on } = place(d, rng);
    // Of two materials, the one that tells of the deposit, though there be less of it.
    const { unit, other } = point;
    return {
      deposit,
      feature: feature?.id ?? null,
      ...placed(at),
      on: on && !on.has(unit) && other && on.has(other.unit) ? other.unit : unit,
      ...(buried ? { buried } : {}),
    };
  });
}

const placed = (at: Vec3) => ({
  latitude: latitudeOf(at),
  longitude: longitudeOfDirection(at),
});
