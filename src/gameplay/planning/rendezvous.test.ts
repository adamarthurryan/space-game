import { describe, expect, it } from 'vitest';
import { registry } from '../../foundation/content/registry';
import { add, norm, sub, vec3, type Vec3 } from '../../foundation/math/vec3';
import { propagate } from '../../foundation/orbital/propagate';
import { bodyLocalState, buildBodySystem, type BodyInput } from '../../model/system/body';
import {
  approachesOn,
  RENDEZVOUS_RANGE,
  RENDEZVOUS_SPEED,
  rendezvousAt,
  type ProxRef,
} from '../../model/sim/proximity';
import { createShip, type OrbitState, type ShipId } from '../../model/sim/ship';
import { dock } from '../../model/sim/stack';
import { setTarget, targetStateIn } from '../../model/sim/target';
import { trajectoryStateAt } from '../../model/sim/trajectory';
import { circularSystem, MU_PLANET } from '../../model/system/testSystem';
import { addShip, createWorld, shipPointAt, type World } from '../../model/sim/world';
import { cellTimes, porkchopRows, porkchopSpec } from './porkchop';
import {
  approachesOnPath,
  defaultInterceptTargetParams,
  fineTune,
  INTERCEPT_DEP_CELLS,
  interceptClearance,
  interceptTarget,
  matchVelocity,
} from './rendezvous';
import { applyResult } from './testKit';
import type { ToolSolution } from './types';

const R = 7000;
const V = Math.sqrt(MU_PLANET / R);
const N = V / R;
const P = (2 * Math.PI) / N;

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

