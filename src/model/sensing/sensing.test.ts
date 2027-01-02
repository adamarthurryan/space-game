import { describe, expect, it } from 'vitest';
import {
  FILTERS,
  SENSORS,
  TELESCOPES,
  type Filter,
  type Sensor,
  type Telescope,
} from '../../foundation/content/telescopes';
import { AU_KM } from '../../foundation/math/units';
import type { StarInfo } from '../system/body';
import {
  BRIGHTEST,
  conditionOf,
  dimBlur,
  EYE_GLARE,
  EYE_PIXEL,
  FROM_THE_CABIN,
  gazeOf,
  glareAt,
  GREY,
  SCREEN,
  sees,
  adapt,
  adaptWhite,
  allSunlight,
  APPARENT_FIELD,
  AUTO_FILL,
  autoExposure,
  LONGEST_SUBFRAME,
  OVER_NOISE,
  autoStretch,
  autoStretchOf,
  balanceOf,
  BAND_RANGES,
  blurPixels,
  cameraOf,
  brightnessOf,
  colourLeft,
  DARKEST,
  defaultField,
  electrons,
  electronsPerJoule,
  eyepieceBrightness,
  fieldLimits,
  glide,
  heldWithin,
  FINEST_PX,
  grain,
  HALO_LEVELS,
  haloLevels,
  haloOf,
  hides,
  hidesAll,
  histogramOf,
  inPixels,
  jinc,
  levelWidth,
  goesBy,
  LONGEST,
  NOTHING,
  standsOut,
  type AutoExposure,
  type InView,
  luminanceOf,
  magnificationOf,
  nightLuminanceOf,
  noiseOf,
  pixelAngleOf,
  pointFlux,
  pointReach,
  pointShare,
  PUPIL,
  radiance,
  response,
  SENSOR_GRID,
  shareOf,
  sharpness,
  seenLuminance,
  sharpnessLeft,
  shown,
  momentsOf,
  MOST_DARK_FILTERS,
  MOST_FRAMES,
  mosaicOf,
  ownWarmth,
  pixelsIn,
  roomIn,
  unwanted,
  kelvinAt,
  smearPixels,
  scatterOf,
  sunlight,
  thermalRadiance,
  wingAt,
  wingBeyond,
  zoomBy,
  type Bands,
  type EyeState,
  type View,
  type Wing,
} from '.';

const SUN: StarInfo = { type: 'G', luminosity: 1, temperature: 5772 };
const RED_DWARF: StarInfo = { type: 'M', luminosity: 0.01, temperature: 3300 };
const { ccd, thermal, eye } = SENSORS;
const { green } = FILTERS;
const telescope = (id: string) => TELESCOPES.find((t) => t.id === id)!;
const hubble = telescope('hubble-class');
const ARCSEC = Math.PI / 648_000;
const UM = 1e-6;
/** Linear reflectance: old lunar ground, redder than sunlight by a fifth (`eyeWhite`). */
const LUNAR: Bands = [0.144, 0.12, 0.098];
const times = (a: Bands, b: Bands): Bands => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const spread = (b: Bands) => Math.max(...b) / Math.min(...b);

describe('light', () => {
  it('the Sun at 1 AU gives 1,361 W/m² in all, and its bands their share by its temperature', () => {
    expect(allSunlight(SUN, AU_KM)).toBeCloseTo(1361, 6);
    // All of it, from the far ultraviolet to where the sum of few terms still holds.
    const all = shareOf(5772, [0.05 * UM, 1 * UM]) + shareOf(5772, [1 * UM, 8 * UM]);
    expect(all).toBeGreaterThan(0.995);
    expect(all).toBeLessThan(1);
    // Against Planck's law summed step by step.
    for (const [band, range] of BAND_RANGES.entries()) {
      let sum = 0;
      for (let k = 0; k < 1000; k++) {
        const l = range[0] + ((k + 0.5) / 1000) * (range[1] - range[0]);
        sum += ((2 * 6.62607015e-34 * 299792458 ** 2) / l ** 5) * (1 / Math.expm1(0.0143877688 / (l * 5772))); // prettier-ignore
      }
      const light = sum * ((range[1] - range[0]) / 1000) * Math.PI * (6.957e5 / AU_KM) ** 2;
      expect(sunlight(SUN, AU_KM)[band]! / light).toBeCloseTo(1, 3);
    }
  });

  it("the Sun's light is as bright to an eye as it is: 128,000 lux", () => {
    expect(luminanceOf(sunlight(SUN, AU_KM)) / 1.28e5).toBeGreaterThan(0.9);
    expect(luminanceOf(sunlight(SUN, AU_KM)) / 1.28e5).toBeLessThan(1.1);
  });

  it('falls with the square of the distance, and a red dwarf has more red and less blue', () => {
    const [near, far] = [sunlight(SUN, AU_KM), sunlight(SUN, 3 * AU_KM)];
    for (const b of [0, 1, 2] as const) expect(near[b] / far[b]).toBeCloseTo(9, 9);
    const dwarf = sunlight(RED_DWARF, AU_KM);
    expect(dwarf[0] / dwarf[2]).toBeGreaterThan((2 * near[0]) / near[2]);
  });

  it('a matt surface sends back a π-th of its light, and none at night', () => {
    expect(radiance([0.5, 0.5, 0.5], [2, 4, 6], 1)[1]).toBeCloseTo(2 / Math.PI, 12);
    expect(radiance(LUNAR, [1, 1, 1], -0.3)).toEqual([0, 0, 0]);
  });

  it('heat follows Planck, to 1 part in 1,000 from 40 to 4,000 K', () => {
    for (const kelvin of [40, 100, 300, 1000, 2000, 4000]) {
      let sum = 0;
      for (let k = 0; k < 4000; k++) {
        const l = (8 + (4 * (k + 0.5)) / 4000) * UM;
        sum += ((2 * 6.62607015e-34 * 299792458 ** 2) / l ** 5) * (1 / Math.expm1(0.0143877688 / (l * kelvin))); // prettier-ignore
      }
      expect(thermalRadiance(kelvin, [8 * UM, 12 * UM]) / ((sum * 4 * UM) / 4000)).toBeCloseTo(
        1,
        3,
      );
    }
    expect(thermalRadiance(0, [8 * UM, 12 * UM])).toBe(0);
  });

  it('a body as a point sends what its disc would, full and at any phase', () => {
    const [light, distance]: [Bands, number] = [[100, 100, 100], 1e6];
    const body = { radius: 1000, reflectance: [0.3, 0.3, 0.3] as Bands };
    for (const phase of [0, 1, 2.5]) {
      // The disc, looked at from +z, lit from `phase` round towards +x.
      const n = 600;
      let sum = 0;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const [x, y] = [(2 * (i + 0.5)) / n - 1, (2 * (j + 0.5)) / n - 1];
          const z2 = 1 - x * x - y * y;
          if (z2 <= 0) continue;
          const cosine = x * Math.sin(phase) + Math.sqrt(z2) * Math.cos(phase);
          sum += radiance(body.reflectance, light, cosine)[0];
        }
      const disc = sum * ((2 * 1000) / n / distance) ** 2;
      expect(pointFlux(body, light, phase, distance)[0] / disc).toBeCloseTo(1, 2);
    }
    expect(pointFlux(body, light, 0, distance)[0]).toBeCloseTo(0.2 * 100 * 1e-6, 12);
    expect(pointFlux(body, light, Math.PI, distance)[0]).toBeCloseTo(0, 15);
  });

  it('the full Moon lights the Earth with some 0.27 lux, less what a matt ball lacks', () => {
    const moon = pointFlux({ radius: 1737, reflectance: LUNAR }, sunlight(SUN, AU_KM), 0, 384_400);
    // The real one is brighter when full, as its ground's shadows are then hidden.
    expect(luminanceOf(moon)).toBeGreaterThan(0.17);
    expect(luminanceOf(moon)).toBeLessThan(0.3);
  });
});

