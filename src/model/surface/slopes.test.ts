import { describe, expect, it } from 'vitest';
import { surfaceFeatures } from './features';
import { makeupOf } from './makeup';
import { paint } from './paint';
import type { SurfaceInput } from './input';
import { createLayers, surfaceLayers, type SurfaceLayers } from './layers';
import { hasSlopes, LEVEL_BYTE, RELIEF_LIGHTING, slopeMap, writeSlopes } from './slopes';
import { columnLongitude, directionOf, rowLatitude } from './sphere';
import { testInputs } from './testInputs';
import { UNIT } from './units';

const WIDTH = 256;
const HEIGHT = WIDTH / 2;
const RADIUS = 1737;
const { moon, callisto, earth, ocean, jupiter } = testInputs();
const made = new Map<SurfaceInput, SurfaceLayers>();
/** Each world's map once, whichever tests ask for it. */
function layersOf(input: SurfaceInput): SurfaceLayers {
  let layers = made.get(input);
  if (!layers) {
    const spec = { width: WIDTH, height: HEIGHT };
    made.set(input, (layers = surfaceLayers(input, surfaceFeatures(input), spec, 0, HEIGHT)));
  }
  return layers;
}

/** Bare rock whose height, km, is `height` of a direction. */
function ground(height: (d: { x: number; y: number; z: number }) => number): SurfaceLayers {
  const layers = createLayers(WIDTH, HEIGHT);
  layers.unit.fill(UNIT.regolith);
  layers.other.fill(UNIT.regolith);
  for (let at = 0; at < layers.unit.length; at++) {
    const latitude = rowLatitude(Math.floor(at / WIDTH), HEIGHT);
    layers.elevation[at] = height(directionOf(latitude, columnLongitude(at % WIDTH, WIDTH)));
  }
  return layers;
}

/** The slopes a map says, true ones: how much the ground rises to the east and to the north, km a km. */
function slopeAt(map: Uint8Array, at: number): [east: number, north: number] {
  const [e, n] = [0, 1].map((k) => (map[2 * at + k]! / 255) * 2 - 1);
  const up = Math.sqrt(1 - e! * e! - n! * n!);
  return [-e! / up / RELIEF_LIGHTING, -n! / up / RELIEF_LIGHTING];
}
const pixel = (latitude: number, longitude: number): number =>
  Math.floor((0.5 - latitude / Math.PI) * HEIGHT) * WIDTH +
  Math.floor((longitude / (2 * Math.PI) + 0.5) * WIDTH);
/** As near as bytes can say. */
const NEAR = 0.006;

