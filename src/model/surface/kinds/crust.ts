/**
 * The broad lie of a wet world's land (sprint 16d's step 7b): what its crust has been through puts its seas,
 * mountains and old uplands where they are. Plates that move raise long belts of mountains where they
 * close and open rifts where they part; those that stopped leave worn belts; a crust that never moved in plates has
 * swells, sags and lava provinces. What its rivers then make of it is `rivers.ts`'s.
 *
 * The belts themselves are drawn by `belts.ts`, along the lines found here.
 *
 * After the "plates and climate first" picture of `planning/notes/blind-artist-16d/round-2-plates/`, the user's
 * choice after look 1.
 */

import { createRng, fork, next, range, type Rng } from '../../../foundation/math/rng';
import { cross, normalize, type Vec3 } from '../../../foundation/math/vec3';
import { craterField, createStamp, drawPlace, stampCraters, type Crater } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesOf, type Field } from '../noise';
import { chordOf, smoothstep } from '../sphere';
import {
  beltsOf,
  createBeltPlace,
  eased,
  LINE_STEP,
  type BeltKind,
  type BeltLine,
  type Belts,
} from './belts';

/**
 * How a world's crust has moved, as far as its saved facts tell:
 *
 * - `moving`: plates today. The facts hold no word on plates, but only plates (or tides, which have a trait of their
 *   own) make ground anew everywhere at once: the lava of a crust in one piece buries its ground little by
 *   little and is counted, in `lavaCover`, as are the basins it hasn't reached. So a world with live volcanoes, no
 *   lava-buried ground and no basin renews its ground by plates.
 * - `stopped`: no basin is left, but lava has begun to bury the ground: something renewed it whole, once. Unless its
 *   crust overturned (a trait), that was plates.
 * - `lid`: basins as old as the ground, or a crust that overturned: no belts are to be seen.
 *
 * Held to the histories of the 266 wet worlds with land in seeds 1 to 1200: all 80 whose plates move today are
 * `moving` and no other is; all 107 that never had plates are `lid`; of the 79 whose plates have stopped, 45 are
 * `stopped`, and the 34 whose basins or overturn hide it are `lid`, which claims nothing.
 */
export type Crust = 'moving' | 'stopped' | 'lid';

export function crustOf({ world }: Pick<SurfaceInput, 'world'>): Crust {
  const { cratering, traits, volcanic, ongoing } = world;
  const { basins = 0, lavaCover = 0 } = cratering ?? {};
  if (basins > 0) return 'lid';
  if (lavaCover === 0) {
    return volcanic && !traits.includes('tidally-heated') && !ongoing.includes('overturn')
      ? 'moving'
      : 'lid';
  }
  return traits.includes('overturned') ? 'lid' : 'stopped';
}

/** One place's crust; reused. */
export interface CrustPlace {
  /** The height, about −1.5 to 6, in units of the world's relief. */
  height: number;
  /** 0 to 1: how fast the ground rises here, belts apart, so how steep rivers can keep it. */
  rising: number;
  /** 0 to 1: how hard and rough the rock is, belts apart, against soft, flat beds of sediment. */
  hard: number;
  /** Under 0 in a basin that lava has flooded, over 0 in a dry one: where lava runs first and last. */
  flood: number;
  /** How much of the height is mountain belts' (`belts.ts`), which finer ground draws anew. */
  lift: number;
  /** 0 to 1: their own ground. */
  belt: number;
  /** …and how fast it rises. */
  lifting: number;
  /** 0 to 1: the sunk plain before a young belt. */
  foredeep: number;
}

export const createCrustPlace = (): CrustPlace => ({
  height: 0,
  rising: 0,
  hard: 0,
  flood: 0,
  lift: 0,
  belt: 0,
  lifting: 0,
  foredeep: 0,
});

interface Plate {
  at: Vec3;
  /** A lead over its neighbours, so that some are wider than others. */
  lead: number;
  /** The axis it turns about, as long as it is fast. */
  spin: Vec3;
  /** How high it rides: thick crust or thin. */
  level: number;
  own: number;
}

