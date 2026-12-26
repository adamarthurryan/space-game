import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { formatDistance } from '../format';
import { beltRows, ringRows } from './beltText';

const sys = createSandboxWorld().system;

describe('beltText (S16b-26, S16b-27)', () => {
  it("gives a belt's facts", () => {
    const rows = Object.fromEntries(beltRows(sys.belts![0]!, formatDistance));
    expect(rows).toMatchObject({
      'Inner edge': '2.100 AU',
      'Outer edge': '3.300 AU',
      'Total mass': '4.0 × 10⁻⁴ M⊕',
      'Over 1 km radius': '600,000',
      'Over 100 km': '22',
      'Made of': '75% carbon-rich, 17% stony, 8% metal',
      'Typical eccentricity': '0.15',
    });
  });

  it("gives a planet's rings: kind, make-up, span and mass", () => {
    const { rings, radius } = sys.bodies['saturn']!;
    expect(ringRows(rings!, radius)).toEqual([
      ['Rings', 'Bright, ice'],
      ['Rings span', '1.3 to 2.3 radii'],
      ['Rings mass', '1.500 × 10¹⁹ kg'],
    ]);
  });
});
