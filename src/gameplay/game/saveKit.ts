/**
 * Shared set-up for the save tests (S10-7, S10-10 in planning/archive/sprint-10.md): the kitchen-sink
 * world, which has every kind of saved state, and the number-by-number world comparison the
 * reload test uses. Test-only.
 */

import { norm, vec3 } from '../../foundation/math/vec3';
import { propagate } from '../../foundation/orbital/propagate';
import { defaultInterceptTargetParams } from '../planning/rendezvous';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { registerAlarmHandlers } from '../../model/sim/alarms';
import { bodyLocalState, getBody } from '../../model/system/body';
import {
  createEventRegistry,
  registerProximityHandlers,
  registerShipHandlers,
  type EventRegistry,
  type SimEvent,
} from '../../model/sim/events';
import { approachesFor } from '../../model/sim/proximity';
import type { OrbitState, ShipId } from '../../model/sim/ship';
import { upcomingEvents } from '../../model/sim/upcoming';
import { advanceWorld, shipPointAt, type World } from '../../model/sim/world';
import {
  addAlarm,
  addNode,
  applyTool,
  assignShip,
  createFleet,
  dismissNotification,
  dockWith,
  editAlarm,
  editNode,
  setDockArmed,
  setDropOn,
  setTarget,
  setWarpIndex,
  spawnShip,
  warpToNode,
  type AlarmParams,
} from './actions';
import { SAVED_WORLD_KEYS, type ViewHint } from './save';

/** The sim's handlers, as `useWorld` registers them. */
export function simRegistry(): EventRegistry {
  const reg = createEventRegistry();
  registerShipHandlers(reg);
  registerProximityHandlers(reg);
  registerAlarmHandlers(reg);
  return reg;
}

function must<T>(r: { ok: true; value: T } | { ok: false; error: string }, what: string): T {
  if (!r.ok) throw new Error(`${what}: ${r.error}`);
  return r.value;
}

function spawn(w: World, name: string, orbit: OrbitState): ShipId {
  return must(spawnShip(w, { designId: 'starship', name, orbit }), `spawn ${name}`);
}

/** A ship's state now as an orbit, moved by `dr` km along x. */
function besideShip(w: World, shipId: ShipId, dr = 0): OrbitState {
  const p = shipPointAt(w, shipId, w.clock.t);
  if (!p) throw new Error(`${shipId} is not predicted now`);
  const { r, v } = p.state;
  return { parentId: p.parentId, t: w.clock.t, r: { ...r, x: r.x + dr }, v: { ...v } };
}

/**
 * Runs frames of `dt` wall seconds at warp index `warp`, going back to it after every drop to
 * ×1, until `done` or `limit` frames.
 */
export function runFrames(
  w: World,
  reg: EventRegistry,
  frames: number,
  warp: number,
  done: () => boolean = () => false,
  dt = 1 / 60,
): void {
  setWarpIndex(w, warp);
  for (let i = 0; i < frames && !done(); i++) {
    const r = advanceWorld(w, dt, reg);
    if (r.dropped) setWarpIndex(w, warp);
  }
}

/**
 * The kitchen-sink world (S10-7): the sandbox plus, after a few minutes of flight, a destroyed
 * ship (Dart, suborbital), fired and dismissed notifications, a ship mid-burn after an SOI change
 * in the burn and a later node (Lark, S11-28), a docked stack (Wren with Kestrel),
 * an anchored root (Mole on Bennu), a rendezvous in progress (Gull beside Tern), an armed ship
 * with a plan on an intercept of the stack (Finch), targets (a ship and a major body), two fleets
 * (one empty), alarms with every scope and trigger kind (and a disabled one), Drop to ×1 on SOI
 * changes, a remembered warp, a warp-to in progress to Finch's first node, and present-day worlds
 * on Mars, Jupiter, Venus and Earth (S15-3 in planning/sprint-15.md), deposits on Mars (S16-9 in
 * planning/sprint-16.md), and Saturn's rings, two belts and a star's phase on the Sun (S16b-3 in
 * planning/sprint-16b.md).
 */
