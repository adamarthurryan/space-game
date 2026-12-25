import { useEffect, useState } from 'react';
import { create } from 'zustand';
import {
  createScenario,
  SANDBOX_PARAMS,
  scenarioSeed,
  type ScenarioParams,
} from '../../generation/scenarios/scenario';
import * as actions from '../../gameplay/game/actions';
import type {
  ActionResult,
  AlarmParams,
  NodeEdit,
  SpawnShipParams,
} from '../../gameplay/game/actions';
import { registerAlarmHandlers, type AlarmId } from '../../model/sim/alarms';
import type { FleetId } from '../../model/sim/fleet';
import type { LocalDv } from '../../foundation/orbital/frames';
import type { PassageKind } from '../../foundation/orbital/passages';
import type { DroppableEvent } from '../../model/sim/clock';
import type { NodeId } from '../../model/sim/maneuver';
import {
  createEventRegistry,
  registerProximityHandlers,
  registerShipHandlers,
  type EventRegistry,
} from '../../model/sim/events';
import type { ProxRef } from '../../model/sim/proximity';
import type { ShipId } from '../../model/sim/ship';
import type { TargetRef } from '../../model/sim/target';
import type { ToolParams } from '../../gameplay/planning/types';
import type { UpcomingEvent } from '../../model/sim/upcoming';
import type { World } from '../../model/sim/world';
import type { ViewHint } from '../../gameplay/game/save';

/** Called after a world is replaced, with the load's view hint (null: a new game's default). */
type ReplaceListener = (view: ViewHint | null) => void;
const replaceListeners: ReplaceListener[] = [];

/**
 * Registers a listener for world replacements (S10-9 in planning/archive/sprint-10.md): `useView` applies
 * the view hint, and the porkchop and job stores cancel their work. Returns the unregister.
 */
export function onWorldReplaced(listener: ReplaceListener): () => void {
  replaceListeners.push(listener);
  return () => {
    const i = replaceListeners.indexOf(listener);
    if (i >= 0) replaceListeners.splice(i, 1);
  };
}

/**
 * The world and its version (decisions S2-17 and S3-12).
 *
 * The world is mutated in place: the clock stage advances it every frame without touching the
 * store. Player actions go through `game/actions.ts`; the store calls them and bumps `version`
 * on success, and panels subscribe to `version`. The clock stage bumps it too when it handled
 * events. Readouts that follow `t` use `useSimTime` instead.
 */
interface WorldState {
  /** Mutated in place by the clock; never replaced except on reset. */
  world: World;
  /** Bumped by every successful action, and by frames that handled events. */
  version: number;
  /** What the world was made from, for saves (S10-6 in planning/archive/sprint-10.md); not sim state. */
  scenario: { seed: number; params: ScenarioParams };
  /** The sim event handlers (S3-9). */
  events: EventRegistry;
  bumpVersion(): void;
  /**
   * Replaces the world (a load or a new game, S10-9) and its scenario, bumping the version, then
   * tells the `onWorldReplaced` listeners: the view applies `view` (or its defaults, for null),
   * and the preview, the tool draft, the porkchop and running jobs are cleared. The game menu
   * stays as it is.
   */
  replaceWorld(
    world: World,
    scenario: { seed: number; params: ScenarioParams },
    view?: ViewHint | null,
  ): void;
  toggleX1(): ActionResult;
  warpUp(): ActionResult;
  warpDown(): ActionResult;
  setWarpIndex(i: number): ActionResult;
  spawnShip(p: SpawnShipParams): ActionResult<ShipId>;
  addNode(shipId: ShipId, p: { t: number; dv?: LocalDv }): ActionResult<NodeId>;
  addNodeAt(shipId: ShipId, at: PassageKind | { t: number }): ActionResult<NodeId>;
  /** `drag`: a gizmo drag's edit, which searches only the ship–target pair (S9-5). */
  editNode(shipId: ShipId, nodeId: NodeId, edit: NodeEdit, opts?: { drag?: boolean }): ActionResult;
  /** A node drag ended: the ship's other pairs are searched again (S9-5). */
  endNodeDrag(shipId: ShipId): ActionResult;
  deleteNode(shipId: ShipId, nodeId: NodeId): ActionResult;
  /** Ends the ship's running burn now (S11-14). */
  stopBurn(shipId: ShipId): ActionResult;
  snapNode(shipId: ShipId, nodeId: NodeId, to: 'periapsis' | 'apoapsis'): ActionResult;
  setDropOn(type: DroppableEvent | 'all', on: boolean): ActionResult;
  warpToNode(shipId: ShipId, nodeId: NodeId): ActionResult;
  warpToNextEvent(ships: ShipId | readonly ShipId[] | null): ActionResult<UpcomingEvent>;
  cancelWarpTo(): ActionResult;
  warpToEvent(e: UpcomingEvent): ActionResult;
  warpToTime(t: number): ActionResult;
  createFleet(name?: string): ActionResult<FleetId>;
  renameFleet(id: FleetId, name: string): ActionResult;
  deleteFleet(id: FleetId): ActionResult;
  assignShip(shipId: ShipId, fleetId: FleetId | null): ActionResult;
  addAlarm(p: AlarmParams): ActionResult<AlarmId>;
  editAlarm(
    id: AlarmId,
    p: Partial<Omit<AlarmParams, 'scope'>> & { enabled?: boolean },
  ): ActionResult;
  deleteAlarm(id: AlarmId): ActionResult;
  setAlarmForEvent(e: UpcomingEvent, leadTime: number): ActionResult<AlarmId>;
  dismissNotification(id: string): ActionResult;
  dismissAllNotifications(): ActionResult;
  setTarget(shipId: ShipId, ref: TargetRef | null): ActionResult;
  applyTool(shipId: ShipId, params: ToolParams): ActionResult<NodeId[]>;
  dockWith(shipId: ShipId, withRef: ProxRef): ActionResult;
  setDockArmed(shipId: ShipId, armed: boolean): ActionResult;
  undockShip(shipId: ShipId): ActionResult;
}

