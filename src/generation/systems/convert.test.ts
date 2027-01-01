import { describe, expect, it } from 'vitest';
import { nextUint32 } from '../../foundation/math/rng';
import { J2000_JD } from '../../foundation/math/time';
import { AU_KM, DEG, SECONDS_PER_HOUR, TWO_PI } from '../../foundation/math/units';
import { angleBetween, cross, dot, negate, norm, scale } from '../../foundation/math/vec3';
import { planePole } from '../../foundation/orbital/frames';
import { stateFromMeanElements } from '../../foundation/orbital/propagate';
import { laplaceSoiRadius } from '../../foundation/orbital/soi';
import {
  bodyLocalState,
  bodyPole,
  getBody,
  soiRadiusOf,
  validateBodySystem,
  type AtmosphereGas,
  type BodyId,
  type BodySystem,
  type WorldFacts,
} from '../../model/system/body';
import { starFor } from './cloud';
import {
  atmosphereHeightOf,
  molarMassOf,
  convertSystem,
  DAY_HOURS,
  equilibriumTemperature,
  GIANT_ATMOSPHERE_KM,
  MAX_ATMOSPHERE_KM,
  orbitPole,
  poleOf,
  SMALL_BODY_DAY_HOURS,
} from './convert';
import { evolutionStage } from './evolution/evolve';
import { purposeRng, stageRng } from './seed';
import { iceLinesFor } from './disk';
import { emptyWorkingSystem, generateSystem, runStages } from './generate';
import { seedsOf } from './stats';
import { AIR_TOP, GM_EARTH, GM_SUN, smallMassOf, smallRadiusKm } from './physical';
import type { Ingredient, StarFacts } from '../../model/system/record';
import type { WorkingBody, WorkingMoon, WorkingSmallBody, WorkingSystem } from './types';

const sun = starFor('G', 1, 4.6e9, 1, 1);

const body = (
  n: number,
  kind: WorkingBody['kind'],
  a: number,
  solids: number,
  gas = 0,
): WorkingBody => {
  const mass: Record<Ingredient, number> = {
    iron: solids * 0.3,
    rock: solids * 0.7,
    water: 0,
    ices: 0,
    gas,
  };
  return { id: `gen-p${n}`, kind, mass, a, e: 0.02, i: 0.01, formedAt: a, formedTime: 1e5 };
};

/** A hand-made system, through stage 6 so that its planets have their present day. */
const handMade = (star: StarFacts, bodies: WorkingBody[]): WorkingSystem =>
  evolutionStage(
    {
      ...emptyWorkingSystem('conv'),
      star,
      disk: { mass: 0.01, lifetime: 5e6, innerEdge: 0.03, outerEdge: 50, iceLines: iceLinesFor(1) },
      bodies,
    },
    stageRng('conv', 'evolution'),
  );

/** A world with this air (one gas) at this temperature. */
const airWorld = (main: AtmosphereGas, pressure: number, temperature: number): WorldFacts => ({
  surface: 'desert',
  seed: 1,
  temperature,
  atmosphere: { pressure, main, gases: main === 'none' ? {} : { [main]: pressure }, oxygen: false },
  ice: { polar: false, subsurface: false, global: false },
  ocean: 'none',
  volcanic: false,
  life: 'none',
  field: null,
  onceMolten: null,
  surfaceAge: 0,
  traits: [],
  ongoing: [],
});