describe('optics', () => {
  it('Hubble at 550 nm resolves 0.05″ or so', () => {
    expect(sharpness(2.4, 550e-9) / ARCSEC).toBeCloseTo(0.0577, 3);
  });

  it("the blur is as wide at half its height as a round mirror's pattern", () => {
    const view: View = { field: 20 * ARCSEC, offset: [0, 0] };
    const wide = 2.3548 * blurPixels(hubble, 550e-9, view) * pixelAngleOf(view);
    // 1.029 λ / D.
    expect(wide / ((1.029 * 550e-9) / 2.4)).toBeGreaterThan(0.94);
    expect(wide / ((1.029 * 550e-9) / 2.4)).toBeLessThan(1.02);
    // Zooming in by two, or red in place of blue, widens it.
    expect(blurPixels(hubble, 550e-9, { ...view, field: 10 * ARCSEC })).toBeCloseTo(
      2 * blurPixels(hubble, 550e-9, view),
      9,
    );
  });
});

describe('framing', () => {
  it('a new target fills 60% of the height', () => {
    expect(0.01 / defaultField(0.01)).toBeCloseTo(0.6, 12);
    expect(defaultField(3)).toBeLessThan(Math.PI / 2);
  });

  it('goes in to where the finest detail is 8 pixels, or a real pixel if that is coarser', () => {
    const { min } = fieldLimits(hubble, ccd, 1.2);
    expect(sharpness(2.4, 545e-9) / (min / SENSOR_GRID)).toBeCloseTo(FINEST_PX, 9);
    const small = telescope('class-1m');
    expect(small.cameras.ccd.pixel).toBeGreaterThan(sharpness(1, 545e-9));
    const nearest = fieldLimits(small, ccd, 1.2).min / SENSOR_GRID;
    expect(small.cameras.ccd.pixel / nearest).toBeCloseTo(FINEST_PX, 9);
  });

  it('goes out to some 200 frames, whatever the shape of the picture and of the frame', () => {
    for (const t of TELESCOPES)
      for (const s of [ccd, thermal])
        for (const aspect of [0.5, 1, 1.2, 2.5]) {
          const camera = cameraOf(t, s);
          if (!camera) continue;
          const { max } = fieldLimits(t, s, aspect);
          const { columns, rows } = mosaicOf(camera, max, aspect);
          const what = `${t.id} ${s.id} ${aspect}: ${columns} × ${rows}`;
          expect(columns * rows, what).toBeLessThanOrEqual(MOST_FRAMES);
          expect(columns * rows, what).toBeGreaterThan(0.6 * MOST_FRAMES);
          expect(columns * camera.field.width, what).toBeGreaterThan(max * aspect * (1 - 1e-9));
          expect(rows * camera.field.height, what).toBeGreaterThan(max * (1 - 1e-9));
          // 60° is the widest of all.
          if (max > 1.04) continue;
          const wider = mosaicOf(camera, max * 1.001, aspect);
          expect(wider.columns * wider.rows, what).toBeGreaterThan(columns * rows);
        }
    // A square picture by the Hubble class: 13 × 15 frames of 162″.
    expect(fieldLimits(hubble, ccd, 1).max / ARCSEC).toBeCloseTo(13 * 162, 6);
  });

  it('a mosaic has a frame in its middle, and is one frame where that takes all in', () => {
    const { ccd: camera } = hubble.cameras;
    const of = (frames: number) => mosaicOf(camera, frames * camera.field.height, 1);
    expect([0.2, 1, 1.01, 3, 3.01].map((n) => of(n).rows)).toEqual([1, 1, 3, 3, 5]);
    expect(mosaicOf(camera, camera.field.height, 1.2)).toEqual({ columns: 3, rows: 1 });
  });

  it('the eye goes as wide as its pupil allows: the 8 m and 30 m classes take in no planet’s moons', () => {
    // Callisto from Jupiter, from 5 AU.
    const callisto = 519 * ARCSEC;
    for (const { id, sees } of [
      { id: 'refractor-100mm', sees: true },
      { id: 'class-8m', sees: false },
      { id: 'class-30m', sees: false },
    ]) {
      const { max } = fieldLimits(telescope(id), eye, 1.2);
      expect(max >= 2 * callisto, id).toBe(sees);
      const least = magnificationOf({ field: max, offset: [0, 0] });
      expect(least, id).toBeCloseTo(telescope(id).aperture / PUPIL, 9);
    }
  });

  it('there is room to zoom on every telescope', () => {
    for (const t of TELESCOPES)
      for (const id of t.sensors) {
        const { min, max } = fieldLimits(t, SENSORS[id], 1.2);
        expect(max / min, `${t.id} ${id}`).toBeGreaterThanOrEqual(FINEST_PX);
      }
  });

  it('zoom never leaves the limits, and keeps the offset', () => {
    const limits = { min: 1e-5, max: 1e-3 };
    const view: View = { field: 1e-4, offset: [1e-5, 0] };
    expect(zoomBy(view, 1, limits).field).toBeLessThan(view.field);
    expect(zoomBy(zoomBy(view, 1, limits), -1, limits).field).toBeCloseTo(1e-4, 15);
    expect(zoomBy(view, 100, limits)).toEqual({ field: 1e-5, offset: [1e-5, 0] });
    expect(zoomBy(view, -100, limits).field).toBe(1e-3);
    expect(zoomBy({ ...view, field: 0 }, 0, limits).field).toBe(1e-5);
  });
});

