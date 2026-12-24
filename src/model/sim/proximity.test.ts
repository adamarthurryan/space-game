import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { peek, pop } from '../../foundation/math/pqueue';
import { vec3 } from '../../foundation/math/vec3';
import {
  closestApproaches,
  separationIntervals,
  type RelativeStateFn,
} from '../../foundation/orbital/approach';
import type { StateVector } from '../../foundation/orbital/elements';
import { propagate } from '../../foundation/orbital/propagate';
import { addTestShip, alarmWorld, leo, node, reg } from './alarmTestKit';
import { bodyLocalState, buildBodySystem, type BodyInput } from '../system/body';
import { dispatch } from './events';
import {
  APPROACH_MAX_STEPS,
  APPROACH_SAMPLES_PER_ORBIT,
  PROXIMITY_RANK,
  RENDEZVOUS_RANGE,
  RENDEZVOUS_SPEED,
  approachesFor,
  approachesOn,
  blockAt,
  pairKeyOf,
  pairOf,
  refreshProximity,
  rendezvousAt,
  rebuildProximity,
  rendezvousTarget,
  type ProxRef,
  type Rendezvous,
} from './proximity';
import { createShip, type OrbitState, type ShipId } from './ship';
import { setTarget } from './target';
import { MU_PLANET, syntheticSystem } from '../system/testSystem';
import { addShip, createWorld, rebuildDerived, refreshShip, type World } from './world';
import { burnSegment, segmentStart } from './trajectory';

const R = 7000;
const N = Math.sqrt(MU_PLANET / R ** 3);
const P = (2 * Math.PI) / N;

const ship = (id: ShipId): ProxRef => ({ kind: 'ship', id });
const rock: ProxRef = { kind: 'body', id: 'rock' };

/** A circular, equatorial orbit of radius r around the planet, `phase` rad ahead of +x. */
function circular(r: number, phase = 0): OrbitState {
  const v = Math.sqrt(MU_PLANET / r);
  return {
    parentId: 'planet',
    t: 0,
    r: vec3(r * Math.cos(phase), r * Math.sin(phase), 0),
    v: vec3(-v * Math.sin(phase), v * Math.cos(phase), 0),
  };
}

const pairKey = (x: ProxRef, y: ProxRef) => pairKeyOf(x, y).key;
/** Points `from` at the ship `to` (S10-30: only target pairs are searched). */
const aim = (w: World, from: ShipId, to: ShipId | null) =>
  setTarget(w, from, to === null ? null : { kind: 'ship', id: to });
const pairsOf = (w: World, id: ShipId) =>
  Object.keys(w.derived.proximity.pairs).filter((k) => k.split('|').includes(`ship:${id}`));

/** The synthetic system plus a 5 km minor body on a circular orbit at R around the planet. */
function rockWorld(): World {
  const base = syntheticSystem();
  const inputs: BodyInput[] = Object.values(base.bodies).map((b) => {
    const { id, name, class: cls, parentId, mu, radius, atmosphereHeight, orbit } = b;
    const out: BodyInput = { id, name, class: cls, parentId, mu, radius, atmosphereHeight };
    if (orbit) out.orbit = orbit;
    return out;
  });
  inputs.push({
    id: 'rock',
    name: 'Rock',
    class: 'asteroid',
    parentId: 'planet',
    mu: 1e-9,
    radius: 5,
    atmosphereHeight: 0,
    orbit: { a: R, e: 0, i: 0, lan: 0, argp: 0, meanAnomaly: 0, meanMotion: N },
  });
  return createWorld(buildBodySystem(base.epochJd, inputs), 0);
}

function addAt(w: World, orbit: OrbitState): ShipId {
  const seq = w.nextShipSeq;
  const s = createShip(`ship-${seq}`, seq, `S${seq}`, registry.designs[0]!, orbit);
  addShip(w, s);
  return s.id;
}

