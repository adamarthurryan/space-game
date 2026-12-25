/**
 * The stress scene (decision S10-17 in planning/archive/sprint-10.md): the sandbox's real solar system
 * with every asteroid of the sample, and 100 ships in a fixed mix, for the performance budgets
 * (S10-19) and New game ▾ → Stress test. Seeded through `rng.fork('stress')`, so a seed always
 * gives the same world.
 *
 * The mix (for 100 ships; another count scales each group, the Earth group taking the rest):
 * 40 in Earth orbit (LEO to GEO, random inclinations, with 6 co-orbital pairs within 50 km so the
 * proximity search has work), 15 lunar (orbits and transfers), 15 heliocentric transfers (to Mars
 * and Venus), 10 at Jupiter, 10 near asteroids (as the Near target preset: 5 km behind a minor
 * body, targeting it), and 10 on escape and flyby paths. About half of the free-flying ships have
 * 1–3 nodes; the last 4 Earth orbiters are Heavy Tankers with one long burn each (sprint 11).
 * There are 6 fleets (one per group), 3 docked stacks and an anchored root. Alarms: the
 * default impact alarm, a global SOI change, a fleet rendezvous, and node alarms.
 *
 * The ships are put in the world directly and `derived` is rebuilt once at the end, as a load
 * does, rather than refreshed ship by ship.
 */

import { registry } from '../../foundation/content/registry';
import { createRng, fork, int, next, range, shuffle, type Rng } from '../../foundation/math/rng';
import { DEG } from '../../foundation/math/units';
import { cross, normalize, norm, scale, type Vec3 } from '../../foundation/math/vec3';
import { propagate } from '../../foundation/orbital/propagate';
import { addAlarm } from '../../model/sim/alarms';
import {
  bodyLocalState,
  getBody,
  soiRadiusOf,
  type BodyId,
  type BodySystem,
} from '../../model/system/body';
import { assignShip, createFleet, type FleetId } from '../../model/sim/fleet';
import { MAX_NODES, MIN_NODE_LEAD } from '../../model/sim/maneuver';
import { createShip, type OrbitState, type Ship } from '../../model/sim/ship';
import { computeTrajectory } from '../../model/sim/trajectory';
import { createWorld, rebuildDerived, type World } from '../../model/sim/world';
import { generateRealSystem } from './realSystem';
import { orbitFromInput, presetOrbit } from './sandboxShips';
import { DEFAULT_IMPACT_LEAD, SANDBOX_EPOCH_JD } from './scenario';

/** The stress scene's default ship count (S10-17). */
export const STRESS_SHIPS = 100;

/** The groups of the mix, per 100 ships (S10-17). */
export const STRESS_MIX = {
  earth: 40,
  lunar: 15,
  helio: 15,
  jupiter: 10,
  asteroid: 10,
  escape: 10,
} as const;
export type StressGroup = keyof typeof STRESS_MIX;

/** The fleets, one per group, in this order. */
export const STRESS_FLEETS: Record<StressGroup, string> = {
  earth: 'Earth orbit',
  lunar: 'Lunar',
  helio: 'Interplanetary',
  jupiter: 'Jovian',
  asteroid: 'Prospectors',
  escape: 'Escape and flyby',
};

/** Co-orbital pairs in Earth orbit (S10-17), and how far apart they start at most, km. */
export const STRESS_PAIRS = 6;
export const STRESS_PAIR_SPACING = 50;
/** Docked stacks (root and one member, in Earth orbit) and anchored roots. */
export const STRESS_STACKS = 3;

/**
 * Heavy Tankers among the free Earth orbiters (the last ones), each with one long burn of
 * 1–2.5 km/s (about 10 to 20 minutes, S11-26 in planning/archive/sprint-11.md) in its first hours.
 */
export const STRESS_TANKERS = 4;

/** How far behind its asteroid a prospector starts, km (as the Near target preset, S9-25). */
const PROSPECTOR_BEHIND = 5;

/** Ship counts per group for `ships` ships: each group scaled, Earth orbit takes the rest. */
export function stressMix(ships: number): Record<StressGroup, number> {
  const n = Math.max(0, Math.floor(ships));
  const out = {} as Record<StressGroup, number>;
  let used = 0;
  for (const g of Object.keys(STRESS_MIX) as StressGroup[]) {
    if (g === 'earth') continue;
    out[g] = Math.floor((STRESS_MIX[g] * n) / STRESS_SHIPS);
    used += out[g];
  }
  out.earth = n - used;
  return out;
}

