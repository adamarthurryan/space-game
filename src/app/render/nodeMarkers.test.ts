import { describe, expect, it } from 'vitest';
import { addNode, editNode, spawnShip } from '../../gameplay/game/actions';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { norm, sub } from '../../foundation/math/vec3';
import { bodyStateIn } from '../../model/system/body';
import { segmentStateAt } from '../../model/sim/trajectory';
import { nodeAnchor, nodeMarkers } from './nodeMarkers';

function setUp() {
  const w = createSandboxWorld();
  const r = spawnShip(w, {
    designId: 'starship',
    orbit: presetOrbit(w.system, 'leo-lunar-plane', 0),
  });
  if (!r.ok) throw new Error(r.error);
  return { w, id: r.value };
}

describe('nodeMarkers', () => {
  it('puts a node at its time on the trajectory', () => {
    const { w, id } = setUp();
    addNode(w, id, { t: 1000, dv: { prograde: 0.5, normal: 0, radial: 0 } });
    const traj = w.derived.trajectories[id]!;
    const [m] = nodeMarkers(w.system, w.ships[id]!, traj, 0, 'earth', true);
    // On the drawn burn at the node's time (S11-23), off the coasting path by the burn so far.
    const burn = traj.segments[1]!;
    expect(burn.kind).toBe('thrust');
    expect(burn.tStart).toBeLessThan(1000);
    const onBurn = segmentStateAt(w.system, burn, 1000).r;
    expect(norm(sub(m!.pos, onBurn))).toBe(0);
    const coasting = segmentStateAt(w.system, traj.segments[0]!, 1000).r;
    expect(norm(sub(m!.pos, coasting))).toBeGreaterThan(0.1);
    expect(m).toMatchObject({ nodeId: 'node-1', state: 'enabled', editable: true, t: 1000 });
  });

  it('takes the gizmo frame from the burn’s reference state (S11-3)', () => {
    const { w, id } = setUp();
    addNode(w, id, { t: 1000, dv: { prograde: 0.5, normal: 0, radial: 0 } });
    const traj = w.derived.trajectories[id]!;
    const a = nodeAnchor(w.system, w.ships[id]!, traj, 'node-1', 'earth')!;
    const coasting = segmentStateAt(w.system, traj.segments[0]!, 1000);
    expect(a.parentId).toBe('earth');
    expect(norm(sub(a.pre.r, coasting.r))).toBeLessThan(1e-9);
    expect(norm(sub(a.pre.v, coasting.v))).toBeLessThan(1e-12);
    expect(a.segment).toBe(traj.segments[1]);
  });

  it('expresses it in another frame at the node’s time', () => {
    const { w, id } = setUp();
    addNode(w, id, { t: 1000 });
    const traj = w.derived.trajectories[id]!;
    const [m] = nodeMarkers(w.system, w.ships[id]!, traj, 0, 'moon', false);
    const r = segmentStateAt(w.system, traj.segments[0]!, 1000).r;
    const off = bodyStateIn(w.system, 'earth', 'moon', 1000).r;
    expect(norm(sub(m!.pos, { x: r.x + off.x, y: r.y + off.y, z: r.z + off.z }))).toBeLessThan(
      1e-6,
    );
    expect(m!.editable).toBe(false);
  });

  it('marks disabled nodes, and skips past and unreached ones', () => {
    const { w, id } = setUp();
    addNode(w, id, { t: 1000 });
    addNode(w, id, { t: 2000 });
    editNode(w, id, 'node-2', { enabled: false });
    const ship = w.ships[id]!;
    // An unreached node: past the end of the trajectory.
    ship.plan.push({
      id: 'far',
      t: 1e12,
      enabled: true,
      dv: { prograde: 0, normal: 0, radial: 0 },
    });
    const traj = w.derived.trajectories[id]!;
    const ms = nodeMarkers(w.system, ship, traj, 1500, 'earth', true);
    expect(ms.map((m) => [m.nodeId, m.state])).toEqual([['node-2', 'disabled']]);
  });
});
