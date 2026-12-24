import { describe, expect, it } from 'vitest';
import { calendarFromJd, jdFromSimTime } from '../../foundation/math/time';
import { formatDate } from './format';
import { parseDate, parseDistance, parseDuration, parseShipMass, parseSpeed } from './parse';
import { AUTO_UNITS, UNIT_CHOICES, type UnitPrefs } from '../store/settings';
import { formattersFor } from './useFormat';

describe('parseSpeed', () => {
  it.each([
    ['12', 0.012],
    ['12 m/s', 0.012],
    ['-3.5 m/s', -0.0035],
    ['−3.5m/s', -0.0035],
    ['3.1 km/s', 3.1],
    ['3130.535', 3.130535],
    [' .5 KM/S ', 0.5],
    ['1e3', 1],
  ])('reads %s', (text, kmps) => expect(parseSpeed(text)).toBeCloseTo(kmps, 12));

  it.each(['', 'abc', '3 mph', '1.2.3', '--1'])('rejects %j', (text) =>
    expect(parseSpeed(text)).toBeNull(),
  );
});

describe('parseDuration', () => {
  it.each([
    ['1d 2h 30m', 86_400 + 7200 + 1800],
    ['+90s', 90],
    ['45 min', 2700],
    ['-10 s', -10],
    ['3600', 3600],
    ['1.5h', 5400],
    ['2 days 3 hrs', 2 * 86_400 + 3 * 3600],
  ])('reads %s', (text, s) => expect(parseDuration(text)).toBe(s));

  it.each(['', '+', '1 fortnight', 'h', '1h x', 'abc'])('rejects %j', (text) =>
    expect(parseDuration(text)).toBeNull(),
  );
});

describe('parseDate', () => {
  const epoch = 2_462_502.5; // 2030-01-01 00:00

  it('round-trips formatDate', () => {
    for (const t of [0, 3600, 1234567, -86_400 * 400]) {
      const text = formatDate(calendarFromJd(jdFromSimTime(epoch, t)));
      expect(parseDate(text, epoch)).toBeCloseTo(Math.floor(t), 3);
    }
  });

  it('reads a date alone or without seconds', () => {
    expect(parseDate('2030-01-02', epoch)).toBeCloseTo(86_400, 3);
    expect(parseDate('2030-01-01 01:30', epoch)).toBeCloseTo(5400, 3);
  });

  it.each(['2030-13-01', '2030-01-01 25:00', 'tomorrow', '2030/01/01'])('rejects %j', (text) =>
    expect(parseDate(text, epoch)).toBeNull(),
  );
});

describe('parseDistance and parseAngle (sprint 7)', () => {
  it('reads km, m and AU, and degrees', async () => {
    const { parseDistance, parseAngle } = await import('./parse');
    expect(parseDistance('400')).toBe(400);
    expect(parseDistance('35786 km')).toBe(35_786);
    expect(parseDistance('250000 m')).toBe(250);
    expect(parseDistance('1 AU')).toBe(149_597_870.7);
    expect(parseDistance('−5 km')).toBe(-5);
    expect(parseDistance('far')).toBeNull();
    expect(parseAngle('28.5°')).toBeCloseTo((28.5 * Math.PI) / 180, 15);
    expect(parseAngle('90 deg')).toBeCloseTo(Math.PI / 2, 15);
    expect(parseAngle('x')).toBeNull();
  });
});