function drawPlates(rng: Rng, count: number): Plate[] {
  const spacing = Math.sqrt((4 * Math.PI) / count);
  const plates: Plate[] = [];
  while (plates.length < count) {
    const at = drawPlace(rng);
    // Not two middles side by side: their border would be all there is of them.
    const near = Math.cos(0.55 * spacing);
    if (plates.some((p) => p.at.x * at.x + p.at.y * at.y + p.at.z * at.z > near)) continue;
    const axis = drawPlace(rng);
    const speed = range(rng, 0.4, 1);
    plates.push({
      at,
      lead: 0.5 * spacing * spacing * next(rng) ** 1.5,
      spin: { x: axis.x * speed, y: axis.y * speed, z: axis.z * speed },
      level: range(rng, -0.42, 0.34),
      own: next(rng),
    });
  }
  return plates;
}

/** What two plates do to each other at a place on their border; module-level so that a place allocates nothing. */
const borders = { height: 0, rising: 0, hard: 0, level: 0 };

/** A direction on the crust as it was before it was bent. */
type Unbend = (q: Vec3) => Vec3;

interface PlateSet {
  /** What its rifts and its plates' levels give a place, into `borders`. */
  at(x: number, y: number, z: number, along: number, rough: number): void;
  /** Where two of them meet and close, or, for `old` ones, met: the lines of its mountain belts. */
  belts(unbend: Unbend, alongAt: Field, roughAt: Field): BeltLine[];
}

/** Rad for a km on the Earth: like the belts themselves, what lies about them is as wide on any world's map. */
const KM = 1 / 6371;
/** Rad: a belt's crest stands this far back from the border, on the plate that doesn't dive. */
const SET_BACK = 287 * KM;
/** Rad: a belt shorter than this is only a hill or two; broken country, as broad as it is short, no country. */
const LEAST_BELT = 0.12;
/** …and one that is nowhere stronger than this is none. */
const LEAST_STRENGTH = 0.35;
/** Rad at a belt's end over which it sinks to nothing, some 500 km as the Andes and the Alps do; a third of a short one. */
const TAPER = 0.08;
/** Rad: no belt bends more tightly than it is wide. */
const TIGHTEST: Record<BeltKind, number> = {
  collision: 0.13,
  coast: 0.13,
  old: 0.13,
  table: 0.13,
  scarp: 0.1,
  block: 0.1,
  inner: 0.07,
};
/** Plates that close this fast (their speeds go up to 1) raise all the mountains they can: slow ones raised the Alps. */
const FAST = 0.35;

/**
 * Units of the world's relief, about a km on an Earth (`scaleOf`), so that they go as 1 / gravity: what belts of
 * each kind reach on the mean along their crest. From the Earth's, as commonly given (general knowledge): Tibet 5 km and the
 * Pamirs over 4; the Altiplano 3.8 km, the Alps and the Cascades from 2 to 3; the Rockies 2.5 to 3.5 and the Tien Shan over 3.5;
 * the ranges of the Basin and Range 2 to 3, on 1.5 of high ground; the edges of parted land from the Serra do Mar's 1 and the Western
 * Ghats' 1.5 to 3 in the Drakensberg and Ethiopia; the Urals and the Appalachians under 1.5 on their crests, the
 * mountains of Scandinavia up to 2. High ground: the Great Basin 1.5, Iran and Anatolia 1 to 1.5, Mexico 2.
 */
const HEIGHTS: Record<BeltKind, readonly [number, number]> = {
  collision: [3.8, 5.2],
  coast: [2.6, 4.2],
  inner: [1.8, 3.4],
  block: [1.4, 2.2],
  scarp: [1, 2.8],
  old: [0.8, 1.7],
  table: [0.8, 1.8],
};

/**
 * km from the crest to the last range behind it, for one kind: none on many, as where the plate dives steeply or the two
 * have only met (the northern Andes, the Alps), and as far as the Rockies from the coast ranges (some 1300) or the Altai
 * from the Himalaya (2000) on others. Which it is on the Earth goes by the dip of the diving plate and how long it has
 * gone on, which no fact tells: so by lot, half and half. */
const DEPTHS = { coast: [600, 1400], collision: [900, 2000] } as const;
const WIDE_ZONES = 0.5;
/** km between ranges behind the front: the Wasatch from the Sierra Nevada 700, the Kunlun from the Himalaya 500 to 900. */
const INNER_APART = [420, 720] as const;
/** The share of rift shoulders and parted margins with a great step: on the Earth about half are high (general knowledge). */
const HIGH_EDGES = 0.55;
/** km between the places where a branch may leave a belt, and how long one is (the Sulaiman, the Colombian Andes). */
const BRANCHES_APART = 1700;
const BRANCH = [450, 1300] as const;