export function kitchenSinkWorld(reg: EventRegistry = simRegistry()): World {
  const w = createSandboxWorld();
  // Present-day worlds (S15-3), as a generated system has: one with a surface, one without.
  getBody(w.system, 'mars').world = {
    surface: 'desert',
    temperature: 210,
    atmosphere: {
      pressure: 0.006,
      main: 'carbon-dioxide',
      gases: { 'carbon-dioxide': 0.0057, nitrogen: 0.00017 },
      oxygen: false,
    },
    // Sprint 16d's surface facts (S16d-10 to S16d-15).
    seed: 1_234_567_890,
    ice: { polar: false, subsurface: true, global: false },
    ocean: 'none',
    water: { depth: 0.03, cover: 0.008 },
    dried: { cover: 0.3, age: 3.4e9 },
    volcanic: false,
    life: 'none',
    // Sprint 16e's three facts (S16e-8): none of them here but that it was once molten.
    field: null,
    onceMolten: { until: 1e7 },
    // Sprint 16c's surface age, traits and processes going on today (S16c-18 to S16c-20).
    surfaceAge: 3.5e9,
    traits: ['dead-field'],
    ongoing: ['water-escaping'],
    cratering: {
      level: 'heavy',
      density: 0.05,
      basins: 21,
      largestBasin: 2300,
      flooded: 3,
      dated: [
        { diameter: 2300, age: 4.1e9, flooded: false },
        { diameter: 1500, age: 3.9e9, flooded: true },
      ],
      lavaCover: 0.2,
    },
  };
  // Deposits (S16-9), as a generated body has.
  getBody(w.system, 'mars').deposits = [
    {
      material: 'water-ice',
      grade: 'bulk',
      concentration: 0.4,
      tonnes: 2.5e12,
      rarity: 0.5,
      setting: 'subsoil',
      rule: 'ground-ice',
    },
    {
      material: 'phosphate',
      grade: 'lean',
      concentration: 0.021,
      tonnes: 4.2e10,
      rarity: 0.5,
      setting: 'crust',
      rule: 'volcanic-phosphate',
    },
  ];
  getBody(w.system, 'jupiter').world = {
    surface: 'gaseous',
    seed: 7,
    temperature: 165,
    atmosphere: { main: 'hydrogen', gases: {}, oxygen: false },
    ice: { polar: false, subsurface: false, global: false },
    ocean: 'none',
    volcanic: false,
    life: 'none',
    field: { strength: 4.17e-4, tilt: 0.18, longitude: 2.85 },
    onceMolten: null,
    surfaceAge: 0,
    traits: [],
    ongoing: [],
  };
  // A surface with craters but no basins (S16c-37), so without `largestBasin`.
  getBody(w.system, 'venus').world = {
    surface: 'volcanic',
    seed: 0,
    temperature: 737,
    atmosphere: {
      pressure: 92,
      main: 'carbon-dioxide',
      gases: { 'carbon-dioxide': 89, nitrogen: 3 },
      oxygen: false,
    },
    ice: { polar: false, subsurface: false, global: false },
    ocean: 'none',
    volcanic: true,
    life: 'none',
    field: null,
    onceMolten: { until: 1e7 },
    surfaceAge: 0,
    cratering: {
      level: 'light',
      density: 7e-6,
      basins: 0,
      flooded: 0,
      dated: [],
      lavaCover: 0.98,
    },
    traits: [],
    ongoing: [],
  };
  // Seas, so with their water (S16d-11).
  getBody(w.system, 'earth').world = {
    surface: 'continental',
    seed: 2 ** 32 - 1,
    temperature: 288,
    atmosphere: { pressure: 1, main: 'nitrogen', gases: { nitrogen: 0.78 }, oxygen: true },
    ice: { polar: false, subsurface: false, global: false, capEdge: 72 },
    ocean: 'surface',
    salt: 0.036,
    water: { depth: 2.7, cover: 0.71 },
    volcanic: true,
    life: 'complex',
    field: { strength: 3e-5, tilt: 0.16, longitude: -1.27 },
    onceMolten: { until: 6e7 },
    surfaceAge: 0,
    traits: ['magnetic-field'],
    ongoing: [],
  };
  // Rings, belts and a star's phase (S16b-3), as a generated system can have.
  getBody(w.system, 'saturn').rings = {
    inner: 74_500,
    outer: 140_220,
    kind: 'bright',
    composition: 'ice',
    mass: 1.5e19,
    opticalDepth: 1,
  };
  getBody(w.system, 'sun').star!.phase = 'subgiant';
  w.system.belts = [
    {
      id: 'main-belt',
      name: 'Main Belt',
      kind: 'asteroid',
      parentId: 'sun',
      inner: 3.14e8,
      outer: 4.94e8,
      eccentricity: 0.15,
      inclination: 0.17,
      mass: 2.4e21,
      counts: { over1km: 200_000, over10km: 5000, over100km: 30 },
      largestRadius: 470,
      composition: { stony: 0.17, carbonaceous: 0.75, metal: 0.08, icy: 0 },
    },
  ];
  // And what lies outside them (step 16e of sprint 16c).
  w.system.background = [
    {
      id: 'trojans-jupiter',
      kind: 'trojans',
      parentId: 'sun',
      planetId: 'jupiter',
      inner: 7.6e8,
      outer: 8e8,
      mass: 6e19,
      counts: { over1km: 72_000, over10km: 555, over100km: 1 },
      largestRadius: 112.5,
      composition: { stony: 0, carbonaceous: 1, metal: 0, icy: 0 },
    },
    {
      id: 'scattered',
      kind: 'scattered',
      parentId: 'sun',
      inner: 7.8e8,
      outer: 3e10,
      mass: 4e23,
      counts: { over1km: 590_000_000, over10km: 4_700_000, over100km: 4600 },
      amongPlanets: 620_000,
      largestRadius: 1163,
      composition: { stony: 0, carbonaceous: 0, metal: 0, icy: 1 },
    },
  ];
  const [kestrel, tern, heron] = ['ship-1', 'ship-2', 'ship-3'] as const;

  // A destroyed ship, and notifications: the default impact alarm and a time alarm fire.
  const dart = spawn(w, 'Dart', presetOrbit(w.system, 'suborbital', w.clock.t));
  must(
    addAlarm(w, { scope: { kind: 'global' }, trigger: { kind: 'time', t: 60 }, leadTime: 0 }),
    'time alarm',
  );
  runFrames(w, reg, 100_000, 2, () => w.ships[dart]!.status === 'destroyed');
  if (w.ships[dart]!.status !== 'destroyed') throw new Error('Dart did not impact');
  const first = w.notifications[0];
  if (!first) throw new Error('No notifications');
  must(dismissNotification(w, first.id), 'dismiss');

  // A ship mid-burn after an SOI change in the burn (S11-28): Lark, circling 20 km inside the
  // moon's SOI, burns 1 km/s radially out (about 2 min at 8.6 m/s²), leaving the SOI mid-burn.
  const rLark = getBody(w.system, 'moon').soiRadius! - 20;
  const lark = spawn(w, 'Lark', {
    parentId: 'moon',
    t: w.clock.t,
    r: vec3(rLark, 0, 0),
    v: vec3(0, Math.sqrt(getBody(w.system, 'moon').mu / rLark), 0),
  });
  const radial = { prograde: 0, normal: 0, radial: 1 };
  must(addNode(w, lark, { t: w.clock.t + 120, dv: radial }), 'Lark node');
  const larkShip = w.ships[lark]!;
  runFrames(w, reg, 10_000, 2, () => larkShip.burn !== null && larkShip.orbit.parentId !== 'moon');
  if (!larkShip.burn || larkShip.orbit.parentId === 'moon') throw new Error('Lark is not mid-burn');
  // And a later burn, whose mass is what the running one leaves (S11-55).
  const later = { prograde: 0.05, normal: 0.01, radial: 0 };
  must(addNode(w, lark, { t: w.clock.t + 2 * 3600, dv: later }), 'Lark later node');

  // Fleets: Haulers (Tern and Heron) and an empty one.
  const haulers = must(createFleet(w, 'Haulers'), 'fleet');
  must(createFleet(w, 'Reserve'), 'fleet');
  must(assignShip(w, tern, haulers), 'assign Tern');
  must(assignShip(w, heron, haulers), 'assign Heron');

  // A docked stack: Wren on Kestrel's state, docked with it (Wren the root).
  const wren = spawn(w, 'Wren', besideShip(w, kestrel));
  // Docking is with the target (S10-30); it clears the target.
  must(setTarget(w, wren, { kind: 'ship', id: kestrel }), 'target Kestrel');
  must(dockWith(w, wren, { kind: 'ship', id: kestrel }), 'dock Wren');

  // An anchored root: Mole on Bennu.
  const b = bodyLocalState(w.system, 'bennu', w.clock.t);
  const mole = spawn(w, 'Mole', {
    parentId: getBody(w.system, 'bennu').parentId!,
    t: w.clock.t,
    r: { ...b.r },
    v: { ...b.v },
  });
  must(setTarget(w, mole, { kind: 'body', id: 'bennu' }), 'target Bennu');
  must(dockWith(w, mole, { kind: 'body', id: 'bennu' }), 'anchor Mole');

  // A rendezvous in progress: Gull 100 m from Tern.
  const gull = spawn(w, 'Gull', besideShip(w, tern, 0.1));
  must(setTarget(w, gull, { kind: 'ship', id: tern }), 'target Tern');

  // An armed ship with a plan: Finch, 300 km behind the stack, on an intercept of it.
  const k = besideShip(w, wren);
  const s0 = propagate(getBody(w.system, k.parentId).mu, k, -300 / norm(k.v));
  const finch = spawn(w, 'Finch', { parentId: k.parentId, t: w.clock.t, r: s0.r, v: s0.v });
  must(setTarget(w, finch, { kind: 'ship', id: wren }), 'target');
  must(applyTool(w, finch, defaultInterceptTargetParams(w, finch)), 'intercept');
  must(setDockArmed(w, finch, true), 'arm');
  must(setTarget(w, heron, { kind: 'body', id: 'earth' }), 'target Earth');
  // A node on Heron, and a disabled one.
  const dv = { prograde: 0.01, normal: 0, radial: 0 };
  must(addNode(w, heron, { t: w.clock.t + 3 * 3600, dv }), 'node');
  const disabled = must(addNode(w, heron, { t: w.clock.t + 5 * 3600, dv }), 'node');
  must(editNode(w, heron, disabled, { enabled: false }), 'disable node');

  // Alarms: every scope and trigger kind.
  const finchNode = w.ships[finch]!.plan[0]!.id;
  const alarms: AlarmParams[] = [
    {
      scope: { kind: 'ship', shipId: finch },
      trigger: { kind: 'plan-item', itemId: finchNode },
      leadTime: 300,
    },
    {
      scope: { kind: 'fleet', fleetId: haulers },
      trigger: { kind: 'event-type', type: 'soi-exit', targetId: 'moon' },
      leadTime: 600,
    },
    {
      scope: { kind: 'ship', shipId: finch },
      trigger: { kind: 'event-type', type: 'rendezvous', withRef: { kind: 'ship', id: wren } },
      leadTime: 60,
    },
    {
      scope: { kind: 'ship', shipId: finch },
      trigger: { kind: 'event-type', type: 'approach', once: true },
      leadTime: 0,
    },
    { scope: { kind: 'global' }, trigger: { kind: 'event-type', type: 'dock' }, leadTime: 0 },
    { scope: { kind: 'global' }, trigger: { kind: 'event-type', type: 'node' }, leadTime: 120 },
    {
      scope: { kind: 'global' },
      trigger: { kind: 'time', t: w.clock.t + 30 * 86_400 },
      leadTime: 3600,
    },
  ];
  for (const a of alarms) must(addAlarm(w, a), 'alarm');
  const off = must(
    addAlarm(w, {
      scope: { kind: 'ship', shipId: gull },
      trigger: { kind: 'event-type', type: 'soi-change' },
      leadTime: 0,
    }),
    'alarm',
  );
  must(editAlarm(w, off, { enabled: false }), 'disable');

  // The clock: Drop to ×1 on SOI changes, a remembered warp, a warp-to in progress.
  must(setDropOn(w, 'soi-change', true), 'drop on');
  w.clock.resumeWarpIndex = 5;
  setWarpIndex(w, 0);
  must(warpToNode(w, finch, finchNode), 'warp to node');
  return w;
}