interface Draft {
  group: StressGroup;
  name: string;
  orbit: OrbitState;
}

/** A circular-ish orbit of `parentId` with periapsis `alt` km, e, and random angles. */
function randomOrbit(
  rng: Rng,
  sys: BodySystem,
  parentId: BodyId,
  alt: number,
  e: number,
  i: number,
): OrbitState {
  return orbitFromInput(
    sys,
    {
      parentId,
      periapsisAltitude: alt,
      e,
      i,
      lan: range(rng, 0, 360) * DEG,
      argp: range(rng, 0, 360) * DEG,
      nu: range(rng, 0, 360) * DEG,
      plane: 'equator',
    },
    0,
  );
}

const logUniform = (rng: Rng, lo: number, hi: number) =>
  Math.exp(range(rng, Math.log(lo), Math.log(hi)));

/** The orbit `km` km further along (or behind, negative) the same path. */
function alongPath(sys: BodySystem, o: OrbitState, km: number): OrbitState {
  const s = propagate(getBody(sys, o.parentId).mu, o, km / norm(o.v));
  return { parentId: o.parentId, t: o.t, r: { ...s.r }, v: { ...s.v } };
}

/** Earth orbits, LEO to GEO, with `STRESS_PAIRS` co-orbital pairs at the front. */
function earthShips(rng: Rng, sys: BodySystem, n: number): Draft[] {
  const out: Draft[] = [];
  for (let k = 0; out.length < n; k++) {
    const alt = logUniform(rng, 300, 35_786);
    const e = range(rng, 0, 0.05);
    const o = randomOrbit(rng, sys, 'earth', alt, e, range(rng, 0, 98) * DEG);
    out.push({ group: 'earth', name: `Orbiter ${k + 1}`, orbit: o });
    if (k < STRESS_PAIRS && out.length < n) {
      const gap = range(rng, 1, STRESS_PAIR_SPACING);
      out.push({ group: 'earth', name: `Orbiter ${k + 1}b`, orbit: alongPath(sys, o, -gap) });
    }
  }
  return out;
}

/** Lunar orbits, and (a third) transfers from Earth: the To the Moon preset, nudged. */
function lunarShips(rng: Rng, sys: BodySystem, n: number): Draft[] {
  const out: Draft[] = [];
  const transfers = Math.floor(n / 3);
  const tli = transfers > 0 ? presetOrbit(sys, 'to-the-moon', 0) : null;
  for (let k = 0; k < n; k++) {
    if (tli && k < transfers) {
      // A few m/s off the aimed transfer: some reach the Moon, some miss it.
      const dv = 1 + range(rng, -0.0015, 0.0015) / norm(tli.v);
      const v = scale(tli.v, dv);
      out.push({ group: 'lunar', name: `Selene ${k + 1}`, orbit: { ...tli, r: { ...tli.r }, v } });
    } else {
      const alt = logUniform(rng, 50, 5000);
      const o = randomOrbit(rng, sys, 'moon', alt, range(rng, 0, 0.3), range(rng, 0, 180) * DEG);
      out.push({ group: 'lunar', name: `Selene ${k + 1}`, orbit: o });
    }
  }
  return out;
}

/**
 * Heliocentric transfers from near Earth to Mars or Venus (S10-17): a Sun-centred ellipse from
 * just outside Earth's SOI, whose far apsis is near the target's orbit, departing at a random
 * angle ahead of Earth.
 */
