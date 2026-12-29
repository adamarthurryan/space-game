/**
 * The ground of a world with seas, before anything is laid on it: its heights, where the sea stands and
 * where lava has run (sprint 16d's steps 4 and 7b). Apart from `wet.ts` so that `features.ts` lists the very
 * seas and plains that are drawn.
 *
 * In two sheets of points. The broad one, the same for every size of map, takes the crust's heights (`crust.ts`),
 * the rain on them (`rain.ts`) and the great rivers they make (`rivers.ts`), and is all that the least maps need.
 * The fine one starts from the ground the broad one gives, valleys and all, so that its rivers run in those and its shores
 * lie where they did, and adds the branches.
 */

import type { Vec3 } from '../../../foundation/math/vec3';
import { createRng, fork, range } from '../../../foundation/math/rng';
import { climateOf } from '../climate';
import { cellOf, type Crater } from '../craters';
import type { SurfaceInput } from '../input';
import { createNoise, octavesFor, fbm, octavesOf } from '../noise';
import { rainOn } from '../rain';
import { baseRelief } from '../relief';
import { evenPoints, smoothstep } from '../sphere';
import { createBeltPlace, type BeltCells, type BeltPlace, type Belts } from './belts';
import { createCrustPlace, crustField, smallBasins } from './crust';
import { LEVEL_POINTS, levelOf } from './ground';
import {
  createRiverPlace,
  growTrees,
  riverField,
  scatter,
  SIDES,
  type RiverPlace,
  type Scatter,
  type Trees,
} from './rivers';

/** km from the coarse relief's middle to about its ends, at the Moon's gravity, as cratered rock's. */
const MOON_RELIEF = 6;
const MOON_GRAVITY = 1.62;
const MOST_RELIEF = 0.012;

/** km: seas at least this deep, as a layer, are an ocean world's (the generator's `OCEAN_WORLD_DEPTH`)… */
const OCEAN_WORLD_DEPTH = 5;
/** …and from here they cover the ground (its `COVER_FULL_DEPTH`): between the two, only islands stand out. */
const COVER_FULL_DEPTH = 3.8;
/**
 * The share of the globe those islands hold where the sea has just closed: about as much as half a row
 * of pixels at 1024 × 512, so the seas' own share stays what the facts say. The Earth's islands far from
 * any continent hold less.
 */
const ISLANDS = 0.0025;

/** The share of the sphere under the sea on this world, islands taken off. */
export function seaShare({ world: { water } }: Pick<SurfaceInput, 'world'>): number {
  if (!water) return 0;
  if (water.cover < 1) return water.cover;
  const short = (OCEAN_WORLD_DEPTH - water.depth) / (OCEAN_WORLD_DEPTH - COVER_FULL_DEPTH);
  return 1 - ISLANDS * Math.max(0, Math.min(1, short));
}

/**
 * How far weather has worn this world's relief down, 0 to 1 (sprint 16d, look 1): shores and ice margins are smooth
 * where rain, rivers and waves have had time under thick air, and rough where little has, or where the ground
 * still rises as fast as it wears. No measured law: each factor is known to matter, and how much is a judgement.
 */
export function erosionOf({ world }: Pick<SurfaceInput, 'world'>): number {
  const pressure = world.atmosphere.pressure ?? 0;
  // Air carries the rain and drives the waves: half of its effect by 0.1 bar.
  const air = pressure / (pressure + 0.1);
  // More sea, more rain to fall on the land.
  const rain = 0.6 + 0.4 * Math.sqrt(world.water?.cover ?? 0);
  // Rock rots faster warm than cold.
  const warm = 0.75 + 0.25 * smoothstep(260, 310, world.temperature);
  // A surface renewed all the time (`surfaceAge` 0, as the Earth's is) is worn as fast as it is raised; one long
  // dead has nothing left to raise it, and goes on wearing down over some tens of millions of years.
  const still = 0.8 + 0.2 * (world.surfaceAge / (world.surfaceAge + 5e7));
  const rebuilt = world.volcanic ? 0.9 : 1;
  return air * rain * warm * still * rebuilt;
}

/** What the land's colours go by on the whole, before place. */
export function landOf({ world }: Pick<SurfaceInput, 'world'>): {
  /** The less sea there is to rain from, the drier the land; heat dries it too. */
  dryness: number;
  /** Lava still new and dark, 1, to lava buried in dust and rotted to soil, −1, by its age. */
  newness: number;
} {
  return {
    dryness:
      0.78 -
      0.5 * Math.sqrt(world.water?.cover ?? 0) +
      0.22 * smoothstep(305, 400, world.temperature),
    newness: 1 - 2 * smoothstep(6.5, 9.3, Math.log10(Math.max(1, world.surfaceAge))),
  };
}

