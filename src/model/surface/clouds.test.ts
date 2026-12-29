import { describe, expect, it } from 'vitest';
import { cloudMap, cloudSteps, skyOf, startClouds, weatherOver, type CloudMap } from './clouds';
import type { SurfaceInput } from './input';
import { testInputs } from './testInputs';
import { EARTH_WEATHER, GRID, MEAN_WIND, WIND_STEP, weatherOf, windMap } from './weather';
import { beltsOf } from './rain';
import { beltWind, carriage, furtherBelts, swirlsOf } from './winds';

const inputs = testInputs();
const spec = { width: 256, height: 128 };

/** A world with other air, bar by gas; the first is the main one. */
function under(input: SurfaceInput, gases: Record<string, number>): SurfaceInput {
  const pressure = Object.values(gases).reduce((a, b) => a + b, 0);
  const atmosphere = { pressure, gases, main: Object.keys(gases)[0], oxygen: false } as never;
  return { ...input, world: { ...input.world, atmosphere } };
}
const CO2 = 'carbon-dioxide';

/** The mean cover where `where` says, over the sphere's true area. */
function coverOf(map: CloudMap, where: (latitude: number, longitude: number) => boolean): number {
  const { width, height } = spec;
  let sum = 0;
  let area = 0;
  for (let row = 0; row < height; row++) {
    const latitude = Math.PI / 2 - ((row + 0.5) * Math.PI) / height;
    for (let c = 0; c < width; c++) {
      if (!where(latitude, ((c + 0.5) * 2 * Math.PI) / width - Math.PI)) continue;
      const a = Math.cos(latitude);
      sum += (a * map.cover[2 * (row * width + c) + 1]!) / 255;
      area += a;
    }
  }
  return sum / area;
}

describe('what is in a sky (sprint 16d’s step 9a)', () => {
  it('none under thin air, and none of its own over a giant', () => {
    for (const name of ['moon', 'callisto', 'jupiter'] as const) {
      expect(skyOf(inputs[name])).toBeNull();
      expect(cloudMap(inputs[name], spec)).toBeNull();
    }
    expect(skyOf(under(inputs.desert, { [CO2]: 0.006 }))).toBeNull();
  });

  it('broken cloud over seas', () => {
    expect(skyOf(inputs.earth)).toMatchObject({ kind: 'water', opaque: false });
  });

  it('closes with pressure, and hides the ground from about Venus’s', () => {
    let before = 0;
    for (const bar of [3, 10, 30, 60, 92, 300]) {
      const sky = skyOf(under(inputs.desert, { [CO2]: bar }))!;
      expect(sky.kind).toBe('deck');
      expect(sky.closed).toBeGreaterThanOrEqual(before);
      before = sky.closed;
      expect(sky.opaque).toBe(bar >= 92);
    }
    expect(skyOf(under(inputs.earth, { [CO2]: 92 }))!.opaque).toBe(true);
    // An opaque one leaves no gap anywhere.
    const { cover } = cloudMap(under(inputs.desert, { [CO2]: 120 }), spec)!;
    expect(cover.every((v, k) => k % 2 === 0 || v >= 253)).toBe(true);
  });

  it('an orange haze with methane, and none where oxygen or much carbon dioxide stops it', () => {
    const titan = skyOf(under(inputs.titan, { nitrogen: 1.4, methane: 0.07 }))!;
    expect(titan).toMatchObject({ kind: 'haze', opaque: true });
    const [r, g, b] = titan.color;
    expect(r > 1.4 * g && g > 2 * b).toBe(true);
    expect(skyOf(under(inputs.titan, { nitrogen: 1.4, methane: 1e-4 }))!.opaque).toBe(false);
    expect(skyOf(under(inputs.titan, { [CO2]: 1.4, methane: 0.07 }))?.kind).not.toBe('haze');
    // The more methane, the darker and browner.
    const thick = skyOf(under(inputs.titan, { nitrogen: 2.8, methane: 0.15 }))!;
    expect(thick.color[1]).toBeLessThan(titan.color[1]);
  });

  it('shades a dry world’s deck by its volcanoes, its heat and its cold', () => {
    const deck = (change: Partial<SurfaceInput['world']>) =>
      skyOf({
        world: { ...under(inputs.desert, { [CO2]: 90 }).world, temperature: 700, ...change },
      })!;
    const yellow = ({ color }: { color: readonly [number, number, number] }) => color[0] / color[2];
    expect(yellow(deck({ volcanic: true }))).toBeGreaterThan(yellow(deck({ volcanic: false })));
    const frozen = deck({ temperature: 250 });
    expect(frozen.made).toBe('carbon-ice');
    expect(yellow(frozen)).toBeLessThan(1);
    expect(deck({ temperature: 1250 }).color[0]).toBeLessThan(deck({}).color[0]);
  });
});

