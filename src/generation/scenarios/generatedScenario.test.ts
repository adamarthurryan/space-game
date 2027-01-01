import { describe, expect, it } from 'vitest';
import { elementsFromState } from '../../foundation/orbital/elements';
import { shipStats } from '../../model/sim/ship';
import { getBody, soiRadiusOf, type BodyId, type BodySystem } from '../../model/system/body';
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
  STAND_IN_STAR_CLEARANCE,
  nearestClear,
  preferredOrbitRadius,
  standInHome,
  standInOrbit,
  standInOrbitRadius,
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

/** The nearest and farthest a circle of radius r about a body can come to the root, km. */
function distancesFromStar(system: BodySystem, id: BodyId, r: number): [number, number] {
  if (id === system.rootId) return [r, r];
  let near = -r;
  let far = r;
  for (let b = getBody(system, id); b.parentId !== null; b = getBody(system, b.parentId)) {
    // A moon's orbit counts against the planet's nearest, and for its farthest.
    const { a, e } = b.orbit!;
    near += b.parentId === system.rootId ? a * (1 - e) : -a * (1 + e);
    far += a * (1 + e);
  }
  return [near, far];
}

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
    const { summary } = generateSystem({ seed: '42', epochJd: SANDBOX_EPOCH_JD }).record;
    expect(ships[0]!.orbit.parentId).toBe(standInHome(w.system, summary).parentId);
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

  it('finds the clear radius nearest the preferred one', () => {
    expect(nearestClear(10, 5, 20, [])).toBe(10);
    expect(nearestClear(10, 5, 20, [[9, 12]])).toBeCloseTo(9, 6);
    expect(nearestClear(10, 5, 20, [[8, 15]])).toBeCloseTo(8, 6);
    expect(nearestClear(10, 5, 20, [[4, 21]])).toBeNull();
    expect(nearestClear(3, 5, 20, [[4, 6]])).toBeCloseTo(6, 6);
  });

  it(`over ${SEEDS} seeds, the stand-in has a home, clears it and its moons, and stays well inside its SOI`, () => {
    let withMoons = 0;
    let rocky = 0;
    let wide = 0;
    let stuck = 0;
    let moved = 0;
    const kinds = { planet: 0, moon: 0, star: 0 };
    let binaries = 0;
    let evolved = 0;
    for (let k = 0; k < SEEDS; k++) {
      const {
        system,
        record: { summary },
      } = generateSystem({ seed: String(k), epochJd: SANDBOX_EPOCH_JD });
      const home = standInHome(system, summary);
      kinds[home.kind]++;
      const orbit = standInOrbit(system, home);
      expect(orbit.parentId).toBe(home.parentId);
      const parent = getBody(system, home.parentId);
      const r = Math.hypot(orbit.r.x, orbit.r.y, orbit.r.z);
      expect(r / home.radius, `seed ${k}`).toBeCloseTo(1, 9);
      const el = elementsFromState(parent.mu, orbit);
      expect(el.e, `seed ${k}`).toBeLessThan(1e-9);
      expect(r, `seed ${k}: clears its home`).toBeGreaterThan(
        parent.radius + parent.atmosphereHeight + 100,
      );
      // The home's whole orbit is clear of the star at its size today, and of the companion's SOI
      // (S16b-23, S16b-49).
      const [near, reachOut] = distancesFromStar(system, home.parentId, r);
      const star = getBody(system, system.rootId);
      expect(near / star.radius, `seed ${k}: clear of the star`).toBeGreaterThan(2);
      if (star.star?.phase === 'subgiant' || star.star?.phase === 'red-giant') evolved++;
      const companion = star.childIds.map((c) => getBody(system, c)).find((b) => b.star);
      if (companion) {
        binaries++;
        const q = companion.orbit!.a * (1 - companion.orbit!.e);
        expect(reachOut, `seed ${k}: clear of the companion`).toBeLessThan(
          q - companion.soiRadius!,
        );
      }
      if (home.kind === 'star') {
        // Clear of every planet's whole orbit and its SOI.
        for (const id of summary.planets.map((p) => p.id)) {
          const p = getBody(system, id);
          const reach = STAND_IN_STAR_CLEARANCE * p.soiRadius!;
          const { a, e } = p.orbit!;
          expect(a * (1 - e) - reach > r || a * (1 + e) + reach < r, `seed ${k}`).toBe(true);
        }
        continue;
      }
      expect(r / parent.soiRadius!, `seed ${k}: inside the SOI`).toBeLessThanOrEqual(
        STAND_IN_MAX_SOI_FRACTION,
      );
      if (home.kind === 'moon') {
        expect(parent.class, `seed ${k}`).toBe('moon');
        continue;
      }
      const id = home.parentId;
      expect(parent.class, `seed ${k}`).toBe('planet');
      const facts = summary.planets.find((p) => p.id === id)!;
      if (facts.kind === 'rocky' && mass(facts.mass) >= STAND_IN_MIN_ROCKY_MASS) rocky++;
      // S13-34: a giant's stand-in prefers a tenth of its SOI, unless the low orbit is higher…
      const low = standInRadius(system, id);
      const preferred = isGiant(summary, id)
        ? Math.max(low, STAND_IN_GIANT_SOI_FRACTION * parent.soiRadius!)
        : low;
      expect(preferredOrbitRadius(system, summary, id) / preferred).toBeCloseTo(1, 9);
      // …and takes the clear radius nearest it (decision 641).
      expect(r).toBeGreaterThanOrEqual(low * (1 - 1e-9));
      if (Math.abs(r / preferred - 1) > 1e-9) moved++;
      if (r > 2 * low) wide++;
      // Its circle is out of reach of every moon and its sphere of influence, all the way round.
      if (parent.childIds.length > 0) withMoons++;
      for (const moon of parent.childIds.map((c) => getBody(system, c))) {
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
            standInOrbitRadius(system, summary, p.id) !== null &&
            neighbourTripDv(system, summary, k) <= STAND_IN_TRIP_DV,
        );
        expect(other, `seed ${k}: a planet with a trip in reach`).toBe(false);
      }
    }
    // Only systems with no pair of neighbours in reach leave it stuck.
    expect(stuck).toBeLessThan(SEEDS / 50);
    // Most systems have a rocky planet to start at; a few start far out around a giant.
    expect(rocky / SEEDS).toBeGreaterThan(0.6);
    expect(wide).toBeGreaterThan(SEEDS / 50);
    expect(withMoons).toBeGreaterThan(SEEDS / 20);
    // Nearly every home is round a planet; a few move into a gap among moons (decision 641).
    expect(kinds.planet / SEEDS).toBeGreaterThan(0.95);
    expect(moved).toBeGreaterThan(0);
    expect(binaries).toBeGreaterThan(SEEDS / 10);
    expect(evolved).toBeGreaterThan(SEEDS / 100);
  });

  it('round the star, stays clear of a companion and of a swollen star (S16b-49)', () => {
    // 53: a subgiant with a companion; 24: a red giant of 0.13 AU; 761: both, the companion at e 0.7.
    for (const seed of ['53', '24', '761']) {
      const {
        system,
        record: { summary },
      } = generateSystem({ seed, epochJd: SANDBOX_EPOCH_JD });
      const crowded = structuredClone(system);
      for (const b of Object.values(crowded.bodies)) {
        if (b.class !== 'star') b.atmosphereHeight = 1e9;
      }
      const home = standInHome(crowded, summary);
      expect(home, `seed ${seed}`).toMatchObject({ kind: 'star', parentId: crowded.rootId });
      const star = getBody(crowded, crowded.rootId);
      expect(home.radius / star.radius).toBeGreaterThanOrEqual(10);
      for (const c of star.childIds.map((id) => getBody(crowded, id))) {
        if (c.class !== 'star') continue;
        expect(home.radius).toBeLessThan(c.orbit!.a * (1 - c.orbit!.e) - c.soiRadius!);
      }
    }
  });

  it('with no planet with room, starts round a large moon, else round the star (decision 641)', () => {
    const {
      system,
      record: { summary },
    } = generateSystem({ seed: '1', epochJd: SANDBOX_EPOCH_JD });
    // Thick made-up atmospheres leave no room in any planet's SOI.
    const crowded = structuredClone(system);
    for (const { id } of summary.planets) crowded.bodies[id]!.atmosphereHeight = 1e9;
    const home = standInHome(crowded, summary);
    expect(home.kind).toBe('moon');
    const moon = getBody(crowded, home.parentId);
    expect(home.radius).toBeLessThanOrEqual(STAND_IN_MAX_SOI_FRACTION * moon.soiRadius!);
    expect(home.radius).toBe(standInRadius(crowded, moon.id));
    // The most massive moon with room.
    for (const { id } of summary.planets) {
      for (const other of crowded.bodies[id]!.childIds.map((c) => getBody(crowded, c))) {
        const room = standInRadius(crowded, other.id) <= 0.25 * soiRadiusOf(other);
        if (room) expect(other.mu).toBeLessThanOrEqual(moon.mu);
      }
    }
    // With no moon either: round the star, near the planet the preference picks, clear of all.
    for (const b of Object.values(crowded.bodies)) if (b.class === 'moon') b.atmosphereHeight = 1e9;
    const far = standInHome(crowded, summary);
    expect(far.kind).toBe('star');
    expect(far.parentId).toBe(crowded.rootId);
    const orbit = standInOrbit(crowded, far);
    expect(Math.hypot(orbit.r.x, orbit.r.y, orbit.r.z) / far.radius).toBeCloseTo(1, 9);
    const nearest = Math.min(
      ...summary.planets.map((p) => Math.abs(getBody(crowded, p.id).orbit!.a - far.radius)),
    );
    expect(nearest / far.radius).toBeLessThan(0.5);
  });

  it('starts away from a hot giant when another planet has a trip in reach (S13-35)', () => {
    let hot = 0;
    for (let k = 0; k < SEEDS; k++) {
      const {
        system,
        record: { summary },
      } = generateSystem({ seed: String(k), epochJd: SANDBOX_EPOCH_JD });
      const { parentId: id, kind } = standInHome(system, summary);
      if (kind !== 'planet') continue;
      const facts = summary.planets.find((p) => p.id === id)!;
      if (isGiant(summary, id) && facts.a < 0.2) hot++;
    }
    // Before S13-35, 80 of the thousand; now only where no planet has a trip in reach.
    expect(hot).toBeLessThan(SEEDS / 50);
  });
});