/** Rad: half the width of the trough where plates part. */
const riftWidth = (open: number, along: number, lot: number): number =>
  0.012 + 0.1 * open * (0.55 + 1.3 * Math.max(-0.35, along)) * (0.5 + lot);
/** Rad by which roughness moves its sides. */
const ROUGH = 0.04;

/** One set of plates. */
function plateSet(
  rng: Rng,
  count: number,
  /** `old` ones have only worn joins, which raise and part no more. */
  old: boolean,
): PlateSet {
  const plates = drawPlates(rng, count);
  const n = plates.length;
  const apart = new Float64Array(n * n);
  /** How fast each pair closes at a place is this vector's part along it: (spin a − spin b) × place, along a to b. */
  const pull = new Float64Array(3 * n * n);
  plates.forEach((a, i) =>
    plates.forEach((b, j) => {
      if (i === j) return;
      const to = { x: b.at.x - a.at.x, y: b.at.y - a.at.y, z: b.at.z - a.at.z };
      const long = Math.hypot(to.x, to.y, to.z);
      apart[i * n + j] = long;
      const spin = { x: a.spin.x - b.spin.x, y: a.spin.y - b.spin.y, z: a.spin.z - b.spin.z };
      // (s × p)·t = (t × s)·p
      const c = cross(to, spin);
      pull.set([c.x / long, c.y / long, c.z / long], 3 * (i * n + j));
    }),
  );
  const away = new Float64Array(n);
  const closingAt = (a: number, b: number, x: number, y: number, z: number): number => {
    const pair = 3 * (a * n + b);
    return pull[pair]! * x + pull[pair + 1]! * y + pull[pair + 2]! * z;
  };
  const lotOf = (a: number, b: number): number =>
    (plates[a]!.own * 7.13 + plates[b]!.own * 3.71) % 1;
  /** Fills `away`, and gives the nearest plate. */
  const nearestTo = (x: number, y: number, z: number): number => {
    let first = 0;
    for (let k = 0; k < n; k++) {
      const { at, lead } = plates[k]!;
      const d = 2 - 2 * (x * at.x + y * at.y + z * at.z) - lead;
      away[k] = d;
      if (d < away[first]!) first = k;
    }
    return first;
  };
  /**
   * Where a third plate is nearer than this pair's border, their doings fade out, so that nothing is cut off where three
   * meet.
   */
  const ownOf = (first: number, k: number, gap: number): number => {
    let own = 1;
    for (let j = 0; j < n; j++) {
      if (j === k || j === first) continue;
      const other = (away[j]! - away[first]!) / (2 * apart[first * n + j]!);
      if (other < 0.05 + gap) own *= smoothstep(-0.05, 0.05, other - gap);
    }
    return own;
  };

  return {
    at(x, y, z, along, rough) {
      const first = nearestTo(x, y, z);
      let height = 0;
      let rising = 0;
      let hard = 0;
      let level = 0;
      let weights = 0;
      // Every plate's own level, blended over some of the way round a border.
      for (let k = 0; k < n; k++) {
        const gap = k === first ? 0 : (away[k]! - away[first]!) / (2 * apart[first * n + k]!);
        const w = Math.max(0, 1 - gap / 0.16) ** 2;
        weights += w;
        level += w * plates[k]!.level;
      }
      for (let k = 0; !old && k < n; k++) {
        if (k === first) continue;
        const gap = (away[k]! - away[first]!) / (2 * apart[first * n + k]!);
        if (gap > 0.45) continue;
        const a = Math.min(first, k);
        const b = Math.max(first, k);
        const closing = closingAt(a, b, x, y, z);
        if (closing > 0) continue;
        const own = ownOf(first, k, gap);
        if (own === 0) continue;
        const lot = lotOf(a, b);
        // Parting: a trough with raised shoulders that begins at a point and widens with the speed.
        const open = own * Math.min(1, 1.6 * -closing);
        const wide = riftWidth(open, along, lot);
        // On which side of the border: under 0 on the first of the pair.
        const s = ((first === a ? -gap : gap) + ROUGH * rough) / wide;
        const trough = smoothstep(0.05, 0.4, open) * Math.exp(-(s * s) * s * s);
        height -= 1.25 * trough;
        const shoulder = (Math.abs(s) - 1.75) / 0.5;
        const raised = open * Math.exp(-shoulder * shoulder);
        height += 0.3 * raised;
        rising += 0.3 * raised;
        hard += 0.4 * raised;
      }
      borders.height = height;
      borders.rising = rising;
      borders.hard = hard;
      borders.level = level / weights;
    },

    belts(unbend, alongAt, roughAt) {
      const lines: BeltLine[] = [];
      const shapes = fork(rng, 'belts');
      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) {
          const [p, q] = [plates[a]!, plates[b]!];
          const long = apart[a * n + b]!;
          const across = {
            x: (q.at.x - p.at.x) / long,
            y: (q.at.y - p.at.y) / long,
            z: (q.at.z - p.at.z) / long,
          };
          // The border is the circle on which both are as near.
          const border = (p.lead - q.lead) / (2 * long);
          if (Math.abs(border) >= 0.95) continue;
          const lot = lotOf(a, b);
          const own = fork(shapes, `${a}-${b}`);
          const e = normalize(
            cross(across, Math.abs(across.x) < 0.6 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 }),
          );
          const f = cross(across, e);
          const steps = Math.ceil((2 * Math.PI * Math.sqrt(1 - border * border)) / LINE_STEP);
          /** So far along the border, and this height over the plane between the two. */
          const on = (h: number, k: number): Vec3 => {
            const turn = (k * 2 * Math.PI) / steps;
            const g = Math.sqrt(Math.max(0, 1 - h * h));
            const [c, s] = [g * Math.cos(turn), g * Math.sin(turn)];
            return {
              x: h * across.x + c * e.x + s * f.x,
              y: h * across.y + c * e.y + s * f.y,
              z: h * across.z + c * e.z + s * f.z,
            };
          };
          /** By step: how far the border there is this pair's own, how fast they close, and the place on the map. */
          const edges = Array.from({ length: steps }, (_, k) => {
            const edge = on(border, k);
            const first = nearestTo(edge.x, edge.y, edge.z);
            if (away[a]! - away[first]! >= 1e-9 && away[b]! - away[first]! >= 1e-9) return null;
            const at = first === a || first === b ? first : a;
            const much = ownOf(at, at === a ? b : a, 0);
            if (much === 0) return null;
            return { much, closing: closingAt(a, b, edge.x, edge.y, edge.z), at: unbend(edge) };
          });
          /**
           * One line along the border, `from` it by some rad (over 0 toward b), and with `much` of it by step. Its front is on the
           * right, and faces a if `faces` is over 0. `most` is the most that `much` can be, known without finding the place on the
           * map, which is slow: a border that parts has no mountains, and one that closes no rift.
           */
          const trace = (
            kind: BeltKind,
            faces: number,
            from: (k: number) => number,
            much: (k: number, at: Vec3) => number,
            most: (k: number) => number,
            high: number,
            wide: number,
          ): BeltLine[] => {
            const found: { at: Vec3; much: number }[] = [];
            for (let n = 0; n < steps; n++) {
              const k = faces > 0 ? n : (steps - n) % steps;
              const edge = edges[k];
              if (!edge || most(k) < LEAST_MUCH) {
                found.push({ at: on(border, k), much: 0 });
                continue;
              }
              const off = from(k);
              const at = off === 0 ? edge.at : unbend(on(border + off, k));
              found.push({ at, much: much(k, at) });
            }
            const made: BeltLine[] = [];
            for (const run of runsOf(found)) {
              const line = eased(
                run.map((r) => r.at),
                run.map((r) => r.much),
                TIGHTEST[kind],
              );
              const all = (line.points.length - 1) * LINE_STEP;
              if (
                all < (kind === 'block' ? 2 : 1) * LEAST_BELT ||
                Math.max(...line.strong) < LEAST_STRENGTH
              )
                continue;
              const taper = Math.min(TAPER, all / 3);
              const strong = line.strong.map(
                (s, k) =>
                  s * smoothstep(0, taper, Math.min(k, line.points.length - 1 - k) * LINE_STEP),
              );
              made.push({ kind, points: line.points, strong, high, wide });
            }
            lines.push(...made);
            return made;
          };
          const height = (kind: BeltKind, share: number): number => {
            const [least, most] = HEIGHTS[kind];
            return least + (most - least) * share;
          };

          // The thinner plate dives, and the mountains stand on the other, back from the border. Thick crust is too light to sink:
          // where both are, neither goes under, and the two crumple.
          const dives = old ? lot > 0.5 : p.level > q.level;
          const wide = (lot * 7.7) % 1;
          if (old) {
            const side = dives ? -1 : 1;
            const left = (k: number, at: Vec3) =>
              // The longer ago they met, the less is left, here more and there less.
              edges[k]!.much *
              (0.45 + 0.55 * lot) *
              smoothstep(-0.35, 0.3, alongAt(at.x, at.y, at.z) + 0.5 * (lot - 0.5));
            const met = (k: number) => edges[k]!.much * (0.45 + 0.55 * lot);
            trace('old', side, () => 0, left, met, height('old', lot), 0.75 + 0.75 * wide);
            // Many are of more than one fold: the Appalachians' ridges, their Blue Ridge and the plateau behind.
            if (next(own) < 0.5) {
              const beside = range(own, 330, 520) * KM;
              const depth = beside / KM;
              if (next(own) < 0.5)
                trace(
                  'table',
                  side,
                  () => (side * beside) / 2,
                  left,
                  met,
                  0.5 * height('table', next(own)),
                  (depth / 2 + 200) / 300,
                );
              trace(
                'old',
                -side,
                () => side * beside,
                (k, at) => left(k, at) * smoothstep(-0.25, 0.15, alongAt(at.y, at.z, at.x)),
                met,
                height('old', next(own)),
                range(own, 0.7, 1.2),
              );
            }
            continue;
          }

          const parts = (k: number): number =>
            Math.min(1, 1.6 * -edges[k]!.closing) * edges[k]!.much;
          const rifts = (k: number): number => smoothstep(0.04, 0.2, parts(k));
          for (const side of [-1, 1]) {
            // Where they part, the land's edges stand high: a step toward the rift, and on along the margins of a young sea.
            const phase = next(own);
            const high = next(own);
            trace(
              'scarp',
              -side,
              (k) => {
                const { at } = edges[k]!;
                const open = Math.max(0, parts(k));
                const half = riftWidth(open, alongAt(at.x, at.y, at.z), lot);
                return side * (1.35 * half + 90 * KM) - ROUGH * roughAt(at.x, at.y, at.z);
              },
              (k, at) => {
                const here = alongAt(at.z + 3 * phase, at.x, at.y) + HIGH_EDGES - 0.5;
                return rifts(k) * smoothstep(-0.12, 0.12, here);
              },
              rifts,
              height('scarp', high),
              range(own, 0.75, 1.35),
            );
          }

          const kind = Math.min(p.level, q.level) > MIDDLE ? 'collision' : 'coast';
          const side = dives ? -1 : 1;
          // Uneven, but seldom broken: the Andes and the belt from the Alps to Tibet run on for thousands of km.
          const meets = (k: number): number =>
            edges[k]!.much * smoothstep(0, FAST, edges[k]!.closing);
          const closes = (k: number, at: Vec3): number =>
            meets(k) * (0.55 + 0.45 * smoothstep(-0.4, 0.05, alongAt(at.x, at.y, at.z)));
          const back = (km: number): number => SET_BACK + km * KM;
          const front = trace(
            kind,
            side,
            () => side * SET_BACK,
            closes,
            meets,
            height(kind, lot),
            0.75 + 0.5 * wide,
          );
          if (front.length === 0) continue;

          /** 1 on ground of the plate that the mountains stand on, else 0. */
          const over = dives ? a : b;
          const ours = (h: number, k: number): number => {
            const at = on(border + h, k);
            return nearestTo(at.x, at.y, at.z) === over ? 1 : 0;
          };
          const [least, most] = DEPTHS[kind];
          const isWide = next(own) < WIDE_ZONES;
          const deep = isWide ? range(own, least, most) : 0;
          // The zone is broad here and narrow there, and its ranges come together in knots, as at the Pamirs.
          const breadth = (k: number): number => {
            const { at, much } = edges[k]!;
            const n = alongAt(at.y, at.z, at.x);
            return (0.5 + 0.5 * much) * Math.min(1.1, Math.max(0.45, 0.8 + 0.8 * n));
          };
          /** A line behind the front, there where `lost` of noise leaves it. */
          const behind = (kind: BeltKind, km: number, lost: number, high: number, wide: number) => {
            const turn = 3 * next(own);
            const at = (k: number) => side * back(km * breadth(k));
            trace(
              kind,
              next(own) < 0.5 ? side : -side,
              at,
              (k, place) =>
                closes(k, place) *
                ours(at(k), k) *
                smoothstep(
                  lost - 0.15,
                  lost + 0.15,
                  alongAt(1.6 * place.y + turn, 1.6 * place.z, 1.6 * place.x),
                ),
              meets,
              high,
              wide,
            );
          };
          if (isWide) {
            behind('table', deep / 2, -1, height('table', next(own)), (deep / 2 + 150) / 300);
            let km = kind === 'coast' ? 200 : 350;
            for (;;) {
              km += range(own, ...INNER_APART);
              if (km > deep + 100) break;
              behind('inner', km, -0.25, height('inner', next(own)), range(own, 0.75, 1.35));
            }
            if (next(own) < 0.6)
              behind('block', 0.6 * deep, -0.1, height('block', next(own)), range(own, 0.7, 1.3));
          } else if (next(own) < 0.5) {
            // Broken country beside a narrow belt: the Pampean ranges behind the Andes, the old blocks north of the Alps.
            behind('block', range(own, 430, 620), -0.05, height('block', next(own)) * 0.8, 0.8);
          }
          for (const { points, strong } of front) {
            const length = (points.length - 1) * LINE_STEP;
            for (let at = range(own, 0.2, 1) * BRANCHES_APART * KM; at < length;) {
              const from = Math.round(at / LINE_STEP);
              const branch = branchOf(own, points, from);
              at += range(own, 0.6, 1.4) * BRANCHES_APART * KM;
              if (!branch || strong[from]! < 0.6) continue;
              const line = eased(
                branch,
                branch.map(() => 1),
                TIGHTEST.inner,
              );
              const n = line.points.length - 1;
              lines.push({
                kind: 'inner',
                points: line.points,
                strong: line.strong.map(
                  (s, k) => s * smoothstep(0, 0.35, k / n) * smoothstep(0, 0.7, (n - k) / n),
                ),
                high: height('inner', next(own)),
                wide: range(own, 0.7, 1.1),
              });
            }
          }
        }
      }
      return lines;
    },
  };
}