describe('the rules', () => {
  it('equilibrium temperature: about 255 K for the Earth, falling as 1/√a', () => {
    expect(equilibriumTemperature(1, 1, 0)).toBeCloseTo(255, 0);
    expect(equilibriumTemperature(1, 4, 0)).toBeCloseTo(255 / 2, 0);
  });

  it('makes atmosphere heights from the air (S15-32)', () => {
    // μ in km³/s², radius in km.
    const height = (w: WorldFacts, mu: number, r: number) => atmosphereHeightOf(w, mu, r);
    const earth = height(airWorld('nitrogen', 1, 288), 398_600, 6371);
    const mars = height(airWorld('carbon-dioxide', 0.006, 210), 42_828, 3390);
    const venus = height(airWorld('carbon-dioxide', 92, 737), 324_859, 6052);
    const titan = height(airWorld('nitrogen', 1.45, 94), 8978, 2575);
    expect(earth).toBeGreaterThan(110);
    expect(earth).toBeLessThan(130);
    expect(mars).toBeGreaterThan(80);
    expect(mars).toBeLessThan(110);
    expect(venus).toBeGreaterThan(270);
    expect(venus).toBeLessThan(310);
    expect(titan).toBeGreaterThan(250);
    expect(titan).toBeLessThan(350);
    // Airless, or air at the top's pressure: none. Giants and envelopes: the giants' height.
    expect(height(airWorld('none', 0, 300), 4903, 1737)).toBe(0);
    expect(height(airWorld('nitrogen', AIR_TOP, 300), 4903, 1737)).toBe(0);
    const giant: WorldFacts = {
      ...airWorld('hydrogen', 0, 150),
      surface: 'gaseous',
      atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
    };
    expect(height(giant, 1.27e8, 69_911)).toBe(GIANT_ATMOSPHERE_KM);
    // The mean molar mass of the listed gases: 5% methane lifts a Titan a little.
    const mixed = airWorld('nitrogen', 1.5, 94);
    mixed.atmosphere.gases = { nitrogen: 1.425, methane: 0.075 };
    expect(molarMassOf(mixed)).toBeCloseTo(0.95 * 0.028014 + 0.05 * 0.016043, 9);
    expect(height(mixed, 8978, 2575)).toBeGreaterThan(
      height(airWorld('nitrogen', 1.5, 94), 8978, 2575),
    );
    // Thin air on a tiny moon would reach far out: it is capped.
    expect(height(airWorld('methane', 1, 300), 1, 200)).toBe(MAX_ATMOSPHERE_KM);
  });

  it('converts a pole to RA and Dec, which `BodyRotation` reads back', () => {
    for (const v of [orbitPole(0, 0), orbitPole(30 * DEG, 1), orbitPole(170 * DEG, 4)]) {
      const back = planePole(poleOf(v));
      expect(angleBetween(back, v)).toBeLessThan(1e-12);
    }
    // The map plane's pole is the ecliptic pole: RA 270°, Dec 66.56°.
    const p = poleOf({ x: 0, y: 0, z: 1 });
    expect(p.poleRa / DEG).toBeCloseTo(270, 9);
    expect(p.poleDec / DEG).toBeCloseTo(66.56, 2);
  });
});