// ---- The comparison (S10-10) --------------------------------------------------------------------

/** The first path where a and b differ, numbers by `Object.is` (so −0 ≠ 0), or null. */
export function firstDifference(a: unknown, b: unknown, path = '$'): string | null {
  if (typeof a === 'number' && typeof b === 'number') {
    return Object.is(a, b) ? null : `${path}: ${String(a)} ≠ ${String(b)}`;
  }
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return a === b ? null : `${path}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`;
  }
  if (Array.isArray(a) !== Array.isArray(b)) return `${path}: an array and an object`;
  if (Array.isArray(a) && Array.isArray(b)) {
    const n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++) {
      if (i >= a.length || i >= b.length) return `${path}: length ${a.length} ≠ ${b.length}`;
      const d = firstDifference(a[i], b[i], `${path}[${i}]`);
      if (d) return d;
    }
    return null;
  }
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  for (const k of Object.keys(ra)) if (!(k in rb)) return `${path}.${k}: only in the first`;
  for (const k of Object.keys(rb)) if (!(k in ra)) return `${path}.${k}: only in the second`;
  for (const k of Object.keys(ra)) {
    const d = firstDifference(ra[k], rb[k], `${path}.${k}`);
    if (d) return d;
  }
  return null;
}

/**
 * A queued event with its version handles (a trajectory's, a pair's) replaced by whether they
 * are current: the numbers count rebuilds, so a reloaded world's differ, but a current event
 * stays current (S10-10).
 */