/** A range that leaves a belt at a point of its line, mostly backward, and bends away on its own; null too near its end. */
function branchOf(rng: Rng, points: readonly Vec3[], from: number): Vec3[] | null {
  const onward = next(rng) < 0.5 ? 1 : -1;
  const back = next(rng) < 0.7 ? 1 : -1;
  const angle = range(rng, 0.45, 1.05);
  const bend = range(rng, -0.6, 0.6);
  const steps = Math.round((range(rng, ...BRANCH) * KM) / LINE_STEP);
  const at = points[from];
  const on = points[from + 2 * onward];
  if (!at || !on) return null;
  let here = at;
  let way = normalize({ x: on.x - at.x, y: on.y - at.y, z: on.z - at.z });
  // Left of the belt's own way is behind it.
  const turn = (by: number): void => {
    const left = cross(here, way);
    const [c, s] = [Math.cos(by), Math.sin(by)];
    way = normalize({
      x: c * way.x + s * left.x,
      y: c * way.y + s * left.y,
      z: c * way.z + s * left.z,
    });
  };
  turn(angle * onward * back);
  const line = [here];
  for (let k = 0; k < steps; k++) {
    here = normalize({
      x: here.x + LINE_STEP * way.x,
      y: here.y + LINE_STEP * way.y,
      z: here.z + LINE_STEP * way.z,
    });
    const lean = way.x * here.x + way.y * here.y + way.z * here.z;
    way = normalize({
      x: way.x - lean * here.x,
      y: way.y - lean * here.y,
      z: way.z - lean * here.z,
    });
    turn(bend / steps);
    line.push(here);
  }
  return line;
}