describe('the CCD', () => {
  const count = (t = hubble, pixel = 1e-7, seconds = 1) =>
    electrons(1, t, ccd, pixel, { seconds }, green);

  it('electrons grow with the area, the time and the square of the pixel’s angle', () => {
    const { aperture } = telescope('class-30m');
    expect(count(telescope('class-30m')) / count()).toBeCloseTo((aperture / 2.4) ** 2, 9);
    expect(count(hubble, 1e-7, 7) / count()).toBeCloseTo(7, 9);
    expect(count(hubble, 5e-8) / count()).toBeCloseTo(1 / 4, 9);
    // 1 W/m²/sr at 535 nm on 4.52 m² and 1e-14 sr, 69% counted.
    expect(count()).toBeCloseTo((4.5239e-14 * 0.69) / (1.98645e-25 / 535e-9), -2);
  });

  it('a photon of heat holds some 20 times less than one of light', () => {
    const [light, heat] = [
      electronsPerJoule(ccd, green),
      electronsPerJoule(thermal, FILTERS.clear),
    ];
    expect(heat / light).toBeCloseTo((10 / 0.535) * (0.6 / 0.69), 6);
  });

  it('a dark filter passes a tenth of the light, and the next a tenth of that', () => {
    const by = (darkFilters: number) =>
      electrons(1, hubble, ccd, 1e-7, { seconds: 1, darkFilters }, green);
    expect(by(0)).toBe(count());
    expect(by(1) / count()).toBeCloseTo(0.1, 12);
    expect(by(3) / count()).toBeCloseTo(1e-3, 12);
  });

  it('noise is the root of the count when photons rule, and the sensor’s own in the dark', () => {
    expect(noiseOf(40_000, ccd, 0.003)).toBeCloseTo(200, 0);
    expect(noiseOf(0, ccd, 0)).toBe(3.1);
    expect(noiseOf(0, thermal, 200)).toBeCloseTo(Math.sqrt(200 + 196), 9);
  });

  it('of many real pixels a picture’s shows the mean, with the grain that leaves; of a part of one, its own', () => {
    expect(pixelsIn(3e-7, 1e-7)).toBeCloseTo(9, 9);
    expect(pixelsIn(1e-8, 1e-7)).toBe(1);
    expect(noiseOf(5000, ccd, 1, 9)).toBeCloseTo(noiseOf(5000, ccd, 1) / 3, 9);
    // As `grain` gives it to each of them: the mean of nine.
    let sum = 0;
    const spread = noiseOf(5000, ccd, 1);
    for (let k = 0; k < 4000; k++) {
      let mean = 0;
      for (let i = 0; i < 9; i++) mean += (spread * grain(k, i, 1)[0]) / 9;
      sum += mean ** 2;
    }
    expect(Math.sqrt(sum / 4000) / noiseOf(5000, ccd, 1, 9)).toBeCloseTo(1, 1);
  });

  /** The automatic exposure for what is as bright in the picture's pixels as in the camera's. */
  const auto = (
    light: readonly number[],
    t: Telescope,
    sensor: Sensor,
    filters: readonly Filter[],
    moves?: (seconds: number) => number,
  ) => autoExposure({ real: light, shown: light }, { telescope: t, sensor, filters }, moves);
  const filled = (light: number, t = hubble, sensor = ccd) => {
    const filter = sensor === ccd ? green : FILTERS.clear;
    const { exposure, subframes, end } = auto([light], t, sensor, [filter]);
    const { pixel, shortest } = cameraOf(t, sensor)!;
    const all =
      electrons(light, t, sensor, pixel, exposure, filter) + unwanted(t, sensor, exposure, filter);
    // `share` of a subframe, and `light` of all of them by light alone.
    return {
      ...exposure,
      subframes,
      end,
      shortest,
      share: all / sensor.fullWell,
      light: (subframes * electrons(light, t, sensor, pixel, exposure, filter)) / sensor.fullWell,
    };
  };
  it('the automatic exposure gathers `AUTO_FILL` of a well of the brightest light, in subframes that the telescope’s own warmth doesn’t fill', () => {
    for (const light of [0.1, 50])
      expect(filled(light)).toMatchObject({ share: expect.closeTo(AUTO_FILL, 3), subframes: 1 });
    // What is faint is a stack, of a minute each at the most.
    const faint = filled(1e-4);
    expect(faint.subframes).toBeGreaterThan(5);
    expect(faint.seconds).toBeLessThanOrEqual(1.01 * LONGEST_SUBFRAME);
    expect(faint.light).toBeCloseTo(AUTO_FILL, 3);
    for (const t of TELESCOPES.filter((t) => t.cameras.thermal))
      for (const light of [1e-3, 1, 100])
        for (const { share, light: all, end, darkFilters = 0 } of [filled(light, t, thermal)]) {
          expect(share, t.id).toBeLessThan(1.11 * AUTO_FILL);
          // Behind dark filters it is one exposure, which the warmth has its part of; and the faintest stack is as long as any may be.
          if (darkFilters > 0) expect(share, t.id).toBeCloseTo(AUTO_FILL, 3);
          else if (end === 'longest') expect(all, t.id).toBeLessThan(AUTO_FILL);
          else expect(all, t.id).toBeCloseTo(AUTO_FILL, 3);
        }
    const { seconds, subframes, end } = filled(1e-7);
    expect([seconds * subframes, end]).toEqual([LONGEST, 'longest']);
  });

  it('is never shorter than the camera’s shortest: dark filters go in, as few as will do', () => {
    // The Earth's clouds, and the Sun itself.
    for (const light of [1e-4, 0.01, 1, 60, 1e7])
      for (const t of TELESCOPES) {
        const { seconds, shortest, darkFilters = 0, light: all } = filled(light, t);
        expect(seconds, t.id).toBeGreaterThanOrEqual(shortest);
        expect(all, t.id).toBeCloseTo(AUTO_FILL, 2);
        expect(darkFilters, t.id).toBeLessThan(MOST_DARK_FILTERS);
        if (darkFilters > 0) expect(seconds, t.id).toBeLessThan(10.01 * shortest);
      }
    expect(filled(1e-4).darkFilters).toBeUndefined();
    expect(filled(60).darkFilters).toBeGreaterThan(1);
    // The fastest of three filters to fill sets the time for all.
    const three = [FILTERS.red, green, FILTERS.blue];
    const all = auto([1, 5, 1], hubble, ccd, three);
    expect(all).toEqual(auto([5], hubble, ccd, [green]));
  });

  it('stops at a pixel of smear, by however even a way, but never under the camera’s shortest', () => {
    const faint = (moves: (s: number) => number, filters = [green]) =>
      auto(filters.map(() => 1e-4), hubble, ccd, filters, moves); // prettier-ignore
    const total = (a: AutoExposure) => a.exposure.seconds * a.subframes;
    const still = faint(() => 0);
    expect(still.end).toBe('full');
    const seconds = total(still);
    expect(faint((s) => (0.999 * s) / seconds)).toEqual(still);
    const stopped = faint((s) => (10 * s) / seconds);
    expect(stopped.end).toBe('smear');
    expect(total(stopped)).toBeCloseTo(seconds / 10, 6);
    // A colour picture's three take turns within the same pixel.
    const colours = faint((s) => (10 * s) / seconds, [green, green, green]);
    expect(3 * total(colours)).toBeCloseTo(seconds / 10, 6);
    // What goes ever faster, or slower.
    for (const power of [0.5, 1.5]) {
      const way = (s: number) => 10 * (s / seconds) ** power;
      const taken = faint(way);
      expect(taken.end).toBe('smear');
      expect(way(total(taken))).toBeGreaterThan(0.7);
      expect(way(total(taken))).toBeLessThan(1.1);
    }
    const fast = faint((s) => 1e6 * s);
    expect(fast).toEqual({ exposure: { seconds: 0.5 }, subframes: 1, end: 'shortest' });
    // What needs dark filters can't be shorter.
    const bright = auto([60], hubble, ccd, [green], (s) => 1e6 * s);
    expect(bright).toEqual(auto([60], hubble, ccd, [green]));
  });

  it('takes a second where there is nothing to see, and no longer than what it is good for', () => {
    expect(filled(0)).toMatchObject({ seconds: NOTHING, end: 'nothing' });
    // By a camera that can't take as little; and by one whose own warmth fills it before.
    expect(filled(0, telescope('webb-class'))).toMatchObject({ seconds: 10.737, end: 'nothing' });
    expect(filled(0, telescope('close-range-camera'), thermal).seconds).toBeLessThan(NOTHING);
    // What only the mean of many pixels tells from the grain is something to see.
    const light = { real: [1e-9], shown: [1e-9] };
    const taking = { telescope: hubble, sensor: ccd, filters: [green] };
    expect(standsOut(light, taking)).toBe(false);
    expect(standsOut(light, { ...taking, many: 1e6 })).toBe(true);
  });

  it('goes by the ground beside a star or lava, unless that is what is looked at', () => {
    const all = { real: [9], shown: [9] };
    const rest = { real: [1], shown: [1] };
    const view = { all, rest, stars: 0.1, lava: 0.1, forStar: false };
    const by = (change: Partial<InView>, seen = true) => goesBy({ ...view, ...change }, () => seen);
    expect(by({})).toBe(rest);
    expect(by({ stars: 0.6 })).toBe(all);
    expect(by({ lava: 0.6 })).toBe(all);
    expect(by({ forStar: true })).toBe(all);
    expect(by({}, false)).toBe(all);
  });

  it('a telescope’s own warmth fills its thermal pixels, and hides worlds colder than it can tell from its noise', () => {
    /** K: the coldest world that is 3 times over the noise, with the well filled as far as it goes. */
    const coldest = (id: string) => {
      const t = telescope(id);
      const { pixel } = cameraOf(t, thermal)!;
      const { clear } = FILTERS;
      const { exposure } = auto([1e-9], t, thermal, [clear]);
      const noise = noiseOf(0, thermal, unwanted(t, thermal, exposure, clear));
      return kelvinAt((3 * noise) / electrons(1, t, thermal, pixel, exposure, clear));
    };
    const [near, webb, large] = ['close-range-camera', 'webb-class', 'class-30m'].map(coldest);
    // By mirrors at 100 K Titan (94 K) is seen and Neptune (59 K) isn't; by those at 45 K, both are.
    expect(near).toBeGreaterThan(59);
    expect(near).toBeLessThan(80);
    expect(webb).toBeLessThan(50);
    expect(large).toBeLessThan(50);
    expect(ownWarmth(telescope('webb-class'), ccd)).toBe(0);
    expect(kelvinAt(ownWarmth(telescope('close-range-camera'), thermal))).toBeGreaterThan(80);
    // Well past the time that fills it, nothing more fits in.
    const t = telescope('close-range-camera');
    const lost = unwanted(t, thermal, { seconds: 3600 }, FILTERS.clear);
    expect(lost).toBeGreaterThan(thermal.fullWell);
    expect(roomIn(thermal, lost)).toBe(1);
    expect(roomIn(ccd, 10)).toBe(64_990);
  });

  it('a 10-hour day smears by its turning', () => {
    const spin = (2 * Math.PI) / 36_000;
    const diameter = 1e-4;
    const view: View = { field: defaultField(diameter), offset: [0, 0] };
    // The disc is 614 pixels wide: in 60 s its middle moves 614 / 2 × 2π / 600.
    expect(smearPixels(spin, { seconds: 60 }, view, diameter)).toBeCloseTo(3.217, 2);
    expect(smearPixels(-spin, { seconds: 120 }, view, diameter)).toBeCloseTo(6.434, 2);
    expect(smearPixels(0, { seconds: 120 }, view, diameter)).toBe(0);
  });

  it('is drawn at one moment when nothing moves by half a pixel, and else a pixel or a blur apart', () => {
    expect([0, 0.3, 0.5].map((px) => momentsOf(px, 1, 100))).toEqual([1, 1, 1]);
    expect([0.51, 2, 7.2, 500].map((px) => momentsOf(px, 1, 100))).toEqual([2, 2, 8, 100]);
    expect(momentsOf(27, 2.7, 100)).toBe(10);
    // However little it may cost, what is smeared is more than one.
    expect(momentsOf(50, 1, 0)).toBe(2);
  });
});

