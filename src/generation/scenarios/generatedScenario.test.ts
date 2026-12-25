import { describe, expect, it } from 'vitest';
import { elementsFromState } from '../../foundation/orbital/elements';
import { shipStats } from '../../model/sim/ship';
import { getBody, soiRadiusOf } from '../../model/system/body';
import { generateSystem } from '../systems/generate';
import { GENERATOR_VERSION } from '../systems/types';
import {
  isGiant,
  neighbourTripDv,
  STAND_IN_DESIGN,
  STAND_IN_GIANT_SOI_FRACTION,
  STAND_IN_MAX_SOI_FRACTION,
  STAND_IN_MIN_ROCKY_MASS,
  STAND_IN_NAME,
  STAND_IN_TRIP_DV,
  standInOrbit,
  standInPlanet,
  standInRadius,
} from './generatedScenario';
import {
  createScenario,
  DEFAULT_IMPACT_LEAD,
  generatedParams,
  SANDBOX_EPOCH_JD,
  scenarioSeed,
} from './scenario';

const SEEDS = 1000;
const mass = (m: Record<string, number>) => Object.values(m).reduce((s, x) => s + x, 0);

describe('the generated scenario (S13-26)', () => {
  it('starts with the stand-in mothership and the default impact alarm', () => {
    const params = generatedParams('42');
    expect(params).toEqual({
      kind: 'generated',
      seed: '42',
      epochJd: SANDBOX_EPOCH_JD,
      generator: GENERATOR_VERSION,
    });
    expect(scenarioSeed(params)).toBe(0);
    const w = createScenario(params);
    expect(w.clock.t).toBe(0);
    expect(w.system.epochJd).toBe(SANDBOX_EPOCH_JD);
    expect(w.system.bodies['earth']).toBeUndefined();
    const ships = Object.values(w.ships);
    expect(ships).toHaveLength(1);
    expect(ships[0]!.name).toBe(STAND_IN_NAME);
    expect(ships[0]!.designId).toBe(STAND_IN_DESIGN);
    // S13-33: enough for a transfer and full capture between neighbours for most seeds.
    const stats = shipStats(ships[0]!);
    expect(stats.dv).toBeGreaterThan(20);
    expect(stats.dv).toBeGreaterThanOrEqual(STAND_IN_TRIP_DV); // S13-35's budget
    expect(stats.thrust / stats.wetMass).toBeGreaterThan(4.5); // m/s²
    const { summary } = generateSystem({ seed: '42', epochJd: SANDBOX_EPOCH_JD });
    expect(ships[0]!.orbit.parentId).toBe(standInPlanet(w.system, summary));
    expect(Object.values(w.alarms)).toMatchObject([
      { trigger: { kind: 'event-type', type: 'impact' }, leadTime: DEFAULT_IMPACT_LEAD },
    ]);
    expect(w.derived.trajectories['ship-1']?.segments.length).toBeGreaterThan(0);
  });

  it('is deterministic, and refuses a bad seed', () => {
    expect(createScenario(generatedParams('Tavira'))).toEqual(
      createScenario(generatedParams('Tavira')),
    );
    expect(() => createScenario(generatedParams('a/b'))).toThrow(RangeError);
  });

  it(`over ${SEEDS} seeds, the stand-in has a planet, clears it and its moons, and stays well inside its SOI`, () => {
    let withMoons = 0;
    let rocky = 0;
    let wide = 0;
    let stuck = 0;
    for (let k = 0; k < SEEDS; k++) {
      const { system, summary } = generateSystem({ seed: String(k), epochJd: SANDBOX_EPOCH_JD });
      const id = standInPlanet(system, summary);
      const planet = getBody(system, id);
      expect(planet.class, `seed ${k}`).toBe('planet');
      const facts = summary.planets.find((p) => p.id === id)!;
      if (facts.kind === 'rocky' && mass(facts.mass) >= STAND_IN_MIN_ROCKY_MASS) rocky++;
      const orbit = standInOrbit(system, summary, id);
      expect(orbit.parentId).toBe(id);
      const r = Math.hypot(orbit.r.x, orbit.r.y, orbit.r.z);
      const el = elementsFromState(planet.mu, orbit);
      expect(el.e, `seed ${k}`).toBeLessThan(1e-9);
      expect(r, `seed ${k}: clears the planet`).toBeGreaterThan(
        planet.radius + planet.atmosphereHeight + 100,
      );
      expect(r / planet.soiRadius!, `seed ${k}: inside the SOI`).toBeLessThanOrEqual(
        STAND_IN_MAX_SOI_FRACTION,
      );
      // S13-34: a giant's stand-in orbits at a tenth of its SOI, unless the low orbit is higher.
      const low = standInRadius(system, id);
      const expected = isGiant(summary, id)
        ? Math.max(low, STAND_IN_GIANT_SOI_FRACTION * planet.soiRadius!)
        : low;
      expect(r / expected, `seed ${k}: orbit radius`).toBeCloseTo(1, 9);
      if (r > 2 * low) wide++;
      // Its circle is out of reach of every moon and its sphere of influence, all the way round.
      if (planet.childIds.length > 0) withMoons++;
      for (const moon of planet.childIds.map((c) => getBody(system, c))) {
        const { a, e } = moon.orbit!;
        const reach = Math.max(moon.radius, soiRadiusOf(moon));
        const clear = a * (1 - e) - reach > r || a * (1 + e) + reach < r;
        expect(clear, `seed ${k}: clear of ${moon.id}`).toBe(true);
      }
      // S13-35: a trip to a neighbour fits the stand-in's Δv, if any planet with room has one.
      const k0 = summary.planets.indexOf(facts);
      if (neighbourTripDv(system, summary, k0) > STAND_IN_TRIP_DV) {
        stuck++;
        const other = summary.planets.some(
          (p, k) =>
            standInRadius(system, p.id) / getBody(system, p.id).soiRadius! <=
              STAND_IN_MAX_SOI_FRACTION && neighbourTripDv(system, summary, k) <= STAND_IN_TRIP_DV,
        );
        expect(other, `seed ${k}: a planet with a trip in reach`).toBe(false);
      }
    }
    // Only systems with no pair of neighbours in reach (13 of the thousand) leave it stuck.
    expect(stuck).toBeLessThan(SEEDS / 50);
    // Most systems have a rocky planet to start at; a few start far out around a giant.
    expect(rocky / SEEDS).toBeGreaterThan(0.6);
    expect(wide).toBeGreaterThan(SEEDS / 50);
    expect(withMoons).toBeGreaterThan(SEEDS / 20);
  });

  it('starts away from a hot giant when another planet has a trip in reach (S13-35)', () => {
    let hot = 0;
    for (let k = 0; k < SEEDS; k++) {
      const { system, summary } = generateSystem({ seed: String(k), epochJd: SANDBOX_EPOCH_JD });
      const id = standInPlanet(system, summary);
      const facts = summary.planets.find((p) => p.id === id)!;
      if (isGiant(summary, id) && facts.a < 0.2) hot++;
    }
    // Before S13-35, 80 of the thousand; now only where no planet has a trip in reach.
    expect(hot).toBeLessThan(SEEDS / 50);
  });
});