/** Points in the broad sheet (some 220 km apart on an Earth) and in the fine one (some 65 km). */
const BROAD = 9000;
const FINE = 120_000;
/** Maps this wide or less have pixels no smaller than the broad sheet's spacing, and need no more. */
const BROAD_WIDTH = 256;
/** The area of ground of one fine point, as a share of the sphere's 4π: what drainage is counted in. */
const UNIT_AREA = (4 * Math.PI) / FINE;

/** What each point's `fields` hold (`rivers.ts`). */
export const HEIGHT = 0;
/** 0 to 1: rock, against sediment. */
export const HARD = 1;
/** 0 dry to 1 wet, and past it. */
export const WET = 2;
/** Lava runs where this is least. */
export const LAVA = 3;
/** On land, 0 to 1: the bed of an inland sink, where water ends and leaves its salt. Under the sea: a river's mud. */
export const PAN = 4;
/** 0 to 1: mountains still rising. */
export const RISING = 5;
/** How much of the height is mountain belts' own, taken off again where they are drawn finer. */
const LIFT = 6;
/** 0 to 1: what the mountains' rivers have laid down lately, in fans at their feet and along their lower courses. */
export const SILT = 7;

/** One place's ground; reused. */
export interface WetPlace {
  /** The height, in units of `scale` km. */
  height: number;
  /**
   * The height without its finest part, its valleys and its mountain belts: what ice margins go by. A belt keeps snow of
   * its own, by how cold it is, and would else carry the caps far from their edge.
   */
  broad: number;
  river: RiverPlace;
  /** About ±0.3: bends outlines. */
  wobble: number;
  /** About ±0.5: the finest relief, before it is weakened on soft ground. */
  fine: number;
  /** Lava runs where this is lowest. */
  lavaOrder: number;
  /** The mountains here: `ridge` with the rivers' valleys cut through. */
  belt: BeltPlace;
}

export const createWetPlace = (): WetPlace => ({
  height: 0,
  broad: 0,
  river: createRiverPlace(),
  wobble: 0,
  fine: 0,
  lavaOrder: 0,
  belt: createBeltPlace(),
});

export interface WetGround {
  at(cell: number, x: number, y: number, z: number, out: WetPlace): void;
  /** km for one unit of height. */
  scale: number;
  /** The height the sea stands at; −Infinity without one, and the highest ground where it covers all. */
  seaLevel: number;
  /** Not even an island stands out. */
  drowned: boolean;
  /** How far under `seaLevel` the sea's floor lies on the mean, in units of height. */
  seaDepth: number;
  /** Lava lies on dry ground whose `lavaOrder` is under this. */
  lavaLevel: number;
  /** The height, `broad` and lava's order at each of `LEVEL_POINTS`. */
  heights: Float64Array;
  broads: Float64Array;
  orders: Float64Array;
}

/** One sheet of points and the ground they give. */
export interface Sheet {
  points: Scatter;
  field: (x: number, y: number, z: number, out: RiverPlace) => void;
  /** By point. */
  heights: Float64Array;
  trees: Trees;
  sinks: readonly number[];
  /** By point: how wet the land is, by its rain. */
  wetness: Float64Array;
  belts: Belts | null;
  /** Which belts reach each cell of its points; null with none. */
  cells: BeltCells | null;
}

/** What a sheet is made from, by point: heights over the shore the rivers were first drawn to, and the rest. */
interface Bare {
  height: Float64Array;
  hard: Float64Array;
  rising: Float64Array;
  wet: Float64Array;
  lava: Float64Array;
  pan: Float64Array;
  lift: Float64Array;
  /** 0 to 1: a mountain belt's own ground. */
  belt: Float64Array;
  /** …and how fast it rises. */
  lifting: Float64Array;
  foredeep: Float64Array;
  /** What the rivers find their way by: the height, with the ranges and valleys of the belts. */
  route: Float64Array;
}

const bareOf = (count: number): Bare => ({
  height: new Float64Array(count),
  hard: new Float64Array(count),
  rising: new Float64Array(count),
  wet: new Float64Array(count),
  lava: new Float64Array(count),
  pan: new Float64Array(count),
  lift: new Float64Array(count),
  belt: new Float64Array(count),
  lifting: new Float64Array(count),
  foredeep: new Float64Array(count),
  route: new Float64Array(count),
});

/** Ground this wet sheds what more falls on it into rivers; drier ground drinks from them. */
const SHEDS = 0.36;
/** `UNIT_AREA`s of wet ground a river must gather from to show as a green thread at all, and to show best. */
const LEAST_FLOW = 14;
const MOST_FLOW = 1600;

/**
 * How strongly a river through mountains cuts, 0 to 1, by the `UNIT_AREA`s that drain through it: the ranges' own valleys
 * hold the small ones, and the great ones, from about where a whole flank's water has met, go straight through.
 */