describe('units in typed input (S10-23, test 18)', () => {
  const ALL: UnitPrefs[] = [];
  for (const distance of UNIT_CHOICES.distance)
    for (const speed of UNIT_CHOICES.speed)
      for (const mass of UNIT_CHOICES.mass) ALL.push({ distance, speed, mass });

  /** Half a unit in the last shown digit, relative to the shown number. */
  const step = (text: string) => {
    const digits = /\.(\d+)/.exec(text)?.[1]?.length ?? 0;
    return 0.5 * 10 ** -digits;
  };
  const number = (text: string) => text.replace(/\s.*$/, '');
  const scale = (text: string, per: Record<string, number>) => per[text.split(' ')[1]!]!;

  it.each(ALL)('reads back what it shows, typed or bare: %o', (u) => {
    const f = formattersFor(u);
    const KM = { m: 1e-3, km: 1, AU: 149_597_870.7 };
    for (const km of [0.25, 11.08, 6771.4, 384_400, 9_999_999, 2.28e8, 7.78e8]) {
      const shown = km < 1 ? f.closeDistance(km) : f.distance(km);
      const tol = step(shown) * scale(shown, KM);
      expect(Math.abs(f.parseDistance(shown, shown)! - km)).toBeLessThanOrEqual(tol);
      expect(Math.abs(f.parseDistance(number(shown), shown)! - km)).toBeLessThanOrEqual(tol);
    }
    const KMPS = { 'm/s': 1e-3, 'km/s': 1 };
    for (const kmps of [0.0004, -0.012, 0.34, 3.1305, 7.6712]) {
      for (const shown of [f.dv(kmps), f.speed(kmps)]) {
        const tol = step(shown) * scale(shown, KMPS) * (1 + 1e-9);
        const typed = shown.replace('−', '-');
        expect(Math.abs(f.parseSpeed(typed, shown)! - kmps)).toBeLessThanOrEqual(tol);
        expect(Math.abs(f.parseSpeed(number(typed), shown)! - kmps)).toBeLessThanOrEqual(tol);
      }
    }
    const KG = { kg: 1, t: 1000 };
    for (const kg of [250, 5_400, 10_000, 1_320_500]) {
      const shown = f.shipMass(kg);
      const tol = step(shown) * scale(shown, KG);
      expect(Math.abs(f.parseShipMass(shown, shown)! - kg)).toBeLessThanOrEqual(tol);
      expect(Math.abs(f.parseShipMass(number(shown), shown)! - kg)).toBeLessThanOrEqual(tol);
    }
  });

  it('reads a bare number in the unit the field shows', () => {
    const f = formattersFor(AUTO_UNITS);
    expect(f.parseDistance('2', '1.524 AU')).toBeCloseTo(2 * 149_597_870.7, 3);
    expect(f.parseDistance('400', '6771 km')).toBe(400);
    expect(f.parseDistance('200', '150.0 m')).toBeCloseTo(0.2, 12);
    expect(f.parseSpeed('12', '3130.5 m/s')).toBeCloseTo(0.012, 12);
    expect(f.parseSpeed('1.5', '3.1305 km/s')).toBe(1.5);
    expect(f.parseShipMass('3', '1320.5 t')).toBe(3000);
    // With nothing shown (∞, or no field), the setting's unit; auto falls back to km and m/s.
    expect(f.parseDistance('400', '∞')).toBe(400);
    const g = formattersFor({ distance: 'AU', speed: 'km/s', mass: 't' });
    expect(g.parseDistance('1')).toBeCloseTo(149_597_870.7, 3);
    expect(g.parseSpeed('1')).toBe(1);
    expect(g.parseShipMass('1')).toBe(1000);
  });

  it('accepts any unit typed, whatever the field shows', () => {
    const f = formattersFor({ distance: 'AU', speed: 'km/s', mass: 't' });
    expect(f.parseDistance('400 km', '1.524 AU')).toBe(400);
    expect(f.parseDistance('250000 m', '1.524 AU')).toBe(250);
    expect(f.parseDistance('1 au', '6771 km')).toBeCloseTo(149_597_870.7, 3);
    expect(f.parseSpeed('12 m/s', '3.1305 km/s')).toBeCloseTo(0.012, 12);
    expect(f.parseSpeed('3.1 km/s', '12.0 m/s')).toBe(3.1);
    expect(f.parseShipMass('5400 kg', '1320.5 t')).toBe(5400);
    expect(f.parseShipMass('2 t', '5400 kg')).toBe(2000);
    expect(parseDistance('1.5', 'AU')).toBeCloseTo(1.5 * 149_597_870.7, 3);
    expect(parseSpeed('3.1', 'km/s')).toBe(3.1);
    expect(parseShipMass('3', 't')).toBe(3000);
    expect(parseShipMass('3 lb')).toBeNull();
  });
});