describe('convertSystem (S13-1, S13-23 to S13-25)', () => {
  const ws = handMade(sun, [
    body(2, 'rocky', 1, 1),
    body(1, 'rocky', 0.08, 0.5),
    body(3, 'gas-giant', 5, 10, 300),
  ]);
  const { system, planets, name } = convertSystem(ws, J2000_JD);

  it('makes a valid system with orbits from a, e and i in the map plane', () => {
    expect(validateBodySystem(system)).toEqual([]);
    expect(system.bodies['gen-star']!.name).toBe(name);
    expect(system.bodies['gen-star']!.star?.type).toBe('G');
    for (const b of ws.bodies) {
      const o = system.bodies[b.id]!.orbit!;
      expect(o.a).toBeCloseTo(b.a * AU_KM, 3);
      expect(o.e).toBe(b.e);
      expect(o.i).toBe(b.i);
      expect(o.plane).toBeUndefined();
      for (const x of [o.lan, o.argp, o.meanAnomaly]) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThan(TWO_PI);
      }
    }
    // Numbered outward, whatever the IDs.
    expect(planets.map((p) => p.id)).toEqual(['gen-p1', 'gen-p2', 'gen-p3']);
    expect(system.bodies['gen-p2']!.name).toBe(`${name} II`);
    expect(planets.map((p) => p.kind)).toEqual(['rocky', 'rocky', 'gas-giant']);
  });

  it('a locked planet spins once per orbit about its orbit pole', () => {
    const inner = system.bodies['gen-p1']!;
    expect(planets[0]!.locked).toBe(true);
    expect(inner.rotation!.wRate).toBeCloseTo(inner.orbit!.meanMotion, 15);
    const pole = orbitPole(inner.orbit!.i, inner.orbit!.lan);
    expect(angleBetween(bodyPole(inner)!, pole)).toBeLessThan(1e-9);
  });

  it('a free planet has a day of 8 to 40 hours', () => {
    expect(planets[1]!.locked).toBe(false);
    const day = TWO_PI / Math.abs(system.bodies['gen-p2']!.rotation!.wRate) / SECONDS_PER_HOUR;
    expect(day).toBeGreaterThanOrEqual(DAY_HOURS[0]);
    expect(day).toBeLessThanOrEqual(DAY_HOURS[1]);
  });

  it('gives each world a surface seed from a stream of its own (S16d-10)', () => {
    const ws = runStages('seed-1');
    const { system, planets, moons } = convertSystem(ws, J2000_JD);
    const conversion = stageRng(ws.seed, 'conversion');
    const worlds = [...planets, ...moons].filter((b) => b.world);
    expect(worlds.length).toBeGreaterThan(5);
    for (const { id, world } of worlds) {
      expect(world!.seed).toBe(nextUint32(purposeRng(conversion, id, 'surface')));
      expect(system.bodies[id]!.world!.seed).toBe(world!.seed);
    }
    expect(new Set(worlds.map((b) => b.world!.seed)).size).toBe(worlds.length);
  });

  it('needs the star, and leaves its input unchanged', () => {
    const before = structuredClone(ws);
    convertSystem(ws, J2000_JD);
    expect(ws).toEqual(before);
    expect(() => convertSystem(emptyWorkingSystem('x'), J2000_JD)).toThrow(/star/);
  });

  it('puts stage 6’s present day on each planet, with its atmosphere height (S15-31, S15-32)', () => {
    for (const p of planets) {
      const b = system.bodies[p.id]!;
      // All but its surface's seed, drawn here (S16d-10), and its field, worked out here (S16e-8).
      expect({ ...b.world, seed: 0, field: null }).toEqual(ws.worlds[p.id]);
      expect(p.world).toEqual(b.world);
      expect(p.runaway).toBe(ws.states[p.id]!.runaway);
      expect(b.atmosphereHeight).toBe(atmosphereHeightOf(b.world!, b.mu, b.radius));
    }
    expect(system.bodies['gen-p3']!.world!.surface).toBe('gaseous');
    expect(system.bodies['gen-p3']!.atmosphereHeight).toBe(GIANT_ATMOSPHERE_KM);
    // A planet without a present day can't be converted.
    expect(() => convertSystem({ ...ws, worlds: {} }, J2000_JD)).toThrow(/present day/);
  });

  it("a body's draws come from its own stream (S13-3)", () => {
    const fewer = convertSystem({ ...ws, bodies: ws.bodies.slice(0, 2) }, J2000_JD).system;
    expect(fewer.bodies['gen-p2']!.orbit).toEqual(system.bodies['gen-p2']!.orbit);
    expect(fewer.bodies['gen-p2']!.rotation).toEqual(system.bodies['gen-p2']!.rotation);
  });
});

// ---- Moons and small bodies (sprint 14, step 4) --------------------------------------------------

const ROCK: Record<Ingredient, number> = { iron: 0.2, rock: 0.8, water: 0, ices: 0, gas: 0 };
const formed = { formedAt: 5, formedTime: 1e6 };

const moon = (
  n: number,
  planet: number,
  of: Partial<WorkingMoon>,
  radiusKm = 500,
): WorkingMoon => ({
  id: `gen-p${planet}-m${n}`,
  planetId: `gen-p${planet}`,
  origin: 'disk',
  mass: smallMassOf(ROCK, radiusKm),
  a: 0.004,
  e: 0.005,
  i: 0.5 * DEG,
  plane: 'equator',
  ...formed,
  ...of,
});

const small = (
  id: BodyId,
  group: WorkingSmallBody['group'],
  radiusKm: number,
  of: Partial<WorkingSmallBody> = {},
): WorkingSmallBody => ({
  id,
  group,
  mass: smallMassOf(ROCK, radiusKm),
  a: 2.5,
  e: 0.1,
  i: 0.1,
  ...formed,
  ...of,
});