describe('the stretch', () => {
  /** A dark sky, a night side and a crescent, at 300 and 50,000 electrons. */
  const crescent = histogramOf(
    Array.from({ length: 10_000 }, (_, k) => (k < 2000 ? 300 : k < 2200 ? 50_000 : 0)),
    65_000,
  );

  it('counts every pixel, the saturated ones in the last step and those under 0 in the first', () => {
    const { counts, least, most, mean } = histogramOf([-5, 0, 100, 32_500, 65_000, 9e9], 65_000);
    expect(counts.reduce((a, b) => a + b)).toBe(6);
    expect([counts[0], counts[128], counts.at(-1)]).toEqual([3, 1, 2]);
    expect([least, most]).toEqual([-5, 65_000]);
    expect(mean).toBeCloseTo((95 + 32_500 + 130_000) / 6, 9);
    expect(histogramOf([], 65_000).mean).toBe(0);
  });

  it('the automatic one has a crescent at white and its night side near black', () => {
    const stretch = autoStretch(crescent);
    expect(shown(50_000, stretch)).toBe(1);
    expect(shown(300, stretch)).toBeLessThan(0.01);
    expect(shown(0, stretch)).toBe(0);
    // The log curve brings the night side out.
    expect(shown(300, { ...stretch, curve: 'log' })).toBeGreaterThan(0.2);
  });

  it('doesn’t blow an even view up to its grain, nor fail on an empty one', () => {
    const even = autoStretch(histogramOf([50_000, 50_200, 49_800], 65_000));
    expect(shown(49_800, even)).toBeGreaterThan(0.95);
    const empty = autoStretch(histogramOf([0, 0], 65_000));
    expect(shown(0, empty)).toBe(0);
    // A sky of nothing but noise is dark, and a light ten times over it isn't.
    const noisy = autoStretch(histogramOf([-9, -3, 0, 3, 12], 65_000), 3.1);
    expect(noisy.white).toBeCloseTo(OVER_NOISE * 3.1, 9);
    expect(shown(3.1, noisy)).toBeLessThan(0.021);
    expect(shown(31, noisy)).toBeCloseTo(0.2, 2);
    // What is bright has the white that it had.
    expect(autoStretch(histogramOf([0, 5000], 65_000), 3.1).white).toBe(5000);
  });

  it('both curves run from black to white and no farther', () => {
    for (const curve of ['linear', 'log'] as const) {
      const s = { black: 100, white: 1100, curve };
      expect([0, 100, 1100, 5000].map((v) => shown(v, s))).toEqual([0, 0, 1, 1]);
      expect(shown(600, s)).toBeGreaterThanOrEqual(0.5);
    }
    expect(shown(600, { black: 100, white: 1100, curve: 'linear' })).toBeCloseTo(0.5, 12);
  });

  const counted = (reflectance: Bands, star: StarInfo): Bands => {
    const sent = radiance(reflectance, sunlight(star, AU_KM), 1);
    const of = (band: 0 | 1 | 2, filter: 'red' | 'green' | 'blue') =>
      electrons(sent[band], hubble, ccd, 1e-8, { seconds: 1 }, FILTERS[filter]);
    return [of(0, 'red'), of(1, 'green'), of(2, 'blue')];
  };
  const pictures = (c: Bands) => c.map((n) => histogramOf([0, 0, n], 1e9));

  it('balanced to the star, white is white under the Sun and a red dwarf, and lunar ground brownish', () => {
    for (const star of [SUN, RED_DWARF]) {
      const factors = balanceOf('star', star, ccd, []);
      expect(spread(times(counted([0.8, 0.8, 0.8], star), factors))).toBeCloseTo(1, 9);
      const [r, g, b] = times(counted(LUNAR, star), factors);
      expect(r / g).toBeCloseTo(1.2, 9);
      expect(b / g).toBeLessThan(0.85);
    }
  });

  it('as counted it is left alone, and each band on its own makes lunar ground grey', () => {
    const lunar = counted(LUNAR, RED_DWARF);
    expect(balanceOf('counted', RED_DWARF, ccd, pictures(lunar))).toEqual([1, 1, 1]);
    expect(spread(lunar)).toBeGreaterThan(3);
    const factors = balanceOf('each', RED_DWARF, ccd, pictures(lunar));
    expect(spread(times(lunar, factors))).toBeCloseTo(1, 9);
    expect(balanceOf('each', SUN, ccd, pictures([0, 0, 0]))).toEqual([1, 1, 1]);
  });
});

