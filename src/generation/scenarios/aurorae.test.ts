import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import {
  auroraOf,
  daylight,
  EARTH_FLUX,
  fieldStrength,
  greenLight,
  hasField,
  systemAge,
} from '../../model/surface/aurora';
import { SUNLIGHT } from '../../model/surface/heat';
import { generateSystem } from '../systems/generate';
import { findSystem } from '../systems/findSystem';
import { generateRealSystem } from './realSystem';
import { SANDBOX_EPOCH_JD } from './scenario';

/** Aurorae of the real planets, and of generated worlds, which `model/surface/` may not make (sprint 16d, step 9b). */
describe('aurorae of the real planets', () => {
  const system = generateRealSystem(SANDBOX_EPOCH_JD);
  const of = (id: string) => auroraOf(system, id)!;
  const sizes = (id: string) => of(id).ovals.map((o) => o.size / DEG);

  it('has them on the Earth and the four giants only', () => {
    const having = Object.keys(system.bodies).filter((id) => auroraOf(system, id));
    expect(having.sort()).toEqual(['earth', 'jupiter', 'neptune', 'saturn', 'uranus']);
  });

  it("puts the Earth's near 67° of magnetic latitude, round its geomagnetic poles", () => {
    for (const size of sizes('earth')) expect(Math.abs(90 - size - 67)).toBeLessThan(2.5);
    const [north, south] = of('earth').ovals;
    expect(north.latitude / DEG).toBeGreaterThan(78);
    expect(south.latitude / DEG).toBeLessThan(-72);
    expect(of('earth').strength).toBeCloseTo(1, 1);
    expect(of('earth').windy).toBe(1);
  });

  it("makes Jupiter's tight and the brightest, and driven by its spin", () => {
    for (const size of sizes('jupiter')) expect(size).toBeLessThan(16);
    for (const id of ['earth', 'saturn', 'uranus', 'neptune'])
      expect(of('jupiter').strength).toBeGreaterThan(5 * of(id).strength);
    expect(of('jupiter').windy).toBeLessThan(0.5);
  });

  it('is as bright as measured, to an eye (sprint 16d, closing changes)', () => {
    // The Earth's mean ring: between classes I and II, 1 and 10 kilorayleighs of green, of which a class IV is as bright as moonlit ground, 0.2 cd/m².
    expect(greenLight(1000)).toBeCloseTo(0.19, 1);
    expect(of('earth').luminance).toBeGreaterThan(greenLight(1));
    expect(of('earth').luminance).toBeLessThan(greenLight(10));
    // Jupiter's 80 to 300 kilorayleighs of all visible light, at hydrogen's 1.5 to the mW/m²: brighter than the Earth's, but not as its power is.
    const kilorayleighs = 1.5 * EARTH_FLUX * of('jupiter').strength;
    expect(kilorayleighs).toBeGreaterThan(80);
    expect(kilorayleighs).toBeLessThan(300);
    const over = of('jupiter').luminance / of('earth').luminance;
    expect(over).toBeGreaterThan(3);
    expect(over).toBeLessThan(of('jupiter').strength / 3);
    // Saturn's: a few to 100 (Dyudina et al. 2016).
    expect(1.5 * EARTH_FLUX * of('saturn').strength).toBeGreaterThan(2);
  });

  it('knows how bright daylight is', () => {
    expect(daylight(system, 'earth')).toBeCloseTo(SUNLIGHT, -4);
    expect(daylight(system, 'saturn') / SUNLIGHT).toBeCloseTo(1 / 91, 3);
  });

  it("makes Saturn's some 15° wide and the southern the wider, as seen, and Uranus's far from its spin axis", () => {
    const [north, south] = sizes('saturn') as [number, number];
    expect(Math.abs(north - 15)).toBeLessThan(3);
    expect(south).toBeGreaterThan(north);
    // The dipole's poles as Ness et al. 1986 give them: 44° and 15°.
    const [a, b] = of('uranus').ovals.map((o) => Math.abs(o.latitude / DEG)) as [number, number];
    expect(Math.abs(a - 44)).toBeLessThan(4);
    expect(Math.abs(b - 15)).toBeLessThan(4);
  });
});

describe('aurorae of generated worlds', () => {
  const {
    system,
    found,
    record: { summary },
  } = findSystem('a field and air', ({ system }) =>
    Object.values(system.bodies).find(
      (b) => b.world?.traits.includes('magnetic-field') && b.world.atmosphere.pressure! > 0.1,
    ),
  );

  it('gives one to each world with field and air, alike after a save', () => {
    expect(auroraOf(system, found.id)).not.toBeNull();
    const saved = JSON.parse(JSON.stringify(system)) as typeof system;
    for (const { id, world } of Object.values(system.bodies)) {
      if (!world) continue;
      const aurora = auroraOf(system, id);
      if (!hasField(world) || world.atmosphere.main === 'none') expect(aurora).toBeNull();
      expect(auroraOf(saved, id)).toEqual(aurora);
      if (!aurora) continue;
      expect(fieldStrength(system, id)).toBeGreaterThan(0);
      expect(aurora.strength).toBeGreaterThan(0);
      expect(aurora.strength).toBeLessThan(1000);
      expect(aurora.top).toBeGreaterThan(aurora.base);
    }
  });

  it("reads the system's age off its oldest ground, never past the true one", () => {
    expect(systemAge(system)).toBeLessThanOrEqual(summary.star.age * 1.001);
  });
});

describe("generated worlds' fields and their aurorae (S16e-8)", () => {
  it('have a field in the facts just where the map has one, on the axis the aurorae stand round', () => {
    let worlds = 0;
    for (let n = 1; n <= 60; n++) {
      const { system } = generateSystem({ seed: `seed-${n}`, epochJd: SANDBOX_EPOCH_JD });
      for (const [id, { world }] of Object.entries(system.bodies)) {
        if (!world) continue;
        expect(world.field !== null, `seed-${n} ${id}`).toBe(hasField(world));
        const aurora = world.field && auroraOf(system, id);
        if (!aurora) continue;
        worlds++;
        // The dipole's middle lies off the world's by up to 0.4 of its radius, so its poles stand a little off the axis' own.
        const { tilt, longitude } = world.field!;
        const [north, south] = aurora.ovals;
        const towards = (lat: number, lon: number) => [
          Math.cos(lat) * Math.cos(lon),
          Math.cos(lat) * Math.sin(lon),
          Math.sin(lat),
        ];
        const a = towards(north.latitude, north.longitude);
        const b = towards(south.latitude, south.longitude);
        const along = a.map((x, k) => x - b[k]!);
        const size = Math.hypot(...along);
        const axis = towards(Math.PI / 2 - tilt, longitude);
        // A chord through the dipole's middle, along its axis.
        expect(along.reduce((sum, x, k) => sum + (x / size) * axis[k]!, 0)).toBeCloseTo(1, 9);
      }
    }
    expect(worlds).toBeGreaterThan(50);
  });
});