function createRegistry(): EventRegistry {
  const reg = createEventRegistry();
  registerShipHandlers(reg);
  registerProximityHandlers(reg);
  registerAlarmHandlers(reg);
  return reg;
}

export const useWorld = create<WorldState>()((set, get) => {
  /** Runs an action on the world, and bumps the version if it succeeded. */
  const act = <T>(f: (w: World) => ActionResult<T>): ActionResult<T> => {
    const result = f(get().world);
    if (result.ok) set((s) => ({ version: s.version + 1 }));
    return result;
  };
  return {
    world: createScenario(SANDBOX_PARAMS),
    version: 0,
    scenario: { seed: scenarioSeed(SANDBOX_PARAMS), params: SANDBOX_PARAMS },
    events: createRegistry(),
    bumpVersion: () => set((s) => ({ version: s.version + 1 })),
    replaceWorld: (world, scenario, view = null) => {
      set((s) => ({ world, scenario: { ...scenario }, version: s.version + 1 }));
      for (const l of [...replaceListeners]) l(view);
    },
    toggleX1: () => act(actions.toggleX1),
    warpUp: () => act(actions.warpUp),
    warpDown: () => act(actions.warpDown),
    setWarpIndex: (i) => act((w) => actions.setWarpIndex(w, i)),
    spawnShip: (p) => act((w) => actions.spawnShip(w, p)),
    addNode: (id, p) => act((w) => actions.addNode(w, id, p)),
    addNodeAt: (id, at) => act((w) => actions.addNodeAt(w, id, at)),
    editNode: (id, nodeId, edit, opts) => act((w) => actions.editNode(w, id, nodeId, edit, opts)),
    endNodeDrag: (id) => act((w) => actions.endNodeDrag(w, id)),
    deleteNode: (id, nodeId) => act((w) => actions.deleteNode(w, id, nodeId)),
    stopBurn: (id) => act((w) => actions.stopBurn(w, id)),
    snapNode: (id, nodeId, to) => act((w) => actions.snapNode(w, id, nodeId, to)),
    setDropOn: (type, on) => act((w) => actions.setDropOn(w, type, on)),
    warpToNode: (id, nodeId) => act((w) => actions.warpToNode(w, id, nodeId)),
    warpToNextEvent: (ships) => act((w) => actions.warpToNextEvent(w, ships)),
    cancelWarpTo: () => act(actions.cancelWarpTo),
    warpToEvent: (e) => act((w) => actions.warpToEvent(w, e)),
    warpToTime: (t) => act((w) => actions.warpToTime(w, t)),
    createFleet: (name) => act((w) => actions.createFleet(w, name)),
    renameFleet: (id, name) => act((w) => actions.renameFleet(w, id, name)),
    deleteFleet: (id) => act((w) => actions.deleteFleet(w, id)),
    assignShip: (shipId, fleetId) => act((w) => actions.assignShip(w, shipId, fleetId)),
    addAlarm: (p) => act((w) => actions.addAlarm(w, p)),
    editAlarm: (id, p) => act((w) => actions.editAlarm(w, id, p)),
    deleteAlarm: (id) => act((w) => actions.deleteAlarm(w, id)),
    setAlarmForEvent: (e, lead) => act((w) => actions.setAlarmForEvent(w, e, lead)),
    dismissNotification: (id) => act((w) => actions.dismissNotification(w, id)),
    dismissAllNotifications: () => act(actions.dismissAllNotifications),
    setTarget: (shipId, ref) => act((w) => actions.setTarget(w, shipId, ref)),
    applyTool: (shipId, params) => act((w) => actions.applyTool(w, shipId, params)),
    dockWith: (shipId, withRef) => act((w) => actions.dockWith(w, shipId, withRef)),
    setDockArmed: (shipId, armed) => act((w) => actions.setDockArmed(w, shipId, armed)),
    undockShip: (shipId) => act((w) => actions.undockShip(w, shipId)),
  };
});

/** Sim time, re-rendering the caller at most `hz` times a second (S2-17). */
export function useSimTime(hz = 10): number {
  const world = useWorld((s) => s.world);
  const [t, setT] = useState(world.clock.t);
  useEffect(() => {
    // Picks up the current time at once (the world may have been replaced), then polls.
    const update = () => setT(world.clock.t);
    update();
    const id = setInterval(update, 1000 / hz);
    return () => clearInterval(id);
  }, [world, hz]);
  return t;
}