describe('pairs (S9-3, S9-4, S10-30)', () => {
  it('pairs a ship with its target only, in the same SOI, whichever side targets', () => {
    const moonOrbit: OrbitState = {
      parentId: 'moon',
      t: 0,
      r: vec3(2000, 0, 0),
      v: vec3(0, Math.sqrt(4902.8 / 2000), 0),
    };
    const w = alarmWorld([
      { orbit: circular(R) },
      { orbit: circular(R + 0.3, 0.01) },
      { orbit: circular(20_000) },
      { orbit: moonOrbit },
    ]);
    rebuildDerived(w);
    const p = w.derived.proximity;
    // No targets: nothing is searched, however close.
    expect(p.pairs).toEqual({});
    expect(p.stats.pairSearches).toBe(0);
    const k12 = pairKey(ship('ship-1'), ship('ship-2'));
    aim(w, 'ship-2', 'ship-1');
    expect(Object.keys(p.pairs)).toEqual([k12]);
    // Far apart but around one parent: searched, for the approach list.
    aim(w, 'ship-3', 'ship-1');
    expect(Object.keys(p.pairs).sort()).toEqual([k12, pairKey(ship('ship-1'), ship('ship-3'))]);
    // Around the moon: no window in common, no pair.
    aim(w, 'ship-4', 'ship-1');
    expect(Object.keys(p.pairs)).toHaveLength(2);
    // Two ships targeting each other share the pair; it goes when neither does.
    aim(w, 'ship-1', 'ship-2');
    aim(w, 'ship-2', null);
    expect(p.pairs[k12]).toBeDefined();
    aim(w, 'ship-1', null);
    expect(p.pairs[k12]).toBeUndefined();
    expect(Object.keys(p.pairs)).toEqual([pairKey(ship('ship-1'), ship('ship-3'))]);
  });

  it('stack members never pair; their root does', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }, { orbit: circular(R + 0.2, 1e-4) }]);
    const m = w.ships['ship-2']!;
    m.status = 'docked';
    m.dockedTo = 'ship-1';
    m.dockOrder = 1;
    refreshShip(w, 'ship-2');
    // ship-3 targets the member: the pair is with its root.
    aim(w, 'ship-3', 'ship-2');
    expect(pairsOf(w, 'ship-2')).toEqual([]);
    expect(Object.keys(w.derived.proximity.pairs)).toEqual([
      pairKey(ship('ship-1'), ship('ship-3')),
    ]);
    // A ref naming the member goes through the root.
    expect(pairOf(w, ship('ship-2'), ship('ship-3'))).toBe(
      pairOf(w, ship('ship-1'), ship('ship-3')),
    );
    expect(pairOf(w, ship('ship-1'), ship('ship-2'))).toBeNull();
  });

  it('a minor body pairs with a ship targeting it, from its surface', () => {
    const w = rockWorld();
    const r = bodyLocalState(w.system, 'rock', 0);
    // 5.3 km from the centre, 0.3 km from the surface, at rest relative to it.
    const id = addAt(w, { parentId: 'planet', t: 0, r: vec3(r.r.x + 5.3, r.r.y, r.r.z), v: r.v });
    // Untargeted, the body isn't searched (S10-30).
    expect(rendezvousAt(w, ship(id), rock, 0)).toBeNull();
    setTarget(w, id, rock);
    const rv = rendezvousAt(w, ship(id), rock, 0);
    expect(rv).not.toBeNull();
    expect(rv!.startsInside).toBe(true);
    expect(rv!.parentId).toBe('planet');
    expect(rv!.tEnd).toBeGreaterThan(0);
    expect(rendezvousTarget(w, id, 0)).toEqual(rock);
    // Measured from the centre, 5.3 km would be far out of range.
    expect(5.3).toBeGreaterThan(RENDEZVOUS_RANGE);
  });

  it('a path through a minor body is allowed: the distance is clamped at 0', () => {
    const w = rockWorld();
    const at = bodyLocalState(w.system, 'rock', 100);
    const s: StateVector = { r: at.r, v: { ...at.v, z: at.v.z + 0.001 } };
    const s0 = propagate(MU_PLANET, s, -100);
    const id = addAt(w, { parentId: 'planet', t: 0, r: s0.r, v: s0.v });
    setTarget(w, id, rock);
    const list = approachesFor(w, id);
    expect(list.length).toBeGreaterThan(0);
    expect(list[0]!.t).toBeCloseTo(100, 3);
    expect(list[0]!.distance).toBe(0);
    expect(list[0]!.speed).toBeCloseTo(0.001, 6);
    expect(list[0]!.rendezvous).toBe(true);
    expect(list.every((a) => a.distance >= 0)).toBe(true);
  });
});

