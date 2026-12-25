/**
 * The Plan ▾ menu's tools and their panel fields (decisions S7-21 and S7-22 in
 * planning/archive/sprint-7.md). Pure: names, groups, the When choices each tool offers on the ship's
 * path, and default parameters taken from the path at the plan start.
 */

import { elementsFromState } from '../../../foundation/orbital/elements';
import { hasApsides } from '../../../foundation/orbital/passages';
import { orbitAngles } from '../../../gameplay/planning/basic';
import { contextAt, isError, shipStart } from '../../../gameplay/planning/context';
import { startSegment } from '../../../gameplay/planning/path';
import { defaultArrivalAltitude } from '../../../gameplay/planning/aim';
import { cheapestTof } from '../../../gameplay/planning/lambertTransfer';
import { defaultPorkchopParams } from '../../../gameplay/planning/porkchop';
import { hohmannWindow } from '../../../gameplay/planning/transfer';
import type { ToolId, ToolParams, When } from '../../../gameplay/planning/types';
import type { ShipId } from '../../../model/sim/ship';
import type { Body } from '../../../model/system/body';
import type { World } from '../../../model/sim/world';
import { NEEDS_TARGET } from '../../../gameplay/planning/tools';
import {
  defaultInterceptTargetParams,
  FINE_TUNE_DISTANCE,
} from '../../../gameplay/planning/rendezvous';
import { MIN_NODE_LEAD } from '../../../model/sim/maneuver';
import { targetObject } from '../../../model/sim/proximity';

export const TOOL_NAMES: Readonly<Record<ToolId, string>> = {
  'change-pe': 'Change Pe',
  'change-ap': 'Change Ap',
  circularise: 'Circularise',
  'change-inclination': 'Change inclination',
  'change-lan': 'Change LAN',
  'match-planes': 'Match planes with target',
  hohmann: 'Hohmann to target',
  intercept: 'Intercept at time',
  'bi-elliptic': 'Bi-elliptic',
  'return-from-moon': 'Return from moon',
  porkchop: 'Porkchop planner',
  'match-velocity': 'Match velocity at closest approach',
  'fine-tune': 'Fine-tune closest approach',
  'intercept-target': 'Intercept target',
};

/** The menu's groups (S7-21); later tools are not listed until they exist. */
export const TOOL_GROUPS: readonly {
  name: 'Orbit' | 'Plane' | 'Transfer' | 'Rendezvous';
  tools: ToolId[];
}[] = [
  {
    name: 'Orbit',
    tools: ['change-pe', 'change-ap', 'circularise', 'change-inclination', 'change-lan'],
  },
  { name: 'Plane', tools: ['match-planes'] },
  {
    name: 'Transfer',
    tools: ['hohmann', 'intercept', 'porkchop', 'bi-elliptic', 'return-from-moon'],
  },
  { name: 'Rendezvous', tools: ['intercept-target', 'fine-tune', 'match-velocity'] },
];

export const NEEDS_TARGET_TEXT = 'Needs a target: right-click a body or ship, or press T';

/** The shape of the orbit at the plan start, which decides the When choices. */
export interface StartOrbit {
  circular: boolean;
  /** Open (e ≥ 1): no apoapsis. */
  open: boolean;
  /** In the reference plane: no AN or DN. */
  inPlane: boolean;
  /** Altitudes, km; ap absent for an open orbit. */
  pe: number;
  ap?: number;
  i: number;
  lan: number;
}

/** The ship's orbit at the plan start, or null. */
export function startOrbit(world: World, shipId: ShipId): StartOrbit | null {
  const start = shipStart(world, shipId);
  if (isError(start)) return null;
  const seg = startSegment(start);
  if (!seg) return null;
  const c = contextAt(world, start, Math.max(start.tFrom, seg.tStart));
  if (isError(c)) return null;
  const el = elementsFromState(c.mu, c.pre);
  const { i, lan } = orbitAngles(c);
  const R = c.parent.radius;
  const open = el.e >= 1;
  const out: StartOrbit = {
    circular: !hasApsides(el.e, 'periapsis'),
    open,
    inPlane: Math.sin(i) < 1e-9,
    pe: el.p / (1 + el.e) - R,
    i,
    lan,
  };
  if (!open) out.ap = el.p / (1 - el.e) - R;
  return out;
}

export type WhenKey = 'next-pe' | 'next-ap' | 'next-an' | 'next-dn' | 'soonest-node' | 'after';

export const WHEN_LABELS: Readonly<Record<WhenKey, string>> = {
  'next-pe': 'At next Pe',
  'next-ap': 'At next Ap',
  'next-an': 'At next AN',
  'next-dn': 'At next DN',
  'soonest-node': 'At the next node',
  after: 'After a time',
};

export const whenKey = (w: When): WhenKey => (typeof w === 'object' ? 'after' : w);

/** The When choices a tool offers on this orbit (S7-17), each with a reason if unavailable. */
export function whenChoices(
  tool: ToolId,
  o: StartOrbit | null,
): { key: WhenKey; disabled?: string }[] {
  const apsis = (k: 'next-pe' | 'next-ap') => {
    const reason = o?.circular
      ? 'Circular orbit'
      : k === 'next-ap' && o?.open
        ? 'Open orbit'
        : undefined;
    return reason ? { key: k, disabled: reason } : { key: k };
  };
  const node = (k: 'next-an' | 'next-dn' | 'soonest-node') =>
    o?.inPlane ? { key: k, disabled: 'In the equator plane' } : { key: k };
  switch (tool) {
    case 'change-pe':
    case 'change-ap':
    case 'circularise':
    case 'bi-elliptic':
      return [apsis('next-pe'), apsis('next-ap'), { key: 'after' }];
    case 'fine-tune':
      return [{ key: 'after' }, apsis('next-pe'), apsis('next-ap')];
    case 'change-inclination':
      return [
        node('soonest-node'),
        node('next-an'),
        node('next-dn'),
        o?.inPlane
          ? { key: 'after' }
          : { key: 'after', disabled: 'Only on an orbit in the equator plane' },
      ];
    default:
      return [];
  }
}

