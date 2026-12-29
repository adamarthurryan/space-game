/**
 * Rivers drawn as branching trees, and the land shaped round them (sprint 16d's step 7b). Nothing is
 * simulated: uneven points are taken once, inland from every shore and dry sink, lowest ground first, each
 * draining to the one it was reached from; once back down, to count what drains through each; and once up again, to
 * give each a height its river could keep. A place on a map then takes its height from the points
 * round it, and its valleys from the river lines between them.
 *
 * After the "rivers first" picture of `planning/notes/blind-artist-16d/round-2-rivers/`, the user's choice after
 * look 1. The slope a river keeps falls with about the square root of what drains through it (Flint 1974, as commonly
 * given: slope ∝ area^−0.4 to −0.6; no source was read for this).
 */

import { next, type Rng } from '../../../foundation/math/rng';

/** Uneven points over the sphere, with a grid that lists those within reach of each of its cells. */
export interface Scatter {
  count: number;
  /** Rad between points, about. */
  spacing: number;
  x: Float64Array;
  y: Float64Array;
  z: Float64Array;
  /** The cell of a direction; its points are `items[starts[cell]]` up to `items[starts[cell + 1]]`. */
  cellAt(x: number, y: number, z: number): number;
  starts: Uint32Array;
  items: Uint32Array;
  /** Cells whose middle a point is nearest to: for a quick look at what is about there. */
  nearest: Int32Array;
}

/** Spacings to either side that a point has a say in the ground: enough that a place always has several. */
const REACH = 1.6;
/** Points this many spacings apart are neighbours, for rivers to go between. */
const NEIGHBOURS = 1.55;
/** How far a point is moved off the even spiral, in spacings, so that no pattern shows. */
const JITTER = 0.42;

export function scatter(rng: Rng, count: number): Scatter {
  const spacing = Math.sqrt((4 * Math.PI) / count);
  const reach = REACH * spacing;
  const x = new Float64Array(count);
  const y = new Float64Array(count);
  const z = new Float64Array(count);
  const turn = Math.PI * (3 - Math.sqrt(5));
  for (let k = 0; k < count; k++) {
    const h = 1 - (2 * k + 1) / count;
    const c = Math.sqrt(1 - h * h);
    const px = c * Math.cos(k * turn) + 2 * JITTER * spacing * (next(rng) - 0.5);
    const py = c * Math.sin(k * turn) + 2 * JITTER * spacing * (next(rng) - 0.5);
    const pz = h + 2 * JITTER * spacing * (next(rng) - 0.5);
    const long = Math.sqrt(px * px + py * py + pz * pz);
    x[k] = px / long;
    y[k] = py / long;
    z[k] = pz / long;
  }

  // Rows of one height, each cut into as many cells as its girth allows.
  const rows = Math.max(3, Math.round(Math.PI / spacing));
  const columns = new Uint32Array(rows);
  const first = new Uint32Array(rows + 1);
  for (let row = 0; row < rows; row++) {
    columns[row] = Math.max(
      1,
      Math.round((2 * Math.PI * Math.sin(((row + 0.5) * Math.PI) / rows)) / spacing),
    );
    first[row + 1] = first[row]! + columns[row]!;
  }
  const cells = first[rows]!;
  // A row by its height, without an arc cosine: from the row at the top of one of many even steps of height, down past
  // each row that ends above the place.
  const ends = Float64Array.from({ length: rows }, (_, row) =>
    Math.cos(((row + 1) * Math.PI) / rows),
  );
  const steps = 2 * rows;
  const rowAtTop = new Uint32Array(steps + 1);
  const rowFrom = (row: number, h: number): number => {
    while (row < rows - 1 && h <= ends[row]!) row++;
    return row;
  };
  for (let k = steps - 1; k >= 0; k--)
    rowAtTop[k] = rowFrom(rowAtTop[k + 1]!, (2 * (k + 1)) / steps - 1);
  const rowOf = (h: number): number =>
    rowFrom(rowAtTop[h <= -1 ? 0 : h >= 1 ? steps : Math.floor(((h + 1) / 2) * steps)]!, h);
  const cellAt = (px: number, py: number, pz: number): number => {
    const row = rowOf(pz);
    const n = columns[row]!;
    const column = Math.floor((Math.atan2(py, px) / (2 * Math.PI) + 0.5) * n);
    return first[row]! + (column >= n ? n - 1 : column);
  };

  // Every cell each point reaches: counted first, then filled.
  const each = (visit: (cell: number, k: number) => void): void => {
    for (let k = 0; k < count; k++) {
      const down = Math.acos(Math.max(-1, Math.min(1, z[k]!)));
      const top = Math.max(0, Math.floor(((down - reach) / Math.PI) * rows));
      const bottom = Math.min(rows - 1, Math.floor(((down + reach) / Math.PI) * rows));
      const overPole = down - reach <= 0 || down + reach >= Math.PI;
      const half = overPole ? Math.PI : Math.asin(Math.min(1, Math.sin(reach) / Math.sin(down)));
      const at = Math.atan2(y[k]!, x[k]!) / (2 * Math.PI) + 0.5;
      const part = half / (2 * Math.PI);
      for (let row = top; row <= bottom; row++) {
        const n = columns[row]!;
        const from = Math.floor((at - part) * n);
        const to = Math.min(from + n - 1, Math.floor((at + part) * n));
        for (let c = from; c <= to; c++)
          visit(first[row]! + (c < 0 ? c + n : c >= n ? c - n : c), k);
      }
    }
  };
  const starts = new Uint32Array(cells + 1);
  each((cell) => starts[cell + 1]!++);
  for (let c = 0; c < cells; c++) starts[c + 1]! += starts[c]!;
  const items = new Uint32Array(starts[cells]!);
  const fill = starts.slice();
  each((cell, k) => (items[fill[cell]!++] = k));

  const nearest = new Int32Array(cells);
  for (let row = 0; row < rows; row++) {
    const down = ((row + 0.5) * Math.PI) / rows;
    for (let c = 0; c < columns[row]!; c++) {
      const longitude = ((c + 0.5) / columns[row]! - 0.5) * 2 * Math.PI;
      const mx = Math.sin(down) * Math.cos(longitude);
      const my = Math.sin(down) * Math.sin(longitude);
      const mz = Math.cos(down);
      let most = -2;
      const cell = first[row]! + c;
      for (let n = starts[cell]!; n < starts[cell + 1]!; n++) {
        const k = items[n]!;
        const dot = mx * x[k]! + my * y[k]! + mz * z[k]!;
        if (dot > most) {
          most = dot;
          nearest[cell] = k;
        }
      }
    }
  }
  return { count, spacing, x, y, z, cellAt, starts, items, nearest };
}

