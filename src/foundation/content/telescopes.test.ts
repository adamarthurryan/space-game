import { describe, expect, it } from 'vitest';
import { FILTERS, filtersOf, SENSORS, TELESCOPES } from './telescopes';

describe('the telescopes', () => {
  it('have an id of their own, sane figures and a source', () => {
    expect(new Set(TELESCOPES.map((t) => t.id)).size).toBe(TELESCOPES.length);
    for (const t of TELESCOPES) {
      expect(t.source, t.id).not.toBe('');
      expect(t.aperture, t.id).toBeGreaterThan(0.01);
      expect(t.aperture, t.id).toBeLessThanOrEqual(30);
      expect(t.sensors.length, t.id).toBeGreaterThan(0);
    }
  });

  it('run from the smallest to the largest', () => {
    const apertures = TELESCOPES.map((t) => t.aperture);
    expect(apertures).toEqual([...apertures].sort((a, b) => a - b));
  });

  it('carry the thermal sensor just where the optics are cold enough and pass its band', () => {
    const { needsBelow, range } = SENSORS.thermal;
    for (const t of TELESCOPES) {
      const fits = t.opticsTemperature < needsBelow! && t.range[1] >= range[1];
      expect(t.sensors.includes('thermal'), t.id).toBe(fits);
    }
  });

  it('have a camera for each sensor but the eye, of some megapixels at the least, and a source for it', () => {
    for (const t of TELESCOPES) {
      expect(t.camerasSource, t.id).not.toBe('');
      expect(Object.keys(t.cameras).sort(), t.id).toEqual(
        t.sensors.filter((s) => s !== 'eye').sort(),
      );
      for (const { field, pixel, shortest } of Object.values(t.cameras)) {
        expect(field.width, t.id).toBeLessThan(0.1);
        expect(field.height, t.id).toBeGreaterThan(1e-4);
        expect(field.height / pixel, t.id).toBeGreaterThan(200);
        expect(shortest, t.id).toBeGreaterThan(1e-5);
        expect(shortest, t.id).toBeLessThan(20);
      }
    }
  });

  it('of gold pass no green or blue: the Webb class has the red filter alone, and no eye', () => {
    const webb = TELESCOPES.find((t) => t.id === 'webb-class')!;
    expect(webb.sensors).toEqual(['ccd', 'thermal']);
    expect(filtersOf(webb, SENSORS.ccd)).toEqual(['red']);
    expect(filtersOf(webb, SENSORS.thermal)).toEqual(['clear']);
    for (const t of TELESCOPES.filter((t) => t !== webb))
      expect(filtersOf(t, SENSORS.ccd), t.id).toEqual(SENSORS.ccd.filters);
  });

  it('with an eyepiece pass every filter', () => {
    for (const { id, range, sensors } of TELESCOPES) {
      if (!sensors.includes('eye')) continue;
      for (const { centre, width } of Object.values(FILTERS)) {
        expect(range[0], id).toBeLessThanOrEqual((centre - width / 2) * (1 + 1e-9));
        expect(range[1], id).toBeGreaterThanOrEqual(centre + width / 2);
      }
    }
  });
});

describe('the sensors and filters', () => {
  it('are kept under their own ids, and name only filters there are', () => {
    for (const [id, sensor] of Object.entries(SENSORS)) {
      expect(sensor.id).toBe(id);
      for (const f of sensor.filters) expect(FILTERS[f]).toBeDefined();
    }
    for (const [id, filter] of Object.entries(FILTERS)) expect(filter.id).toBe(id);
  });
});