const inverse = ([a, b, c]: Bands): Bands => [1 / a, 1 / b, 1 / c];

describe('a view easing to another', () => {
  const near: View = { field: 1e-4, offset: [0, 2e-5] };
  const far: View = { field: 3e-4, offset: [1e-5, 0] };
  it('comes to the same however its time is split, in factors, and is 95% there in a quarter of a second', () => {
    let v = near;
    for (let k = 0; k < 12; k++) v = glide(v, far, 0.02);
    const whole = glide(near, far, 0.24);
    expect(v.field / whole.field).toBeCloseTo(1, 9);
    expect(v.offset[1]).toBeCloseTo(whole.offset[1], 15);
    expect(Math.log(whole.field / near.field) / Math.log(3)).toBeCloseTo(0.95, 2);
    // Halfway by steps of the wheel, not by width.
    expect(glide(near, far, 0.08 * Math.LN2).field).toBeCloseTo(Math.sqrt(3) * 1e-4, 12);
  });
  it('gets there, to the very view, within a second, and at once with no time to wait', () => {
    let v = near;
    for (let k = 0; k < 60; k++) v = glide(v, far, 1 / 60);
    expect(v).toBe(far);
    expect(glide(near, far, Infinity)).toBe(far);
  });
  it('is shown within limits, its target in reach', () => {
    expect(heldWithin({ field: 1, offset: [1, -1] }, { min: 0.1, max: 0.4 })).toEqual({
      field: 0.4,
      offset: [0.2, -0.2],
    });
  });
});

