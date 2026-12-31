import { describe, expect, it } from 'vitest';
import { createRng } from '../../../foundation/math/rng';
import type { Vec3 } from '../../../foundation/math/vec3';
import type { WorldFacts } from '../../system/body';
import { surfaceFeatures } from '../features';
import type { SurfaceInput } from '../input';
import { surfaceLayers } from '../layers';
import { directionOf } from '../sphere';
import { testInputs } from '../testInputs';
import { UNIT } from '../units';
import { beltsOf, createBeltPlace, eased, LINE_STEP, type BeltKind, type BeltLine } from './belts';
import { crustField, crustOf } from './crust';
import { scatter } from './rivers';
import { createWetPlace, RISING, sheetOf, wetGround } from './wetGround';

const PIXEL = (2 * Math.PI) / 2048;
const POINTS = scatter(createRng(5), 9000);

/** A belt along a path of longitude and latitude, by a share from 0 to 1 of its length. */
function belt(
  kind: BeltKind,
  path: (t: number) => readonly [number, number],
  high = kind === 'old' ? 1.2 : 4,
): BeltLine {
  const points: Vec3[] = [];
  for (let k = 0; k <= 60; k++) {
    const [longitude, latitude] = path(k / 60);
    points.push(directionOf(latitude, longitude));
  }
  const line = eased(
    points,
    points.map(() => 1),
    0.13,
  );
  const n = line.points.length - 1;
  const strong = line.strong.map((_, k) => Math.min(1, (6 * Math.min(k, n - k)) / n));
  return { kind, points: line.points, strong, high, wide: 1 };
}

/** The height the belts give a place, with their ranges, in units of relief. */
function heightsOf(lines: readonly BeltLine[], seed = 1) {
  const belts = beltsOf(createRng(seed), lines)!;
  const at = belts.detailed(belts.cellsOf(POINTS), PIXEL);
  const place = createBeltPlace();
  return (longitude: number, latitude: number) => {
    const { x, y, z } = directionOf(latitude, longitude);
    at(POINTS.cellAt(x, y, z), x, y, z, place);
    return { ...place, height: place.base + place.relief * place.ridge };
  };
}

const along: (t: number) => [number, number] = (t) => [1.6 * t - 0.8, 0];

