import { describe, expect, it } from 'vitest';
import { FILTERS, SENSORS, TELESCOPES } from './telescopes';

describe('the telescopes', () => {
  it('have an id of their own, sane figures and a source', () => {
    expect(new Set(TELESCOPES.map((t) => t.id)).size).toBe(TELESCOPES.length);
    for (const t of TELESCOPES) {
      expect(t.source, t.id).not.toBe('');
      expect(t.aperture, t.id).toBeGreaterThan(0.01);
      expect(t.aperture, t.id).toBeLessThanOrEqual(30);
      expect(t.field.width, t.id).toBeLessThan(0.1);
      expect(t.field.height, t.id).toBeGreaterThan(1e-4);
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

  it('pass every filter of their light sensors', () => {
    for (const { id, range, sensors } of TELESCOPES) {
      if (!sensors.includes('ccd') && !sensors.includes('eye')) continue;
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