function helioShips(rng: Rng, sys: BodySystem, n: number): Draft[] {
  const out: Draft[] = [];
  const sun = getBody(sys, 'sun');
  const earth = getBody(sys, 'earth');
  for (let k = 0; k < n; k++) {
    const toMars = k % 2 === 0;
    const target = getBody(sys, toMars ? 'mars' : 'venus');
    const e0 = bodyLocalState(sys, 'earth', 0);
    const h = normalize(cross(e0.r, e0.v));
    // Ahead of Earth along its orbit by 2–6 SOI radii.
    const lead = soiRadiusOf(earth) * range(rng, 2, 6);
    const along = normalize(e0.v);
    const r: Vec3 = {
      x: e0.r.x + along.x * lead,
      y: e0.r.y + along.y * lead,
      z: e0.r.z + along.z * lead,
    };
    const r1 = norm(r);
    const tOrbit = bodyLocalState(sys, target.id, 0);
    const r2 = norm(tOrbit.r) * range(rng, 0.97, 1.03);
    const a = (r1 + r2) / 2;
    const speed = Math.sqrt(sun.mu * (2 / r1 - 1 / a));
    const dir = normalize(cross(h, normalize(r)));
    // A small out-of-plane tilt.
    const tilt = range(rng, -1, 1) * DEG;
    const v = {
      x: (dir.x + h.x * tilt) * speed,
      y: (dir.y + h.y * tilt) * speed,
      z: (dir.z + h.z * tilt) * speed,
    };
    out.push({
      group: 'helio',
      name: `${toMars ? 'Ares' : 'Hesper'} ${k + 1}`,
      orbit: { parentId: 'sun', t: 0, r, v },
    });
  }
  return out;
}

/** Jupiter orbits, from inside Io's orbit to beyond Callisto's, some crossing moons' SOIs. */
function jupiterShips(rng: Rng, sys: BodySystem, n: number): Draft[] {
  const out: Draft[] = [];
  for (let k = 0; k < n; k++) {
    const alt = logUniform(rng, 2e5, 2e6);
    const o = randomOrbit(rng, sys, 'jupiter', alt, range(rng, 0, 0.4), range(rng, 0, 30) * DEG);
    out.push({ group: 'jupiter', name: `Zeus ${k + 1}`, orbit: o });
  }
  return out;
}

/** Escape hyperbolas from Earth, and inbound flybys of Mars and Venus. */
function escapeShips(rng: Rng, sys: BodySystem, n: number): Draft[] {
  const out: Draft[] = [];
  for (let k = 0; k < n; k++) {
    if (k % 2 === 0) {
      const earth = getBody(sys, 'earth');
      const rp = earth.radius + range(rng, 200, 1000);
      const vInf = range(rng, 1, 5);
      const e = 1 + (rp * vInf * vInf) / earth.mu;
      // From the periapsis outward.
      const atPeriapsis = orbitFromInput(
        sys,
        {
          parentId: 'earth',
          periapsisAltitude: rp - earth.radius,
          e,
          i: range(rng, 0, 60) * DEG,
          lan: range(rng, 0, 360) * DEG,
          argp: range(rng, 0, 360) * DEG,
          nu: 0,
          plane: 'equator',
        },
        0,
      );
      out.push({ group: 'escape', name: `Comet ${k + 1}`, orbit: atPeriapsis });
    } else {
      const body = getBody(sys, k % 4 === 1 ? 'mars' : 'venus');
      const alt = range(rng, 300, 3000);
      const rp = body.radius + alt;
      const vInf = range(rng, 2, 5);
      const e = 1 + (rp * vInf * vInf) / body.mu;
      // Inbound, well inside the SOI: the radius at ν grows without bound near the asymptote.
      const p = rp * (1 + e);
      const soi = soiRadiusOf(body);
      const cosNu = (p / (0.5 * soi) - 1) / e;
      const nu = -Math.acos(Math.max(-1, Math.min(1, cosNu)));
      out.push({
        group: 'escape',
        name: `Comet ${k + 1}`,
        orbit: orbitFromInput(
          sys,
          {
            parentId: body.id,
            periapsisAltitude: alt,
            e,
            i: range(rng, 0, 90) * DEG,
            lan: range(rng, 0, 360) * DEG,
            argp: range(rng, 0, 360) * DEG,
            nu,
            plane: 'ecliptic',
          },
          0,
        ),
      });
    }
  }
  return out;
}

/** The minor bodies a prospector can fly beside: Sun-orbiting, with no SOI. */
function prospectorBodies(sys: BodySystem): BodyId[] {
  return getBody(sys, sys.rootId).childIds.filter((id) => !getBody(sys, id).major);
}