describe('the eye', () => {
  const at = (adapted: number, white: Bands = [1, 1, 1]): EyeState => ({ adapted, white });

  it('is used to a brighter view within 2 s, and to a darker one within 7.5, over its whole range', () => {
    for (const [dark, bright] of [
      [DARKEST, 1e5],
      [1, 1000],
    ] as const) {
      expect(adapt(at(dark), bright, 2).adapted).toBeGreaterThan(0.9 * bright);
      expect(adapt(at(bright), dark, 7.5).adapted).toBeLessThan(1.1 * dark);
    }
    // It doesn't come at once: burnt out for a second, and blind for four.
    expect(response(1e5, adapt(at(DARKEST), 1e5, 1))).toBe(1);
    expect(response(DARKEST, adapt(at(1e5), DARKEST, 4))).toBeLessThan(0.0015);
  });

  it('doesn’t depend on the length of a step', () => {
    for (const [from, to] of [
      [0.1, 5000],
      [5000, 0.1],
    ] as const) {
      let state = at(from);
      for (let k = 0; k < 60; k++) state = adapt(state, to, 1 / 60);
      expect(state.adapted / adapt(at(from), to, 1).adapted).toBeCloseTo(1, 9);
    }
    let state = at(1000);
    const cast: Bands = [3, 2, 1];
    for (let k = 0; k < 60; k++) state = adaptWhite(state, cast, 1 / 6);
    const whole = adaptWhite(at(1000), cast, 10).white;
    for (const b of [0, 1, 2] as const) expect(state.white[b] / whole[b]).toBeCloseTo(1, 9);
  });

  it('shows what it is used to dimly in the dark and brightly by day, 32 times that burnt out and a 160th black', () => {
    for (const [light, shown] of [
      [0.01, 0.032],
      [1, 0.161],
      [10, 0.372],
      [5000, 0.4],
    ] as const) {
      const state = at(light);
      expect(response(light, state)).toBeCloseTo(shown, 3);
      expect(response(32 * light, state)).toBe(1);
      expect(response(20 * light, state)).toBeLessThan(1);
      // 13 of 255 on a screen at most, and 1 in the dark.
      expect(response(light / 160, state)).toBeLessThan(0.0042);
      expect(response(0, state)).toBe(0);
    }
    expect(response(1e-5, adapt(at(1), 0, 1000))).toBeLessThan(0.0015);
  });

  it('sees by its rods in the dark, by its cones by day, and by both between: red goes dark before blue (Purkinje)', () => {
    // Against the iteration of CIE 191 run to its end.
    expect(brightnessOf(5, 60)).toBe(5);
    expect(brightnessOf(0.002, 0.004)).toBeCloseTo(0.004, 12);
    const solved = (cones: number, rods: number) => {
      let m = 0.5;
      for (let k = 0; k < 400; k++) {
        const L = (m * cones + ((1 - m) * rods * 683) / 1699) / (m + ((1 - m) * 683) / 1699);
        m = 0.5 * m + 0.5 * Math.min(1, Math.max(0, 1 + Math.log10(L / 5) / 3));
      }
      return (m * cones + ((1 - m) * rods * 683) / 1699) / (m + ((1 - m) * 683) / 1699);
    };
    for (const cones of [0.001, 0.01, 0.1, 1, 4])
      for (const ratio of [0.0726, 1, 2.3, 12.2])
        expect(brightnessOf(cones, ratio * cones) / solved(cones, ratio * cones)).toBeCloseTo(1, 2);
    // Equally bright by day, red and blue: in starlight the blue is over a hundred times as bright.
    const even = (light: Bands, to: number) =>
      times(light, [1, 1, 1].map(() => to / luminanceOf(light)) as never);
    const ratio = (to: number) =>
      seenLuminance(even([0, 0, 1], to)) / seenLuminance(even([1, 0, 0], to));
    expect(ratio(10)).toBeCloseTo(1, 9);
    expect(ratio(1)).toBeGreaterThan(1.3);
    expect(ratio(1e-4)).toBeGreaterThan(100);
    // It makes neither blue: what the rods see is grey.
    const dim = sees(even([0, 0, 1], 1e-5), at(0.002));
    expect(Math.max(...dim) / Math.min(...dim)).toBeCloseTo(1, 9);
    // Sunlight, as a black body's: 2.32, by the CIE's two tables at every nanometre.
    const sun = sunlight(SUN, AU_KM);
    expect(Math.abs(nightLuminanceOf(sun) / luminanceOf(sun) / 2.32 - 1)).toBeLessThan(0.05);
  });

  it('sees no colour under 0.005 cd/m² and all of it over 5, and less sharply the darker it is', () => {
    expect(colourLeft(0.0049)).toBe(0);
    expect(colourLeft(0)).toBe(0);
    expect(colourLeft(5.1)).toBe(1);
    expect(colourLeft(1)).toBeCloseTo(0.767, 2);
    expect(sharpnessLeft(2000)).toBe(1);
    expect(sharpnessLeft(1)).toBeGreaterThan(0.55);
    expect(sharpnessLeft(1)).toBeLessThan(0.7);
    expect(sharpnessLeft(1e-4)).toBeCloseTo(0.04, 2);
    expect(sharpnessLeft(0)).toBeCloseTo(0.04, 2);
  });

  it('takes lunar ground for nearly grey, and a white surface under a red dwarf for less red', () => {
    // As a screen shows it, for which grey is daylight.
    const onScreen = (light: Bands) => times(light, inverse(GREY));
    const lunar = radiance(LUNAR, times(GREY, [100, 100, 100]), 1);
    const settled = adaptWhite(at(3000), lunar, 1000);
    const seen = onScreen(times(lunar, settled.white));
    expect(spread(onScreen(lunar))).toBeGreaterThan(1.4);
    expect(spread(seen)).toBeLessThan(1.1);
    expect(seen[0]).toBeGreaterThan(seen[2]);
    expect(luminanceOf(times(lunar, settled.white)) / luminanceOf(lunar)).toBeCloseTo(1, 9);
    const white = radiance([0.8, 0.8, 0.8], sunlight(RED_DWARF, AU_KM / 10), 1);
    const under = onScreen(times(white, adaptWhite(at(3000), white, 1000).white));
    expect(spread(under)).toBeLessThan(0.6 * spread(onScreen(white)));
    expect(under[0]).toBeGreaterThan(under[2]);
    expect(adaptWhite(settled, [0, 0, 0], 5)).toBe(settled);
    // Where it sees no colour, none changes its white.
    expect(adaptWhite(at(0.004), white, 1000).white).toEqual([1, 1, 1]);
  });

  it('gives a screen the brightness it responds with, white where that is too much for a colour, grey in the dark', () => {
    const state = at(100);
    const red: Bands = times([2, 1, 0.5], [0.3, 0.3, 0.3]);
    const shown = sees(red, state);
    expect(shown.reduce((sum, c, k) => sum + c * SCREEN[k]!, 0)).toBeCloseTo(
      response(luminanceOf(red), state),
      9,
    );
    expect(shown[0]).toBeGreaterThan(shown[2]);
    expect(Math.max(...sees(times(red, [9, 9, 9]), state))).toBeLessThanOrEqual(1);
    expect(sees(times(red, [100, 100, 100]), state)).toEqual([1, 1, 1]);
    const dim = sees(times(red, [1e-5, 1e-5, 1e-5]), at(0.002));
    expect(dim[0]).toBeGreaterThan(0.01);
    expect(spread(dim)).toBeCloseTo(1, 9);
    expect(sees([0, 0, 0], state)).toEqual([0, 0, 0]);
    expect(spread(sees(times(GREY, [0.3, 0.3, 0.3]), state))).toBeCloseTo(1, 9);
  });

  it('gets used to no star, and says when it is dazzled or blind', () => {
    expect(adapt(at(100), 1e9, 60).adapted).toBeCloseTo(BRIGHTEST, 3);
    expect(conditionOf(at(BRIGHTEST), 1e9)).toBe('dazzled');
    expect(conditionOf(at(1), 5000)).toBe('dazzled');
    expect(conditionOf(at(5000), 1)).toBe('blind');
    expect(conditionOf(at(100), 120)).toBe('settled');
    expect(conditionOf(at(DARKEST), 0)).toBe('settled');
    // From a lit cabin the Moon is too bright and a far world too dark.
    expect(conditionOf(FROM_THE_CABIN, 4600)).toBe('dazzled');
    expect(conditionOf(FROM_THE_CABIN, 0.01)).toBe('blind');
    // Burnt out again only after a second in the dark: a view can't flash white faster.
    expect(response(1e4, adapt(at(1e4), DARKEST, 1))).toBeLessThan(1);
  });

  it('looks at what is bright, 1° at a time, wherever it is', () => {
    const [wide, high] = [40, 30];
    const grid = (light: (x: number, y: number) => number) =>
      Float32Array.from({ length: 4 * wide * high }, (_, i) => {
        const square = Math.floor(i / 4);
        return i % 4 === 3 ? 1 : light(square % wide, Math.floor(square / wide));
      });
    const ball = grid((x, y) => (Math.hypot(x - 20, y - 15) < 9 ? 50 : 0));
    // A world over a fifth of a black sky: near its own light, where the plain mean is a fifth of it.
    expect(gazeOf(ball, wide)[0]).toBeGreaterThan(42);
    const point = (at: number) =>
      gazeOf(
        grid((x, y) => (x === at && y === 15 ? 50 : 0)),
        wide,
      )[0];
    expect(point(20)).toBeLessThan(5);
    expect(point(21)).toBeCloseTo(point(20), 6);
    expect(
      gazeOf(
        grid(() => 0),
        wide,
      ),
    ).toEqual([0, 0, 0]);
  });

  it('blurs by under a pixel in good light and by some four in the dark', () => {
    expect(dimBlur(1000) / EYE_PIXEL).toBeLessThan(0.2);
    expect(dimBlur(DARKEST) / EYE_PIXEL).toBeGreaterThan(2);
    expect(dimBlur(1e-5) / EYE_PIXEL).toBeLessThan(5);
  });

  it('spreads light as the CIE has it: all of it once, 10 ÷ θ² at some degrees, a quarter of it drawn', () => {
    const deg = Math.PI / 180;
    const within = (from: number, to: number) => {
      let sum = 0;
      const [a, b] = [Math.log(from * deg), Math.log(to * deg)];
      for (let k = 0; k < 4000; k++) {
        const angle = Math.exp(a + ((k + 0.5) / 4000) * (b - a));
        sum += glareAt(angle) * 2 * Math.PI * Math.sin(angle) * angle * ((b - a) / 4000);
      }
      return sum;
    };
    // The function isn't exactly 1 in all; with the other printed shoulder, 0.046°, it would be 36.
    expect(within(1e-5, 90)).toBeCloseTo(1.03, 2);
    // The simplest of the CIE's equations (Stiles and Holladay), for 1 to 30°.
    for (const angle of [3, 5, 10, 20]) {
      const ratio = glareAt(angle * deg) / (10 / angle ** 2);
      expect(ratio).toBeGreaterThan(0.6);
      expect(ratio).toBeLessThan(1.1);
    }
    expect(EYE_GLARE.core).toBeCloseTo(0.75, 2);
    // What is drawn is it, from 0.4° to the picture's far corner.
    for (const far of [8, 30, 100, 400, 1000]) {
      const drawn = EYE_GLARE.levels.reduce((sum, share, k) => {
        const wide = levelWidth(k);
        return sum + (share / (2 * Math.PI * wide ** 2)) * Math.exp(-((far / wide) ** 2) / 2);
      }, 0);
      expect(drawn / (glareAt(far * EYE_PIXEL) * EYE_PIXEL ** 2)).toBeCloseTo(1, 1);
    }
  });

  it('an eyepiece dims by the square of its magnification, and not at all under the pupil’s limit', () => {
    const least = 0.1 / PUPIL;
    expect(eyepieceBrightness(0.1, 2 * least)).toBeCloseTo(1 / 4, 12);
    expect(eyepieceBrightness(0.1, 6 * least)).toBeCloseTo(1 / 36, 12);
    expect(eyepieceBrightness(0.1, least / 3)).toBe(1);
    expect(magnificationOf({ field: APPARENT_FIELD / 50, offset: [0, 0] })).toBeCloseTo(50, 9);
  });
});