describe('the cloud map', () => {
  it('is the same each time, and made in steps or at once', () => {
    const map = cloudMap(inputs.earth, spec)!;
    const again = startClouds(inputs.earth, spec)!;
    for (let k = 0; k < cloudSteps(spec); k++) again.step(k);
    expect(again.map).toEqual(map);
    const other = { ...inputs.earth, world: { ...inputs.earth.world, seed: 5 } };
    expect(cloudMap(other, spec)!.cover).not.toEqual(map.cover);
  });

  it('has no seam where its edges meet', () => {
    const { width, height } = spec;
    for (const input of [inputs.earth, inputs.titan, under(inputs.desert, { [CO2]: 40 })]) {
      const { cover } = cloudMap(input, spec)!;
      const step = (a: number, b: number) => {
        let sum = 0;
        for (let row = 0; row < height; row++)
          sum += Math.abs(cover[2 * (row * width + a) + 1]! - cover[2 * (row * width + b) + 1]!);
        return sum / height;
      };
      let inside = 0;
      for (let c = 10; c < 250; c += 10) inside += step(c, c + 1) / 24;
      expect(step(width - 1, 0)).toBeLessThan(1.6 * inside + 1);
    }
  });

  it('is cloudy in the rain belt and the storm tracks, and clearer between', () => {
    // The mean of a few days, as weather moves.
    const days = [1, 2, 3, 4].map((seed) => {
      const input = { ...inputs.earth, world: { ...inputs.earth.world, seed } };
      const map = cloudMap(input, spec)!;
      const deg = Math.PI / 180;
      const band = (from: number, to: number) =>
        coverOf(map, (l) => Math.abs(l) >= from * deg && Math.abs(l) < to * deg);
      return [band(0, 8), band(20, 32), band(45, 62), band(0, 91)];
    });
    const [rain, dry, track, all] = [0, 1, 2, 3].map(
      (k) => days.reduce((sum, d) => sum + d[k]!, 0) / days.length,
    );
    expect(rain).toBeGreaterThan(1.2 * dry!);
    expect(track).toBeGreaterThan(1.3 * dry!);
    // Broken: the Earth's is about two thirds, faint cloud and all.
    expect(all).toBeGreaterThan(0.2);
    expect(all).toBeLessThan(0.7);
  });

  it('banks up under a sun that stands still', () => {
    const { ocean } = inputs;
    expect(ocean.frame.dayside).toBe(true);
    const facing = ocean.frame.facing!;
    const noon = (l: number, o: number) => Math.cos(l) * Math.cos(o - facing);
    const map = cloudMap(ocean, spec)!;
    const under = coverOf(map, (l, o) => noon(l, o) > 0.8);
    expect(under).toBeGreaterThan(1.8 * coverOf(map, (l, o) => noon(l, o) < 0));
  });

  it('is lit from below by molten ground alone', () => {
    const { glow } =
      cloudMap(inputs.molten, spec) ?? cloudMap(under(inputs.molten, { [CO2]: 200 }), spec)!;
    // A dull red.
    let [r, g, b] = [0, 0, 0];
    for (let k = 0; k < glow!.length; k += 4) {
      r += glow![k]!;
      g += glow![k + 1]!;
      b += glow![k + 2]!;
    }
    expect(r).toBeGreaterThan(2 * g);
    expect(g).toBeGreaterThan(b);
    expect(cloudMap(inputs.earth, spec)!.glow).toBeNull();
  });
});