/** Ships 5 km behind minor bodies in phase, each targeting its body (S9-25's preset). */
function asteroidShips(
  rng: Rng,
  sys: BodySystem,
  n: number,
): { drafts: Draft[]; bodies: BodyId[] } {
  const minors = shuffle(rng, prospectorBodies(sys));
  const drafts: Draft[] = [];
  const bodies: BodyId[] = [];
  for (let k = 0; k < n && minors.length > 0; k++) {
    const id = minors[k % minors.length]!;
    const s = bodyLocalState(sys, id, 0);
    const parentId = getBody(sys, id).parentId ?? sys.rootId;
    const behind = PROSPECTOR_BEHIND * (k < minors.length ? 1 : 1 + Math.floor(k / minors.length));
    const s0 = propagate(getBody(sys, parentId).mu, s, -behind / norm(s.v));
    drafts.push({
      group: 'asteroid',
      name: `Prospector ${k + 1}`,
      orbit: { parentId, t: 0, r: { ...s0.r }, v: { ...s0.v } },
    });
    bodies.push(id);
  }
  return { drafts, bodies };
}

/**
 * 1–3 nodes for the ship, inside its first segment, with small burns; none if the path is too
 * short. Node IDs come from the world's counter.
 */
function addNodes(rng: Rng, world: World, ship: Ship): void {
  const segs = computeTrajectory(world.system, ship.orbit, { maxSegments: 1 });
  const seg = segs[0];
  if (!seg) return;
  const end = Math.min(seg.tEnd, 60 * 86_400);
  if (!(end > 7200)) return;
  const count = Math.min(int(rng, 1, 3), MAX_NODES);
  const times = new Set<number>();
  for (let k = 0; k < count; k++) {
    const t = Math.round(range(rng, 3600, end - 600));
    if (t < MIN_NODE_LEAD || times.has(t)) continue;
    times.add(t);
  }
  for (const t of [...times].sort((a, b) => a - b)) {
    ship.plan.push({
      id: `node-${world.nextNodeSeq++}`,
      t,
      enabled: true,
      dv: {
        prograde: range(rng, -0.02, 0.05),
        normal: range(rng, -0.01, 0.01),
        radial: range(rng, -0.005, 0.005),
      },
    });
  }
}

/**
 * The stress scene (S10-17): deterministic for a seed. `opts.ships` (default 100) scales the mix;
 * the stacks, pairs and anchored root need the full mix and are skipped where a group is short.
 */