const GREEN_WAVE = 550e-9;
const wingsOf = (id: string, finest: number) =>
  inPixels(
    haloOf(telescope(id), GREEN_WAVE),
    sharpness(telescope(id).aperture, GREEN_WAVE) / finest,
  );

describe('the halo (sprint 16e, step 11b)', () => {
  it("has the light of a round opening's rings: as much outside the first dark one, and as much far out", () => {
    const [{ share, shoulder, slope }] = haloOf(telescope('class-30m'), GREEN_WAVE);
    expect(slope).toBe(3);
    expect(shoulder).toBe(sharpness(30, GREEN_WAVE));
    // Outside that ring it is J₀² of 1.22 π: 0.162. The mirror's roughness and dust take 3% of it.
    expect(share).toBeGreaterThan(0.16);
    expect(share).toBeLessThan(0.168);
    // The mean of (π / 4) (2 J₁(x) / x)² over a whole ring, 30 rings out, in units of D / λ.
    const [from, turns] = [30, 2000];
    let sum = 0;
    for (let k = 0; k < turns; k++) sum += jinc(Math.PI * (from + (k + 0.5) / turns)) ** 2;
    const rings = ((Math.PI / 4) * sum) / turns;
    const bare: Wing = { share: 2 / (1.22 * Math.PI ** 2), shoulder: 1.22, slope: 3 };
    expect(wingAt(bare, 30.5) / rings).toBeCloseTo(1, 1);
    // Whose middle, with the blur's bell curve, is as bright as theirs: π / 4, to 3%.
    const middle = (1 - bare.share) / (2 * Math.PI * 0.42 ** 2) + wingAt(bare, 0);
    expect(middle / (Math.PI / 4)).toBeGreaterThan(0.97);
    expect(middle / (Math.PI / 4)).toBeLessThan(1.03);
  });

  it("is Hubble's as measured in orbit", () => {
    // All three parts are alike at 1.35 µm and 194″, and the diffraction's is 6.52 / (λ² N³) a square arcsecond, λ in µm, at the Nth ring (Hasan and
    // Burrows 1995, 26), a hole in the mirror counted, which ours hasn't: it takes a third from it.
    const [diffracted, scattered, dust] = haloOf(hubble, 1.35e-6);
    const at = (wing: Wing) => wingAt(wing, 194 * ARCSEC) * ARCSEC ** 2;
    const theirs = 6.52 / (1.35 ** 2 * 1690 ** 3);
    expect(at(scattered) / theirs).toBeCloseTo(1, 1);
    expect(at(diffracted) / theirs).toBeCloseTo(0.69, 1);
    // Dust's is 1.35 × 10⁻⁹ ÷ λ² in the middle, of which we have half at its flattest, and it covers 1%.
    const middle = (wingAt(dust, 0) * ARCSEC ** 2) / (1.35e-9 / 1.35 ** 2);
    expect(middle).toBeGreaterThan(0.4);
    expect(middle).toBeLessThan(1);
    expect(dust.share).toBe(0.01);
    // (4π × 6.08 nm ÷ 550 nm)²: 1.9% of green light; more of blue, and next to none of heat.
    expect(scatterOf(hubble, GREEN_WAVE)[0].share).toBeCloseTo(0.019, 3);
    expect(scatterOf(hubble, 10e-6)[0].share).toBeLessThan(1e-4);
    // Far out it goes by the wavelength to the power −1.5, where diffraction goes by its first.
    const far = (wave: number) => wingAt(scatterOf(hubble, wave)[0], 0.01);
    expect(far(4e-7) / far(8e-7)).toBeCloseTo(2 ** 1.5, 1);
  });

  it("is Cassini's as measured on the small camera: 3.4% of the light between 12 and 512 pixels, by our fit", () => {
    const [wing] = scatterOf(telescope('close-range-camera'), 568e-9);
    const px = 5.975e-5;
    expect(wingBeyond(wing, 12 * px) - wingBeyond(wing, 512 * px)).toBeCloseTo(0.0335, 2);
    // The green pattern's own mean at 48 and 387 pixels, a share of its light in a pixel.
    for (const [at, seen] of [
      [48.2, 3.21e-7],
      [386.8, 9.8e-9],
    ] as const) {
      const whole = haloOf(telescope('close-range-camera'), 568e-9).reduce(
        (sum, w) => sum + wingAt(w, at * px) * px ** 2,
        0,
      );
      expect(whole / seen).toBeGreaterThan(0.6);
      expect(whole / seen).toBeLessThan(2.5);
    }
  });

  it('is a sum of bell curves, to 3%, and keeps all its light', () => {
    for (const [id, finest] of [
      ['class-30m', 0.01],
      ['hubble-class', 1],
      ['class-1m', 8],
      ['refractor-100mm', 0.3],
    ] as const) {
      const wings = wingsOf(id, finest);
      const { core, levels } = haloLevels(wings);
      expect(levels.length).toBe(HALO_LEVELS);
      expect(core).toBeGreaterThan(0.75);
      const wide = 1 - core;
      const all = wings.reduce((sum, w) => sum + w.share, 0);
      expect(wide).toBeLessThan(1.02 * all);
      for (const r of [5, 12, 40, 130, 400, 1000, 1500]) {
        // Within the finest detail the blur has its part.
        if (r < finest) continue;
        const drawn = levels.reduce((sum, share, k) => {
          const w = levelWidth(k);
          return sum + (share * Math.exp((-r * r) / (2 * w * w))) / (2 * Math.PI * w * w);
        }, 0);
        const asked = wings.reduce((sum, w) => sum + wingAt(w, r), 0);
        expect(Math.abs(drawn / asked - 1)).toBeLessThan(0.03);
      }
    }
  });

  it('is fixed in angle: twice the zoom puts the same light twice as far out', () => {
    const [near, far] = [wingsOf('hubble-class', 2), wingsOf('hubble-class', 4)];
    for (const k of [0, 1, 2] as const) {
      expect(wingAt(near[k], 100)).toBeCloseTo(4 * wingAt(far[k], 200), 12);
      expect(wingBeyond(near[k], 100)).toBeCloseTo(wingBeyond(far[k], 200), 12);
    }
  });
});

