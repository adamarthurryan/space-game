import { describe, expect, it } from 'vitest';
import { DEG } from '../../foundation/math/units';
import { auroraOf, fieldStrength, hasField, systemAge } from '../../model/surface/aurora';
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
  const { system, summary, found } = findSystem('a field and air', ({ system }) =>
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