function normalisedEvent(w: World, e: SimEvent): unknown {
  switch (e.type) {
    case 'soi-change':
    case 'impact':
    case 'trajectory-horizon':
    case 'burn-start':
    case 'burn-end': {
      const { trajectoryVersion, ...rest } = e;
      const current = w.derived.trajectories[e.shipId]?.version === trajectoryVersion;
      return { ...rest, current };
    }
    case 'dock': {
      const { pairVersion, ...rest } = e;
      return { ...rest, current: w.derived.proximity.pairs[e.pairKey]?.version === pairVersion };
    }
    default:
      return e;
  }
}

/** The queue as `(time, rank, tieKey, event)` in pop order (S10-10). */
export function queueView(w: World): { t: number; rank: number; tieKey: string; event: unknown }[] {
  return [...w.derived.events.heap]
    .sort(
      (x, y) =>
        x.key - y.key ||
        x.rank - y.rank ||
        (x.tieKey < y.tieKey ? -1 : x.tieKey > y.tieKey ? 1 : x.seq - y.seq),
    )
    .map((e) => ({ t: e.key, rank: e.rank, tieKey: e.tieKey, event: normalisedEvent(w, e.value) }));
}

/**
 * What a world is, for the reload comparison (S10-10): the saved world, every ship's trajectory
 * segments, the queue, the upcoming events, the approach lists from now, and each pair's
 * rendezvous from now (a pair searched earlier keeps ones already over, and starts one in
 * progress where it really began; a reload starts it at now with `startsInside`).
 */