/** The spin's direction, and the orbit's angular momentum's, both unit vectors. */
const spinAxis = (sys: BodySystem, id: BodyId) => {
  const b = getBody(sys, id);
  return scale(bodyPole(b)!, Math.sign(b.rotation!.wRate));
};
const orbitAxis = (sys: BodySystem, id: BodyId, t = 0) => {
  const { r, v } = bodyLocalState(sys, id, t);
  const h = cross(r, v);
  return scale(h, 1 / norm(h));
};

describe('moons (S14-21 to S14-24)', () => {
  // Out of order, so that the letters can't come from the list's.
  const ws: WorkingSystem = {
    ...handMade(sun, [body(1, 'rocky', 1, 1), body(2, 'gas-giant', 5, 10, 300)]),
    moons: [
      moon(4, 2, { origin: 'capture', plane: 'map', a: 0.1, e: 0.3, i: 150 * DEG }, 40),
      moon(2, 2, { a: 0.006 }),
      moon(1, 2, {}),
      moon(1, 1, { origin: 'impact', plane: 'map', a: 0.002, e: 0.03, i: 10 * DEG }, 1500),
    ],
  };
  const { system, name, moons, planets } = convertSystem(ws, J2000_JD);

  it('are lettered outward, planet by planet, with radii from their make-up', () => {
    expect(validateBodySystem(system)).toEqual([]);
    expect(moons.map((m) => [m.id, m.name])).toEqual([
      ['gen-p1-m1', `${name} I a`],
      ['gen-p2-m1', `${name} II a`],
      ['gen-p2-m2', `${name} II b`],
      ['gen-p2-m4', `${name} II c`],
    ]);
    for (const m of ws.moons) {
      const b = getBody(system, m.id);
      const facts = moons.find((f) => f.id === m.id)!;
      const planet = getBody(system, m.planetId);
      expect(b).toMatchObject({ class: 'moon', parentId: m.planetId, atmosphereHeight: 0 });
      expect(b.radius).toBe(smallRadiusKm(m.mass));
      expect(facts.a * planet.radius).toBeCloseTo(m.a * AU_KM, 3);
      expect(facts).toMatchObject({ origin: m.origin, mass: m.mass, radius: b.radius });
      expect(b.orbit!.meanMotion ** 2 * b.orbit!.a ** 3).toBeCloseTo(planet.mu + b.mu, 2);
    }
  });

  it('disk moons lie in the equator; the others’ orbits are in the map plane', () => {
    for (const m of ws.moons) {
      const { orbit } = getBody(system, m.id);
      if (m.plane === 'equator') {
        expect(orbit!.plane).toEqual(getBody(system, m.planetId).rotation!.pole);
      } else {
        expect(orbit!.plane).toBeUndefined();
        expect(angleBetween(orbitAxis(system, m.id), { x: 0, y: 0, z: 1 })).toBeCloseTo(m.i, 9);
      }
    }
  });

  it('disk moons go round with the planet’s spin, backward ones included (S14-22)', () => {
    let backward = 0;
    // Each seed tilts the planet its own way; about 5% end up spinning backward.
    for (let k = 0; k < 200; k++) {
      const { system: sys } = convertSystem({ ...ws, seed: `spin-${k}` }, J2000_JD);
      if (getBody(sys, 'gen-p2').rotation!.wRate < 0) backward++;
      for (const id of ['gen-p2-m1', 'gen-p2-m2']) {
        const angle = angleBetween(orbitAxis(sys, id, 1e7), spinAxis(sys, 'gen-p2'));
        expect(angle, `spin-${k} ${id}`).toBeCloseTo(0.5 * DEG, 9);
      }
    }
    expect(backward).toBeGreaterThan(0);
  });

  it('moons made in place and large captured ones are locked; small captured ones spin freely', () => {
    const triton = moon(1, 2, { origin: 'capture', plane: 'map', i: 157 * DEG }, 1300);
    const large = convertSystem({ ...ws, moons: [triton] }, J2000_JD).system;
    const locked = ws.moons.filter((m) => m.origin !== 'capture').map((m) => [system, m.id]);
    for (const [sys, id] of [...locked, [large, triton.id]] as [BodySystem, BodyId][]) {
      const { rotation, orbit } = getBody(sys, id);
      expect(Math.abs(rotation!.wRate)).toBeCloseTo(orbit!.meanMotion, 15);
      expect(angleBetween(spinAxis(sys, id), orbitAxis(sys, id)), id).toBeLessThan(1e-7);
    }
    const day = TWO_PI / Math.abs(getBody(system, 'gen-p2-m4').rotation!.wRate) / SECONDS_PER_HOUR;
    expect(day).toBeGreaterThanOrEqual(SMALL_BODY_DAY_HOURS[0]);
    expect(day).toBeLessThanOrEqual(SMALL_BODY_DAY_HOURS[1]);
  });

  it('change no planet, and nor do small bodies (S14-2, S13-3)', () => {
    const bare = convertSystem({ ...ws, moons: [] }, J2000_JD);
    expect(bare.planets).toEqual(planets);
    for (const { id } of ws.bodies) {
      expect({ ...getBody(system, id), childIds: [] }).toEqual(getBody(bare.system, id));
    }
    // Nor does a moon change another.
    const fewer = convertSystem({ ...ws, moons: ws.moons.slice(1) }, J2000_JD).system;
    expect(fewer.bodies['gen-p2-m1']).toEqual(system.bodies['gen-p2-m1']);
  });
});