/** A plate that rides above this is thick, light crust: about the middle of the levels drawn. */
const MIDDLE = -0.04;

/** Where there is less of a belt than this, there is none. */
const LEAST_MUCH = 0.12;

/** The stretches of a closed line where there is something of a belt, cut where bending has torn it. */
function runsOf(found: readonly { at: Vec3; much: number }[]): { at: Vec3; much: number }[][] {
  const n = found.length;
  const apart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const begins = found.findIndex(({ much }) => much < LEAST_MUCH);
  // A belt all the way round begins somewhere.
  const from = Math.max(0, begins);
  const runs: { at: Vec3; much: number }[][] = [];
  let run: { at: Vec3; much: number }[] = [];
  for (let k = 0; k <= n; k++) {
    const here = found[(from + k) % n]!;
    const last = run[run.length - 1];
    const goes = k < n && here.much >= LEAST_MUCH && (!last || apart(last.at, here.at) < 0.09);
    if (goes) run.push(here);
    else {
      if (run.length > 2) runs.push(run);
      run = k < n && here.much >= LEAST_MUCH ? [here] : [];
    }
  }
  return runs;
}

/** A bowl or a swell: round only at heart, as noise bends its outline. */
interface Bowl {
  at: Vec3;
  inverse: number;
  high: number;
}

