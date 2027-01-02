import { describe, expect, it } from 'vitest';
import { FILTERS, SENSORS, TELESCOPES } from '../../../foundation/content/telescopes';
import { APPARENT_FIELD, histogramOf, type AutoEnd } from '../../../model/sensing';
import { telescopeById } from '../../store/useSensors';
import {
  autoText,
  BALANCES,
  CURVES,
  bandText,
  darkFiltersText,
  exposureRefusal,
  firstScale,
  eyepieceRows,
  eyeRows,
  fieldRefusal,
  filterHint,
  firstStretch,
  formatElectrons,
  formatExposure,
  formatSkyAngle,
  heatRows,
  formatSpan,
  histogramLine,
  histogramRows,
  magnificationText,
  parseElectrons,
  parseExposure,
  parseSkyAngle,
  parseTemperature,
  progressText,
  scaleRefusal,
  stackText,
  scaleTicks,
  SENSOR_HINT,
  sensorRefusal,
  stepDarkFilters,
  stepExposure,
  stretchRefusal,
  mosaicText,
  telescopeFacts,
  zoomRefusal,
} from './sensorText';

describe('integration times (S16e-18)', () => {
  it('reads well from nanoseconds to an hour', () => {
    const cases: [number, string][] = [
      [3e-8, '30.0 ns'],
      [5.2e-6, '5.20 µs'],
      [1.8e-5, '18.0 µs'],
      [9.996e-4, '1.00 ms'],
      [0.003, '3.00 ms'],
      [0.45, '450 ms'],
      [2.7, '2.70 s'],
      [59.96, '1 min 00 s'],
      [173, '2 min 53 s'],
      [3600, '1 h 00 min'],
    ];
    for (const [s, text] of cases) expect(formatExposure(s)).toBe(text);
  });

  it('reads back what it shows, within its rounding, over the whole range', () => {
    for (let s = 1e-13; s < 3600; s *= 1.37) {
      const text = formatExposure(s);
      // Above a minute the seconds are cut off.
      expect(Math.abs(parseExposure(text, text)! / s - 1), text).toBeLessThan(0.017);
    }
  });

  it('takes what people type', () => {
    expect(parseExposure('250us')).toBeCloseTo(250e-6, 12);
    expect(parseExposure('250 μs')).toBeCloseTo(250e-6, 12);
    expect(parseExposure('3ms')).toBeCloseTo(3e-3, 12);
    expect(parseExposure('1/250')).toBe(1 / 250);
    expect(parseExposure('1/250 s', '3.00 ms')).toBe(1 / 250);
    expect(parseExposure('2 min 30 s')).toBe(150);
    expect(parseExposure('1h')).toBe(3600);
    // A bare number is in the unit shown.
    expect(parseExposure('5', '3.00 ms')).toBeCloseTo(5e-3, 12);
    expect(parseExposure('5', '30.0 µs')).toBeCloseTo(5e-6, 15);
    expect(parseExposure('5', '2 min 53 s')).toBe(5);
    expect(parseExposure('5')).toBe(5);
    for (const bad of ['', 'long', '1/0', '3 km']) expect(parseExposure(bad), bad).toBeNull();
  });

  it('refuses what no exposure is', () => {
    expect(exposureRefusal(3600, 0.5)).toBeNull();
    expect(exposureRefusal(3601, 0.5)).toBe('At most 1 h 00 min');
    expect(exposureRefusal(0.5, 0.5)).toBeNull();
    for (const s of [0, -1, NaN, 0.4])
      expect(exposureRefusal(s, 0.5)).toBe("At least 500 ms, this camera's shortest");
    // As each camera's own is shown, it can be typed.
    for (const { cameras } of TELESCOPES)
      for (const { shortest } of Object.values(cameras))
        expect(exposureRefusal(parseExposure(formatExposure(shortest))!, shortest)).toBeNull();
  });

  it('steps by 1, 2, 5 from the camera’s shortest to an hour, and back', () => {
    const shortest = 32e-6;
    const up = [shortest];
    while (up.at(-1)! < 3600) up.push(stepExposure(up.at(-1)!, true, shortest));
    expect(up.slice(0, 5).map(formatExposure)).toEqual([
      '32.0 µs',
      '50.0 µs',
      '100 µs',
      '200 µs',
      '500 µs',
    ]);
    expect(up.at(-2)).toBeCloseTo(2000, 6);
    expect(up).toHaveLength(26);
    const down = [3600];
    while (down.at(-1)! > shortest) down.push(stepExposure(down.at(-1)!, false, shortest));
    expect(down).toHaveLength(26);
    expect(stepExposure(3600, true, shortest)).toBe(3600);
    expect(stepExposure(0.003, true, shortest)).toBeCloseTo(0.005, 12);
    expect(stepExposure(0.003, false, shortest)).toBeCloseTo(0.002, 12);
  });

  it('puts dark filters in and out one by one, and says what they pass', () => {
    const open = { seconds: 2 };
    const one = stepDarkFilters(open, true)!;
    expect(one).toEqual({ seconds: 2, darkFilters: 1 });
    expect(stepDarkFilters(one, false)).toEqual(open);
    expect(stepDarkFilters(open, false)).toBeNull();
    let most = one;
    for (let next: typeof one | null = one; next; next = stepDarkFilters(next, true)) most = next;
    expect(most.darkFilters).toBe(12);
    expect(darkFiltersText(open)).toBe('none');
    expect(darkFiltersText(one)).toBe('1, which passes 1/10 of the light');
    expect(darkFiltersText({ seconds: 1, darkFilters: 3 })).toBe('3, which pass 1/1000 of the light'); // prettier-ignore
    expect(darkFiltersText(most)).toBe('12, which pass 10⁻¹² of the light');
  });
});

