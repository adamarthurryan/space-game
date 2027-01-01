import { describe, expect, it } from 'vitest';
import { J2000_JD } from '../../../foundation/math/time';
import { findSystem } from '../../../generation/systems/findSystem';
import { generateSystem } from '../../../generation/systems/generate';
import { rowOf } from '../../../generation/systems/stats';
import type { PlanetFacts } from '../../../model/system/record';
import { RAW_MATERIAL_IDS } from '../../../foundation/content/materials';
import {
  beltOpacity,
  diagramX,
  dotRadius,
  OVERSCAN,
  ROW_HEIGHT,
  rowWindow,
  scrollToRow,
} from './browserLayout';
import {
  auText,
  backgroundLines,
  backgroundText,
  beltLines,
  COLUMNS,
  COMPANION_COLUMN,
  companionRows,
  countText,
  diagramText,
  earthMassText,
  evolvedNotes,
  kozaiText,
  LARGEST_COUNT,
  largestSmallBodies,
  makeUpText,
  MATERIAL_GROUPS,
  MIGRATION_SHORT,
  moonLetter,
  moonOrbitText,
  ringsText,
  smallBodyCounts,
  starRows,
} from './systemText';
import { roughCount } from '../panels/beltText';

const { summary } = generateSystem({ seed: 'seed-1', epochJd: J2000_JD }).record;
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
          {
            a: 0.05,
            radius: 1,
            kind: 'rocky' as const,
            surface: 'molten' as const,
            moons: 0,
            rings: null,
          },
          {
            a: 5.2,
            radius: 11,
            kind: 'gas-giant' as const,
            surface: 'gaseous' as const,
            moons: 1,
            rings: null,
          },
        ],
        belts: [{ group: 'inner-belt' as const, inner: 2.1, outer: 3.3, mass: null, icy: false }],
        swallowed: [],
      },
    };
    expect(diagramText(r)).toBe(
      'Planets: lava world 0.050 AU, gas giant 5.20 AU with 1 moon. Rocky belt 2.10 to 3.30 AU. Water line 2.70 AU',
    );
    expect(diagramText({ ...r, diagram: { planets: [], belts: [], swallowed: [] } })).toBe(
      'No planets. Water line 2.70 AU',
    );
  });

  it('says it of an evolved star, what it swallowed, bright rings and a companion (S16b-29)', () => {
    const { kind, surface } = { kind: 'gas-giant' as const, surface: 'gaseous' as const };
    const r = {
      ...rowOf(summary),
      waterLine: 2.7,
      starPhase: 'red-giant' as const,
      companion: { type: 'K' as const, a: 280.6, e: 0.2, massRatio: 0.7, stableLimit: 60 },
      diagram: {
        planets: [
          { a: 5.2, radius: 11, kind, surface, moons: 2, rings: 'bright' as const },
          { a: 9, radius: 11, kind, surface, moons: 0, rings: 'faint' as const },
        ],
        belts: [],
        swallowed: [0.1, 0.4],
      },
    };
    expect(diagramText(r)).toBe(
      'The star is a red giant. Planets: gas giant 5.20 AU with 2 moons and bright rings, gas giant 9.00 AU. Swallowed planets: 0.10 AU, 0.40 AU. Water line 2.70 AU. Companion star K (orange dwarf), 281 AU away',
    );
    const text = Object.fromEntries(COLUMNS.map((c) => [c.key, c.text(r)]));
    expect(text['starType']).toBe(`${r.starType} giant`);
    expect(COMPANION_COLUMN.text(r)).toBe('K 281');
    expect(COMPANION_COLUMN.text({ ...r, companion: null })).toBe('—');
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

  it("gives an evolved star's figures today, not the main sequence's (S16b-11)", () => {
    const late = {
      phase: 'red-giant' as const,
      turnoff: 9e9,
      luminosity: 1930,
      radius: 147,
      temperature: 3153,
      mass: 0.829,
    };
    const giant = { ...summary, star: { ...summary.star, late } };
    expect(Object.fromEntries(starRows(giant))).toMatchObject({
      'Spectral type': 'G (red giant)',
      Mass: '0.829 M☉',
      Radius: '147 R☉ (0.68 AU)',
      Luminosity: '1930 L☉',
      Temperature: '3153 K',
    });
    expect(Object.fromEntries(starRows(summary))).toMatchObject({
      'Spectral type': 'G (yellow dwarf)',
      Radius: `${summary.star.radius.toPrecision(3)} R☉`,
    });
  });

  it('tells what an evolved star did, and where water thawed (S16b-15, S16b-29)', () => {
    expect(evolvedNotes(summary)).toEqual([]);
    const gone = (role: 'planet' | 'moon' | 'small-body', n: number) =>
      Array.from({ length: n }, (_, k) => ({ id: `${role}${k}`, name: '', role, a: 1, time: 1 }));
    const [first, second] = summary.planets as [PlanetFacts, PlanetFacts];
    const giant = {
      ...summary,
      star: { ...summary.star, late: { ...summary.star, phase: 'red-giant' as const, turnoff: 1 } },
      swallowed: [...gone('planet', 1), ...gone('small-body', 2)],
      planets: [
        { ...first, name: 'Goka I', kind: 'sub-neptune' as const },
        { ...second, name: 'Goka II', kind: 'icy' as const },
      ],
      thawed: [first.id],
    };
    expect(evolvedNotes(giant)).toEqual([
      'The star is past its prime and has swollen into a red giant',
      'It swallowed 1 planet and 2 small bodies',
      'Its heat thawed the water under the hydrogen of Goka I',
    ]);
    expect(evolvedNotes({ ...giant, thawed: [second.id] })[2]).toBe(
      'Its heat thawed the ice of Goka II',
    );
  });

  it('describes the asteroids outside the belts (step 16e of sprint 16c)', () => {
    const facts = {
      inner: 5,
      outer: 5.4,
      mass: 6e19,
      counts: { over1km: 72_100, over10km: 555, over100km: 1 },
      composition: { stony: 0.038, carbonaceous: 0.96, metal: 0.002, icy: 0 },
    };
    const trojans = { ...facts, kind: 'trojans' as const, planetId: 'p5' };
    expect(backgroundText(trojans, (id) => `Tavira ${id}`)).toBe('Trojans of Tavira p5, 5.20 AU');
    expect(backgroundLines(trojans)).toEqual([
      '> 1 km radius: 72,000 · > 100 km: 1',
      '1.0 × 10⁻⁵ M⊕ · 96% carbon-rich, 4% stony, 0.2% metal',
    ]);
    const scattered = {
      ...facts,
      kind: 'scattered' as const,
      outer: 200,
      counts: { over1km: 26_000_000, over10km: 9, over100km: 0 },
      amongPlanets: 35_028,
    };
    expect(backgroundText(scattered, String)).toBe('Scattered 5.00 to 200.00 AU');
    expect(backgroundLines(scattered)[0]).toBe(
      '> 1 km radius: 26 million (35,000 among the planets)',
    );
  });

  it('describes a companion, rings and what a belt holds (S16b-29)', () => {
    expect(companionRows(summary)).toBeNull();
    expect(kozaiText(summary)).toBeNull();
    const {
      record: { summary: binary },
    } = findSystem(
      'a companion that stretched a planet’s orbit',
      (g) => g.record.summary.star.companion && kozaiText(g.record.summary) !== null,
    );
    expect(Object.fromEntries(companionRows(binary)!)).toMatchObject({
      Name: `${binary.name} B`,
      'Spectral type': expect.stringMatching(/^[MKGF] \(.+\)$/),
    });
    expect(kozaiText(binary)).toMatch(
      new RegExp(`^${binary.name} B stretched the orbits? of ${binary.name} [IVX]+`),
    );
    const rings = {
      planetId: 'p',
      origin: 'torn-moon' as const,
      kind: 'bright' as const,
      composition: 'ice' as const,
      inner: 1.3 * 6371 * 9,
      outer: 2.4 * 6371 * 9,
      mass: 1e19,
      opticalDepth: 1,
    };
    expect(ringsText(rings, { radius: 9 })).toBe('Bright ice rings, 1.3 to 2.4 planet radii');
    const belt = { group: 'inner-belt' as const, inner: 2, outer: 3 };
    const population = {
      kind: 'asteroid' as const,
      eccentricity: 0.1,
      inclination: 0.1,
      mass: 4.4e20,
      counts: { over1km: 2_840_000, over10km: 900, over100km: 7 },
      largestRadius: 470,
      composition: { stony: 0.33, carbonaceous: 0.62, metal: 0.05, icy: 0 },
    };
    expect(beltLines({ ...belt, population }, (km) => `${km} km`)).toEqual([
      '7.4 × 10⁻⁵ M⊕ · largest radius 470 km',
      '> 1 km radius: 2.8 million · > 100 km: 7',
      '62% carbon-rich, 33% stony, 5% metal',
    ]);
    expect(beltLines(belt, String)).toEqual([]);
    expect([5_934, 999_999, 1.42e9].map(roughCount)).toEqual(['5,900', '1 million', '1.4 billion']);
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

  it('shades a belt by the logarithm of its mass (S16b-29)', () => {
    expect(beltOpacity(null)).toBeCloseTo(0.25);
    expect(beltOpacity(1e-9)).toBeCloseTo(0.25);
    expect(beltOpacity(10)).toBeCloseTo(0.85);
    expect(beltOpacity(1e-2) - beltOpacity(1e-3)).toBeCloseTo(
      beltOpacity(1e-3) - beltOpacity(1e-4),
    );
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