describe('approach lists and rendezvous', () => {
  it('lists every minimum for a ship targeting a ship, and the same from approachesOn', () => {
    const w = alarmWorld([{ orbit: circular(R) }, { orbit: circular(R + 2, 0.02) }]);
    expect(w.derived.approaches['ship-2']).toBeUndefined();
    setTarget(w, 'ship-2', { kind: 'ship', id: 'ship-1' });
    const list = w.derived.approaches['ship-2']!;
    // Two circular orbits 2 km apart: the separation is monotonic until the phases meet.
    expect(list.length).toBe(1);
    expect(list[0]!.distance).toBeCloseTo(2, 2);
    expect(list[0]!.rendezvous).toBe(false);
    const segs = w.derived.trajectories['ship-2']!.segments;
    expect(approachesOn(w, segs, ship('ship-1'), 0)).toEqual(list);
    // A major body target has no list.
    setTarget(w, 'ship-2', { kind: 'body', id: 'moon' });
    expect(w.derived.approaches['ship-2']).toBeUndefined();
  });

  it('identical paths are one rendezvous over the whole span, open at the start (S9-13)', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo }, { orbit: leo }]);
    aim(w, 'ship-1', 'ship-2');
    const pair = pairOf(w, ship('ship-1'), ship('ship-2'))!;
    expect(pair.rendezvous).toEqual([
      { tStart: 0, tEnd: pair.searchedTo, parentId: 'planet', startsInside: true },
    ]);
    expect(pair.minima).toEqual([]);
    // The span: APPROACH_MAX_STEPS sieve steps.
    expect(pair.searchedTo).toBeCloseTo((APPROACH_MAX_STEPS * P) / APPROACH_SAMPLES_PER_ORBIT, 3);
    expect(rendezvousTarget(w, 'ship-1', 1000)).toEqual(ship('ship-2'));
    // Only the target: ship-3, on the same path, isn't searched until targeted (S10-30).
    expect(pairOf(w, ship('ship-1'), ship('ship-3'))).toBeNull();
    expect(rendezvousTarget(w, 'ship-2', 1000)).toBeNull();
    aim(w, 'ship-1', 'ship-3');
    expect(rendezvousTarget(w, 'ship-1', 1000)).toEqual(ship('ship-3'));
    expect(pairOf(w, ship('ship-1'), ship('ship-2'))).toBeNull();
  });

  it('a burn by one ends the rendezvous at its time', () => {
    const w = alarmWorld([{ orbit: leo }, { orbit: leo, plan: [node('node-1', 2000, 0.01)] }]);
    aim(w, 'ship-2', 'ship-1');
    const pair = pairOf(w, ship('ship-1'), ship('ship-2'))!;
    expect(pair.rendezvous[0]!.tStart).toBe(0);
    // 10 m/s apart after the burn: out of rendezvous during it (the speed test).
    const burn = burnSegment(w.derived.trajectories['ship-2']!.segments, 'node-1')!;
    expect(pair.rendezvous[0]!.tEnd).toBeGreaterThan(burn.burnStart);
    expect(pair.rendezvous[0]!.tEnd).toBeLessThan(burn.burnEnd);
    expect(rendezvousAt(w, ship('ship-1'), ship('ship-2'), burn.burnStart - 1)).not.toBeNull();
    expect(rendezvousAt(w, ship('ship-1'), ship('ship-2'), burn.burnEnd + 1)).toBeNull();
    expect(RENDEZVOUS_SPEED).toBeLessThan(0.01);
  });
});