describe('the automatic exposure (step 14c)', () => {
  const h = histogramOf([0], 65_000);
  const text = (end: AutoEnd, burns: 'star' | 'lava' | null = null, marked = false) =>
    autoText(
      {
        exposure: { seconds: 2 },
        stack: { exposure: { seconds: 2 }, subframes: 1, filters: 1 },
        auto: { end, burns },
        stretch: { black: 0, white: 1, curve: 'linear' },
        histograms: [h],
      },
      marked,
    );
  it('says what ended it, and what it leaves to burn out', () => {
    expect(text('full')).toBe('2.00 s, for the brightest part to be just under full');
    expect(text('full', 'lava')).toBe(
      '2.00 s, for the brightest ground to be just under full. Lava is left to burn out',
    );
    expect(text('smear')).toBe('2.00 s, as longer would smear what is seen by over a pixel');
    expect(text('nothing', null, true)).toBe(
      '2.00 s, as there is nothing to see in the marked part, however long it takes',
    );
    expect(autoText(null, true)).toContain('the brightest of the marked part');
  });
});

describe('angles on the sky', () => {
  it('reads in degrees, minutes or seconds, and back', () => {
    const deg = Math.PI / 180;
    expect(formatSkyAngle(60 * deg)).toBe('60.0°');
    expect(formatSkyAngle(0.045 * deg)).toBe('2.70′');
    expect(formatSkyAngle((0.0577 / 3600) * deg)).toBe('0.0577″');
    for (let a = 1e-9; a < 1; a *= 1.7) {
      const text = formatSkyAngle(a);
      expect(parseSkyAngle(text)! / a, text).toBeCloseTo(1, 1);
      expect(parseSkyAngle(text.slice(0, -1), text)).toBe(parseSkyAngle(text));
    }
    expect(parseSkyAngle("20'")).toBeCloseTo((20 / 60) * deg, 12);
    expect(parseSkyAngle('3"')).toBeCloseTo((3 / 3600) * deg, 12);
    expect(parseSkyAngle('1.5 deg')).toBeCloseTo(1.5 * deg, 12);
    for (const bad of ['', '0', 'wide', '3 km']) expect(parseSkyAngle(bad), bad).toBeNull();
  });
});

describe('telescopes and sensors', () => {
  it('gives a reason for each sensor a telescope lacks, and none for one it has', () => {
    for (const t of TELESCOPES) {
      for (const s of Object.values(SENSORS)) {
        const refusal = sensorRefusal(t, s);
        expect(refusal === null, `${t.id} ${s.id}`).toBe(t.sensors.includes(s.id));
      }
    }
    expect(sensorRefusal(telescopeById('hubble-class'), SENSORS.thermal)).toBe(
      "Its own warmth would drown the world's: it needs optics under 120 K, and these are at 294 K",
    );
    expect(sensorRefusal(telescopeById('close-range-camera'), SENSORS.eye)).toBe(
      'The close-range camera has no eyepiece',
    );
    expect(sensorRefusal(telescopeById('webb-class'), SENSORS.eye)).toContain('gold mirrors');
  });

  it('has words for every sensor, filter, curve and balance', () => {
    for (const s of Object.values(SENSORS)) {
      expect(SENSOR_HINT[s.id]).not.toBe('');
      for (const f of s.filters) expect(filterHint(s, f)).not.toBe('');
    }
    expect(filterHint(SENSORS.ccd, 'red')).toBe('Light from 595 to 690 nm');
    expect(filterHint(SENSORS.ccd, 'clear')).toBe('All the light from 400 to 690 nm');
    expect(bandText(SENSORS.thermal, FILTERS.clear)).toBe('8 to 12 µm');
    expect(CURVES.map((c) => c.id)).toEqual(['linear', 'log']);
    expect(BALANCES.map((b) => b.label)).toEqual([
      'To the star',
      'As counted',
      'Each band on its own',
    ]);
  });

  it('gives a span in a unit that suits it', () => {
    const km = (d: number) => `${d.toFixed(1)} km`;
    const text = (d: number) => formatSpan(d, km);
    expect([130, 1, 0.9996, 0.64, 1.3e-3, 4.35e-5, 9.996e-6, 2e-6, 3e-7].map(text)).toEqual([
      '130.0 km',
      '1.0 km',
      '1.0 km',
      '640 m',
      '1.30 m',
      '4.35 cm',
      '1.00 cm',
      '2.00 mm',
      '0.300 mm',
    ]);
  });

  it('gives the facts of the Hubble class looking at the Moon', () => {
    const target = { name: 'Moon', distance: 400_000 };
    const km = (d: number) => `${d.toFixed(3)} km`;
    expect(telescopeFacts(telescopeById('hubble-class'), SENSORS.ccd, 'green', target, km)).toEqual(
      [
        ['Aperture', '2.4 m'],
        ['Finest detail', '0.0561″'],
        ['…at Moon', '109 m'],
        ['Optics', 'Not cooled, 294 K'],
        ['A pixel', '0.0395″'],
        ['A frame', '2.70′ × 2.70′'],
        ['Shortest exposure', '500 ms'],
      ],
    );
  });
});