const cutsThrough = (area: number): number => smoothstep(1, 3.4, Math.log2(area));
/** Units of height a river that cuts through mountains lies under their broad shape. */
const GORGE = 0.25;
/** `ridge` on the floor of the greatest valleys. */
const FLOOR = -0.95;
/** The share of a river's mud that is left after one spacing more of plain. */
const CARRIES = 0.86;
/** Spacings a great river's fan reaches: some 200 km on an Earth, as its largest do. */
const FAN = 3;

/** The heights rivers can keep, and the rivers themselves: from the trees, two passes over the points. */
function shapeLand(
  points: Scatter,
  bare: Bare,
  { down, order }: Trees,
  sinks: ReadonlySet<number>,
  /** By point, 0 to 1: how much of it is frozen, so sheds nothing. */
  frozen: Float64Array,
  /** Water runs, or once ran, and cut valleys: 0 to 1. */
  erosion: number,
  belts: Belts | null,
  cells: BeltCells | null,
): Sheet {
  const { count, spacing, x, y, z } = points;
  const own = (4 * Math.PI) / count / UNIT_AREA;
  const area = new Float64Array(count).fill(own);
  const water = new Float64Array(count);
  const { height, wet, lava, pan, lift, belt } = bare;
  // The belts' own share is added here and at each place, and kept out of the fields, which would smear it over the
  // plains to either side.
  const hard = bare.hard.map((h, k) => Math.min(1, h + belt[k]!));
  const rising = bare.rising.map((r, k) => Math.min(1, r + bare.lifting[k]!));
  for (let n = order.length - 1; n >= 0; n--) {
    const k = order[n]!;
    const shed = own * (wet[k]! - SHEDS) * (1 - frozen[k]!);
    // What ice lets go in summer feeds the rivers at its edge.
    const melt = 0.25 * own * 4 * frozen[k]! * (1 - frozen[k]!);
    const left = Math.max(0, water[k]! + (shed > 0 ? shed : 0.07 * shed) + melt);
    water[k] = left;
    const j = down[k]!;
    if (j < 0) continue;
    area[j]! += area[k]!;
    water[j]! += left;
  }

  const heights = new Float64Array(count);
  for (let k = 0; k < count; k++) if (height[k]! < 0) heights[k] = height[k]!;
  for (let n = 0; n < order.length; n++) {
    const k = order[n]!;
    const j = down[k]!;
    if (j < 0) {
      heights[k] = Math.max(0.1, Math.min(0.6, 0.7 * height[k]!));
      continue;
    }
    const long = Math.hypot(x[k]! - x[j]!, y[k]! - y[j]!, z[k]! - z[j]!);
    // A river keeps a slope that falls with what drains through it, and steep where the land rises under it.
    const keeps = area[k]! ** -0.45;
    const from = Math.max(0, heights[j]!);
    const most = from + long * (7 + 24 * hard[k]! + 120 * rising[k]!) * keeps;
    heights[k] = Math.min(Math.max(height[k]!, from + 0.5 * long * keeps), most);
  }

  const deep = new Float64Array(count);
  const wide = new Float64Array(count).fill(1);
  const flow = new Float64Array(count);
  const bed = new Float64Array(count);
  const through = new Float64Array(count);
  const green = new Float64Array(count).fill(1);
  for (let k = 0; k < count; k++) {
    const sea = height[k]! < 0;
    // Nothing at a stream's head, or the points' own spacing would show as an even grain on every upland.
    const much = Math.max(0, Math.log2(area[k]!) - 1) / 10;
    if (!sea) {
      const plain = Math.min(1, much) * (0.035 + 0.1 * hard[k]! + 0.3 * rising[k]!);
      const cut = plain + belt[k]! * (GORGE * cutsThrough(area[k]!) - plain);
      deep[k] = (0.3 + 0.7 * erosion) * cut;
      through[k] = belt[k]! > 0 ? cutsThrough(area[k]!) * Math.min(1, 2 * erosion) : 0;
    }
    // Not under the sea's own height, or every shore of a mountain country would be cut up into fjords.
    bed[k] = heights[k]! - deep[k]! * smoothstep(0, 0.5, heights[k]!);
    // Rad: broader the more drains through it, and never lost between the points of a coarse sheet.
    const valley = 0.005 + 0.009 * Math.min(1, much) ** 2;
    // In mountains broad enough for their floors to be seen between spurs that are drawn too wide.
    wide[k] = Math.max(0.55 + 0.3 * through[k]!, valley / spacing);
    const strong = Math.log(Math.max(1, water[k]! / LEAST_FLOW)) / Math.log(MOST_FLOW / LEAST_FLOW);
    const thread = 0.0036 + 0.0085 * Math.min(1, strong);
    green[k] = Math.max(0.36, thread / spacing);
    flow[k] = Math.min(1, strong) * Math.min(1, thread / spacing / 0.36);
  }
  // A river's mud goes out to sea past its mouth.
  for (let n = 0; n < order.length; n++) {
    const k = order[n]!;
    const j = down[k]!;
    if (j >= 0 && height[j]! < 0) {
      pan[j] = Math.max(pan[j]!, flow[k]!);
      flow[j] = Math.max(flow[j]!, flow[k]!);
      green[j] = Math.max(green[j]!, green[k]!);
      wide[j] = Math.max(wide[j]!, wide[k]!);
      deep[j] = Math.max(deep[j]!, 0.5 * deep[k]!);
    }
  }
  const fields: Float64Array[] = [];
  fields[LIFT] = lift;
  fields[SILT] = siltOf(points, area, bare, { down, order });
  fields[HEIGHT] = heights;
  fields[HARD] = bare.hard;
  fields[WET] = wet;
  fields[LAVA] = lava;
  fields[PAN] = pan;
  fields[RISING] = bare.rising;
  return {
    points,
    field: riverField(points, down, fields, { deep, wide, flow, green, bed, through }),
    heights,
    trees: { down, order },
    sinks: [...sinks],
    wetness: bare.wet,
    belts,
    cells,
  };
}

