import { describe, expect, it } from 'vitest';
import { addNode, spawnShip } from '../../../gameplay/game/actions';
import { SMOKE_TLI } from '../../../generation/scenarios/lunarMission';
import { presetOrbit } from '../../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { DEG } from '../../../foundation/math/units';
import { getBody } from '../../../model/system/body';
import { massAt, propellantAt } from '../../../model/sim/burn';
import { burnSegment } from '../../../model/sim/trajectory';
import { eventLabel, shipDetails } from './shipDetails';
import { runUntilBurning } from './testStores';

describe('shipDetails', () => {
  it("gives Kestrel's design, propellant and orbit", () => {
    const w = createSandboxWorld();
    const d = shipDetails(w, 'ship-1', 0);
    expect(d.name).toBe('Kestrel');
    expect(d.designName).toBe('Starship');
    expect(d.status).toBe('coasting');
    expect(d.propellant.map((p) => [p.name, p.mass, p.capacity])).toEqual([
      ['Oxygen', 1_253_000, 1_253_000],
      ['Methane', 347_000, 347_000],
    ]);
    expect(d.stats.dv).toBeGreaterThan(7.5);
    const R = getBody(w.system, 'earth').radius;
    expect(d.orbit!.parentId).toBe('earth');
    expect(d.orbit!.periapsis - R).toBeCloseTo(400, 3);
    expect(d.orbit!.apoapsis! - R).toBeCloseTo(400, 3);
    expect(d.orbit!.i).toBeCloseTo(51.6 * DEG, 9);
    expect(d.orbit!.inclinationPlane).toBe('equator');
    expect(d.orbit!.escape).toBe(false);
    expect(d.events).toEqual([]);
  });

  it('lists an escape ship as escaping, with a Sun SOI event', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'earth-escape', 0),
    });
    const d = shipDetails(w, r.ok ? r.value : '', 0);
    expect(d.orbit!.escape).toBe(true);
    expect(d.orbit!.apoapsis).toBeUndefined();
    expect(d.events.map(eventLabel)).toEqual(['Sun SOI']);
  });

  it('reports an impact', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, { designId: 'starship', orbit: presetOrbit(w.system, 'suborbital', 0) });
    const id = r.ok ? r.value : '';
    expect(shipDetails(w, id, 0).events.map(eventLabel)).toEqual(['Impact (Earth)']);
    w.ships[id]!.status = 'destroyed';
    w.ships[id]!.destroyedAt = { t: 100, bodyId: 'earth' };
    const d = shipDetails(w, id, 200);
    expect(d.destroyed).toEqual({ t: 100, bodyName: 'Earth' });
    expect(d.orbit).toBeUndefined();
  });
});

describe('shipDetails at a preview time (S7-9)', () => {
  it('past a node: the post-node orbit and the reduced mass and Δv', () => {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    const id = r.value;
    addNode(w, id, { t: SMOKE_TLI.dt, dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 } });
    const now = shipDetails(w, id, 0);
    const later = shipDetails(w, id, SMOKE_TLI.dt + 3600);
    expect(later.orbit!.apoapsis! > 3e5 || later.orbit!.escape).toBe(true);
    expect(now.orbit!.apoapsis!).toBeLessThan(1e4);
    expect(later.stats.dv).toBeCloseTo(now.stats.dv - SMOKE_TLI.dv, 6);
    expect(later.stats.wetMass).toBeLessThan(now.stats.wetMass);
    expect(later.propellant[0]!.mass).toBeLessThan(now.propellant[0]!.mass);
    // Past the Moon SOI entry, around the Moon.
    const entry = w.derived.trajectories[id]!.segments.find((s) => s.endEvent === 'soi-enter')!;
    expect(shipDetails(w, id, entry.tEnd + 600).orbit!.parentId).toBe('moon');
    expect(shipDetails(w, id, entry.tEnd + 600).events.every((e) => e.t >= entry.tEnd)).toBe(true);
  });

  it('past the trajectory: not predicted, or impacted', () => {
    const w = createSandboxWorld();
    const end = w.derived.trajectories['ship-1']!.segments.at(-1)!.tEnd;
    const d = shipDetails(w, 'ship-1', end + 10);
    expect(d.notPredicted).toBe(true);
    expect(d.orbit).toBeUndefined();
    const r = spawnShip(w, { designId: 'starship', orbit: presetOrbit(w.system, 'suborbital', 0) });
    if (!r.ok) throw new Error(r.error);
    const hit = w.derived.trajectories[r.value]!.segments.at(-1)!.tEnd;
    expect(shipDetails(w, r.value, hit + 10).impactedBy?.bodyName).toBe('Earth');
  });
});

describe('shipDetails during a burn (S11-25)', () => {
  /** The TLI ship, and its burn's first thrust segment. */
  function tli() {
    const w = createSandboxWorld();
    const r = spawnShip(w, {
      designId: 'starship',
      orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
    });
    if (!r.ok) throw new Error(r.error);
    const n = addNode(w, r.value, {
      t: SMOKE_TLI.dt,
      dv: { prograde: SMOKE_TLI.dv, normal: 0, radial: 0 },
    });
    if (!n.ok) throw new Error(n.error);
    const seg = burnSegment(w.derived.trajectories[r.value]!.segments, n.value)!;
    return { w, id: r.value, seg };
  }
  const total = (d: ReturnType<typeof shipDetails>) => d.propellant.reduce((a, p) => a + p.mass, 0);

  it('lists the burn at its start and its end, with its node and duration', () => {
    const { w, id } = tli();
    expect(shipDetails(w, id, 0).events.slice(0, 2).map(eventLabel)).toEqual([
      expect.stringMatching(/^Burn start · node 1 · 4 min \d\d s · 3\.14 km\/s$/),
      'Burn end · node 1',
    ]);
  });

  it('in preview, the propellant falls linearly through the burn', () => {
    const { w, id, seg } = tli();
    const before = total(shipDetails(w, id, seg.burnStart));
    const t = seg.burnStart + 100;
    expect(before - total(shipDetails(w, id, t))).toBeCloseTo(seg.mdot * 100, 3);
    expect(shipDetails(w, id, t).stats.wetMass).toBeCloseTo(massAt(seg, t), 3);
  });

  it('live, the mass and propellant come from the running burn', () => {
    const { w, id, seg } = tli();
    runUntilBurning(id, w);
    w.clock.t += 60;
    const d = shipDetails(w, id, w.clock.t);
    expect(d.stats.wetMass).toBeCloseTo(massAt(seg, w.clock.t), 3);
    expect(d.propellant.map((p) => p.mass)).toEqual(
      Object.values(propellantAt(w.ships[id]!.burn!, w.clock.t)),
    );
  });
});