export function worldView(w: World): Record<string, unknown> {
  const now = w.clock.t;
  const saved: Record<string, unknown> = {};
  for (const k of SAVED_WORLD_KEYS) saved[k] = w[k];
  const ids = Object.keys(w.ships);
  const trajectories: Record<string, unknown> = {};
  for (const id of Object.keys(w.derived.trajectories).sort()) {
    trajectories[id] = w.derived.trajectories[id]!.segments;
  }
  const rendezvous: Record<string, unknown> = {};
  for (const key of Object.keys(w.derived.proximity.pairs).sort()) {
    const list = w.derived.proximity.pairs[key]!.rendezvous.filter((r) => r.tEnd >= now).map(
      (r) => ({
        tStart: Math.max(r.tStart, now),
        tEnd: r.tEnd,
        parentId: r.parentId,
        startsInside: r.startsInside || r.tStart <= now,
      }),
    );
    if (list.length > 0) rendezvous[key] = list;
  }
  return {
    saved,
    trajectories,
    queue: queueView(w),
    upcoming: Object.fromEntries(ids.map((id) => [id, upcomingEvents(w, id)])),
    approaches: Object.fromEntries(ids.map((id) => [id, approachesFor(w, id)])),
    rendezvous,
  };
}

/**
 * Whether two worlds are equal number by number (S10-10): null if so, else the first differing
 * path of their `worldView`s.
 */
export function worldsEqual(a: World, b: World): string | null {
  return firstDifference(worldView(a), worldView(b));
}

/** A view hint for the kitchen sink's save. */
export const KITCHEN_SINK_VIEW: ViewHint = {
  activeShipId: 'ship-9',
  selected: { kind: 'node', shipId: 'ship-9', id: 'node-3' },
  focus: { kind: 'ship', id: 'ship-9' },
  frame: { kind: 'ship-parent', shipId: 'ship-9' },
  shown: { kind: 'fleet', id: 'fleet-1' },
  leftTab: 'fleets',
  camera: { yaw: 0.5, pitch: -0.25, distance: 12_000 },
};