/**
 * Where rivers lay down what they bring out of the mountains: fans at the mouths of their valleys, joined into one apron where
 * a young belt's weight has sunk the plain before it, and on along their courses, ever less. By point, 0 to 1.
 */
function siltOf(
  { count, spacing, x, y, z, cellAt, starts, items }: Scatter,
  area: Float64Array,
  { belt, lifting, foredeep, height }: Bare,
  { down, order }: Trees,
): Float64Array {
  const own = (4 * Math.PI) / count / UNIT_AREA;
  const load = new Float64Array(count);
  for (let n = order.length - 1; n >= 0; n--) {
    const k = order[n]!;
    load[k]! += own * lifting[k]!;
    if (down[k]! >= 0) load[down[k]!]! += load[k]!;
  }
  const silt = Float64Array.from(foredeep, (f, k) => 0.42 * f * (1 - belt[k]!));
  const carried = new Float64Array(count);
  // From the hills down: each river's mud, thinned by the clear water that joins it.
  for (let n = order.length - 1; n >= 0; n--) {
    const k = order[n]!;
    const j = down[k]!;
    if (j < 0 || height[j]! < 0 || belt[j]! > 0.35) continue;
    if (belt[k]! > 0.35) {
      const much = smoothstep(0.5, 5, Math.log2(Math.max(1, load[k]!)));
      if (much === 0) continue;
      carried[j] = Math.max(carried[j]!, much);
      // The fan: all round the mouth but up in the hills, two cells' points out.
      const [mx, my, mz] = [x[j]!, y[j]!, z[j]!];
      const inner = cellAt(mx, my, mz);
      for (let m = starts[inner]!; m < starts[inner + 1]!; m++) {
        const o = items[m]!;
        const outer = cellAt(x[o]!, y[o]!, z[o]!);
        for (let q = starts[outer]!; q < starts[outer + 1]!; q++) {
          const i = items[q]!;
          const far = Math.hypot(x[i]! - mx, y[i]! - my, z[i]! - mz) / (FAN * spacing);
          if (far < 1) silt[i] = Math.max(silt[i]!, much * (1 - far * far) * (1 - belt[i]!));
        }
      }
    } else if (carried[k]! > 0.02) {
      const thin = Math.min(1, 1.5 * Math.sqrt(load[j]! / area[j]!));
      carried[j] = Math.max(carried[j]!, CARRIES * carried[k]! * thin);
    }
  }
  for (let k = 0; k < count; k++) silt[k] = Math.max(silt[k]!, 0.8 * carried[k]!);
  return silt;
}

/** Rad between inland sinks, and the most there are: the drier the land, the more never reaches a sea. */
const SINKS_APART = 0.45;
const MOST_SINKS = 11;

/** The lowest dry ground far from any sea: its rivers end there, and leave salt. */
function sinksOf(points: Scatter, bare: Bare, { down, order }: Trees): Set<number> {
  const { x, y, z } = points;
  const steps = new Uint16Array(points.count);
  const inland: number[] = [];
  for (let n = 0; n < order.length; n++) {
    const k = order[n]!;
    steps[k] = down[k]! < 0 ? 1 : steps[down[k]!]! + 1;
    if (steps[k]! >= 5 && bare.wet[k]! < 0.5) inland.push(k);
  }
  inland.sort((a, b) => bare.height[a]! - bare.height[b]!);
  const near = Math.cos(SINKS_APART);
  const found = new Set<number>();
  // Only the lower half: water leaves high ground.
  for (const k of inland.slice(0, inland.length >> 1)) {
    if (found.size >= MOST_SINKS) break;
    let free = true;
    for (const j of found) free &&= x[k]! * x[j]! + y[k]! * y[j]! + z[k]! * z[j]! < near;
    if (free) found.add(k);
  }
  return found;
}