describe('incremental updates (S9-5)', () => {
  function threeShips() {
    const w = alarmWorld([
      { orbit: circular(R) },
      { orbit: circular(R + 0.3, 0.01) },
      { orbit: circular(R + 0.4, 0.02) },
    ]);
    aim(w, 'ship-2', 'ship-1');
    aim(w, 'ship-3', 'ship-2');
    return w;
  }

  it("changing one ship's plan searches only its pairs and the lists targeting it", () => {
    const w = threeShips();
    const p = w.derived.proximity;
    const before = p.stats.pairSearches;
    const bc = p.pairs[pairKey(ship('ship-2'), ship('ship-3'))]!;
    const list = w.derived.approaches['ship-2']!;
    w.ships['ship-1']!.plan = [node('node-1', 1000, 0.002)];
    refreshShip(w, 'ship-1');
    expect(p.stats.pairSearches - before).toBe(1);
    expect(p.pairs[pairKey(ship('ship-2'), ship('ship-3'))]).toBe(bc);
    expect(w.derived.approaches['ship-2']).not.toBe(list);
    // ship-3's change leaves ship-2's list alone.
    const list2 = w.derived.approaches['ship-2']!;
    const n = p.stats.pairSearches;
    w.ships['ship-3']!.plan = [node('node-2', 1000, 0.002)];
    refreshShip(w, 'ship-3');
    expect(p.stats.pairSearches - n).toBe(1);
    expect(w.derived.approaches['ship-2']).toBe(list2);
    // Nothing changed: nothing searched.
    const m = p.stats.pairSearches;
    refreshProximity(w, 'ship-1');
    expect(p.stats.pairSearches).toBe(m);
  });

  it('a drag searches only the ship–target pair; the rest when it ends', () => {
    const w = threeShips();
    const p = w.derived.proximity;
    const before = p.stats.pairSearches;
    w.ships['ship-2']!.plan = [node('node-1', 1000, 0.002)];
    refreshShip(w, 'ship-2', { proximity: 'target' });
    expect(p.stats.pairSearches - before).toBe(1);
    const v = w.derived.trajectories['ship-2']!.version;
    expect(p.pairs[pairKey(ship('ship-1'), ship('ship-2'))]!.version).toBe(`1|${v}`);
    expect(p.pairs[pairKey(ship('ship-2'), ship('ship-3'))]!.version).not.toContain(`${v}|`);
    refreshProximity(w, 'ship-2');
    expect(p.stats.pairSearches - before).toBe(2);
    expect(p.pairs[pairKey(ship('ship-2'), ship('ship-3'))]!.version).toBe(`${v}|1`);
  });

  it('setting a target adds the pair and clearing it drops it; rebuilding gives the same results', () => {
    const w = threeShips();
    aim(w, 'ship-3', null);
    expect(pairOf(w, ship('ship-2'), ship('ship-3'))).toBeNull();
    aim(w, 'ship-3', 'ship-2');
    expect(pairOf(w, ship('ship-2'), ship('ship-3'))).not.toBeNull();
    // ship-3 catches ship-2 up only after the span: an empty list, but a list.
    expect(w.derived.approaches['ship-3']).toEqual([]);
    const { pairs, nextHorizon } = w.derived.proximity;
    const approaches = w.derived.approaches;
    rebuildDerived(w);
    expect(w.derived.proximity.pairs).toEqual(pairs);
    expect(w.derived.proximity.nextHorizon).toBe(nextHorizon);
    expect(w.derived.approaches).toEqual(approaches);
    aim(w, 'ship-3', null);
    expect(w.derived.approaches['ship-3']).toBeUndefined();
    expect(pairOf(w, ship('ship-2'), ship('ship-3'))).toBeNull();
  });
});

