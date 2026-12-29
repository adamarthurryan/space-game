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
import { beltsOf, createBeltPlace, eased, LINE_STEP, type BeltLine, type Belts } from './belts';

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
  belts(unbend: Unbend, alongAt: Field): BeltLine[];
}

/** Rad: a belt's crest stands this far back from the border, on the plate that doesn't dive. */
const SET_BACK = 0.045;
/** Rad: a belt shorter than this is only a hill or two. */
const LEAST_BELT = 0.2;
/** …and one that is nowhere stronger than this is none. */
const LEAST_STRENGTH = 0.35;
/** Rad at a belt's end over which it sinks to nothing: a quarter of it, and no more than this. */
const TAPER = 0.2;
/** Rad: no belt bends more tightly (its back is as wide as this at the most). */
const TIGHTEST = 0.13;

/**
 * Units of the world's relief, about a km on an Earth (`scaleOf`), so that they go as 1 / gravity: what belts of
 * each kind reach on the mean along their crest. From the Earth's, as commonly given: Tibet 5 km and the Pamirs over 4; the
 * Altiplano 3.8 km, the Alps and the Cascades from 2 to 3; the Urals and the Appalachians under 1.5 on their crests.
 */
const HEIGHTS: Record<BeltLine['kind'], readonly [number, number]> = {
  collision: [3.8, 5.2],
  coast: [2.6, 4.2],
  old: [0.8, 1.4],
};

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
        const wide = 0.012 + 0.1 * open * (0.55 + 1.3 * Math.max(-0.35, along)) * (0.5 + lot);
        // On which side of the border: under 0 on the first of the pair.
        const s = ((first === a ? -gap : gap) + 0.04 * rough) / wide;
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

    belts(unbend, alongAt) {
      const lines: BeltLine[] = [];
      for (let a = 0; a < n; a++) {
        for (let b = a + 1; b < n; b++) {
          const [p, q] = [plates[a]!, plates[b]!];
          const long = apart[a * n + b]!;
          const across = {
            x: (q.at.x - p.at.x) / long,
            y: (q.at.y - p.at.y) / long,
            z: (q.at.z - p.at.z) / long,
          };
          const lot = lotOf(a, b);
          // The thinner plate dives, and the mountains stand on the other, back from the border. Thick crust is too light to sink:
          // where both are, neither goes under, and the two crumple.
          const dives = old ? lot > 0.5 : p.level > q.level;
          const kind = old ? 'old' : Math.min(p.level, q.level) > MIDDLE ? 'collision' : 'coast';
          // The border is the circle on which both are as near.
          const border = (p.lead - q.lead) / (2 * long);
          const height = border + (old ? 0 : dives ? -SET_BACK : SET_BACK);
          const girth = Math.sqrt(Math.max(0, 1 - height * height));
          if (Math.abs(border) >= 0.95) continue;
          const e = normalize(
            cross(across, Math.abs(across.x) < 0.6 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 }),
          );
          const f = cross(across, e);
          const steps = Math.ceil((2 * Math.PI * girth) / LINE_STEP);
          const found: { at: Vec3; much: number }[] = [];
          for (let k = 0; k < steps; k++) {
            // Its steep front, on the right, faces the plate that dives.
            const turn = ((dives ? -k : k) * 2 * Math.PI) / steps;
            const [c, s] = [Math.cos(turn), Math.sin(turn)];
            const on = (h: number, g: number): Vec3 => ({
              x: h * across.x + g * (c * e.x + s * f.x),
              y: h * across.y + g * (c * e.y + s * f.y),
              z: h * across.z + g * (c * e.z + s * f.z),
            });
            const edge = on(border, Math.sqrt(1 - border * border));
            const first = nearestTo(edge.x, edge.y, edge.z);
            let much = 0;
            if (away[a]! - away[first]! < 1e-9 || away[b]! - away[first]! < 1e-9) {
              const at = first === a || first === b ? first : a;
              much = ownOf(at, at === a ? b : a, 0);
              if (!old)
                much *= Math.min(1, 1.5 * Math.max(0, closingAt(a, b, edge.x, edge.y, edge.z)));
            }
            const at = much > 0 ? unbend(on(height, girth)) : edge;
            if (much > 0) {
              // Uneven, and lost here and there.
              const along = alongAt(at.x, at.y, at.z);
              much *= old
                ? // …and the longer ago they met, the less is left.
                  (0.45 + 0.55 * lot) * smoothstep(-0.2, 0.35, along + 0.5 * (lot - 0.5))
                : smoothstep(-0.4, 0.05, along);
            }
            found.push({ at, much });
          }
          for (const run of runsOf(found)) {
            const line = eased(
              run.map((r) => r.at),
              run.map((r) => r.much),
              TIGHTEST,
            );
            const all = (line.points.length - 1) * LINE_STEP;
            if (all < LEAST_BELT || Math.max(...line.strong) < LEAST_STRENGTH) continue;
            const taper = Math.min(TAPER, all / 3);
            const strong = line.strong.map((much, k) => {
              const end = Math.min(k, line.points.length - 1 - k) * LINE_STEP;
              return much * smoothstep(0, taper, end);
            });
            const [least, most] = HEIGHTS[kind];
            lines.push({
              kind,
              points: line.points,
              strong,
              high: least + (most - least) * lot,
              wide: 0.75 + 0.5 * ((lot * 7.7) % 1),
            });
          }
        }
      }
      return lines;
    },
  };
}

/** A plate that rides above this is thick, light crust: about the middle of the levels drawn. */
const MIDDLE = -0.04;

/** The stretches of a closed line where there is something of a belt, cut where bending has torn it. */
function runsOf(found: readonly { at: Vec3; much: number }[]): { at: Vec3; much: number }[][] {
  const n = found.length;
  const apart = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
  const begins = found.findIndex(({ much }) => much < 0.12);
  // A belt all the way round begins somewhere.
  const from = Math.max(0, begins);
  const runs: { at: Vec3; much: number }[][] = [];
  let run: { at: Vec3; much: number }[] = [];
  for (let k = 0; k <= n; k++) {
    const here = found[(from + k) % n]!;
    const last = run[run.length - 1];
    const goes = k < n && here.much >= 0.12 && (!last || apart(last.at, here.at) < 0.09);
    if (goes) run.push(here);
    else {
      if (run.length > 2) runs.push(run);
      run = k < n && here.much >= 0.12 ? [here] : [];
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
    ...(joins?.belts(({ x, y, z }) => unbend({ x: z, y: x, z: y }), alongAt) ?? []),
    ...(moving?.belts(unbend, alongAt) ?? []),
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
      out.height += mountains.base - 0.5 * mountains.foredeep;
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