/** Rad: basins at least this far across half are part of the broad crust; `smallBasins` has the rest. */
const WIDE_BASIN = 0.07;

/** How deep an old basin still is, as a share: rivers and seas have been filling it. */
const FILLED = 0.55;

/** The impact basins, or those of one size, at a place. */
function basinField(
  input: SurfaceInput,
  basins: readonly Crater[],
  scale: number,
): ((cell: number, x: number, y: number, z: number, bend: number, out: CrustPlace) => void) | null {
  if (basins.length === 0) return null;
  const field = craterField(input, basins);
  const stamp = createStamp();
  return (cell, x, y, z, bend, out) => {
    stampCraters(field, cell, x, y, z, Infinity, bend, stamp);
    out.height += (FILLED * stamp.height) / scale;
    out.hard += 0.5 * Math.max(0, stamp.crest);
    // From its rim in: the middle first, or last of all.
    if (stamp.flood < 0) out.flood -= 2.5 * smoothstep(0, 0.2, -1.08 - stamp.flood);
    else if (stamp.flood > 0) out.flood += 2.5 * smoothstep(0, 0.2, stamp.flood - 0.98);
  };
}

export interface CrustField {
  at(cell: number, x: number, y: number, z: number, out: CrustPlace): void;
  /** Its mountain belts, whose broad shape `at` counts in; null with none. */
  belts: Belts | null;
  /** The lines they run along. */
  lines: readonly BeltLine[];
}