describe('small bodies (S14-21, S14-23, S14-24)', () => {
  const ws: WorkingSystem = {
    ...handMade(sun, [body(1, 'rocky', 1, 1), body(2, 'gas-giant', 5, 10, 300)]),
    smallBodies: [
      small('gen-a1', 'inner-belt', 30),
      small('gen-a2', 'stray', 450),
      small('gen-a3', 'outer-belt', 80),
      small('gen-a4', 'inner-belt', 30),
      small('gen-c1', 'comet', 2, { a: 20, e: 0.97, i: 160 * DEG }),
      small('gen-c2', 'comet', 9, { a: 12, e: 0.9 }),
    ],
  };
  const { system, name, smallBodies } = convertSystem(ws, J2000_JD);

  it('are numbered from the largest, comets apart, equal ones in the order of their IDs', () => {
    expect(validateBodySystem(system)).toEqual([]);
    expect(smallBodies.map((b) => [b.id, b.name, b.class])).toEqual([
      ['gen-a2', `${name} A-1`, 'dwarf-planet'],
      ['gen-a3', `${name} A-2`, 'asteroid'],
      ['gen-a1', `${name} A-3`, 'asteroid'],
      ['gen-a4', `${name} A-4`, 'asteroid'],
      ['gen-c2', `${name} C-1`, 'comet'],
      ['gen-c1', `${name} C-2`, 'comet'],
    ]);
    for (const f of smallBodies) {
      const b = getBody(system, f.id);
      expect(b).toMatchObject({ name: f.name, class: f.class, atmosphereHeight: 0 });
      expect(b.radius).toBe(f.radius);
      const day = TWO_PI / Math.abs(b.rotation!.wRate) / SECONDS_PER_HOUR;
      expect(day).toBeGreaterThanOrEqual(SMALL_BODY_DAY_HOURS[0]);
      expect(day).toBeLessThanOrEqual(SMALL_BODY_DAY_HOURS[1]);
    }
    expect(soiRadiusOf(getBody(system, 'gen-a2'))).toBeGreaterThan(450);
  });

  it('spin about axes from every direction', () => {
    const many = Array.from({ length: 400 }, (_, k) => small(`gen-a${k + 1}`, 'inner-belt', 20));
    const { system: sys } = convertSystem({ ...ws, smallBodies: many }, J2000_JD);
    const z = many.map((b) => spinAxis(sys, b.id).z);
    expect(Math.abs(z.reduce((s, x) => s + x, 0) / z.length)).toBeLessThan(0.1);
    expect(z.filter((x) => Math.abs(x) < 0.5).length / z.length).toBeCloseTo(0.5, 1);
  });

  it('a comet at e = 0.97 stays on its ellipse, at the right time, all the way round', () => {
    const { orbit: o, mu } = getBody(system, 'gen-c1');
    const { a, e, meanMotion, meanAnomaly } = o!;
    expect(e).toBe(0.97);
    const both = sun.mass * GM_SUN + mu;
    expect(mu).toBeLessThan(GM_EARTH * 1e-8);
    const period = TWO_PI / meanMotion;
    const toPeriapsis = (TWO_PI - meanAnomaly) / meanMotion;
    // Round the whole orbit, close about periapsis, and centuries on.
    const times = [
      ...Array.from({ length: 361 }, (_, k) => (k * period) / 360),
      ...Array.from({ length: 201 }, (_, k) => toPeriapsis + ((k - 100) * period) / 1e5),
      toPeriapsis + 50 * period,
    ];
    for (const t of times) {
      const { r, v } = stateFromMeanElements(o!, t);
      const distance = norm(r);
      expect(distance).toBeGreaterThanOrEqual(a * (1 - e) * (1 - 1e-12));
      expect(distance).toBeLessThanOrEqual(a * (1 + e) * (1 + 1e-12));
      // Vis-viva, and the angular momentum of the ellipse.
      expect(dot(v, v) / (both * (2 / distance - 1 / a))).toBeCloseTo(1, 9);
      expect(norm(cross(r, v)) / Math.sqrt(both * a * (1 - e * e))).toBeCloseTo(1, 9);
      // Kepler's equation, with E worked back from the position and velocity: the time is right.
      const E = Math.atan2(dot(r, v) / Math.sqrt(both * a), 1 - distance / a);
      const M = E - e * Math.sin(E) - (meanAnomaly + meanMotion * t);
      expect(Math.abs(M - TWO_PI * Math.round(M / TWO_PI)), `t = ${t}`).toBeLessThan(1e-9);
    }
    const at = norm(stateFromMeanElements(o!, toPeriapsis).r);
    expect(at / (a * (1 - e))).toBeCloseTo(1, 9);
  });
});