describe('the span and the proximity-horizon event (S9-5, S9-7)', () => {
  // ship-2 is 0.2 km above ship-1 and θ0 ahead; ship-1 catches it up after about 80 orbits.
  const delta = 0.2;
  const drift = N - Math.sqrt(MU_PLANET / (R + delta) ** 3);
  const theta0 = 80 * P * drift;

  it('finds a rendezvous 80 orbits ahead after the horizon, as a direct search does', () => {
    const w = alarmWorld([{ orbit: circular(R) }, { orbit: circular(R + delta, theta0) }]);
    aim(w, 'ship-2', 'ship-1');
    const key = pairKey(ship('ship-1'), ship('ship-2'));
    const first = w.derived.proximity.pairs[key]!;
    const span = (APPROACH_MAX_STEPS * P) / APPROACH_SAMPLES_PER_ORBIT;
    expect(first.searchedTo).toBeCloseTo(span, 3);
    expect(first.horizon).toBe(first.searchedTo);
    expect(first.rendezvous).toEqual([]);
    expect(w.derived.proximity.nextHorizon).toBe(first.horizon);

    // The single horizon event, ranked after ship events.
    const e = peek(w.derived.events)!;
    expect(e.value).toEqual({ type: 'proximity-horizon' });
    expect(e.key).toBe(first.horizon);
    expect(e.rank).toBe(PROXIMITY_RANK);
    expect(e.tieKey).toBe('horizon');
    pop(w.derived.events);
    w.clock.t = e.key;
    dispatch(reg, w, e.value);

    const next = w.derived.proximity.pairs[key]!;
    expect(next.searchedFrom).toBe(first.horizon);
    expect(next.rendezvous).toHaveLength(1);
    const found = next.rendezvous[0]!;
    expect(found.startsInside).toBe(false);
    expect(found.tStart / P).toBeGreaterThan(79);
    expect(found.tStart / P).toBeLessThan(80);

    // The direct search over the whole window.
    const s1 = w.derived.trajectories['ship-1']!.segments[0]!;
    const s2 = w.derived.trajectories['ship-2']!.segments[0]!;
    const a = segmentStart(s1);
    const b = segmentStart(s2);
    const rel: RelativeStateFn = (t, out) => {
      const x = propagate(MU_PLANET, a, t);
      const y = propagate(MU_PLANET, b, t);
      out.r = { x: y.r.x - x.r.x, y: y.r.y - x.r.y, z: y.r.z - x.r.z };
      out.v = { x: y.v.x - x.v.x, y: y.v.y - x.v.y, z: y.v.z - x.v.z };
      return out;
    };
    const s = { t0: 0, t1: 100 * P, step: P / APPROACH_SAMPLES_PER_ORBIT };
    const minima = closestApproaches(rel, s);
    const direct = separationIntervals(rel, minima, {
      ...s,
      range: RENDEZVOUS_RANGE,
      speed: RENDEZVOUS_SPEED,
      surface: 0,
    });
    expect(direct).toHaveLength(1);
    expect(found.tStart).toBeCloseTo(direct[0]!.tStart, 3);
    expect(found.tEnd).toBeCloseTo(direct[0]!.tEnd, 3);
  });

  it('a ship without pairs queues no horizon', () => {
    const w = alarmWorld([{ orbit: leo }]);
    addTestShip(w, circular(30_000));
    expect(w.derived.proximity.nextHorizon).toBeNull();
    expect(w.derived.events.heap.some((e) => e.value.type === 'proximity-horizon')).toBe(false);
  });
});

