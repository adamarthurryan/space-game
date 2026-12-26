import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../../foundation/math/time';
import { generateSystem } from '../../../generation/systems/generate';
import { rowOf } from '../../../generation/systems/stats';
import { RAW_MATERIAL_IDS } from '../../../foundation/content/materials';
import { diagramX, dotRadius, OVERSCAN, ROW_HEIGHT, rowWindow, scrollToRow } from './browserLayout';
import {
  auText,
  COLUMNS,
  countText,
  diagramText,
  earthMassText,
  LARGEST_COUNT,
  largestSmallBodies,
  makeUpText,
  MATERIAL_GROUPS,
  MIGRATION_SHORT,
  moonLetter,
  moonOrbitText,
  smallBodyCounts,
  starRows,
} from './systemText';

const { summary } = generateSystem({ seed: 'seed-1', epochJd: J2000_JD });
const none = { iron: 0, rock: 0, water: 0, ices: 0, gas: 0 };

describe('the words of the system browser (S14-32 to S14-36)', () => {
  it('has a text for every column', () => {
    const r = { ...rowOf(summary), age: 4.56e8, starMass: 0.3, gasGiants: 2, iceGiants: 1 };
    const text = Object.fromEntries(COLUMNS.map((c) => [c.key, c.text(r)]));
    expect(text).toMatchObject({ seed: 'seed-1', starMass: '0.30', age: '0.46', giants: '3' });
    expect(Object.values(text).every((t) => t !== '' && !t.includes('NaN'))).toBe(true);
    expect(countText(37, 200)).toBe('37 of 200');
  });

  it('says what the diagram shows', () => {
    const r = {
      ...rowOf(summary),
      waterLine: 2.7,
      diagram: {
        planets: [
          { a: 0.05, radius: 1, kind: 'rocky' as const, surface: 'molten' as const, moons: 0 },
          { a: 5.2, radius: 11, kind: 'gas-giant' as const, surface: 'gaseous' as const, moons: 1 },
        ],
        belts: [{ group: 'inner-belt' as const, inner: 2.1, outer: 3.3 }],
      },
    };
    expect(diagramText(r)).toBe(
      'Planets: lava world 0.050 AU, gas giant 5.20 AU with 1 moon. Inner belt 2.10 to 3.30 AU. Water line 2.70 AU',
    );
    expect(diagramText({ ...r, diagram: { planets: [], belts: [] } })).toBe(
      'No planets. Water line 2.70 AU',
    );
  });

  it('gives a make-up by share, largest first, and masses to three figures', () => {
    expect(makeUpText({ ...none, rock: 6, water: 3, iron: 0.95, ices: 0.05 })).toBe(
      '60% rock, 30% water, 10% iron',
    );
    expect(earthMassText({ ...none, gas: 317.8 })).toBe('318 M⊕');
    expect(earthMassText({ ...none, rock: 5, iron: 0.6 })).toBe('5.60 M⊕');
    expect(auText(0.0123)).toBe('0.012 AU');
  });

  it("describes a moon by its letter and orbit, and says when it goes against the planet's spin", () => {
    const moon = { ...summary.moons[0]!, name: 'Tavira III b', a: 12.34 };
    expect(moonLetter(moon)).toBe('b');
    expect(moonOrbitText(moon, 0.321, true)).toBe('12.3 planet radii, e 0.32, backward');
    expect(moonOrbitText(moon, 0, false)).toBe('12.3 planet radii, e 0.00');
  });

  it('lists the largest small bodies and counts them all', () => {
    const largest = largestSmallBodies(summary);
    expect(largest).toHaveLength(LARGEST_COUNT);
    const radii = summary.smallBodies.map((b) => b.radius).sort((p, q) => q - p);
    expect(largest.map((b) => b.radius)).toEqual(radii.slice(0, LARGEST_COUNT));
    const counts = { ...summary.counts, asteroids: 30, dwarfPlanets: 1, comets: 0 };
    expect(smallBodyCounts({ ...summary, counts })).toBe('30 asteroids, 1 dwarf planet');
    expect(Object.fromEntries(starRows(summary))['Migration']).toBeTruthy();
  });
});

describe('the layout of the table and the diagram (S14-31, S14-35)', () => {
  it('draws the rows in view and a few more, within the list', () => {
    expect(rowWindow(0, 10 * ROW_HEIGHT, 1000)).toEqual({ first: 0, end: 10 + OVERSCAN });
    expect(rowWindow(100 * ROW_HEIGHT + 1, 10 * ROW_HEIGHT, 1000)).toEqual({
      first: 100 - OVERSCAN,
      end: 111 + OVERSCAN,
    });
    expect(rowWindow(990 * ROW_HEIGHT, 10 * ROW_HEIGHT, 1000).end).toBe(1000);
    // Scrolled past the end of a list that got shorter.
    expect(rowWindow(990 * ROW_HEIGHT, 280, 3)).toEqual({ first: 3, end: 3 });
  });

  it('scrolls only as far as a row needs', () => {
    const height = 10 * ROW_HEIGHT;
    expect(scrollToRow(5, 0, height)).toBe(0);
    expect(scrollToRow(10, 0, height)).toBe(ROW_HEIGHT);
    expect(scrollToRow(2, 5 * ROW_HEIGHT, height)).toBe(2 * ROW_HEIGHT);
  });

  it('puts 1 AU in the middle of a logarithmic scale that stops at 0.01 and 100 AU', () => {
    expect(diagramX(1)).toBeCloseTo(50);
    expect(diagramX(10) - diagramX(1)).toBeCloseTo(diagramX(100) - diagramX(10));
    expect(diagramX(0.001)).toBe(diagramX(0.01));
    expect(diagramX(500)).toBe(diagramX(100));
    expect(diagramX(0)).toBeGreaterThan(0);
    expect(dotRadius(11)).toBeGreaterThan(dotRadius(1));
    expect(dotRadius(100)).toBe(7);
  });
});

describe('the Materials column (S16-28)', () => {
  it('groups the 15 materials ices, rock, concentrated, in their order', () => {
    expect(MATERIAL_GROUPS.map((g) => g.length)).toEqual([5, 4, 6]);
    expect(MATERIAL_GROUPS.flat()).toEqual(RAW_MATERIAL_IDS);
  });

  it('gives the migration a word, so the column fits', () => {
    expect(Object.values(MIGRATION_SHORT).every((w) => w.length <= 5)).toBe(true);
  });
});