describe('a belt of mountains', () => {
  it('has ranges that run along it, worn or new', () => {
    for (const kind of ['old', 'collision'] as const) {
      let [with_, across] = [0, 0];
      for (const seed of [1, 2, 3]) {
        const at = heightsOf([belt(kind, along)], seed);
        for (let k = 0; k < 600; k++) {
          const longitude = -0.4 + (0.8 * k) / 600;
          const latitude = 0.02 * Math.sin(17 * k);
          const here = at(longitude, latitude).ridge;
          with_ += Math.abs(at(longitude + 0.008, latitude).ridge - here);
          across += Math.abs(at(longitude, latitude + 0.008).ridge - here);
        }
      }
      expect(across, kind).toBeGreaterThan(1.25 * with_);
    }
  });

  it('is steep before its crest and long behind, and a plateau lies only behind thick plates', () => {
    // It runs east, so its front is to the south.
    const mean = (kind: BeltKind, latitude: number) => {
      const at = heightsOf([belt(kind, along)]);
      let sum = 0;
      for (let k = 0; k < 200; k++) sum += at(-0.35 + (0.7 * k) / 200, latitude).base / 200;
      return sum;
    };
    for (const kind of ['collision', 'coast'] as const)
      expect(mean(kind, 0.045)).toBeGreaterThan(2 * mean(kind, -0.045));
    expect(mean('collision', 0.05)).toBeGreaterThan(1.6 * mean('coast', 0.05));
  });

  it('is no lower where another crosses it', () => {
    const one = belt('collision', along);
    const other = belt('coast', (t) => [0.05 * t, 1.4 * t - 0.7]);
    // Alone, each keeps what is its own by its place in the list.
    const none = (line: BeltLine) => ({ ...line, strong: line.strong.map(() => 0) });
    const both = heightsOf([one, other]);
    const first = heightsOf([one, none(other)]);
    const second = heightsOf([none(one), other]);
    let [sum, most] = [0, 0];
    for (let k = 0; k < 900; k++) {
      const [x, y] = [0.03 + 0.09 * ((k % 30) / 29 - 0.5), 0.09 * (Math.floor(k / 30) / 29 - 0.5)];
      const higher = Math.max(first(x, y).base, second(x, y).base);
      expect(both(x, y).base).toBeGreaterThanOrEqual(higher - 1e-9);
      sum += both(x, y).height;
      most += Math.max(first(x, y).height, second(x, y).height);
    }
    expect(sum).toBeGreaterThan(most);
  });

  it('has no crack where downhill turns about, nor a crease inside a tight bend', () => {
    // A bend far tighter than a belt is wide, and two belts that cross.
    const hook = belt('collision', (t) => [
      0.35 * Math.cos(5 * t - 1),
      0.25 * Math.sin(5 * t - 1) + (t > 0.5 ? 0.3 * (t - 0.5) : 0),
    ]);
    const at = heightsOf([hook, belt('coast', (t) => [1.4 * t - 0.7, 0.1])]);
    let worst = 0;
    for (const latitude of [-0.31, -0.2, -0.07, 0.03, 0.12, 0.2, 0.29]) {
      const height = (longitude: number) => at(longitude, latitude).height;
      let before = height(-0.6);
      for (let k = 1; k <= 700; k++) {
        let [from, to] = [-0.6 + (1.2 * (k - 1)) / 700, -0.6 + (1.2 * k) / 700];
        const after = height(to);
        let [low, high] = [before, after];
        before = after;
        for (let n = 0; n < 14 && Math.abs(high - low) > 0.05; n++) {
          const middle = (from + to) / 2;
          const h = height(middle);
          if (Math.abs(h - low) > Math.abs(high - h)) [to, high] = [middle, h];
          else [from, low] = [middle, h];
        }
        worst = Math.max(worst, Math.abs(high - low));
      }
    }
    expect(worst).toBeLessThan(0.06);
  });

  it('eases a line until it bends no tighter than it may, and keeps its ends', () => {
    const { points, strong } = belt('old', (t) => [0.05 * Math.sin(12 * t), 0.6 * t]);
    expect(points[0]!.z).toBeCloseTo(0, 6);
    expect(points[points.length - 1]!.z).toBeCloseTo(Math.sin(0.6), 6);
    expect(strong).toHaveLength(points.length);
    for (let k = 1; k < points.length - 1; k++) {
      const [a, b, c] = [points[k - 1]!, points[k]!, points[k + 1]!];
      const step = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      expect(Math.abs(step / LINE_STEP - 1)).toBeLessThan(0.1);
      const bend = Math.hypot(a.x + c.x - 2 * b.x, a.y + c.y - 2 * b.y, a.z + c.z - 2 * b.z);
      expect(step ** 2 / bend).toBeGreaterThan(0.12);
    }
  });

  it('is the same in any order, and has no seam at 180° nor at a pole', () => {
    const lines = [
      belt('coast', (t) => [Math.PI - 0.5 + t, 0.3]),
      belt('old', (t) => [t < 0.5 ? 1 : 1 - Math.PI, Math.PI / 2 - Math.abs(t - 0.5)]),
    ];
    const at = heightsOf(lines);
    const seen = [0.24, 0.28, 0.32].map((latitude) => at(Math.PI - 1e-9, latitude).height);
    expect(Math.max(...seen)).toBeGreaterThan(1);
    [0.24, 0.28, 0.32].forEach((latitude, k) => {
      expect(at(-Math.PI + 1e-9, latitude).height).toBeCloseTo(seen[k]!, 5);
      expect(at(Math.PI - 1e-9, latitude).height).toBe(seen[k]);
    });
    const poles = [0, 1, 2, 3, 4, 5].map((longitude) => at(longitude, Math.PI / 2 - 1e-9).height);
    expect(poles[0]).not.toBe(0);
    for (const h of poles) expect(h).toBeCloseTo(poles[0]!, 5);
  });
});

/** An Earth whose plates move, so with belts. */
const withPlates = (change: Partial<WorldFacts> = {}): SurfaceInput => {
  const { warmEarth } = testInputs();
  return { ...warmEarth, world: { ...warmEarth.world, volcanic: true, traits: [], ...change } };
};