/** The trees: which way each point drains, and in what order they were reached. */
export interface Trees {
  /** By point, the one it drains to; −1 for the sea's own and for a sink. */
  down: Int32Array;
  /** The land's points, each after the one it drains to. */
  order: Uint32Array;
}

/**
 * One pass inland from every shore and sink at once, lowest ground first (the "priority flood" of Barnes et
 * al. 2014, by name; the paper wasn't read). `height` under 0 is sea.
 */
export function growTrees(points: Scatter, height: Float64Array, sinks: Iterable<number>): Trees {
  const { count, spacing, x, y, z, cellAt, starts, items } = points;
  const down = new Int32Array(count).fill(-1);
  const seen = new Uint8Array(count);
  // A heap by height, least on top.
  const heap = new Uint32Array(count + 1);
  const keys = new Float64Array(count + 1);
  let size = 0;
  const push = (k: number, key: number): void => {
    let at = size++;
    while (at > 0) {
      const above = (at - 1) >> 1;
      if (keys[above]! <= key) break;
      keys[at] = keys[above]!;
      heap[at] = heap[above]!;
      at = above;
    }
    keys[at] = key;
    heap[at] = k;
  };
  const pop = (): number => {
    const least = heap[0]!;
    const key = keys[--size]!;
    const k = heap[size]!;
    let at = 0;
    for (;;) {
      let next = 2 * at + 1;
      if (next >= size) break;
      if (next + 1 < size && keys[next + 1]! < keys[next]!) next++;
      if (keys[next]! >= key) break;
      keys[at] = keys[next]!;
      heap[at] = heap[next]!;
      at = next;
    }
    keys[at] = key;
    heap[at] = k;
    return least;
  };
  const near = (NEIGHBOURS * spacing) ** 2;
  let land = 0;
  for (let k = 0; k < count; k++) {
    if (height[k]! < 0) {
      seen[k] = 1;
      push(k, height[k]!);
    } else land++;
  }
  const order = new Uint32Array(land);
  let done = 0;
  for (const k of sinks) {
    if (seen[k] === 1) continue;
    seen[k] = 1;
    push(k, height[k]!);
  }
  while (size > 0) {
    const level = keys[0]!;
    const k = pop();
    if (height[k]! >= 0) order[done++] = k;
    const cell = cellAt(x[k]!, y[k]!, z[k]!);
    const end = starts[cell + 1]!;
    for (let n = starts[cell]!; n < end; n++) {
      const j = items[n]!;
      if (seen[j] === 1) continue;
      const dx = x[j]! - x[k]!;
      const dy = y[j]! - y[k]!;
      const dz = z[j]! - z[k]!;
      if (dx * dx + dy * dy + dz * dz > near) continue;
      seen[j] = 1;
      down[j] = k;
      // Ground lower than its way out is filled to it.
      push(j, Math.max(level, height[j]!));
    }
  }
  return { down, order: order.subarray(0, done) };
}

