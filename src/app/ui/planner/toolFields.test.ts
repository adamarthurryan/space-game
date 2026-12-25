import { beforeEach, describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { DEG } from '../../../foundation/math/units';
import { defaultParams, startOrbit, whenChoices } from './toolFields';
import { burnLine, nodeLine, readoutLines } from './toolText';

let w = createSandboxWorld();
beforeEach(() => {
  w = createSandboxWorld();
});

describe('tool fields (S7-22)', () => {
  it('defaults from Kestrel’s circular 400 km, 51.6° orbit', () => {
    const o = startOrbit(w, 'ship-1')!;
    expect(o.circular).toBe(true);
    expect(o.i / DEG).toBeCloseTo(51.6, 6);
    expect(defaultParams(w, 'ship-1', 'change-ap')).toEqual({
      tool: 'change-ap',
      altitude: 400,
      when: { after: 600 },
    });
    expect(defaultParams(w, 'ship-1', 'change-inclination')).toMatchObject({
      when: 'soonest-node',
    });
    expect(defaultParams(w, 'ship-1', 'hohmann')).toEqual({
      tool: 'hohmann',
      capture: true,
      periapsis: 300,
    });
    const choices = whenChoices('circularise', o);
    expect(choices.find((c) => c.key === 'next-pe')!.disabled).toBe('Circular orbit');
    expect(whenChoices('change-inclination', o).find((c) => c.key === 'after')!.disabled).toMatch(
      /equator plane/,
    );
  });

  it('formats node lines and readouts', () => {
    expect(
      nodeLine({ t: 3600, dv: { prograde: 0.1, normal: 0, radial: 0 }, label: 'Burn' }, 0),
    ).toBe('Burn · in 1 h 00 min · 100.0 m/s');
    expect(
      burnLine({ tStart: 3500, tEnd: 3790, duration: 290, dv: 3.1414, correction: 0.0112 }, 0),
    ).toBe(
      'Burn in 58 min 20 s → 1 h 03 min (4 min 50 s) · 3141.4 m/s, +11.2 m/s for the finite burn',
    );
    const lines = readoutLines(
      {
        readouts: [
          { key: 'A', value: 400, unit: 'km' },
          { key: 'B', value: Math.PI / 4, unit: 'rad' },
          { key: 'C', value: 86_400, unit: 'date' },
        ],
        warnings: [],
      },
      w.system.epochJd,
      0,
    );
    expect(lines[0]).toEqual(['A', '400.0 km']);
    expect(lines[1]).toEqual(['B', '45.00°']);
    expect(lines[2]![1]).toMatch(/^2030-01-02 .*\(in 1 d 00 h\)$/);
  });
});