const cellAt = (points: Scatter, k: number): number =>
  cellOf(Math.asin(points.z[k]!), Math.atan2(points.y[k]!, points.x[k]!));

/** km for a unit of height. */
const scaleOf = ({ gravity, radius }: SurfaceInput): number =>
  Math.min((MOON_RELIEF * MOON_GRAVITY) / gravity, MOST_RELIEF * radius);

/** K: ground colder than this on the mean is frozen, and thaws over so many degrees. */
const FROST = 268;
const THAWS = 10;

/** How much of each point is frozen. */
function frozenAt(input: SurfaceInput, points: Scatter): Float64Array {
  const { at } = climateOf(input);
  const { capEdge } = input.world.ice;
  const cap = capEdge === undefined ? 2 : Math.sin((capEdge * Math.PI) / 180);
  return Float64Array.from(points.x, (x, k) => {
    const z = points.z[k]!;
    const cold = smoothstep(FROST + THAWS / 2, FROST - THAWS / 2, at(x, points.y[k]!, z));
    return Math.max(cold, smoothstep(cap - 0.03, cap + 0.03, Math.abs(z)));
  });
}

/** The share of the ground that is sea when the rivers are first drawn: a little less, so that it drowns some valleys. */
const firstShore = (sea: number): number => sea - 0.1 * sea * (1 - sea);

function broadSheet(input: SurfaceInput, basins: readonly Crater[]): Sheet {
  const root = createRng(input.world.seed);
  const points = scatter(fork(root, 'points'), BROAD);
  const { count, x, y, z } = points;
  const bare = bareOf(count);
  const crust = crustField(input, basins, scaleOf(input));
  const hills = createNoise(fork(root, 'hills'));
  const flows = octavesOf(
    createNoise(fork(root, 'lava')),
    range(fork(root, 'lavas'), 1.3, 2.2),
    3,
    0.6,
  );
  const erosion = erosionOf(input);
  const place = createCrustPlace();
  for (let k = 0; k < count; k++) {
    const [px, py, pz] = [x[k]!, y[k]!, z[k]!];
    crust.at(cellAt(points, k), px, py, pz, place);
    // Hills outlast little weather, and long weather wears them to plains.
    bare.height[k] =
      place.height +
      (0.15 + 0.4 * place.hard) * (1.5 - 0.7 * erosion) * fbm(hills, px, py, pz, 9, 2, 0.6);
    bare.hard[k] = place.hard;
    bare.rising[k] = place.rising;
    bare.lava[k] = 1.1 * flows(px, py, pz) + place.flood;
    bare.lift[k] = place.lift;
    bare.foredeep[k] = place.foredeep;
    bare.belt[k] = place.belt;
    bare.lifting[k] = place.lifting;
  }
  const sea = seaShare(input);
  const shore = levelOf(firstShore(sea), bare.height);
  for (let k = 0; k < count; k++) {
    bare.height[k]! -= shore;
    // Lava lies rather low than high.
    bare.lava[k]! += 0.35 * bare.height[k]!;
  }
  const climate = climateOf(input);
  const rain = rainOn(input, points, bare.height, climate);
  const { dryness } = landOf(input);
  // The land as a whole as wet as the sea and the heat make it; where in it, as the rain falls.
  for (let k = 0; k < count; k++) bare.wet[k] = Math.min(1.5, (1 - dryness) * rain[k]!);
  const sinks = sinksOf(points, bare, growTrees(points, bare.height, []));
  const trees = growTrees(points, bare.height, sinks);
  for (const k of sinks) bare.pan[k] = 1;
  for (let n = 0; n < trees.order.length; n++) {
    const k = trees.order[n]!;
    if (sinks.has(trees.down[k]!)) bare.pan[k] = Math.max(bare.pan[k]!, 0.35);
  }
  return shapeLand(
    points,
    bare,
    trees,
    sinks,
    frozenAt(input, points),
    erosion,
    crust.belts,
    crust.belts && crust.belts.cellsOf(points),
  );
}

/**
 * How much of its roughness ground keeps near the sea's height: on plains, shelves and beaches weather has worn
 * down what stood out and filled what lay low, so that shores there are plain; mountains keep theirs.
 */
const lowland = (height: number, rising: number, erosion: number): number =>
  // Past this there is less than a ten-thousandth of it, and most ground is.
  height > 0.5 || height < -0.5
    ? 1
    : 1 -
      0.85 * Math.min(1, 1.2 * erosion) * (1 - 0.6 * rising) * Math.exp(-((height / 0.16) ** 2));