describe('temperatures (step 13)', () => {
  it('reads them in kelvin, and refuses a scale that goes nowhere', () => {
    expect(parseTemperature('288 K')).toBe(288);
    expect(parseTemperature('95.5k')).toBe(95.5);
    for (const bad of ['', '-5', '20 °C']) expect(parseTemperature(bad), bad).toBeNull();
    expect(scaleRefusal({ from: 95, to: 385 })).toBeNull();
    expect(scaleRefusal({ from: 300, to: 300 })).toBe('The coldest has to be under the hottest');
    expect(scaleRefusal({ from: 5, to: 300 })).toBe('At least 20 K');
    expect(scaleRefusal({ from: 95, to: 9000 })).toBe('At most 6500 K');
    const heat = { from: 95.4, to: 384.2, coldest: 95.4, hottest: 384.2, least: 80, most: 400 };
    expect(scaleRefusal(firstScale(heat))).toBeNull();
    expect(firstScale(heat)).toEqual({ from: 95, to: 385 });
    expect(scaleRefusal(firstScale(undefined))).toBeNull();
  });
  it('marks a scale at round temperatures, a few of them', () => {
    expect(scaleTicks({ from: 95, to: 385 })).toEqual([100, 200, 300]);
    expect(scaleTicks({ from: 215, to: 238 })).toEqual([215, 220, 225, 230, 235]);
    for (const [from, to] of [
      [20, 21],
      [100, 105],
      [60, 99],
      [300, 2400],
      [20, 6500],
    ] as const) {
      const ticks = scaleTicks({ from, to });
      expect(ticks.length, `${from} to ${to}`).toBeGreaterThanOrEqual(2);
      expect(ticks.length, `${from} to ${to}`).toBeLessThanOrEqual(7);
    }
  });
  it('says what was lost in the grain and what filled a pixel', () => {
    const read = { least: 118, most: 407 };
    expect(heatRows({ ...read, coldest: 118.3, hottest: 384 })).toEqual([
      ['Coldest', 'under 118 K'],
      ['Hottest', '384 K'],
      ['Counts from', '118 K to 407 K'],
    ]);
    expect(heatRows({ ...read, coldest: null, hottest: null })[1]![1]).toBe('none over 118 K');
    expect(heatRows({ ...read, coldest: 200, hottest: 407 })[1]![1]).toBe('over 407 K');
  });
  it('the facts say how bright its own warmth is, and that the limit on warm optics is assumed', () => {
    const rows = telescopeFacts(
      telescopeById('webb-class'),
      SENSORS.thermal,
      'clear',
      null,
      String,
    );
    expect(rows.at(-2)![0]).toBe('Own warmth');
    expect(rows.at(-2)![1]).toMatch(/^as bright as 4\d(\.\d)? K$/);
    expect(rows.at(-1)).toEqual(['Heat needs optics', 'under 120 K (assumed)']);
  });
});