const wide = (input: SurfaceInput) => (b: Crater) => b.diameter / 2 / input.radius >= WIDE_BASIN;

/** The basins too small for the broad crust, to be added where there is the detail for them; null with none. */
export const smallBasins = (input: SurfaceInput, basins: readonly Crater[], scale: number) =>
  basinField(
    input,
    basins.filter((b) => !wide(input)(b)),
    scale,
  );

/** `scale`: km for a unit of height. */
export function crustField(
  input: SurfaceInput,
  basins: readonly Crater[],
  scale: number,
): CrustField {
  const root = fork(createRng(input.world.seed), 'crust');
  const rng = fork(root, 'plates');
  const kind = crustOf(input);
  const swell = octavesOf(createNoise(fork(root, 'swells')), range(rng, 1.1, 1.9), 4, 0.52);
  const bend = createNoise(fork(root, 'bends'));
  const bendX = octavesOf(bend, 2.3, 3, 0.55);
  const bendY = octavesOf(createNoise(fork(root, 'bends-2')), 2.3, 3, 0.55);
  const alongAt = octavesOf(createNoise(fork(root, 'along')), 2.6, 2);
  const roughAt = octavesOf(createNoise(fork(root, 'rough')), 7, 2);
  const hardAt = octavesOf(createNoise(fork(root, 'provinces')), 2.2, 3, 0.6);
  const moving =
    kind === 'moving' ? plateSet(fork(root, 'moving'), 9 + Math.floor(6 * next(rng)), false) : null;
  const joins =
    kind === 'lid' ? null : plateSet(fork(root, 'joins'), 8 + Math.floor(4 * next(rng)), true);

  /** The crust's own place for one on the map, into `bent`: bent, so that no border is an arc and no bowl a circle. */
  const bent = { x: 0, y: 0, z: 0 };
  const bendTo = (x: number, y: number, z: number): void => {
    const bx = bendX(x, y, z);
    const by = bendY(x, y, z);
    const px = x + 0.3 * bx;
    const py = y + 0.3 * by;
    const pz = z + 0.3 * (0.7 * bx - 0.7 * by);
    const long = Math.sqrt(px * px + py * py + pz * pz);
    bent.x = px / long;
    bent.y = py / long;
    bent.z = pz / long;
  };
  /** The place on the map for one of the crust's own: a few steps toward it, as the bending is gentle. */
  const unbend: Unbend = (q) => {
    let at = q;
    for (let k = 0; k < 12; k++) {
      bendTo(at.x, at.y, at.z);
      at = normalize({
        x: at.x + 0.7 * (q.x - bent.x),
        y: at.y + 0.7 * (q.y - bent.y),
        z: at.z + 0.7 * (q.z - bent.z),
      });
    }
    return at;
  };
  const lines = [
    // The old joins are another set of plates, turned about.
    ...(joins?.belts(({ x, y, z }) => unbend({ x: z, y: x, z: y }), alongAt, roughAt) ?? []),
    ...(moving?.belts(unbend, alongAt, roughAt) ?? []),
  ];
  const belts = beltsOf(fork(root, 'belts'), lines);
  const mountains = createBeltPlace();

  const bowls: Bowl[] = [];
  const bowl = (from: number, to: number, high: number) =>
    bowls.push({
      at: drawPlace(rng),
      inverse: 1 / chordOf(range(rng, from, to)),
      high,
    });
  // Ground that sags as the crust cools or fills with sediment…
  for (let k = 0; k < 7; k++) bowl(0.18, 0.5, -range(rng, 0.25, 0.75));
  // …and that swells over warm rock rising from below, the chief relief of a crust in one piece (Venus's, Mars's).
  const swells = kind === 'lid' ? 5 + Math.floor(5 * next(rng)) : 2;
  for (let k = 0; k < swells; k++)
    bowl(0.2, 0.5, range(rng, 0.35, 1) * (kind === 'lid' ? 1.2 : 0.6));

  const great = basinField(input, basins.filter(wide(input)), scale);

  const at: CrustField['at'] = (cell, x, y, z, out) => {
    bendTo(x, y, z);
    const { x: qx, y: qy, z: qz } = bent;
    const along = alongAt(x, y, z);
    const rough = roughAt(x, y, z);
    const province = hardAt(x, y, z);
    out.height = 0.95 * swell(x, y, z);
    out.rising = 0.06 + 0.2 * Math.max(0, province);
    out.hard = smoothstep(-0.3, 0.42, province);
    out.flood = 0;
    if (moving) {
      moving.at(qx, qy, qz, along, rough);
      out.height += borders.height + borders.level;
      out.rising += borders.rising;
      out.hard += borders.hard;
    }
    if (joins) {
      joins.at(qy, qz, qx, along, rough);
      out.height += 0.5 * borders.level;
    }
    out.lift = 0;
    out.belt = 0;
    out.lifting = 0;
    out.foredeep = 0;
    if (belts) {
      belts.lie(x, y, z, mountains);
      out.lift = mountains.base;
      out.belt = mountains.strength;
      out.lifting = mountains.rising;
      out.foredeep = mountains.foredeep;
      // In front of it the crust bends down under its weight.
      out.height += mountains.base + mountains.table - 0.5 * mountains.foredeep;
      out.rising += 0.35 * mountains.high;
      out.hard += 0.3 * mountains.high;
    }
    for (const { at, inverse, high } of bowls) {
      const r2 = Math.max(0, 2 - 2 * (qx * at.x + qy * at.y + qz * at.z)) * inverse * inverse;
      if (r2 >= 1) continue;
      const s = 1 - r2;
      out.height += high * s * s;
      if (high > 0) out.hard += 0.5 * s;
    }
    if (great) great(cell, x, y, z, 0.6 * rough, out);
    out.rising = Math.min(1, out.rising);
    out.hard = Math.min(1, out.hard);
  };
  return { at, belts, lines };
}
