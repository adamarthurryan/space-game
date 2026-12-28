/**
 * The ground of a world of dry rock: its heights before and after lava, and how far lava has filled it
 * (sprint 16d's step 7). Apart from `rocky.ts` so that `features.ts` lists the very plains, sea beds and
 * volcanoes that are drawn.
 *
 * **Lava is a flood in the lie of the land.** Its surface is level, but for a slow fall from one province
 * to the next, so its shores follow drowned craters and rims stand out as islands. The basins the facts call
 * flooded each fill first, over their floors, as the Moon's have; then volcanoes'
 * flows; then it rises everywhere else at once until it covers the share the facts say (`lavaCover`); the
 * basins it never reached come last.
 */

import { createRng, fork } from '../../../foundation/math/rng';
import type { Vec3 } from '../../../foundation/math/vec3';
import {
  cellOf,
  craterField,
  createStamp,
  drawCraters,
  drawPlace,
  gridOf,
  oldestGround,
  stampCraters,
  type Crater,
  type Stamp,
} from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesOf } from '../noise';
import { baseRelief } from '../relief';
import { chordOf, evenPoints, smoothstep } from '../sphere';
import {
  createEruption,
  riftRelief,
  riftsOf,
  volcanoesOf,
  volcanoField,
  type Eruption,
  type Rift,
} from '../volcanoes';
import { leastCrater, LEVEL_POINTS } from './ground';

/**
 * km from the coarse relief's middle to about its ends, at the Moon's gravity: its highlands and lowlands
 * lie within some ±4 km but for the largest basins. Rock holds up relief that goes as 1 / gravity.
 */
const MOON_RELIEF = 6;
const MOON_GRAVITY = 1.62;
/** No more than this share of the radius: small worlds are lumpy, but these are round. */
const MOST_RELIEF = 0.012;

/** The least crater that lava's level goes by, as a share of the radius: about 3 pixels at 420 wide. */
const SHAPING = 0.045;

/**
 * How much higher a two-faced world's high side stands than its low one, in units of the coarse relief's own
 * scale: Mars's by some 5 km (its highlands over its northern plains).
 */
const TWO_FACED = 0.85;
/** …and the share of the low side's craters that the melt and lava of the blow has hidden. */
const SMOOTHED = 0.75;

/** On a two-faced world, how far a place is on its high, cratered side, 0 to 1; null on any other. */
export function highSideOf({
  world,
}: SurfaceInput): ((x: number, y: number, z: number) => number) | null {
  if (!world.traits.includes('two-faced')) return null;
  const rng = fork(createRng(world.seed), 'two-faced');
  const pole = drawPlace(rng);
  const edge = octavesOf(createNoise(rng), 1.8, 4, 0.55);
  return (x, y, z) =>
    smoothstep(-0.16, 0.16, x * pole.x + y * pole.y + z * pole.z + 0.4 * edge(x, y, z));
}

/** The high side's pole, for its feature. */
export const highPoleOf = ({ world }: SurfaceInput): Vec3 =>
  drawPlace(fork(createRng(world.seed), 'two-faced'));

/** Moves most of a two-faced world's craters off its low side to the point opposite: it keeps their number. */
export function facedCraters<C extends Vec3>(input: SurfaceInput, craters: C[]): C[] {
  const high = highSideOf(input);
  if (!high) return craters;
  return craters.map((c) => {
    // By the digits of its own place, so that no draw moves.
    const lot = Math.abs(c.x * 5237 + c.y * 9973 + c.z * 7919) % 1;
    return high(c.x, c.y, c.z) < 0.5 && lot < SMOOTHED ? { ...c, x: -c.x, y: -c.y, z: -c.z } : c;
  });
}

/** One place's ground; reused. */
export interface DryPlace {
  /** km, as it is. */
  elevation: number;
  /** km, before the lava, and without the craters made since. */
  ground: number;
  /** km of lava's level over the ground, under 0 where it stands higher. */
  depth: number;
  /** km it stands out of the lava; under 0, in it. */
  dry: number;
  /** Of volcanoes; its `flow` past 1 where no flow reaches. */
  eruption: Eruption;
  rift: Rift;
  /** All craters under 300 km. */
  crater: Stamp;
  basin: Stamp;
  /** Years since the lava here came up, where there is any. */
  lavaAge: number;
  wobble: number;
  coarse: number;
  /** The finer relief, about ±0.3. */
  fine: number;
  /** About ±0.5: which province of crust or lava. */
  kind: number;
  /** 0 to 1 on a two-faced world: 1 on its high side; ½ on any other. */
  high: number;
}

