import { describe, expect, it } from 'vitest';
import { AU_KM, DEG } from '../../foundation/math/units';
import { getBody, type BodySystem, type StarInfo, type WorldFacts } from '../system/body';
import { circularSystem, testWorlds } from '../system/testSystem';
import {
  auroraColours,
  auroraOf,
  fieldStrength,
  hasField,
  ovalSize,
  polesOf,
  standoff,
  windPressure,
} from './aurora';

const SUN: StarInfo = { type: 'G', luminosity: 1, temperature: 5772 };
const AGE = 4.57e9;

const { earth } = testWorlds();
const live: WorldFacts = {
  ...earth,
  traits: [
    ...earth.traits.filter((t) => t !== 'dead-field' && t !== 'magnetic-field'),
    'magnetic-field',
  ],
};
/** A system whose planet has these facts and turns once in so many hours. */
function systemWith(world: WorldFacts, dayHours = 24, au = 1): BodySystem {
  const system = structuredClone(circularSystem());
  const planet = getBody(system, 'planet');
  planet.world = world;
  planet.rotation = {
    pole: { poleRa: 0, poleDec: Math.PI / 2 },
    w0: 0,
    wRate: (2 * Math.PI) / (dayHours * 3600),
  };
  planet.orbit = { ...planet.orbit!, a: au * AU_KM };
  return system;
}

describe('aurorae: who has one (sprint 16d, step 9b)', () => {
  it('needs a live field and air to shine in', () => {
    expect(auroraOf(systemWith(live), 'planet')).not.toBeNull();
    const none = { ...live, traits: [] };
    expect(auroraOf(systemWith(none), 'planet')).toBeNull();
    expect(auroraOf(systemWith({ ...live, traits: ['dead-field'] }), 'planet')).toBeNull();
    const air = (pressure: number, main: WorldFacts['atmosphere']['main']) =>
      auroraOf(
        systemWith({ ...live, atmosphere: { pressure, main, gases: {}, oxygen: false } }),
        'planet',
      );
    expect(air(0, 'none')).toBeNull();
    // Too thin to stop the electrons, and just thick enough.
    expect(air(1e-9, 'carbon-dioxide')).toBeNull();
    expect(air(1e-6, 'carbon-dioxide')).not.toBeNull();
  });

  it('takes a hydrogen envelope to have a field, which the facts say nothing of', () => {
    expect(hasField({ ...live, traits: [], surface: 'gaseous' })).toBe(true);
    expect(hasField({ ...live, traits: [], surface: 'hycean' })).toBe(true);
  });

  it('gives none to a star or a made-up body without facts', () => {
    const system = circularSystem();
    expect(auroraOf(system, system.rootId)).toBeNull();
    expect(auroraOf(system, 'planet')).toBeNull();
  });
});

describe('aurorae: size, strength and place', () => {
  it("sizes an Earth's ring as the Earth's, and wider for a weaker field or a stronger wind", () => {
    expect(ovalSize(standoff(0.298, 1)) / DEG).toBeCloseTo(23, 0);
    expect(ovalSize(standoff(0.1, 1))).toBeGreaterThan(ovalSize(standoff(0.298, 1)));
    expect(ovalSize(standoff(0.298, 50))).toBeGreaterThan(ovalSize(standoff(0.298, 1)));
    expect(ovalSize(standoff(1e-6, 1e4))).toBeLessThan(Math.PI / 3);
  });

  it("gives an Earth-like world about the Earth's field, and a slow one a weak field", () => {
    const quick = fieldStrength(systemWith(live), 'planet');
    expect(quick).toBeGreaterThan(0.2);
    expect(quick).toBeLessThan(0.45);
    expect(fieldStrength(systemWith(live, 1000), 'planet')).toBeLessThan(quick / 10);
  });

  it('shines more nearer the star', () => {
    const at = (au: number) => auroraOf(systemWith(live, 24, au), 'planet')!;
    expect(at(0.3).strength).toBeGreaterThan(2 * at(1).strength);
    expect(at(0.3).ovals[0].size).toBeGreaterThan(at(1).ovals[0].size);
  });

  it("has the wind thin with distance and age, and a red giant's blow hard", () => {
    expect(windPressure(SUN, AGE, 1)).toBeCloseTo(1);
    expect(windPressure(SUN, AGE, 5.2)).toBeCloseTo(1 / 5.2 ** 2);
    expect(windPressure(SUN, 5e8, 1)).toBeGreaterThan(3);
    const giant: StarInfo = { type: 'K', luminosity: 500, temperature: 4200, phase: 'red-giant' };
    expect(windPressure(giant, 1e10, 1)).toBeGreaterThan(1000);
    // Old small stars' winds are within some times the Sun's.
    const dwarf: StarInfo = { type: 'M', luminosity: 0.003, temperature: 3200 };
    expect(windPressure(dwarf, AGE, 1)).toBeGreaterThan(0.1);
    expect(windPressure(dwarf, AGE, 1)).toBeLessThan(10);
  });

  it('finds the poles of a dipole, through the middle and beside it', () => {
    const middle = polesOf({ tilt: 0.2, towards: 1, offset: { up: 0, out: 0, towards: 0 } });
    expect(middle[0].latitude).toBeCloseTo(Math.PI / 2 - 0.2);
    expect(middle[0].longitude).toBeCloseTo(1);
    expect(middle[1].latitude).toBeCloseTo(0.2 - Math.PI / 2);
    expect(middle[0].far).toBeCloseTo(1);
    // Moved north, the north is nearer, its field stronger.
    const moved = polesOf({ tilt: 0, towards: 0, offset: { up: 0.3, out: 0, towards: 0 } });
    expect(moved.map((p) => p.far)).toEqual([0.7, 1.3]);
  });

  it('takes its poles from the seed, off the spin axis, the same each time', () => {
    const of = (seed: number) => auroraOf(systemWith({ ...live, seed }), 'planet')!;
    expect(of(5)).toEqual(of(5));
    expect(of(5).ovals).not.toEqual(of(6).ovals);
    const off = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => 90 - of(s).ovals[0].latitude / DEG);
    expect(Math.max(...off)).toBeGreaterThan(3);
    expect(Math.max(...off)).toBeLessThan(40);
  });
});

describe('aurorae: colour', () => {
  const of = (main: WorldFacts['atmosphere']['main'], oxygen = false) =>
    auroraColours({ main, gases: {}, oxygen });

  it('goes by the gas', () => {
    const [r, g, b] = of('nitrogen', true).body;
    expect(g).toBe(1);
    expect(Math.max(r, b)).toBeLessThan(0.6);
    // Red above the green.
    expect(of('nitrogen', true).high[0]).toBe(1);
    expect(of('nitrogen').body[2]).toBe(1);
    expect(of('carbon-dioxide').high[2]).toBe(1);
    expect(of('hydrogen').body[0]).toBe(1);
    expect(of('rock-vapour').body[1]).toBeGreaterThan(of('rock-vapour').body[2]);
  });

  it('mixes gases by their shares', () => {
    const blue = (nitrogen: number) =>
      auroraColours({
        main: 'nitrogen',
        gases: { nitrogen, 'carbon-dioxide': 1 },
        oxygen: false,
      }).body[1];
    expect(blue(1)).toBeGreaterThan(blue(9));
  });
});