function fineSheet(input: SurfaceInput, basins: readonly Crater[], broad: Sheet): Sheet {
  const root = createRng(input.world.seed);
  const points = scatter(fork(root, 'fine-points'), FINE);
  const { count, x, y, z, cellAt: at, nearest } = points;
  const bare = bareOf(count);
  const hills = createNoise(fork(root, 'fine-hills'));
  // Bent, so that no shore or belt runs straight from one broad point to the next.
  const bendX = createNoise(fork(root, 'bends'));
  const bendY = createNoise(fork(root, 'bends-2'));
  const bend = 0.75 * broad.points.spacing;
  const small = smallBasins(input, basins, scaleOf(input));
  const erosion = erosionOf(input);
  const place = createRiverPlace();
  const crust = createCrustPlace();
  const { belts } = broad;
  const mountains = createBeltPlace();
  const cells = belts && belts.cellsOf(points);
  const belted = cells && belts.detailed(cells, (2 * Math.PI) / LEVEL_WIDTH);
  for (let k = 0; k < count; k++) {
    const [px, py, pz] = [x[k]!, y[k]!, z[k]!];
    const bx = bend * fbm(bendX, px, py, pz, 11, 3, 0.6);
    const by = bend * fbm(bendY, px, py, pz, 11, 3, 0.6);
    const hill = fbm(hills, px, py, pz, 30, 2, 0.6);
    const [qx, qy, qz] = [px + bx, py + by, pz + 0.7 * (by - bx)];
    const one = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz);
    broad.field(one * qx, one * qy, one * qz, place);
    const { fields: f, valley } = place;
    const hard = f[HARD]!;
    // A belt's own shape afresh, its foot far steeper than between two broad points.
    belted?.(at(px, py, pz), px, py, pz, mountains);
    const { base, relief, ridge, strength } = mountains;
    const rough =
      (0.02 + 0.13 * hard + 0.35 * f[RISING]!) *
      lowland(f[HEIGHT]!, f[RISING]!, erosion) *
      (1 - 0.8 * strength);
    bare.height[k] = f[HEIGHT]! + base - f[LIFT]! - valley + rough * hill;
    bare.route[k] = bare.height[k]! + relief * ridge;
    bare.lift[k] = base;
    bare.belt[k] = strength;
    bare.lifting[k] = mountains.rising;
    bare.foredeep[k] = mountains.foredeep;
    bare.hard[k] = hard;
    bare.rising[k] = f[RISING]!;
    bare.wet[k] = f[WET]!;
    bare.lava[k] = f[LAVA]!;
    if (small) {
      crust.height = crust.hard = crust.flood = 0;
      small(cellAt(points, k), px, py, pz, 0.6 * hill, crust);
      bare.height[k]! += crust.height;
      bare.route[k]! += crust.height;
      bare.hard[k] = Math.min(1, hard + crust.hard);
      bare.lava[k]! += crust.flood;
    }
  }
  const sinks = new Set(
    broad.sinks.map((k) => {
      const { x: bx, y: by, z: bz } = broad.points;
      return nearest[at(bx[k]!, by[k]!, bz[k]!)]!;
    }),
  );
  // The sea stays the sea, and no valley floor is one.
  for (let k = 0; k < count; k++)
    bare.route[k] = bare.height[k]! < 0 ? bare.height[k]! : Math.max(1e-3, bare.route[k]!);
  const trees = growTrees(points, bare.route, sinks);
  // A sink's bed is the level ground round its lowest point, as far as its last water stood.
  const salts = fork(root, 'salts');
  for (const k of sinks) bare.pan[k] = range(salts, 0.35, 1);
  for (let n = 0; n < trees.order.length; n++) {
    const k = trees.order[n]!;
    const j = trees.down[k]!;
    if (j < 0 || !(bare.pan[j]! > 0)) continue;
    const up = Math.max(0, bare.height[k]! - bare.height[j]!);
    bare.pan[k] = Math.max(0, bare.pan[j]! - 0.05 - 9 * up);
  }
  return shapeLand(points, bare, trees, sinks, frozenAt(input, points), erosion, belts, cells);
}

/** Each world's sheets and levels, as its features and every size of its map ask for them. Only a saving of time. */
interface Known {
  broad?: Sheet;
  fine?: Sheet;
  levels: Map<boolean, Omit<WetGround, 'at' | 'scale'>>;
}
const known = new WeakMap<SurfaceInput, Known>();

/** Units of height: how far a volcano stands over the mountains round it. */
const VOLCANO = 1.8;

/** Units of height under the sea, some 2 km or more, past which the floor's shape makes no difference: none of its detail is made. */
const SUNK = 0.4;

/** The finest map, which the levels are found with. */
const LEVEL_WIDTH = 2048;

/** Places the sea's level is found by; and where the sea or the land is but a speck, many more, looked at only near it. */
const PLACES = 32_768;
const MORE_PLACES = 400_000;
const SPECK = 0.03;
/** `PLACES` spread evenly, the same for every world: made when first asked for. */
let placed: readonly Vec3[] | null = null;
/** By how many points a sheet has, the cell each of `MORE_PLACES` is in: the same for every world, as its cells are. */
const placedIn = new Map<number, Uint32Array>();
/** Of `MORE_PLACES`, spread evenly: how high the k-th lies, and how far round it is. */
const upOf = (k: number): number => 1 - (2 * k + 1) / MORE_PLACES;
const TURN = Math.PI * (3 - Math.sqrt(5));