describe('a point (S16e-24)', () => {
  const wings = (finest: number) => wingsOf('hubble-class', finest);
  const sumOf = (finest: number, half: number, at = 0.3) => {
    let sum = 0;
    for (let y = -half; y <= half; y++)
      for (let x = -half; x <= half; x++) sum += pointShare(x - at, y - 0.1, finest, wings(finest));
    return sum;
  };

  it('spreads all its light, whether its rings are drawn or not', () => {
    for (const finest of [0.05, 1.5, 3, 8]) {
      const farther = wings(finest).reduce((sum, w) => sum + wingBeyond(w, 110), 0);
      const sum = sumOf(finest, 100) + farther;
      expect(sum).toBeGreaterThan(0.985);
      expect(sum).toBeLessThan(1.01);
    }
  });

  it('has its first dark ring at the finest detail, and its first bright one at 1.75% of the middle', () => {
    expect(Math.abs(jinc(1.22 * Math.PI))).toBeLessThan(1e-3);
    expect(jinc(5.1356) ** 2).toBeCloseTo(0.0175, 4);
    expect(jinc(0)).toBeCloseTo(1, 9);
    expect(pointShare(20, 0, 20, wings(20))).toBeLessThan(0.003 * pointShare(0, 0, 20, wings(20)));
  });

  it("counts the rings' light once: far out, the same with them as without, on the mean", () => {
    const far = (finest: number) => {
      let sum = 0;
      for (let r = 80; r < 120; r += 0.1) sum += r ** 3 * pointShare(r, 0, finest, wings(finest));
      // In units of the finest detail it is the same law.
      return sum / finest;
    };
    const scattered = (finest: number) => {
      let sum = 0;
      for (let r = 80; r < 120; r += 0.1)
        sum += r ** 3 * (wingAt(wings(finest)[1], r) + wingAt(wings(finest)[2], r));
      return sum / finest;
    };
    expect((far(4.5) - scattered(4.5)) / (far(1.9) - scattered(1.9))).toBeCloseTo(1, 1);
  });

  it('reaches as far as its light is not too faint', () => {
    for (const finest of [0.5, 5]) {
      const reach = pointReach(finest, 1e-5, wings(finest));
      for (const further of [0, 1.3, 2.7, 9.1])
        expect(pointShare(reach + further, 0, finest, wings(finest))).toBeLessThan(1.1e-5);
    }
  });
});

describe('grain', () => {
  it('is a bell curve of spread 1 about 0, and apart in each band', () => {
    const all: number[][] = [];
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) all.push([...grain(x, y, 5)]);
    for (const k of [0, 1, 2]) {
      const mean = all.reduce((s, g) => s + g[k]!, 0) / all.length;
      const spread = Math.sqrt(all.reduce((s, g) => s + g[k]! ** 2, 0) / all.length);
      expect(Math.abs(mean)).toBeLessThan(0.02);
      expect(spread).toBeCloseTo(1, 1);
      const within = all.filter((g) => Math.abs(g[k]!) < 1).length / all.length;
      expect(within).toBeCloseTo(0.683, 1);
    }
    const together = all.reduce((s, g) => s + g[0]! * g[1]!, 0) / all.length;
    expect(Math.abs(together)).toBeLessThan(0.02);
  });

  it("is a pixel's own in each picture, and the same again", () => {
    expect(grain(3, 4, 1)).toEqual(grain(3, 4, 1));
    expect(grain(3, 4, 1)).not.toEqual(grain(3, 4, 2));
    expect(grain(3, 4, 1)).not.toEqual(grain(4, 3, 1));
  });
});

describe('what hides what', () => {
  const at = (x: number, y = 0) => ({ x, y, z: 0 });
  it('a ball between the viewer and a place, and none beside, behind or past it', () => {
    expect(hides(at(100, 5), 10, at(1000))).toBe(true);
    expect(hides(at(100, 15), 10, at(1000))).toBe(false);
    expect(hides(at(-100), 10, at(1000))).toBe(false);
    expect(hides(at(2000), 10, at(1000))).toBe(false);
  });
  it('and all of a thing with a size, when it says so: no line to its edge goes by the ball', () => {
    // A ball 10 wide at 100 covers up to 100 from the line's middle at 1000, by the sines of their angles.
    expect(hidesAll(at(100), 10, at(1000), 80)).toBe(true);
    expect(hidesAll(at(100), 10, at(1000), 105)).toBe(false);
    expect(hidesAll(at(100), 10, at(105), 1)).toBe(false);
    let yes = 0;
    for (let y = 0; y <= 120; y += 4)
      for (let reach = 1; reach <= 120; reach += 4) {
        if (!hidesAll(at(100), 10, at(1000, y), reach)) continue;
        yes++;
        const [far, turn] = [Math.hypot(1000, y), Math.atan2(y, 1000)];
        // Its highest edge, seen from the viewer.
        expect(turn + Math.asin(reach / far)).toBeLessThan(Math.asin(10 / 100));
      }
    expect(yes).toBeGreaterThan(200);
  });
});

describe('the stretch of a colour picture', () => {
  const h = (least: number, most: number) => ({
    counts: [],
    fullWell: 65_000,
    least,
    most,
    mean: most / 2,
  });
  it('is one for its bands, after their balance, and never past a full well', () => {
    const three = [h(50, 20_000), h(10, 10_000), h(40, 5000)];
    expect(autoStretchOf(three, [1, 1.5, 2])).toEqual({
      black: 15,
      white: 20_000,
      curve: 'linear',
    });
    expect(autoStretchOf(three, [1, 1, 20]).white).toBe(65_000);
    expect(autoStretchOf([three[0]!], [9, 9, 9])).toEqual(autoStretch(three[0]!));
  });
});