describe('the slopes of the ground, as a normal map (S16d-22)', () => {
  it('flat ground points straight up, at the poles too', () => {
    expect(
      slopeMap(
        ground(() => 3),
        moon,
      )!.every((b) => b === LEVEL_BYTE),
    ).toBe(true);
  });

  it('ground tilted one way slopes as it should everywhere, across 180° and over the poles', () => {
    // Height falls off along one direction, so the slope is that direction's part along the ground.
    const lean = { x: 0.3, y: -0.5, z: 0.4 };
    const km = 200;
    const layers = ground((d) => km * (d.x * lean.x + d.y * lean.y + d.z * lean.z));
    const map = slopeMap(layers, moon)!;
    let worst = 0;
    for (let at = 0; at < layers.unit.length; at++) {
      const latitude = rowLatitude(Math.floor(at / WIDTH), HEIGHT);
      const longitude = columnLongitude(at % WIDTH, WIDTH);
      const [s, c] = [Math.sin(longitude), Math.cos(longitude)];
      const [sl, cl] = [Math.sin(latitude), Math.cos(latitude)];
      const east = (km / RADIUS) * (-s * lean.x + c * lean.y);
      const north = (km / RADIUS) * (-sl * c * lean.x - sl * s * lean.y + cl * lean.z);
      const [e, n] = slopeAt(map, at);
      worst = Math.max(worst, Math.abs(e - east), Math.abs(n - north));
    }
    expect(worst).toBeLessThan(NEAR);
  });

  it('a pit’s east wall faces west, and its north wall south, at twice their slope', () => {
    // Ground that falls 40 km over 0.1 rad to the pit's middle.
    const pit = (latitude: number, longitude: number) => {
      const m = directionOf(latitude, longitude);
      return ground((d) =>
        Math.min(0, 400 * (Math.acos(Math.min(1, d.x * m.x + d.y * m.y + d.z * m.z)) - 0.1)),
      );
    };
    for (const longitude of [0.4, Math.PI - 0.01]) {
      const map = slopeMap(pit(0.3, longitude), moon)!;
      const east = longitude + 0.06 / Math.cos(0.3);
      const there = pixel(0.3, east > Math.PI ? east - 2 * Math.PI : east);
      // Red under its middle leans west.
      expect(map[2 * there]!).toBeLessThan(LEVEL_BYTE - 20);
      expect(slopeAt(map, there)[0]).toBeCloseTo(400 / RADIUS, 1);
      expect(map[2 * pixel(0.36, longitude) + 1]!).toBeLessThan(LEVEL_BYTE - 20);
      expect(map[2 * pixel(0.24, longitude) + 1]!).toBeGreaterThan(LEVEL_BYTE + 20);
    }
  });

  it('is as rough across 180° and near the poles as elsewhere', () => {
    for (const world of [moon, callisto]) {
      // Four worlds together: one pole may happen to hold a crater's wall.
      const maps = [31, 32, 33, 34].map((seed) => {
        const input = { ...world, world: { ...world.world, seed } };
        return slopeMap(layersOf(input), input)!;
      });
      /** The mean change from each of these pixels to the next, east or south. */
      const change = (rows: [number, number], columns: [number, number], step: number) => {
        let sum = 0;
        let n = 0;
        for (const map of maps) {
          for (let row = rows[0]; row < rows[1]; row++) {
            for (let column = columns[0]; column < columns[1]; column++, n++) {
              const at = row * WIDTH + column;
              const next = step === 1 ? row * WIDTH + ((column + 1) % WIDTH) : at + step;
              sum += Math.abs(map[2 * at]! - map[2 * next]!);
            }
          }
        }
        return sum / n;
      };
      const middle: [number, number] = [HEIGHT / 4, (3 * HEIGHT) / 4];
      const usual = change(middle, [0, WIDTH - 1], 1);
      expect(change(middle, [WIDTH - 1, WIDTH], 1)).toBeLessThan(1.5 * usual);
      // By a pole neighbours are nearer on the ground, so they differ less, not more.
      const down = change(middle, [0, WIDTH], WIDTH);
      for (const row of [0, HEIGHT - 9]) {
        expect(change([row, row + 8], [0, WIDTH], 1)).toBeLessThan(usual);
        expect(change([row, row + 8], [0, WIDTH], WIDTH)).toBeLessThan(1.6 * down);
      }
      const map = maps[0]!;
      // The two rows at a pole look across it at each other: opposite ways, as directions turn half round there.
      const across = Array.from({ length: WIDTH }, (_, c) => {
        const beyond = (c + WIDTH / 2) % WIDTH;
        return Math.abs(map[2 * c]! + map[2 * beyond]! - 2 * LEVEL_BYTE);
      });
      expect(Math.max(...across)).toBeLessThanOrEqual(1);
    }
  });

  it('the sea is flat, up to the shore', () => {
    const layers = layersOf(earth);
    const map = slopeMap(layers, earth)!;
    let sloping = 0;
    for (let at = 0; at < layers.unit.length; at++) {
      const seaOnly = (u: number) => u === UNIT.water || u === UNIT['sea-ice'];
      const flat = map[2 * at] === LEVEL_BYTE && map[2 * at + 1] === LEVEL_BYTE;
      if (seaOnly(layers.unit[at]!) && (layers.share[at] === 0 || seaOnly(layers.other[at]!)))
        expect(flat).toBe(true);
      else if (!flat) sloping++;
    }
    expect(sloping).toBeGreaterThan(1000);
  });

  it('a giant has none, nor a world of sea alone', () => {
    expect([moon, callisto, earth].map(hasSlopes)).toEqual([true, true, true]);
    expect([jupiter, ocean].map(hasSlopes)).toEqual([false, false]);
    expect(slopeMap(createLayers(4, 2), jupiter)).toBeNull();
  });

  it('a map worn with it is painted without the finest relief, and is as bright', () => {
    // The least that holds the finest of the painted relief (`RELIEF_SHADES`).
    const spec = { width: 640, height: 320 };
    const layers = surfaceLayers(moon, surfaceFeatures(moon), spec, 0, 320);
    const plain = paint(layers, makeupOf(moon), 'visible');
    const lit = paint(layers, makeupOf(moon), 'visible', { lit: true });
    const mean = (map: Uint8ClampedArray) => map.reduce((sum, v) => sum + v, 0) / map.length;
    const rough = (map: Uint8ClampedArray) =>
      map.reduce((sum, v, k) => sum + Math.abs(v - (map[k + 4] ?? v)), 0) / map.length;
    expect(Math.abs(mean(lit) - mean(plain))).toBeLessThan(2);
    expect(rough(lit)).toBeLessThan(0.9 * rough(plain));
  });

  it('is the same made in parts', () => {
    const layers = layersOf(moon);
    const parts = new Uint8Array(2 * WIDTH * HEIGHT);
    for (const [from, to] of [
      [40, HEIGHT],
      [0, 40],
    ] as const)
      writeSlopes(layers, moon, parts, from, to);
    expect(parts).toEqual(slopeMap(layers, moon));
  });
});