/** The first available choice, as a When (`after` defaults to 10 minutes). */
function firstWhen(tool: ToolId, o: StartOrbit | null, prefer: WhenKey[]): When {
  const choices = whenChoices(tool, o);
  for (const k of prefer) {
    if (choices.some((c) => c.key === k && !c.disabled)) return k === 'after' ? { after: 600 } : k;
  }
  return { after: 600 };
}

/** The parameters a tool opens with (S7-22): the current values at the plan start. */
export function defaultParams(world: World, shipId: ShipId, tool: ToolId): ToolParams {
  const o = startOrbit(world, shipId);
  switch (tool) {
    case 'change-pe':
      return {
        tool,
        altitude: Math.round(o?.pe ?? 0),
        when: firstWhen(tool, o, ['next-ap', 'after']),
      };
    case 'change-ap':
      return {
        tool,
        altitude: Math.round(o?.ap ?? (o?.pe ?? 0) + 1000),
        when: firstWhen(tool, o, ['next-pe', 'after']),
      };
    case 'circularise':
      return {
        tool,
        when: firstWhen(tool, o, o?.open ? ['next-pe', 'after'] : ['next-ap', 'next-pe', 'after']),
      };
    case 'change-inclination':
      return { tool, inclination: o?.i ?? 0, when: firstWhen(tool, o, ['soonest-node', 'after']) };
    case 'change-lan':
      return { tool, lan: o?.lan ?? 0 };
    case 'match-planes':
      return { tool, at: 'soonest' };
    case 'hohmann': {
      const ref = world.ships[shipId]?.target;
      const body = ref?.kind === 'body' ? world.system.bodies[ref.id] : undefined;
      return { tool, capture: true, periapsis: body ? defaultArrivalAltitude(body) : 300 };
    }
    case 'intercept':
      return interceptDefaults(world, shipId);
    case 'bi-elliptic': {
      const alt = Math.round(o?.pe ?? 0);
      return {
        tool,
        altitude: alt * 15,
        apoapsis: alt * 40,
        when: firstWhen(tool, o, ['after']),
        circularise: true,
      };
    }
    case 'porkchop':
      return defaultPorkchopParams(world, shipId);
    case 'return-from-moon': {
      const planet = moonPlanet(world, shipId);
      return { tool, periapsis: planet ? defaultArrivalAltitude(planet) : 300, capture: false };
    }
    case 'match-velocity':
      return { tool, approach: 'next', lead: 0 };
    case 'fine-tune':
      return {
        tool,
        approach: 'next',
        distance: FINE_TUNE_DISTANCE,
        when: { after: MIN_NODE_LEAD },
      };
    case 'intercept-target':
      return defaultInterceptTargetParams(world, shipId);
    default: {
      const never: never = tool;
      return never;
    }
  }
}

/**
 * Intercept at time opens at the next Hohmann window, if there is one (S8-11), else an hour from
 * the plan start with the Hohmann time of flight between the current radii, or a day.
 */
function interceptDefaults(
  world: World,
  shipId: ShipId,
): Extract<ToolParams, { tool: 'intercept' }> {
  const ref = world.ships[shipId]?.target;
  const body = ref?.kind === 'body' ? world.system.bodies[ref.id] : undefined;
  const periapsis = body ? defaultArrivalAltitude(body) : 300;
  const base = {
    tool: 'intercept' as const,
    revs: 0,
    branch: 'left' as const,
    capture: true,
    periapsis,
  };
  const win = hohmannWindow(world, shipId);
  if (win) {
    const tof = cheapestTof(world, shipId, win.tDep, win.tof) ?? win.tof * 0.9;
    return { ...base, tDep: win.tDep, tArr: win.tDep + tof };
  }
  const start = shipStart(world, shipId);
  const t0 = (isError(start) ? world.clock.t : start.tFrom) + 3600;
  return { ...base, tDep: t0, tArr: t0 + 86_400 };
}

/** The planet of the moon the ship orbits at the plan start, or null. */
export function moonPlanet(world: World, shipId: ShipId): Body | null {
  const start = shipStart(world, shipId);
  if (isError(start)) return null;
  const seg = startSegment(start);
  const parent = seg ? world.system.bodies[seg.parentId] : undefined;
  const pId = parent?.parentId;
  if (!pId || pId === world.system.rootId) return null;
  return world.system.bodies[pId] ?? null;
}

export const MOON_ORBIT_TEXT = 'Needs an orbit around a moon';
/** Plan ▾'s reason for the Rendezvous group with a major-body target (S9-16). */
export const RENDEZVOUS_TARGET_TEXT = 'Needs a ship or a minor body as the target';
const RENDEZVOUS_TOOLS: ReadonlySet<ToolId> = new Set([
  'match-velocity',
  'fine-tune',
  'intercept-target',
]);

/** Why a tool can't be chosen from Plan ▾ for this ship, or null (S7-21, S8-13, S9-16). */
export function menuRefusal(world: World, shipId: ShipId, tool: ToolId): string | null {
  if (NEEDS_TARGET[tool] && !world.ships[shipId]?.target) return NEEDS_TARGET_TEXT;
  if (tool === 'return-from-moon' && !moonPlanet(world, shipId)) return MOON_ORBIT_TEXT;
  if (RENDEZVOUS_TOOLS.has(tool) && !targetObject(world, shipId)) return RENDEZVOUS_TARGET_TEXT;
  return null;
}