export const createDryPlace = (): DryPlace => ({
  elevation: 0,
  ground: 0,
  depth: 0,
  dry: 0,
  eruption: createEruption(),
  rift: { off: 0, much: 0, fault: 0 },
  crater: createStamp(),
  basin: createStamp(),
  lavaAge: 0,
  wobble: 0,
  coarse: 0,
  fine: 0,
  kind: 0,
  high: 0.5,
});

export interface DryGround {
  at(cell: number, x: number, y: number, z: number, out: DryPlace): void;
  /** km for one unit of the coarse relief. */
  scale: number;
  /** The ground before the lava at each of `LEVEL_POINTS`, km; `dry` there; and the elevation, which few ask for. */
  grounds: Float64Array;
  drys: Float64Array;
  elevations: () => Float64Array;
}

/** Where lava stands. */
interface Levels {
  /** km: outside every basin, when it begins to rise: the least ground, less a unit that volcanoes' flows take. */
  outside: number;
  /** km: by basin, its own; null for one the lava never reached. */
  basins: readonly (number | null)[];
  /** km under the rest that it stands in those: they fill last of all. */
  shut: number;
  /** km it has risen, found so that lava covers its share; under 0, the flooded basins aren't yet full. */
  raised: number;
}

/** What is found once for a world, for its features and every size of its map. Only a saving of time. */
interface Found {
  levels: Levels;
  grounds: Float64Array;
  drys: Float64Array;
  elevations: () => Float64Array;
}
const found = new WeakMap<SurfaceInput, Found>();

/** The width the levels are found at: the largest map's. */
const LEVEL_WIDTH = 2048;