describe('the weather', () => {
  it('winds lows the way the world turns: with north up, against the clock in the north', () => {
    const { storms } = weatherOver(inputs.earth);
    expect(storms.length).toBeGreaterThan(4);
    for (const s of storms) expect(Math.sign(s.turned)).toBe(Math.sign(s.z));
    const back = weatherOver({ ...inputs.earth, backwards: true });
    for (const s of back.storms) expect(Math.sign(s.turned)).toBe(-Math.sign(s.z));
  });

  it('has the air round a low go that way too', () => {
    const { storms, near } = weatherOver(inputs.earth);
    const low = storms.reduce((a, b) => (Math.abs(b.turned) > Math.abs(a.turned) ? b : a));
    // Just east of its middle, the air of some hours ago was to the south if it turns against the clock.
    const c = Math.hypot(low.x, low.y);
    const east = [-low.y / c, low.x / c];
    const r = 0.4 * low.reach;
    const [x, y, z] = [low.x + r * east[0]!, low.y + r * east[1]!, low.z];
    const long = Math.hypot(x, y, z);
    const column = Math.floor((Math.atan2(y, x) / (2 * Math.PI) + 0.5) * GRID.width);
    const row = Math.floor((0.5 - Math.asin(z / long) / Math.PI) * GRID.height);
    const from = near[3 * (row * GRID.width + column) + 2]!;
    expect(Math.sign(z / long - from)).toBe(Math.sign(low.turned));
  });

  it('has no storms wind up on a locked world, nor cyclones on a slow one', () => {
    expect(weatherOver(inputs.ocean).storms).toEqual([]);
    const slow = weatherOf({ ...EARTH_WEATHER, dayHours: 400 }, null);
    expect(slow.storms.filter((s) => s.tropical)).toEqual([]);
  });

  it('has more and narrower belts the faster a world spins', () => {
    const at = (dayHours: number) => swirlsOf({ radius: 6371, dayHours });
    expect(at(24)).toBeCloseTo(5, 0);
    expect(at(8)).toBeGreaterThan(at(24));
    expect(at(24)).toBeGreaterThan(at(200));
    const turns = (to: number) => {
      let n = 0;
      for (let a = 0.05; a < to; a += 0.05)
        if (beltWind(a).along * beltWind(a - 0.05).along < 0) n++;
      return n;
    };
    expect(turns(3.2)).toBe(2);
    expect(turns(6)).toBeGreaterThan(3);
  });

  it('gives the rain and the clouds the same belts, and a fast world more than one dry one', () => {
    // Dry and wet in turn past the first, as air sinks and rises.
    expect(furtherBelts(2.05)).toBeGreaterThan(0.4);
    expect(furtherBelts(3)).toBeCloseTo(-1, 5);
    expect(Math.abs(furtherBelts(1))).toBe(0);
    const dryBelts = (dayHours: number) => {
      const input = { ...inputs.earth, dayHours };
      const dry = beltsOf(input);
      let n = 0;
      let was = -1;
      for (let latitude = 0; latitude < 1.55; latitude += 0.01) {
        const now = dry(Math.sin(latitude));
        if (now > 0.1 && was <= 0.1) n++;
        was = now;
      }
      return n;
    };
    expect(dryBelts(23.93)).toBe(1);
    expect(dryBelts(8)).toBeGreaterThan(1);
  });

  it('carries less far in dense air', () => {
    const far = (pressure: number) => {
      const { world } = inputs.earth;
      return carriage({ ...world, atmosphere: { ...world.atmosphere, pressure } });
    };
    expect(far(1)).toBeCloseTo(1, 1);
    expect(far(27) / far(1)).toBeCloseTo(1 / 3, 1);
  });

  it('is what the sea’s roughness goes by: one wind for both, whose mean is the Earth’s', () => {
    const weather = weatherOver(inputs.earth);
    const wind = windMap(weather);
    expect(wind).toHaveLength(GRID.width * GRID.height);
    let sum = 0;
    let area = 0;
    for (let row = 0; row < GRID.height; row++) {
      const a = Math.cos(Math.PI * ((row + 0.5) / GRID.height - 0.5));
      for (let c = 0; c < GRID.width; c++) sum += a * wind[row * GRID.width + c]!;
      area += a * GRID.width;
    }
    expect((sum / area) * WIND_STEP).toBeGreaterThan(0.85 * MEAN_WIND);
    expect((sum / area) * WIND_STEP).toBeLessThan(1.15 * MEAN_WIND);
    // It blows harder round a low than on the whole.
    const low = weather.storms.find((s) => !s.tropical)!;
    const lat = Math.asin(low.z) - 0.6 * low.reach;
    const column = Math.floor((Math.atan2(low.y, low.x) / (2 * Math.PI) + 0.5) * GRID.width);
    let round = 0;
    for (let k = -8; k <= 8; k++) {
      const c = (column + k + GRID.width) % GRID.width;
      round += wind[Math.floor((0.5 - lat / Math.PI) * GRID.height) * GRID.width + c]! / 17;
    }
    expect(round * WIND_STEP).toBeGreaterThan(MEAN_WIND);
  });
});