/** The height with exactly this share of the sphere under it. */
function seaLevelOf(
  share: number,
  sheet: Sheet,
  heightAt: (x: number, y: number, z: number) => number,
): number {
  placed ??= evenPoints(PLACES);
  const level = levelOf(
    share,
    Float64Array.from(placed, ({ x, y, z }) => heightAt(x, y, z)),
  );
  if (share > SPECK && share < 1 - SPECK) return level;
  // Only cells with a point near the level's height, or on the speck's side of it.
  const { points, heights } = sheet;
  const low = share <= SPECK;
  const near = new Uint8Array(points.starts.length - 1);
  for (let c = 0; c < near.length; c++) {
    for (let n = points.starts[c]!; n < points.starts[c + 1]!; n++) {
      const h = heights[points.items[n]!]!;
      if (low ? h < level + 0.12 : h > level - 0.12) {
        near[c] = 1;
        break;
      }
    }
  }
  let cells = placedIn.get(points.count);
  if (!cells) {
    cells = Uint32Array.from({ length: MORE_PLACES }, (_, k) => {
      const z = upOf(k);
      const c = Math.sqrt(1 - z * z);
      return points.cellAt(c * Math.cos(k * TURN), c * Math.sin(k * TURN), z);
    });
    placedIn.set(points.count, cells);
  }
  // The rest lie on the far side of the level: none need be put in order.
  const looked: number[] = [];
  for (let k = 0; k < MORE_PLACES; k++) {
    if (near[cells[k]!] === 0) continue;
    const z = upOf(k);
    const c = Math.sqrt(1 - z * z);
    looked.push(heightAt(c * Math.cos(k * TURN), c * Math.sin(k * TURN), z));
  }
  const far = MORE_PLACES - looked.length;
  return levelOf(share, Float64Array.from(looked), low ? [0, far] : [far, 0]);
}

/** The points and rivers under a map this wide, on a world with land. */
export function sheetOf(input: SurfaceInput, basins: readonly Crater[], width: number): Sheet {
  let kept = known.get(input);
  if (!kept) known.set(input, (kept = { levels: new Map() }));
  const broad = (kept.broad ??= broadSheet(input, basins));
  return width > BROAD_WIDTH ? (kept.fine ??= fineSheet(input, basins, broad)) : broad;
}