/** Numbers of a point that a place is given, each the mean of those round it: the first is its height. */
export const FIELDS = 8;

/** Numbers of a point's river line kept for drawing, after its fields. */
const LINE = 16;
const STRIDE = 3 + FIELDS + LINE;
const FIELD = 3;
const DX = FIELD + FIELDS;
const DY = DX + 1;
const DZ = DX + 2;
/** One over the square of its length; 0 for a point with no line. */
const INVERSE = DX + 3;
/** At its upper end and what is added by its lower: how deep a valley, and how much water. */
const DEEP = DX + 4;
const DEEPER = DX + 5;
const FLOW = DX + 6;
const MORE = DX + 7;
/** One over the valley's half-width and over the green river's, rad, at each end. */
const VALLEY = DX + 8;
const VALLEY_DOWN = DX + 9;
const GREEN = DX + 10;
const GREEN_DOWN = DX + 11;
/** The height of its bed, and how far it cuts down to that through whatever stands there, 0 to 1, at each end. */
const BED = DX + 12;
const BED_DOWN = DX + 13;
const THROUGH = DX + 14;
const THROUGH_DOWN = DX + 15;
/** Units of height a valley's side rises, from its floor to its edge: more than any mountain. */
export const SIDES = 7;

/** What is known of the ground at one place; reused. */
export interface RiverPlace {
  /** By field, the smooth mean of the points round it. */
  fields: Float64Array;
  /** How far the nearest valley is cut into it, in units of height. */
  valley: number;
  /** 1 on the line of the least stream to 0 on the ridges between: the branching grain of worn rock. */
  gully: number;
  /** 0 to 1: how much water the river here carries, fading out from its line. */
  flow: number;
  /** The height that rivers which cut through mountains leave of them here: their beds', and their valleys' sides over them. */
  carved: number;
  /** 0 to 1 on such a river's bed. */
  floor: number;
  /** The points' cell it is in. */
  cell: number;
}

export const createRiverPlace = (): RiverPlace => ({
  fields: new Float64Array(FIELDS),
  valley: 0,
  gully: 0,
  flow: 0,
  carved: 0,
  floor: 0,
  cell: 0,
});

/** A point's river: by point, how deep and wide its valley is, and how strong and wide its water. */
export interface RiverLines {
  deep: Float64Array;
  /** Spacings either side. */
  wide: Float64Array;
  flow: Float64Array;
  green: Float64Array;
  /** Its bed's height, and how far it cuts down to it through mountains, 0 to 1. */
  bed: Float64Array;
  through: Float64Array;
}