describe('mountains on a world', () => {
  it('its rivers go downhill, through mountains too', () => {
    let [steps, up, falls] = [0, 0, 0];
    for (const seed of [1, 2, 3]) {
      const input = withPlates({ seed });
      expect(crustOf(input)).toBe('moving');
      const { points, heights, trees } = sheetOf(input, [], 1024);
      const { down, order } = trees;
      const area = new Float64Array(points.count).fill(1);
      for (let n = order.length - 1; n >= 0; n--)
        if (down[order[n]!]! >= 0) area[down[order[n]!]!]! += area[order[n]!]!;
      const ground = wetGround(input, [], 2048);
      const place = createWetPlace();
      const drawn = (k: number): number => {
        ground.at(0, points.x[k]!, points.y[k]!, points.z[k]!, place);
        return place.height;
      };
      for (const k of order) {
        const j = down[k]!;
        if (j < 0) continue;
        expect(heights[j]!).toBeLessThanOrEqual(heights[k]!);
        // As drawn, with ranges finer than the rivers' points: the larger ones cut through them.
        if (area[k]! < 12) continue;
        const to = drawn(j);
        const from = drawn(k);
        if (place.belt.strength < 0.4) continue;
        steps++;
        falls += from - to;
        if (to > from + 0.15) up++;
      }
    }
    expect(steps).toBeGreaterThan(150);
    // Some 1 in 300: where a river's line has faded out toward the belt's edge.
    expect(up / steps).toBeLessThan(0.02);
    expect(falls / steps).toBeGreaterThan(0.1);
  });

  it('stand in zones of several kinds by what its plates do, and only worn ones where they have stopped', () => {
    const cratering = { level: 'light' as const, density: 0, basins: 0, flooded: 0, dated: [] };
    const kindsOf = (lavaCover: number) => {
      const found = new Set<BeltKind>();
      for (const seed of [1, 2, 3, 4]) {
        const input = withPlates({ seed, cratering: { ...cratering, lavaCover } });
        for (const { kind } of crustField(input, [], 5).lines) found.add(kind);
      }
      return [...found].sort();
    };
    expect(kindsOf(0)).toEqual(['block', 'coast', 'collision', 'inner', 'old', 'scarp', 'table']);
    expect(kindsOf(0.3)).toEqual(['old', 'table']);
  });

  it('are not one white sheet where they are cold: steep slopes in the sun are barer than shaded ones', () => {
    const input = withPlates({ seed: 4, temperature: 272 });
    const ground = wetGround(input, [], 1024);
    const place = createWetPlace();
    const features = surfaceFeatures(input);
    const layers = surfaceLayers(input, features, { width: 1024, height: 512 }, 0, 512);
    const seen = { sunny: [0, 0], shaded: [0, 0], level: [0, 0] };
    for (let k = 0; k < layers.unit.length; k += 3) {
      const latitude = Math.PI / 2 - ((Math.floor(k / 1024) + 0.5) * Math.PI) / 512;
      const { x, y, z } = directionOf(latitude, (((k % 1024) + 0.5) / 1024 - 0.5) * 2 * Math.PI);
      ground.at(0, x, y, z, place);
      const { belt } = place;
      if (belt.strength < 0.8 || layers.unit[k] === UNIT.water) continue;
      const snow =
        (layers.unit[k] === UNIT.snow ? 1 - layers.share[k]! / 255 : 0) +
        (layers.other[k] === UNIT.snow ? layers.share[k]! / 255 : 0);
      const up = Math.hypot(belt.upX, belt.upY, belt.upZ);
      // Away from the pole is towards the sun.
      const toSun = (belt.upZ * Math.sign(z)) / up;
      const group =
        up < 0.3
          ? seen.level
          : up > 0.9 && Math.abs(toSun) > 0.5
            ? toSun > 0
              ? seen.sunny
              : seen.shaded
            : null;
      if (!group) continue;
      group[0]! += snow;
      group[1]!++;
    }
    const [sunny, shaded, level] = [seen.sunny, seen.shaded, seen.level].map(
      ([snow, all]) => snow! / all!,
    );
    expect(level).toBeGreaterThan(0.3);
    expect(sunny).toBeLessThan(0.75 * shaded!);
    // Not every slope as drawn is a cliff: were it, snow would lie in lines along crests and valleys, in even rows.
    expect(shaded).toBeGreaterThan(0.8 * level!);
  });

  it('snow lies on them by how cold it is up there, and none on hot worlds', () => {
    const shares = [278, 288, 340].map((temperature) => {
      const input = withPlates({ seed: 4, temperature });
      const { unit, other, share, elevation } = surfaceLayers(
        input,
        surfaceFeatures(input),
        { width: 512, height: 256 },
        0,
        256,
      );
      let [snow, high, land, all] = [0, 0, 0, 0];
      unit.forEach((u, k) => {
        if (u === UNIT.water) return;
        const own =
          u === UNIT.snow ? 1 - share[k]! / 255 : other[k] === UNIT.snow ? share[k]! / 255 : 0;
        snow += own;
        high += own * elevation[k]!;
        land++;
        all += elevation[k]!;
      });
      if (snow > 0) expect(high / snow).toBeGreaterThan(all / land + 1);
      return snow / land;
    });
    expect(shares[1]).toBeGreaterThan(0.001);
    expect(shares[0]).toBeGreaterThan(2 * shares[1]!);
    expect(shares[2]).toBe(0);
  });

  it('stand as high as their belts say, on the heights the light is drawn by', () => {
    const input = withPlates({ seed: 4 });
    const ground = wetGround(input, [], 2048);
    const place = createWetPlace();
    let [most, belts] = [0, 0];
    for (let k = 0; k < POINTS.count; k++) {
      const [x, y, z] = [POINTS.x[k]!, POINTS.y[k]!, POINTS.z[k]!];
      ground.at(0, x, y, z, place);
      most = Math.max(most, ground.scale * (place.height - ground.seaLevel));
      if (place.belt.strength > 0.6 && place.river.fields[RISING]! > 0.6) belts++;
    }
    expect(belts).toBeGreaterThan(80);
    // km: as the Earth's, seen as broadly as this.
    expect(most).toBeGreaterThan(4);
    expect(most).toBeLessThan(10);
  });
});