describe('zoom', () => {
  const limits = { min: 1e-6, max: 1e-3 };
  const at = (field: number) => ({ field, offset: [0, 0] as const });
  const on = { telescope: telescopeById('class-30m'), sensor: SENSORS.ccd };
  it('says why it goes no further', () => {
    expect(zoomRefusal(at(1e-4), limits, true, on)).toBeNull();
    expect(zoomRefusal(at(1e-4), limits, false, on)).toBeNull();
    expect(zoomRefusal(at(1e-6), limits, true, on)).toBe('Nearer shows nothing finer');
    expect(zoomRefusal(at(1e-3), limits, false, on)).toContain('As many frames');
    expect(zoomRefusal(at(1e-3), limits, false, { ...on, sensor: SENSORS.eye })).toContain('30 m');
    expect(fieldRefusal(1e-4, limits)).toBeNull();
    expect(fieldRefusal(1e-7, limits)).toBe('At least 0.206″ here');
    expect(fieldRefusal(1, limits)).toBe('At most 3.44′ here');
  });
  it('says how many frames a picture is put together from', () => {
    const hubble = telescopeById('hubble-class');
    const of = (frames: number) =>
      mosaicText(hubble, SENSORS.ccd, at(frames * hubble.cameras.ccd.field.height), 1);
    expect(of(0.9)).toBeNull();
    expect(of(13)).toBe('13 × 13 = 169 frames of 2.70′ × 2.70′');
    expect(mosaicText(hubble, SENSORS.eye, at(0.01), 1)).toBeNull();
  });
  it('gives the magnification', () => {
    expect(magnificationText(at(Math.PI / 180))).toBe('×50.0');
  });
});

describe('the stretch and the histogram', () => {
  it('reads and checks the points', () => {
    expect(formatElectrons(52_000)).toBe('52000 e⁻');
    expect(formatElectrons(2.345)).toBe('2.3 e⁻');
    expect(parseElectrons('52000 e⁻')).toBe(52_000);
    expect(parseElectrons('120')).toBe(120);
    expect(parseElectrons('many')).toBeNull();
    const s = { black: 10, white: 100, curve: 'linear' } as const;
    expect(stretchRefusal(s, 65_000)).toBeNull();
    expect(stretchRefusal({ ...s, black: 100 }, 65_000)).toBe('Black has to be under white');
    expect(stretchRefusal({ ...s, white: 70_000 }, 65_000)).toBe('A pixel holds 65000 e⁻');
    expect(firstStretch(SENSORS.ccd, s)).toBe(s);
    expect(firstStretch(SENSORS.ccd, null).white).toBe(65_000);
  });
  it('says what a picture holds', () => {
    expect(histogramRows(histogramOf([0, 10, 20, 32_500], 65_000))).toEqual([
      ['Darkest', '0 e⁻'],
      ['Mean', '8133 e⁻'],
      ['Brightest', '32500 e⁻, 50% full'],
      ['Saturated', 'none'],
    ]);
    expect(histogramLine(histogramOf([0, 10, 20, 32_500], 65_000))).toBe(
      '0 to 32500 e⁻ · mean 8133 · 50% full',
    );
    expect(histogramLine(histogramOf([0, 90_000], 65_000))).toMatch(/50\.0% saturated$/);
    expect(histogramRows(histogramOf([0, 0, 0, 90_000], 65_000)).at(-1)).toEqual([
      'Saturated',
      '25.0%',
    ]);
  });
});

describe("the eye's rows", () => {
  it('give the magnification, its least and the beam', () => {
    const refractor = telescopeById('refractor-100mm');
    const view = { field: APPARENT_FIELD / 100, offset: [0, 0] as const };
    expect(eyepieceRows(refractor, view).map(([, v]) => v)).toEqual(['×100', '×14.3', '1.00 mm']);
  });
  it('give its state, the light and how much colour is left', () => {
    const values = (light: number, condition: 'settled' | 'dazzled' | 'blind' = 'settled') =>
      eyeRows({ light, condition }).map(([, v]) => v);
    expect(values(4620)).toEqual(['Used to the light', '4620 cd/m²', 'All of it']);
    expect(values(0.0004, 'blind')).toEqual([
      'Blind, until it is used to the dark',
      '4.0 × 10⁻⁴ cd/m²',
      'None: too dim',
    ]);
    expect(values(0.02, 'dazzled')[2]).toBe('Some 20% of it');
    expect(values(0)[1]).toBe('none');
  });
});

describe('exposures in game time (sprint 16e’s step 14d)', () => {
  it('says what one is made of and how far it is', () => {
    expect(stackText({ exposure: { seconds: 0.004 }, subframes: 1, filters: 1 })).toBe('4.00 ms');
    const stack = { exposure: { seconds: 50 }, subframes: 4, filters: 3 };
    expect(stackText(stack)).toBe('3 colours × 4 × 50.0 s = 10 min 00 s');
    expect(progressText({ stack, began: 1000 }, 1210)).toEqual({
      share: 0.35,
      text: 'Exposing, 3 min 30 s of 10 min 00 s: subframe 2 of 4, green',
    });
    // A clock that stands at its beginning, and one past its end.
    expect(progressText({ stack, began: 1000 }, 1000).text).toContain('0 s of');
    expect(progressText({ stack, began: 1000 }, 1e6).share).toBe(1);
  });
});