export function createStressWorld(seed = 1, opts: { ships?: number } = {}): World {
  const ships = opts.ships ?? STRESS_SHIPS;
  const root = fork(createRng(seed), 'stress');
  const sys = generateRealSystem(SANDBOX_EPOCH_JD);
  const world = createWorld(sys, 0);
  const mix = stressMix(ships);

  const asteroids = asteroidShips(fork(root, 'asteroid'), sys, mix.asteroid);
  const drafts: Draft[] = [
    ...earthShips(fork(root, 'earth'), sys, mix.earth),
    ...lunarShips(fork(root, 'lunar'), sys, mix.lunar),
    ...helioShips(fork(root, 'helio'), sys, mix.helio),
    ...jupiterShips(fork(root, 'jupiter'), sys, mix.jupiter),
    ...asteroids.drafts,
    ...escapeShips(fork(root, 'escape'), sys, mix.escape),
  ];

  // Fleets, one per group that has ships.
  const fleets = {} as Record<StressGroup, FleetId | undefined>;
  for (const g of Object.keys(STRESS_FLEETS) as StressGroup[]) {
    if (drafts.some((d) => d.group === g)) fleets[g] = createFleet(world, STRESS_FLEETS[g]);
  }

  const design = registry.design('starship');
  const tankerDesign = registry.design('heavy-tanker');
  if (!design || !tankerDesign) throw new Error('Unknown design: starship or heavy-tanker');
  // The last free Earth orbiters, after the pairs and the stacks, are tankers.
  const earthDrafts = drafts.filter((d) => d.group === 'earth');
  const tankerDrafts = new Set(
    earthDrafts.slice(
      Math.max(2 * STRESS_PAIRS + 2 * STRESS_STACKS, earthDrafts.length - STRESS_TANKERS),
    ),
  );
  const byGroup: Record<StressGroup, Ship[]> = {
    earth: [],
    lunar: [],
    helio: [],
    jupiter: [],
    asteroid: [],
    escape: [],
  };
  for (const d of drafts) {
    const seq = world.nextShipSeq++;
    const tanker = tankerDrafts.has(d);
    const ship = createShip(
      `ship-${seq}`,
      seq,
      tanker ? d.name.replace('Orbiter', 'Tanker') : d.name,
      tanker ? tankerDesign : design,
      d.orbit,
    );
    world.ships[ship.id] = ship;
    const fleet = fleets[d.group];
    if (fleet) assignShip(world, ship.id, fleet);
    byGroup[d.group].push(ship);
  }

  // The co-orbital pairs target each other's leader, so their approaches are listed.
  const earth = byGroup.earth;
  for (let k = 0; k + 1 < earth.length && k < 2 * STRESS_PAIRS; k += 2) {
    earth[k + 1]!.target = { kind: 'ship', id: earth[k]!.id };
  }
  // Prospectors target their bodies.
  byGroup.asteroid.forEach((s, k) => (s.target = { kind: 'body', id: asteroids.bodies[k]! }));

  // Docked stacks: after the pairs, an Earth ship takes the next as a member (same orbit).
  const stackStart = 2 * STRESS_PAIRS;
  for (let k = 0; k < STRESS_STACKS; k++) {
    const rootShip = earth[stackStart + 2 * k];
    const member = earth[stackStart + 2 * k + 1];
    if (!rootShip || !member) break;
    member.orbit = { ...rootShip.orbit, r: { ...rootShip.orbit.r }, v: { ...rootShip.orbit.v } };
    member.status = 'docked';
    member.dockedTo = rootShip.id;
    member.dockOrder = 1;
  }
  // The anchored root: the last prospector, on its body.
  const anchored = byGroup.asteroid.at(-1);
  if (anchored && anchored.target?.kind === 'body') {
    const bodyId = anchored.target.id;
    const s = bodyLocalState(sys, bodyId, 0);
    anchored.orbit = {
      parentId: getBody(sys, bodyId).parentId ?? sys.rootId,
      t: 0,
      r: { ...s.r },
      v: { ...s.v },
    };
    anchored.status = 'anchored';
    anchored.anchoredTo = bodyId;
    anchored.target = null;
  }

  // Nodes on about half of the free-flying ships.
  const nodeRng = fork(root, 'nodes');
  for (const ship of Object.values(world.ships)) {
    const free = ship.status === 'coasting';
    if (free && next(nodeRng) < 0.5) addNodes(nodeRng, world, ship);
  }

  // The tankers' long burns replace any nodes they were given.
  const tankerRng = fork(root, 'tankers');
  for (const ship of Object.values(world.ships)) {
    if (ship.designId !== 'heavy-tanker') continue;
    ship.plan = [
      {
        id: `node-${world.nextNodeSeq++}`,
        t: Math.round(range(tankerRng, 1800, 6 * 3600)),
        enabled: true,
        dv: {
          prograde: range(tankerRng, 1, 2.5),
          normal: range(tankerRng, -0.2, 0.2),
          radial: 0,
        },
      },
    ];
  }

  // Alarms: the default impact alarm, a global SOI change, a fleet rendezvous, node alarms.
  addAlarm(world, {
    scope: { kind: 'global' },
    trigger: { kind: 'event-type', type: 'impact' },
    leadTime: DEFAULT_IMPACT_LEAD,
    enabled: true,
    isDefault: true,
  });
  addAlarm(world, {
    scope: { kind: 'global' },
    trigger: { kind: 'event-type', type: 'soi-change' },
    leadTime: 0,
    enabled: true,
  });
  if (fleets.earth) {
    addAlarm(world, {
      scope: { kind: 'fleet', fleetId: fleets.earth },
      trigger: { kind: 'event-type', type: 'rendezvous' },
      leadTime: 600,
      enabled: true,
    });
  }
  const planned = Object.values(world.ships).filter((s) => s.plan.length > 0);
  for (const s of planned.slice(0, 8)) {
    addAlarm(world, {
      scope: { kind: 'ship', shipId: s.id },
      trigger: { kind: 'plan-item', itemId: s.plan[0]!.id },
      leadTime: 300,
      enabled: true,
    });
  }

  rebuildDerived(world);
  return world;
}