/** `basins` are the world's own, at their places (`surfaceFeatures`); `width` is the map's. */
export function wetGround(
  input: SurfaceInput,
  basins: readonly Crater[],
  width: number,
): WetGround {
  const { world } = input;
  const root = createRng(world.seed);
  const scale = scaleOf(input);
  const wobbleAt = octavesOf(createNoise(fork(root, 'outlines')), 6, 2);
  let kept = known.get(input);
  if (!kept) known.set(input, (kept = { levels: new Map() }));
  const sea = seaShare(input);

  if (sea >= 1) {
    // Nothing of its floor shows, so none is made.
    const relief = baseRelief(input);
    const at: WetGround['at'] = (_cell, x, y, z, out) => {
      out.height = out.broad = relief.coarse(x, y, z);
      out.wobble = wobbleAt(x, y, z);
      out.fine = 0;
      out.lavaOrder = 0;
    };
    let levels = kept.levels.get(false);
    if (!levels) {
      const heights = Float64Array.from(LEVEL_POINTS, (p) => relief.coarse(p.x, p.y, p.z));
      const seaLevel = heights.reduce((a, b) => Math.max(a, b));
      const seaDepth = seaLevel - heights.reduce((a, b) => a + b, 0) / heights.length;
      const orders = new Float64Array(heights.length);
      levels = {
        seaLevel,
        drowned: true,
        seaDepth,
        lavaLevel: -Infinity,
        heights,
        broads: heights,
        orders,
      };
      kept.levels.set(false, levels);
    }
    return { ...levels, at, scale };
  }

  const isFine = width > BROAD_WIDTH;
  const sheet = sheetOf(input, basins, width);
  const erosion = erosionOf(input);
  const { belts, cells } = sheet;
  // What lies between the sheet's points.
  const first = isFine ? 60 : 24;

  /** `sunk`: ground sure to lie lower than this is left without its finest part. */
  const ground = (wide: number, sunk: number): WetGround['at'] => {
    const octaves = wide / (4 * Math.PI) < first ? 0 : octavesFor(first, wide);
    const fineAt = octavesOf(createNoise(fork(root, 'fine')), first, octaves, 0.62);
    // Rivers bend between the points.
    const bendX = octavesOf(createNoise(fork(root, 'meanders')), first, isFine ? 1 : 0);
    const bendY = octavesOf(createNoise(fork(root, 'meanders-2')), first, isFine ? 1 : 0);
    const bend = 0.9 * sheet.points.spacing;
    const belted = cells && belts && belts.detailed(cells, (2 * Math.PI) / wide);
    return (_cell, x, y, z, out) => {
      const { river, belt } = out;
      const bx = bend * bendX(x, y, z);
      const by = bend * bendY(x, y, z);
      const px = x + bx;
      const py = y + by;
      const pz = z + 0.7 * (by - bx);
      const one = isFine ? 1 / Math.sqrt(px * px + py * py + pz * pz) : 1;
      sheet.field(one * px, one * py, one * pz, river);
      // Bent with its rivers, so that they stay in its valleys.
      const { fields: f, valley, gully } = river;
      const lie = f[HEIGHT]! - f[LIFT]!;
      belted?.(river.cell, one * px, one * py, one * pz, belt, x, y, z, sunk - lie);
      const wobble = (out.wobble = wobbleAt(x, y, z));
      const hard = (f[HARD] = Math.min(1, f[HARD]! + belt.strength));
      f[RISING] = Math.min(1, f[RISING]! + belt.rising);
      const { strength } = belt;
      const broadly = lie + belt.base;
      out.broad = lie;
      // Sediment lies smooth and rock rough, and mountains roughest; a valley's floor is filled. Where little weather comes, nothing is smooth.
      const rough =
        (0.012 +
          0.07 * (1 - erosion) ** 2 +
          (0.1 * (1 - 0.35 * erosion) * hard * hard + 0.32 * f[RISING]!) * (1 - 0.85 * strength)) *
        (1.5 - 0.95 * erosion) *
        lowland(broadly - valley, f[RISING]!, erosion);
      const most = broadly + 2 * rough + 1.25 * belt.relief + VOLCANO * belt.volcano;
      const fine = (out.fine = most < sunk ? 0 : fineAt(x, y, z));
      out.height = broadly - valley + rough * (1.15 * fine + 0.08 - 0.16 * gully);
      if (strength > 0) {
        const { ridge, relief, volcano } = belt;
        out.height +=
          // Waves take the spurs that reach the sea, and mud fills the bays between, but where little weather comes.
          relief * (1.05 * ridge + 0.15 * strength) * lowland(broadly, 0, erosion) +
          VOLCANO * volcano;
        // A river that cuts through takes them down to its own bed, which always falls.
        if (river.floor > 0) {
          const { carved, floor } = river;
          const here = smoothstep(0, 0.25, strength);
          const cut = carved + SIDES * (1 - here);
          if (cut < out.height) {
            out.height = cut;
            belt.ridge += floor * Math.min(0, FLOOR - belt.ridge);
          } else {
            // …and fills what hollows lie across its way with what it carries.
            const bed = carved - SIDES * (1 - floor);
            out.height += here * smoothstep(0.5, 1, floor) * Math.max(0, bed - out.height);
          }
        }
      }
      // Provinces of their own, rather low than high; its margin is lobed; rivers cut down through it.
      out.lavaOrder = f[LAVA]! + 0.3 * wobble + 0.1 * fine + 1.6 * valley + 0.3 * river.flow;
    };
  };

  let levels = kept.levels.get(isFine);
  if (!levels) {
    const place = createWetPlace();
    const finest = ground(isFine ? LEVEL_WIDTH : BROAD_WIDTH, -Infinity);
    const seaLevel = seaLevelOf(sea, sheet, (x, y, z) => {
      finest(0, x, y, z, place);
      return place.height;
    });
    const heights = new Float64Array(LEVEL_POINTS.length);
    const broads = new Float64Array(LEVEL_POINTS.length);
    const orders = new Float64Array(LEVEL_POINTS.length);
    let under = 0;
    let deep = 0;
    LEVEL_POINTS.forEach(({ x, y, z }, k) => {
      finest(0, x, y, z, place);
      heights[k] = place.height;
      broads[k] = place.height < seaLevel ? place.height : place.broad;
      orders[k] = place.lavaOrder;
      if (place.height < seaLevel) {
        under++;
        deep += seaLevel - place.height;
      }
    });
    // A share of the ground, not of the globe: what lies under the sea isn't seen.
    const lava = world.cratering?.lavaCover ?? 0;
    const lavaLevel = levelOf(
      lava,
      orders.filter((_, k) => heights[k]! >= seaLevel),
    );
    levels = {
      seaLevel,
      drowned: false,
      seaDepth: deep / Math.max(1, under),
      lavaLevel,
      heights,
      broads,
      orders,
    };
    kept.levels.set(isFine, levels);
  }
  return { ...levels, at: ground(width, levels.seaLevel - SUNK), scale };
}