/** `basins` are the world's own, at their places (`surfaceFeatures`); `width` is the map's. */
export function dryGround(
  input: SurfaceInput,
  basins: readonly Crater[],
  width: number,
): DryGround {
  const { world, radius, gravity } = input;
  const root = createRng(world.seed);
  const relief = baseRelief(input);
  const wobbleAt = octavesOf(createNoise(fork(root, 'outlines')), 5, 3);
  const crustAt = octavesOf(createNoise(fork(root, 'crust')), 1.3, 3, 0.6);
  const highAt = highSideOf(input);
  const scale = Math.min((MOON_RELIEF * MOON_GRAVITY) / gravity, MOST_RELIEF * radius);
  // On ice lava doesn't show: a frozen-over world's lies under it.
  const cover = world.ice.global ? 0 : (world.cratering?.lavaCover ?? 0);

  const oldest = oldestGround(input);
  const lavaSpan = (world.volcanic ? 0.85 : 0.5) * (oldest - world.surfaceAge);
  /** Province by province, some long before the last of it. */
  const ageOf = (kind: number): number =>
    world.surfaceAge + lavaSpan * smoothstep(-0.3, 0.3, kind) ** (world.volcanic ? 2 : 1);

  const holes = basins.map((b) => ({ at: b, reach: (1.15 * b.diameter) / 2 / radius }));
  const holeGrid = gridOf(holes);
  const inverse = basins.map((b) => 1 / chordOf(b.diameter / 2 / radius));
  // The oldest first, so that a newer one's own level holds where two overlap.
  const byAge = basins.map((_, k) => k).sort((a, b) => basins[b]!.age - basins[a]!.age);
  const rank = new Uint32Array(basins.length);
  byAge.forEach((k, n) => (rank[k] = n));
  for (let c = 0; c + 1 < holeGrid.starts.length; c++) {
    if (holeGrid.starts[c + 1]! - holeGrid.starts[c]! < 2) continue;
    holeGrid.items
      .subarray(holeGrid.starts[c]!, holeGrid.starts[c + 1]!)
      .sort((a, b) => rank[a]! - rank[b]!);
  }
  const basinField = craterField(input, basins);
  const volcanoes = volcanoesOf(input);
  const riftAt = riftsOf(input);
  /** km a rift is deep: the Earth's African one falls 1 to 2 km. */
  const riftDepth = Math.min(1.6, (1.1 * 9.8) / gravity);
  /** km past which lava no longer hides the lie of what it covers. */
  const deepest = 0.45 * scale;

  /**
   * The ground at a place, but for the lava: all of `DryPlace` that doesn't hang on its level. Craters too small for
   * a small map are drawn all the same where lava's shores go by them.
   */
  const groundFor = (
    wide: number,
    least = Math.min(leastCrater(input, wide), SHAPING * radius),
  ) => {
    const detail = relief.detail(wide);
    const craters = craterField(input, facedCraters(input, drawCraters(input, least, cover)), {
      over: (c) => cover > 0 && c.age < ageOf(crustAt(c.x, c.y, c.z)),
      shaping: SHAPING * radius,
    });
    const erupt = volcanoField(volcanoes, (2 * Math.PI) / wide);
    return (cell: number, x: number, y: number, z: number, out: DryPlace): void => {
      const wobble = (out.wobble = wobbleAt(x, y, z));
      const coarse = (out.coarse = relief.coarse(x, y, z));
      let fine = detail(x, y, z);
      out.fine = fine;
      out.kind = crustAt(x, y, z);
      out.lavaAge = ageOf(out.kind);
      let base = coarse;
      if (highAt) {
        const high = (out.high = highAt(x, y, z));
        base = 0.6 * coarse + TWO_FACED * (high - 0.5);
        fine *= 0.35 + 0.65 * high;
      }
      const { basin, crater, eruption } = out;
      stampCraters(basinField, cell, x, y, z, Infinity, wobble, basin);
      stampCraters(craters, cell, x, y, z, basin.renewed, 0.6 * wobble, crater, basin.partly);
      let ground = scale * (base + fine) + basin.height + crater.below;
      if (volcanoes.length > 0) {
        erupt(cell, x, y, z, wobble, fine, eruption);
        ground += eruption.height;
      }
      if (riftAt) {
        riftAt(x, y, z, out.rift);
        ground += riftRelief(out.rift, riftDepth);
      }
      out.ground = ground;
    };
  };

  /** km: where lava stands at a place. */
  const levelAt = (
    levels: Levels,
    cell: number,
    x: number,
    y: number,
    z: number,
    wobble: number,
  ) => {
    const { raised, shut } = levels;
    const outside = levels.outside + raised;
    let level = outside;
    const end = holeGrid.starts[cell + 1]!;
    for (let n = holeGrid.starts[cell]!; n < end; n++) {
      const k = holeGrid.items[n]!;
      const b = basins[k]!;
      const dot = x * b.x + y * b.y + z * b.z;
      const r = Math.sqrt(Math.max(0, 2 - 2 * dot)) * inverse[k]! * (1 + 0.22 * wobble);
      if (r >= 1.12) continue;
      const own = levels.basins[k]!;
      const there =
        own === null ? outside - shut : raised < 0 ? own + raised : Math.max(own, outside);
      level += (1 - smoothstep(0.86, 1.12, r)) * (there - level);
    }
    return level;
  };

  /** How far a place stands out of the lava, km; under 0, in it. */
  const dryAt = (raised: number, ground: number, level: number, flow: number): number =>
    // A volcano's flows lie on the ground as it is.
    flow < 1 ? Math.min(ground - level, scale * flow - raised) : ground - level;

  const flood = (levels: Levels, cell: number, x: number, y: number, z: number, out: DryPlace) => {
    const { crater, eruption, ground } = out;
    const level = levelAt(levels, cell, x, y, z, out.wobble);
    const depth = (out.depth = level - ground);
    out.dry = dryAt(levels.raised, ground, level, eruption.flow);
    let fill = 0;
    if (depth > 0) {
      // Level near its shores; where it is deepest, what it buried still shows a little, as it sinks and cools.
      const over = depth - deepest;
      fill = over <= 0 ? depth : deepest * (2 - Math.exp(-over / deepest));
    }
    // The craters too small to shape its shores go under it, those under a flow in part, and those made since stay.
    const buried = crater.height - crater.below - crater.above;
    const lost = Math.max(
      smoothstep(0, 0.12 * scale, fill),
      0.6 * smoothstep(0, 0.1 * scale, -out.dry),
    );
    out.elevation = ground + fill + crater.above + buried * (1 - lost);
  };

  let known = found.get(input);
  if (!known) {
    // Only by the craters that shape the shores: the rest are thousands, and change no level.
    const groundAt = groundFor(LEVEL_WIDTH, SHAPING * radius);
    const place = createDryPlace();
    const cells = Uint32Array.from(LEVEL_POINTS, (p) =>
      cellOf(Math.asin(p.z), Math.atan2(p.y, p.x)),
    );
    const each = (points: readonly Vec3[], of: (p: Vec3, cell: number) => number) =>
      Float64Array.from(points, (p) => of(p, cellOf(Math.asin(p.z), Math.atan2(p.y, p.x))));
    const heightOf = (p: Vec3, cell: number): number => {
      groundAt(cell, p.x, p.y, p.z, place);
      return place.ground;
    };
    const wobbles = new Float64Array(LEVEL_POINTS.length);
    const flows = new Float64Array(LEVEL_POINTS.length);
    const grounds = Float64Array.from(LEVEL_POINTS, (p, k) => {
      const height = heightOf(p, cells[k]!);
      wobbles[k] = place.wobble;
      flows[k] = place.eruption.flow;
      return height;
    });
    let low = Infinity;
    let high = -Infinity;
    for (const h of grounds) {
      low = Math.min(low, h);
      high = Math.max(high, h);
    }
    const levels: Levels = {
      outside: low - scale,
      basins: basins.map((b) => {
        // The rest are filled last of all: past the highest ground elsewhere.
        if (!b.flooded) return null;
        const reach = chordOf((0.72 * b.diameter) / 2 / radius);
        // To the top of its floor, out to 0.72 of its radius.
        return Math.max(...each(ringPoints(b, reach), heightOf));
      }),
      shut: 1.5 * (high - low),
      raised: 0,
    };
    const dryOf = (k: number): number => {
      const cell = cells[k]!;
      // Most places lie in no basin.
      if (holeGrid.starts[cell] === holeGrid.starts[cell + 1])
        return dryAt(levels.raised, grounds[k]!, levels.outside + levels.raised, flows[k]!);
      const { x, y, z } = LEVEL_POINTS[k]!;
      const level = levelAt(levels, cell, x, y, z, wobbles[k]!);
      return dryAt(levels.raised, grounds[k]!, level, flows[k]!);
    };
    if (cover > 0 && cover < 1) {
      const covered = (raised: number): number => {
        levels.raised = raised;
        let n = 0;
        for (let k = 0; k < grounds.length; k++) if (dryOf(k) < 0) n++;
        return n / LEVEL_POINTS.length;
      };
      let least = low - high;
      let most = scale + 2.6 * (high - low);
      for (let k = 0; k < 18; k++) {
        const middle = (least + most) / 2;
        if (covered(middle) < cover) least = middle;
        else most = middle;
      }
      levels.raised = (least + most) / 2;
    } else levels.raised = cover > 0 ? 1e6 : -1e6;
    let elevations: Float64Array | null = null;
    known = {
      levels,
      grounds,
      drys: grounds.map((_, k) => dryOf(k)),
      elevations: () =>
        (elevations ??= Float64Array.from(LEVEL_POINTS, (p, k) => {
          heightOf(p, cells[k]!);
          flood(levels, cells[k]!, p.x, p.y, p.z, place);
          return place.elevation;
        })),
    };
    found.set(input, known);
  }

  const { levels, ...rest } = known;
  // Made when first asked: features need only the levels.
  let groundAt: ReturnType<typeof groundFor> | null = null;
  return {
    ...rest,
    scale,
    at(cell, x, y, z, out) {
      (groundAt ??= groundFor(width))(cell, x, y, z, out);
      flood(levels, cell, x, y, z, out);
    },
  };
}

/** Places over a cap this wide (its chord), a few dozen, each standing for as much ground. */
function ringPoints(centre: Vec3, reach: number): Vec3[] {
  // An even spread over the sphere, squeezed onto the cap: heights along the axis go as the area.
  const least = 1 - (reach * reach) / 2;
  const { x, y, z } = centre;
  const across = Math.hypot(x, y) || 1e-12;
  const [ex, ey] = [-y / across, x / across];
  return evenPoints(24).map((p) => {
    const up = least + ((p.z + 1) / 2) * (1 - least);
    const out = Math.sqrt(1 - up * up);
    const turn = Math.atan2(p.y, p.x);
    const [e, n] = [out * Math.cos(turn), out * Math.sin(turn)];
    return {
      x: up * x + e * ex - n * z * ey,
      y: up * y + e * ey + n * z * ex,
      z: Math.max(-1, Math.min(1, up * z + n * (x * ey - y * ex))),
    };
  });
}
