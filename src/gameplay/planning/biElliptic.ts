/**
 * Bi-elliptic transfer (decision S8-12 in planning/archive/sprint-8.md): from a near-circular orbit, burn
 * 1 raises the apoapsis to the intermediate radius, burn 2 at that apoapsis moves the periapsis to
 * the final radius, and burn 3 at that periapsis circularises. Burns 2 and 3 are placed on the
 * path through the earlier burns, so they follow the real path. The readouts compare the total
 * with the Hohmann transfer for the same change.
 */

import { scale } from '../../foundation/math/vec3';
import { elementsFromState } from '../../foundation/orbital/elements';
import { soiRadiusOf } from '../../model/system/body';
import type { ShipId } from '../../model/sim/ship';
import type { World } from '../../model/sim/world';
import { alongVelocityFor, toPlannedNode, unit } from './burn';
import { afterNode, burnContext, draftNodeId, isError, pathWith } from './context';
import { hohmann } from './hohmann';
import { passageOnPath, stateOnPath } from './path';
import { HOHMANN_MAX_E, circulariseOn } from './transfer';
import { apsisGoal, circularGoal, passageRetime } from './finite';
import {
  emptyInfo,
  toolError,
  type BurnGoal,
  type PlannedNode,
  type ToolSolution,
  type When,
} from './types';

export interface BiElliptic {
  /** Signed, km/s: positive prograde. */
  dv1: number;
  dv2: number;
  dv3: number;
  /** The two half-ellipses, s. */
  tof: number;
}

/** The three burns between circular coplanar orbits r1 and r2 through the apoapsis rb. */
export function biElliptic(mu: number, r1: number, r2: number, rb: number): BiElliptic {
  const a1 = (r1 + rb) / 2;
  const a2 = (r2 + rb) / 2;
  const vis = (r: number, a: number) => Math.sqrt(mu * (2 / r - 1 / a));
  return {
    dv1: vis(r1, a1) - Math.sqrt(mu / r1),
    dv2: vis(rb, a2) - vis(rb, a1),
    dv3: Math.sqrt(mu / r2) - vis(r2, a2),
    tof: Math.PI * (Math.sqrt(a1 ** 3 / mu) + Math.sqrt(a2 ** 3 / mu)),
  };
}

const dvNorm = (n: PlannedNode) => Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial);

/** The S8-12 tool. */
export function biEllipticTool(
  world: World,
  shipId: ShipId,
  p: { altitude: number; apoapsis: number; when: When; circularise: boolean },
): ToolSolution {
  if (!Number.isFinite(p.altitude) || !Number.isFinite(p.apoapsis)) {
    return toolError('The altitudes are not numbers');
  }
  const c = burnContext(world, shipId, p.when);
  if (isError(c)) return toolError(c.error);
  if (!(elementsFromState(c.mu, c.pre).e < HOHMANN_MAX_E)) {
    return toolError('Circularise first: a bi-elliptic transfer starts from a near-circular orbit');
  }
  const R = c.parent.radius;
  const r2 = R + p.altitude;
  const rb = R + p.apoapsis;
  if (!(r2 > R)) return toolError(`The final orbit is below the surface of ${c.parent.name}`);
  if (rb < Math.max(c.r, r2)) {
    return toolError('The intermediate apoapsis must be above both the start and the final orbit');
  }
  const soi = soiRadiusOf(c.parent);
  if (Number.isFinite(soi) && rb > soi) {
    return toolError(`The intermediate apoapsis would leave ${c.parent.name}'s SOI`);
  }

  const k1 = alongVelocityFor(c.mu, c.pre, 'apoapsis', rb);
  if (k1 === null) return toolError("The intermediate apoapsis can't be reached from here");
  const n1 = toPlannedNode(
    world.system,
    c.parentId,
    c.t,
    c.pre,
    scale(unit(c.pre.v), k1),
    'Burn 1',
  );

  // Burn 2 at the apoapsis of the path through burn 1.
  const path1 = pathWith(world, shipId, [n1]);
  const t2 = passageOnPath(world, path1.slice(afterNode(path1, draftNodeId(0))), 'apoapsis', c.t);
  const at2 = t2 === null ? null : stateOnPath(world, path1, t2);
  if (t2 === null || !at2) return toolError('The path leaves before the intermediate apoapsis');
  const k2 = alongVelocityFor(c.mu, at2.state, 'periapsis', r2);
  if (k2 === null) return toolError("The final periapsis can't be reached from the apoapsis");
  const n2 = toPlannedNode(
    world.system,
    at2.parentId,
    t2,
    at2.state,
    scale(unit(at2.state.v), k2),
    'Burn 2',
  );
  const nodes = [n1, n2];
  // The finite burns' goals (S11-18): each burn's apsis, burn 2 at the corrected path's apoapsis.
  const goals: BurnGoal[] = [
    apsisGoal(world.system, 'apoapsis', rb),
    { ...apsisGoal(world.system, 'periapsis', r2), retime: passageRetime(world, 'apoapsis', 0) },
  ];

  if (p.circularise) {
    const path2 = pathWith(world, shipId, [n1, n2]);
    const after2 = path2.slice(afterNode(path2, draftNodeId(1)));
    const t3 = passageOnPath(world, after2, 'periapsis', t2);
    const n3 = t3 === null ? null : circulariseOn(world, path2, t3, 'Burn 3');
    if (!n3) return toolError('The path leaves before the final periapsis');
    nodes.push(n3);
    goals.push({ ...circularGoal(world.system), retime: passageRetime(world, 'periapsis', 1) });
  }

  const total = nodes.reduce((s, n) => s + dvNorm(n), 0);
  const h = hohmann(c.mu, c.r, r2);
  const bi = biElliptic(c.mu, c.r, r2, rb);
  const info = emptyInfo();
  info.readouts.push(
    { key: 'Δv total', value: total, unit: 'km/s' },
    { key: 'Hohmann instead', value: Math.abs(h.dv1) + Math.abs(h.dv2), unit: 'km/s' },
    { key: 'Transfer time', value: bi.tof, unit: 's' },
  );
  if (total > Math.abs(h.dv1) + Math.abs(h.dv2)) {
    info.warnings.push('A Hohmann transfer is cheaper for this change');
  }
  return { ok: true, nodes, info, goals };
}