/** The ground at any place, from the points: their `fields`, by point, and the lines of `down`. */
export function riverField(
  points: Scatter,
  down: Int32Array,
  fields: readonly Float64Array[],
  { deep, wide, flow, green, bed, through }: RiverLines,
): (x: number, y: number, z: number, out: RiverPlace) => void {
  const { count, spacing, x, y, z, cellAt, starts, items } = points;
  // Single numbers, so that twice as many are at hand for the processor: a map asks some two million times.
  const data = new Float32Array(count * STRIDE);
  for (let k = 0; k < count; k++) {
    const o = k * STRIDE;
    data[o] = x[k]!;
    data[o + 1] = y[k]!;
    data[o + 2] = z[k]!;
    for (let f = 0; f < fields.length; f++) data[o + FIELD + f] = fields[f]![k]!;
    const j = down[k]!;
    if (j < 0 || (deep[k]! <= 0 && flow[k]! <= 0)) continue;
    const dx = x[j]! - x[k]!;
    const dy = y[j]! - y[k]!;
    const dz = z[j]! - z[k]!;
    data[o + DX] = dx;
    data[o + DY] = dy;
    data[o + DZ] = dz;
    data[o + INVERSE] = 1 / (dx * dx + dy * dy + dz * dz);
    data[o + DEEP] = deep[k]!;
    data[o + DEEPER] = deep[j]! - deep[k]!;
    data[o + FLOW] = flow[k]!;
    data[o + MORE] = flow[j]! - flow[k]!;
    data[o + VALLEY] = 1 / (spacing * wide[k]!);
    data[o + VALLEY_DOWN] = 1 / (spacing * wide[j]!) - data[o + VALLEY]!;
    data[o + GREEN] = 1 / (spacing * green[k]!);
    data[o + BED] = bed[k]!;
    data[o + BED_DOWN] = bed[j]! - bed[k]!;
    data[o + THROUGH] = through[k]!;
    data[o + THROUGH_DOWN] = through[j]! - through[k]!;
    data[o + GREEN_DOWN] = 1 / (spacing * green[j]!) - data[o + GREEN]!;
  }
  const inverse = 1 / (REACH * spacing) ** 2;
  return (px, py, pz, out) => {
    const cell = cellAt(px, py, pz);
    const end = starts[cell + 1]!;
    let all = 0;
    let a = 0;
    let b = 0;
    let c = 0;
    let d = 0;
    let e = 0;
    let g = 0;
    let h = 0;
    let i = 0;
    let valley = 0;
    let gully = 0;
    let water = 0;
    let carved = 1e3;
    let floor = 0;
    for (let n = starts[cell]!; n < end; n++) {
      const o = items[n]! * STRIDE;
      const dx = px - data[o]!;
      const dy = py - data[o + 1]!;
      const dz = pz - data[o + 2]!;
      const far = 1 - (dx * dx + dy * dy + dz * dz) * inverse;
      if (far <= 0) continue;
      const w = far * far * far;
      all += w;
      a += w * data[o + FIELD]!;
      b += w * data[o + FIELD + 1]!;
      c += w * data[o + FIELD + 2]!;
      d += w * data[o + FIELD + 3]!;
      e += w * data[o + FIELD + 4]!;
      g += w * data[o + FIELD + 5]!;
      h += w * data[o + FIELD + 6]!;
      i += w * data[o + FIELD + 7]!;
      const long = data[o + INVERSE]!;
      if (long === 0) continue;
      let t = (dx * data[o + DX]! + dy * data[o + DY]! + dz * data[o + DZ]!) * long;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = dx - t * data[o + DX]!;
      const ey = dy - t * data[o + DY]!;
      const ez = dz - t * data[o + DZ]!;
      const off = ex * ex + ey * ey + ez * ez;
      const v = data[o + VALLEY]! + t * data[o + VALLEY_DOWN]!;
      const in1 = 1 - off * v * v;
      if (in1 > 0) {
        const near = in1 * in1;
        if (near > gully) gully = near;
        const cut = (data[o + DEEP]! + t * data[o + DEEPER]!) * near;
        if (cut > valley) valley = cut;
        const cuts = data[o + THROUGH]! + t * data[o + THROUGH_DOWN]!;
        if (cuts > 0) {
          // Level across its middle.
          const within = in1 > 0.72 ? 1 : (in1 / 0.72) ** 2 * (3 - (2 * in1) / 0.72);
          // Lost toward the end of its point's reach, by when the next river down has taken over.
          const its = cuts * within * (far > 0.25 ? 1 : far * far * (48 - 128 * far));
          if (its > floor) floor = its;
          const left = data[o + BED]! + t * data[o + BED_DOWN]! + SIDES * (1 - its);
          if (left < carved) carved = left;
        }
      }
      const s = data[o + GREEN]! + t * data[o + GREEN_DOWN]!;
      const in2 = 1 - off * s * s;
      if (in2 > 0) {
        const wet = (data[o + FLOW]! + t * data[o + MORE]!) * in2 * in2;
        if (wet > water) water = wet;
      }
    }
    const one = 1 / all;
    const { fields: f } = out;
    f[0] = a * one;
    f[1] = b * one;
    f[2] = c * one;
    f[3] = d * one;
    f[4] = e * one;
    f[5] = g * one;
    f[6] = h * one;
    f[7] = i * one;
    out.cell = cell;
    out.valley = valley;
    out.gully = gully;
    out.flow = water;
    out.carved = carved;
    out.floor = floor;
  };
}