describe('grid-anchored search (S10-11)', () => {
  // ship-2 0.45 km ahead along track, inclined so it swings 0.3 km across: the separation runs
  // between 0.45 and 0.54 km twice an orbit, so the pair has many minima and rendezvous.
  const ahead = 0.45 / R;
  const inc = 0.3 / R;
  const v = Math.sqrt(MU_PLANET / R);
  const swinging: OrbitState = {
    parentId: 'planet',
    t: 0,
    r: vec3(
      R * Math.cos(ahead),
      R * Math.sin(ahead) * Math.cos(inc),
      R * Math.sin(ahead) * Math.sin(inc),
    ),
    v: vec3(
      -v * Math.sin(ahead),
      v * Math.cos(ahead) * Math.cos(inc),
      v * Math.cos(ahead) * Math.sin(inc),
    ),
  };
  const key = pairKey(ship('ship-1'), ship('ship-2'));

  /** The pair as searched with the clock at t. */
  function searchedAt(t: number) {
    const w = alarmWorld([{ orbit: circular(R) }, { orbit: swinging }]);
    w.ships['ship-2']!.target = { kind: 'ship', id: 'ship-1' };
    w.clock.t = t;
    rebuildProximity(w);
    return w.derived.proximity.pairs[key]!;
  }

  /** The rendezvous as a search from t would keep them. */
  const from = (list: readonly Rendezvous[], t: number): Rendezvous[] =>
    list
      .filter((r) => r.tEnd >= t)
      .map((r) => ({ ...r, tStart: Math.max(r.tStart, t), startsInside: r.tStart <= t }));

  it('gives the same minima and rendezvous from the later time on, whenever it ran', () => {
    const t = 1000;
    const a = searchedAt(t);
    expect(a.minima.length).toBeGreaterThan(20);
    expect(a.rendezvous.length).toBeGreaterThan(20);
    for (const later of [t + 0.37 * 3600, t + 3 * 86_400]) {
      const b = searchedAt(later);
      expect(b.minima.length).toBeGreaterThan(0);
      expect(b.minima).toEqual(a.minima.filter((m) => m.t >= later));
      expect(b.rendezvous).toEqual(from(a.rendezvous, later));
      expect(b.horizon).toBe(a.horizon);
      expect(b.searchedTo).toBe(a.searchedTo);
    }
  });

  it('ends the span at the block end, and the next search starts the next block', () => {
    const a = searchedAt(1000);
    const step = (APPROACH_MAX_STEPS * P) / APPROACH_SAMPLES_PER_ORBIT;
    expect(a.horizon).toBeCloseTo(step, 3);
    expect(a.horizon).toBeGreaterThan(1000 + 3 * 86_400);
    const h = P / APPROACH_SAMPLES_PER_ORBIT;
    expect(blockAt(0, h, 1000)).toEqual({ start: 0, end: blockAt(0, h, 0).end });
    const next = blockAt(0, h, blockAt(0, h, 0).end);
    expect(next.start).toBe(blockAt(0, h, 0).end);
    // The horizon event's search, at the block end, gives the next block's end.
    const w = alarmWorld([{ orbit: circular(R) }, { orbit: swinging }]);
    aim(w, 'ship-2', 'ship-1');
    const first = w.derived.proximity.pairs[key]!.horizon!;
    w.clock.t = first;
    dispatch(reg, w, { type: 'proximity-horizon' });
    const second = w.derived.proximity.pairs[key]!;
    expect(second.searchedFrom).toBe(first);
    expect(second.horizon).toBeCloseTo(2 * first, 3);
    expect(second.minima.every((m) => m.t >= first)).toBe(true);
  });

  it('keeps a rendezvous in progress at the search time, open at the start', () => {
    const a = searchedAt(1000);
    const r = a.rendezvous[5]!;
    const mid = (r.tStart + r.tEnd) / 2;
    const b = searchedAt(mid);
    expect(b.rendezvous[0]).toEqual({ ...r, tStart: mid, startsInside: true });
    expect(b.rendezvous[1]).toEqual(a.rendezvous[6]);
  });
});