/** The circular test system, plus a 5 km minor body on the circular orbit R around the planet. */
function world(): World {
  const base = circularSystem();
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

/**
 * The orbit that is at `rel` (position, velocity) from `of` at time T, propagated back to t = 0:
 * a ship whose closest approach to `of` is near T when rel's position is ⟂ to its velocity.
 */
function passing(of: OrbitState, T: number, dr: Vec3, dv: Vec3): OrbitState {
  const at = propagate(MU_PLANET, { r: of.r, v: of.v }, T);
  const back = propagate(MU_PLANET, { r: add(at.r, dr), v: add(at.v, dv) }, -T);
  return { parentId: 'planet', t: 0, r: back.r, v: back.v };
}

const ship = (id: ShipId): ProxRef => ({ kind: 'ship', id });
const rock: ProxRef = { kind: 'body', id: 'rock' };
const readout = (r: ToolSolution, key: string) => {
  if (!r.ok) throw new Error(r.error);
  return r.info.readouts.find((x) => x.key === key)?.value;
};
const relSpeed = (w: World, a: ShipId, b: ShipId, t: number) => {
  const pa = shipPointAt(w, a, t)!;
  const pb = shipPointAt(w, b, t)!;
  return norm(sub(pa.state.v, pb.state.v));
};

describe('Match velocity at closest approach (S9-17)', () => {
  it('leaves the pair at rest, in rendezvous when the approach was within range', () => {
    const w = world();
    const a = addAt(w, circular(R));
    // 100 m out of plane at t = 1000 s, passing at 10 m/s along the radial.
    const b = addAt(w, passing(circular(R), 1000, vec3(0, 0, 0.1), vec3(0.01, 0, 0)));
    setTarget(w, a, ship(b));
    const r = matchVelocity(w, a, { tool: 'match-velocity', approach: 'next', lead: 0 });
    expect(r.ok).toBe(true);
    expect(readout(r, 'Approach distance')).toBeCloseTo(0.1, 3);
    expect(readout(r, 'Relative speed')).toBeCloseTo(0.01, 4);
    expect(readout(r, 'Rendezvous after the burn')).toBe(1);
    if (r.ok) expect(r.info.warnings).toEqual([]);
    applyResult(w, a, r);
    const t = r.ok ? r.nodes[0]!.t : 0;
    expect(Math.abs(t - 1000)).toBeLessThan(1);
    expect(relSpeed(w, a, b, t + 1)).toBeLessThan(1e-6);
    expect(rendezvousAt(w, ship(a), ship(b), t + 60)).not.toBeNull();
  });

  it('warns when the approach is outside the range; the lead moves the burn earlier', () => {
    const w = world();
    const a = addAt(w, circular(R));
    const b = addAt(w, passing(circular(R), 1000, vec3(0, 0, 12.4), vec3(0.05, 0, 0)));
    setTarget(w, a, ship(b));
    const r = matchVelocity(w, a, { tool: 'match-velocity', approach: 'next', lead: 300 });
    if (!r.ok) throw new Error(r.error);
    expect(r.info.warnings).toEqual([
      'Closest approach 12.4 km: use Fine-tune closest approach first',
    ]);
    expect(readout(r, 'Rendezvous after the burn')).toBe(0);
    const ca = approachesOnPath(w, a)[0]!;
    expect(r.nodes[0]!.t).toBeCloseTo(ca.t - 300, 6);
  });
});

describe('Fine-tune closest approach (S9-18)', () => {
  it('brings a 30 km miss to 200 ± 1 m', () => {
    const w = world();
    const a = addAt(w, circular(R));
    const b = addAt(w, passing(circular(R), 1500, vec3(0, 0, 30), vec3(0.1, 0, 0)));
    setTarget(w, a, ship(b));
    expect(approachesOnPath(w, a)[0]!.distance).toBeCloseTo(30, 2);
    const r = fineTune(w, a, {
      tool: 'fine-tune',
      approach: 'next',
      distance: 0.2,
      when: { after: 1 },
    });
    expect(r.ok).toBe(true);
    expect(Math.abs(readout(r, 'New approach distance')! - 0.2)).toBeLessThan(1e-3);
    const path = applyResult(w, a, r);
    const ca = approachesOn(w, path, ship(b), 2).find((x) => Math.abs(x.t - 1500) < 300)!;
    expect(Math.abs(ca.distance - 0.2)).toBeLessThan(1e-3);
  });

  it('for a minor body, the distance is from its surface', () => {
    const w = world();
    const a = addAt(w, passing(circular(R), 1500, vec3(0, 0, 30), vec3(0.1, 0, 0)));
    setTarget(w, a, rock);
    const r = fineTune(w, a, {
      tool: 'fine-tune',
      approach: 'next',
      distance: 0.2,
      when: { after: 1 },
    });
    const path = applyResult(w, a, r);
    const ca = approachesOn(w, path, rock, 2).find((x) => Math.abs(x.t - 1500) < 300)!;
    expect(Math.abs(ca.distance - 0.2)).toBeLessThan(1e-3);
    // The centre distance is the radius plus the distance.
    const p = trajectoryStateAt(w.system, path, ca.t)!.state.r;
    expect(Math.abs(norm(sub(p, bodyLocalState(w.system, 'rock', ca.t).r)) - 5.2)).toBeLessThan(
      1e-3,
    );
  });

  it('a path through a minor body is allowed', () => {
    const w = world();
    const a = addAt(w, passing(circular(R), 1500, vec3(0, 0, 0), vec3(0.02, 0, 0)));
    setTarget(w, a, rock);
    expect(approachesOnPath(w, a)[0]!.distance).toBe(0);
    const m = matchVelocity(w, a, { tool: 'match-velocity', approach: 'next', lead: 0 });
    expect(m.ok).toBe(true);
    const r = fineTune(w, a, {
      tool: 'fine-tune',
      approach: 'next',
      distance: 0.2,
      when: { after: 1 },
    });
    expect(Math.abs(readout(r, 'New approach distance')! - 0.2)).toBeLessThan(1e-3);
  });

  it('the correction must come at least a minute before the approach', () => {
    const w = world();
    const a = addAt(w, circular(R));
    const b = addAt(w, passing(circular(R), 1500, vec3(0, 0, 30), vec3(0.1, 0, 0)));
    setTarget(w, a, ship(b));
    const r = fineTune(w, a, {
      tool: 'fine-tune',
      approach: 'next',
      distance: 0.2,
      when: { after: 1450 },
    });
    expect(r).toEqual({
      ok: false,
      error: 'The correction must be at least a minute before the closest approach',
    });
  });
});

describe('Intercept target (S9-19)', () => {
  it('in LEO with the target 40° ahead: within 2% of a 400 × 300 grid; Capture ends in rendezvous', () => {
    const w = world();
    const a = addAt(w, circular(R));
    const b = addAt(w, circular(R, (40 * Math.PI) / 180));
    setTarget(w, a, ship(b));
    const p = defaultInterceptTargetParams(w, a);
    expect(p.tofMin).toBeCloseTo(0.2 * P, 6);
    expect(p.tofMax).toBeCloseTo(1.5 * P, 6);
    expect(p.depWithin).toBe(30 * 86_400);
    // Over a few orbits: the brute force grid has the same range.
    const q = { ...p, depWithin: 4 * P };
    const r = interceptTarget(w, a, q);
    if (!r.ok) throw new Error(r.error);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Match velocity']);
    const cost = readout(r, 'Δv total')!;
    const spec = porkchopSpec(w, a, {
      tool: 'porkchop',
      depFrom: 1,
      depTo: q.depWithin,
      tofMin: q.tofMin,
      tofMax: q.tofMax,
      capture: true,
      periapsis: 0,
      pick: null,
    });
    if ('error' in spec) throw new Error(spec.error);
    const big = { ...spec, dep: { ...spec.dep, n: 400 }, tof: { ...spec.tof, n: 300 } };
    const grid = porkchopRows(big, 0, 400);
    const clears = interceptClearance(w, a)!;
    let brute = Infinity;
    grid.dv.forEach((v, k) => {
      if (!(v < brute)) return;
      const { tDep, tArr } = cellTimes(big, Math.floor(k / 300), k % 300);
      if (clears(tDep, tArr - tDep)) brute = v;
    });
    expect(Math.abs(cost - brute) / brute).toBeLessThan(0.02);
    expect(INTERCEPT_DEP_CELLS).toBe(48);
    const path = applyResult(w, a, r);
    const tArr = r.nodes[1]!.t;
    expect(readout(r, 'Arrival distance')!).toBeLessThan(RENDEZVOUS_RANGE);
    // In rendezvous on the tool's path (the finite burns are corrected in sprint 11's step 5).
    const s = trajectoryStateAt(w.system, path, tArr + 60)!;
    const tb = targetStateIn(w, ship(b), s.parentId, tArr + 60)!;
    expect(norm(sub(s.state.r, tb.r))).toBeLessThan(RENDEZVOUS_RANGE);
    expect(norm(sub(s.state.v, tb.v))).toBeLessThan(RENDEZVOUS_SPEED);
  });
});

describe('refusals (S9-16, S9-2)', () => {
  const tools = (w: World, id: ShipId) => [
    matchVelocity(w, id, { tool: 'match-velocity', approach: 'next', lead: 0 }),
    fineTune(w, id, { tool: 'fine-tune', approach: 'next', distance: 0.2, when: { after: 1 } }),
    interceptTarget(w, id, defaultInterceptTargetParams(w, id)),
  ];
  const errors = (rs: ToolSolution[]) => rs.map((r) => (r.ok ? 'ok' : r.error));

  it('no target, a major body, a target in another SOI, a docked ship', () => {
    const w = world();
    const a = addAt(w, circular(R));
    expect(errors(tools(w, a))).toEqual(Array(3).fill('Needs a target'));
    setTarget(w, a, { kind: 'body', id: 'moon' });
    expect(errors(tools(w, a))).toEqual(
      Array(3).fill('Rendezvous tools need a ship or a minor body as the target'),
    );
    const m = addAt(w, {
      parentId: 'moon',
      t: 0,
      r: vec3(2000, 0, 0),
      v: vec3(0, Math.sqrt(4902.8 / 2000), 0),
    });
    w.ships[m]!.name = 'Tern';
    setTarget(w, a, ship(m));
    expect(errors(tools(w, a))).toEqual(
      Array(3).fill('Rendezvous tools need the target in the same SOI (Tern is around Moon)'),
    );
    const c = addAt(w, circular(R + 0.1, 1e-5));
    dock(w, a, ship(c), 0);
    setTarget(w, c, ship(m));
    expect(errors(tools(w, c))).toEqual(Array(3).fill('S3 is docked to S1: undock to plan'));
  });
});