describe('spins over many seeds (S13-23)', () => {
  const systems = Array.from({ length: 200 }, (_, k) =>
    convertSystem(runStages(`spin-${k}`), J2000_JD),
  );
  const free = systems.flatMap(({ system, planets }) =>
    planets.filter((p) => !p.locked).map((p) => system.bodies[p.id]!),
  );

  it('tilts are usually small, a few retrograde', () => {
    // The spin axis is the pole, or its opposite for a retrograde rate.
    const tilts = free.map((b) => {
      const pole = bodyPole(b)!;
      const axis = b.rotation!.wRate > 0 ? pole : negate(pole);
      return angleBetween(axis, orbitPole(b.orbit!.i, b.orbit!.lan));
    });
    const sorted = [...tilts].sort((a, b) => a - b);
    // Under 15 until sprint 16c's step 12 knocked planets over and set tilts wandering.
    expect(sorted[Math.floor(sorted.length / 2)]! / DEG).toBeLessThan(20);
    const retrograde = free.filter((b) => b.rotation!.wRate < 0).length / free.length;
    expect(retrograde).toBeGreaterThan(0.01);
    // Isotropic tilts, half of them retrograde, are a tenth of the spins drawn here, all a knock
    // leaves, and `CHAOTIC_TILT_CHANCE` of the solid planets without a moon: some 0.17 in all.
    expect(retrograde).toBeLessThan(0.25);
  });

  it('locked planets lie inside the free ones', () => {
    let locked = 0;
    for (const { planets } of systems) {
      const flags = planets.map((p) => p.locked);
      locked += flags.filter(Boolean).length;
      const firstFree = flags.indexOf(false);
      if (firstFree >= 0) expect(flags.lastIndexOf(true)).toBeLessThan(firstFree);
    }
    expect(locked).toBeGreaterThan(0);
  });
});

describe('spheres of influence (S16b-1)', () => {
  it('every major body of 50 generated systems has exactly its Laplace SOI', () => {
    for (const seed of seedsOf({ prefix: 'soi-', from: 1, count: 50 })) {
      const { system } = generateSystem({ seed, epochJd: J2000_JD });
      for (const b of Object.values(system.bodies)) {
        if (!b.major || b.parentId === null || b.class === 'star') continue;
        const parent = getBody(system, b.parentId);
        expect(b.soiRadius, `${seed} ${b.id}`).toBe(laplaceSoiRadius(b.orbit!.a, b.mu, parent.mu));
      }
    }
  });
});
