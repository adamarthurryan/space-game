/**
 * What each context menu offers (decision S6-19 in planning/archive/sprint-6.md). Pure: the stores'
 * actions are passed in, so the lists are tested without React.
 */

import type { AlarmTrigger } from '../../../model/sim/alarms';
import {
  warpStopTime,
  MIN_WARP_TO,
  upcomingEvents,
  type UpcomingEvent,
} from '../../../model/sim/upcoming';
import type { BodyId } from '../../../model/system/body';
import { assertNever } from '../../../model/sim/trajectory';
import type { World } from '../../../model/sim/world';
import {
  warpTimeLabel,
  warpToTimeRefusal,
  type ActionResult,
} from '../../../gameplay/game/actions';
import { formatCountdown } from '../format';
import { useView, type ContextTarget, type SelectionRef } from '../../store/useView';
import type { useWorld } from '../../store/useWorld';
import type { TargetRef } from '../../../model/sim/target';
import { targetChoice } from '../targeting';
import { isAlive } from '../../../model/sim/stack';
import type { ProxRef } from '../../../model/sim/proximity';
import { dockChoice } from '../docking';
import { NO_SHIPS } from '../sensors/sensorText';
import { targetOf, useSensors, viewThroughTelescope } from '../../store/useSensors';

export interface ContextItem {
  label: string;
  /** A shortcut shown beside the label. */
  key?: string;
  /** Why it can't be chosen. */
  disabled?: string;
  /** Runs the item; an error string keeps the menu open and shows it. */
  run?: () => string | void;
  submenu?: ContextItem[];
}

type View = ReturnType<typeof useView.getState>;
type Acts = ReturnType<typeof useWorld.getState>;

export interface ContextDeps {
  world: World;
  view: View;
  acts: Acts;
  /** Where the menu opened, for a form opened from it. */
  x: number;
  y: number;
}

const errorOf = (r: ActionResult<unknown>): string | void => (r.ok ? undefined : r.error);

/** Set as target / Clear target for the active ship (S7-4), or none for the active ship. */
function targetItems(ref: TargetRef, d: ContextDeps): ContextItem[] {
  const c = targetChoice(d.world, d.view.activeShipId, ref);
  if (!c) return [];
  const item: ContextItem = {
    label: c.label,
    key: 'T',
    run: () => (c.shipId ? errorOf(d.acts.setTarget(c.shipId, c.next)) : undefined),
  };
  if (c.disabled) item.disabled = c.disabled;
  return [item];
}

/** "Dock with ★ Kestrel" while the active ship is in rendezvous with the object (S9-21). */
function dockItems(ref: ProxRef, d: ContextDeps): ContextItem[] {
  const c = dockChoice(d.world, d.view.activeShipId, ref);
  if (!c) return [];
  const item: ContextItem = {
    label: c.label,
    key: 'D',
    run: () => errorOf(d.acts.dockWith(c.shipId, c.with)),
  };
  if (c.disabled) item.disabled = c.disabled;
  return [item];
}

/** The leads offered by Set alarm ▸ (S6-19), s. */
export const ALARM_LEADS: readonly [string, number][] = [
  ['At the event', 0],
  ['1 min before', 60],
  ['10 min before', 600],
  ['1 h before', 3600],
];

/** The trigger Set alarm makes for an event (S6-20), for the Custom… form. */
export function eventTrigger(e: UpcomingEvent): AlarmTrigger {
  switch (e.kind) {
    // A node's alarm leads its burn's start (S11-17).
    case 'burn-start':
    case 'burn-end':
      return { kind: 'plan-item', itemId: e.nodeId ?? '' };
    case 'soi-exit':
      return { kind: 'event-type', type: 'soi-exit', targetId: e.parentId, once: true };
    case 'soi-enter':
    case 'impact':
      return e.bodyId
        ? { kind: 'event-type', type: e.kind, targetId: e.bodyId, once: true }
        : { kind: 'event-type', type: e.kind, once: true };
    case 'approach':
    case 'dock':
      return { kind: 'event-type', type: e.kind, once: true };
    case 'rendezvous':
      return e.with
        ? { kind: 'event-type', type: 'rendezvous', withRef: { ...e.with }, once: true }
        : { kind: 'event-type', type: 'rendezvous', once: true };
    default:
      return assertNever(e.kind);
  }
}

/** Why the active ship's node can't be deleted from a menu, or null (S12-26). */
export function deleteNodeRefusal(
  world: World,
  activeShipId: string | null,
  shipId: string,
  nodeId: string,
): string | null {
  const ship = world.ships[shipId];
  if (!ship?.plan.some((n) => n.id === nodeId)) return 'The node is gone';
  if (shipId !== activeShipId) return 'Fly this ship to edit its plan (A)';
  // Deleting a running burn's node stops it (S11-14); the menu offers Stop burn for that.
  if (ship.burn?.nodeId === nodeId) return 'The burn is running: Stop burn ends it';
  return null;
}

/** Delete node (Del) for a node (S12-26 in planning/archive/sprint-12.md), through the Del key's action. */
function deleteNodeItem(shipId: string, nodeId: string, d: ContextDeps): ContextItem {
  const item: ContextItem = {
    label: 'Delete node',
    key: 'Del',
    run: () => {
      const r = d.acts.deleteNode(shipId, nodeId);
      if (!r.ok) return r.error;
      const sel = useView.getState().selected;
      if (sel?.kind === 'node' && sel.id === nodeId) d.view.select({ kind: 'ship', id: shipId });
    },
  };
  const refusal = deleteNodeRefusal(d.world, d.view.activeShipId, shipId, nodeId);
  if (refusal) item.disabled = refusal;
  return item;
}

function eventItems(e: UpcomingEvent, d: ContextDeps): ContextItem[] {
  const items = eventOnlyItems(e, d);
  // A burn's glyph is its node's (S12-26).
  const isBurn = e.kind === 'burn-start' || e.kind === 'burn-end';
  return isBurn && e.nodeId ? [...items, deleteNodeItem(e.shipId, e.nodeId, d)] : items;
}

function eventOnlyItems(e: UpcomingEvent, d: ContextDeps): ContextItem[] {
  const now = d.world.clock.t;
  const passed = e.t <= now ? 'The event has passed' : undefined;
  const alarm: ContextItem = {
    label: 'Set alarm',
    submenu: [
      ...ALARM_LEADS.map(([label, lead]): ContextItem => ({
        label,
        run: () => errorOf(d.acts.setAlarmForEvent(e, lead)),
      })),
      {
        label: 'Custom…',
        run: () =>
          d.view.openAlarmForm({
            x: d.x,
            y: d.y,
            scope: { kind: 'ship', shipId: e.shipId },
            trigger: eventTrigger(e),
            leadTime: 600,
          }),
      },
    ],
  };
  if (passed) alarm.disabled = passed;
  else if (!e.enabled) alarm.disabled = 'The node is disabled';
  const preview: ContextItem = { label: 'Preview', run: () => d.view.startPreview(e.t, true) };
  if (passed) preview.disabled = passed;
  const warp: ContextItem = {
    label: e.kind === 'burn-start' ? 'Warp to burn start' : 'Warp to',
    run: () => errorOf(d.acts.warpToEvent(e)),
  };
  if (!e.enabled) warp.disabled = 'The node is disabled';
  else if (warpStopTime(e) < now + MIN_WARP_TO) {
    warp.disabled =
      e.kind === 'burn-start' ? 'The burn starts in less than a minute' : 'The event has passed';
  }
  // A running burn's end: it can be stopped now (S11-14).
  const ship = d.world.ships[e.shipId];
  if (e.kind === 'burn-end' && ship?.burn && ship.burn.nodeId === e.nodeId) {
    return [
      alarm,
      preview,
      warp,
      { label: 'Stop burn', run: () => errorOf(d.acts.stopBurn(e.shipId)) },
    ];
  }
  return [alarm, preview, warp];
}

/** A right-click on the strip away from its glyphs (S8b-14): warp to that time. */
function stripTimeItems(t: number, d: ContextDeps): ContextItem[] {
  const dt = Math.max(t - d.world.clock.t, 0);
  const warp: ContextItem = {
    label: `Warp to ${warpTimeLabel(d.world, t)} (T+${formatCountdown(dt)})`,
    run: () => errorOf(d.acts.warpToTime(t)),
  };
  const refusal = warpToTimeRefusal(d.world, t);
  if (refusal) warp.disabled = refusal;
  return [warp];
}

/** The leads of Set alarm at this time ▸ (S12-19), as the event menu's (S6-19). */
export const TIME_ALARM_LEADS: readonly [string, number][] = [
  ['At this time', 0],
  ...ALARM_LEADS.slice(1),
];

/**
 * A right-click on the ghost (S12-19 in planning/archive/sprint-12.md): a time on a ship's path. Add
 * node here (as a click there or N), Set alarm at this time ▸ (a global time alarm), Warp to
 * this time and Preview this time.
 */
function pathTimeItems(shipId: string, t: number, d: ContextDeps): ContextItem[] {
  const now = d.world.clock.t;
  const passed = t <= now ? 'The time has passed' : undefined;
  const add: ContextItem = {
    label: 'Add node here',
    key: 'N',
    run: () => {
      const r = d.acts.addNode(shipId, { t });
      if (!r.ok) return r.error;
      d.view.select({ kind: 'node', shipId, id: r.value });
    },
  };
  if (shipId !== d.view.activeShipId) add.disabled = 'Fly this ship to edit its plan (A)';
  else if (passed) add.disabled = passed;
  const alarm: ContextItem = {
    label: 'Set alarm at this time',
    submenu: [
      ...TIME_ALARM_LEADS.map(([label, lead]): ContextItem => {
        const item: ContextItem = {
          label,
          run: () =>
            errorOf(
              d.acts.addAlarm({
                scope: { kind: 'global' },
                trigger: { kind: 'time', t },
                leadTime: lead,
              }),
            ),
        };
        if (lead > 0 && t - lead <= now) item.disabled = 'Less than that from now';
        return item;
      }),
      {
        label: 'Custom…',
        run: () =>
          d.view.openAlarmForm({
            x: d.x,
            y: d.y,
            scope: { kind: 'global' },
            trigger: { kind: 'time', t },
            leadTime: 0,
          }),
      },
    ],
  };
  if (passed) alarm.disabled = passed;
  const warp: ContextItem = {
    label: 'Warp to this time',
    run: () => errorOf(d.acts.warpToTime(t)),
  };
  const refusal = warpToTimeRefusal(d.world, t);
  if (refusal) warp.disabled = refusal;
  const preview: ContextItem = {
    label: 'Preview this time',
    run: () => d.view.startPreview(t, true),
  };
  if (passed) preview.disabled = passed;
  return [add, alarm, warp, preview];
}

/** The chooser of the ships under a click (S12-14): Select Kestrel, Select Tern, … */
function shipChoiceItems(ids: readonly string[], d: ContextDeps): ContextItem[] {
  return ids.flatMap((id): ContextItem[] => {
    const ship = d.world.ships[id];
    if (!ship) return [];
    const star = d.view.activeShipId === id ? '★ ' : '';
    return [
      { label: `Select ${star}${ship.name}`, run: () => d.view.select({ kind: 'ship', id }) },
    ];
  });
}

/**
 * Inspect (S12-4 in planning/archive/sprint-12.md): selects the object and shows the Selection tab, and
 * the right sidebar if it is hidden.
 */
function inspectItem(target: SelectionRef, d: ContextDeps): ContextItem {
  return {
    label: 'Inspect',
    run: () => {
      d.view.setMainView('map');
      d.view.select(target);
      d.view.setInspectorTab('selection');
      if (!d.view.rightPanelOpen) d.view.toggleRightPanel();
    },
  };
}

/** View through telescope (S16e-10 in planning/sprint-16e.md): the sensors view, with the body as its ship's target. */
function telescopeItem(id: BodyId, d: ContextDeps): ContextItem {
  const item: ContextItem = {
    label: 'View through telescope',
    run: () => void viewThroughTelescope(id),
  };
  if (!Object.values(d.world.ships).some(isAlive)) item.disabled = NO_SHIPS;
  else if (d.view.mainView === 'sensors' && targetOf(useSensors.getState()) === id) {
    item.disabled = 'The telescope is on it already';
  }
  return item;
}

/** What acts on the map and nowhere else, so that choosing it in the sensors view goes there. */
const ON_MAP: readonly string[] = ['Focus', 'Inspect', 'Preview', 'Preview this time'];

/**
 * The items for a target, in order. In the sensors view, those that show something on the map say so, and the keys,
 * which do nothing there, are left out (S16e-10).
 */
export function contextItems(target: ContextTarget, d: ContextDeps): ContextItem[] {
  const items = itemsFor(target, d);
  if (d.view.mainView === 'map') return items;
  return items.map((item) => {
    const there = {
      ...item,
      label: ON_MAP.includes(item.label) ? `${item.label} on the map` : item.label,
    };
    delete there.key;
    return there;
  });
}

function itemsFor(target: ContextTarget, d: ContextDeps): ContextItem[] {
  const { world, view, acts } = d;
  switch (target.kind) {
    case 'event':
      return eventItems(target.event, d);
    case 'strip-time':
      return stripTimeItems(target.t, d);
    case 'path-time':
      return pathTimeItems(target.shipId, target.t, d);
    case 'ships':
      return shipChoiceItems(target.ids, d);
    case 'node': {
      // The burn's start, or the end of a running burn (S11-24).
      const events = upcomingEvents(world, target.shipId).events;
      const e =
        events.find((x) => x.kind === 'burn-start' && x.nodeId === target.id) ??
        events.find((x) => x.kind === 'burn-end' && x.nodeId === target.id);
      if (e) return eventItems(e, d);
      return [
        { label: 'Set alarm', disabled: 'The node is not reached' },
        deleteNodeItem(target.shipId, target.id, d),
      ];
    }
    case 'ship': {
      const ship = world.ships[target.id];
      if (!ship) return [];
      // A docked or anchored ship can be flown, and have alarms (S9-15 in planning/archive/sprint-9.md).
      const coasting = isAlive(ship);
      const fly: ContextItem = { label: 'Fly', key: 'A', run: () => view.activate(target.id) };
      if (!coasting) fly.disabled = 'Destroyed';
      else if (view.activeShipId === target.id) fly.disabled = 'Already the active ship';
      const fleets = Object.values(world.fleets).sort((a, b) => a.seq - b.seq);
      const moveTo = [{ id: null as string | null, name: 'Unassigned' }, ...fleets].map(
        (f): ContextItem => {
          const item: ContextItem = {
            label: f.name,
            run: () => errorOf(acts.assignShip(target.id, f.id)),
          };
          if ((ship.fleetId ?? null) === f.id) item.disabled = 'Already here';
          return item;
        },
      );
      const addAlarm: ContextItem = {
        label: 'Add alarm…',
        run: () =>
          view.openAlarmForm({
            x: d.x,
            y: d.y,
            scope: { kind: 'ship', shipId: target.id },
            trigger: { kind: 'event-type', type: 'node' },
          }),
      };
      if (!coasting) addAlarm.disabled = 'Destroyed';
      const focus: ContextItem = { label: 'Focus', key: 'F', run: () => view.focusOn(target) };
      return [
        fly,
        focus,
        inspectItem(target, d),
        ...targetItems({ kind: 'ship', id: target.id }, d),
        ...dockItems({ kind: 'ship', id: target.id }, d),
        addAlarm,
        { label: 'Move to', submenu: moveTo },
      ];
    }
    case 'fleet': {
      const id = target.id;
      if (!world.fleets[id]) return [];
      return [
        inspectItem(target, d),
        {
          label: 'Add alarm…',
          run: () =>
            view.openAlarmForm({
              x: d.x,
              y: d.y,
              scope: { kind: 'fleet', fleetId: id },
              trigger: { kind: 'event-type', type: 'soi-change' },
            }),
        },
        {
          label: 'Rename',
          run: () => {
            // Its name is a field in the list, whatever is selected on the map.
            if (view.mainView === 'map') view.select(target);
            view.setFleetEdit({ id, mode: 'rename' });
          },
        },
        { label: 'Show on timeline', run: () => view.setShow({ kind: 'fleet', id }) },
        {
          label: 'Delete…',
          run: () => {
            // The inspector asks, which the map has.
            view.setMainView('map');
            view.select(target);
            view.setFleetEdit({ id, mode: 'delete' });
          },
        },
      ];
    }
    case 'body':
      return [
        { label: 'Focus', key: 'F', run: () => view.focusOn(target) },
        inspectItem(target, d),
        telescopeItem(target.id, d),
        ...targetItems({ kind: 'body', id: target.id }, d),
        // Only a minor body has rendezvous (S9-3).
        ...dockItems({ kind: 'body', id: target.id }, d),
      ];
    default:
      return assertNever(target);
  }
}

/** Opens the context menu for a target at a pointer event (S6-19), suppressing the browser's. */
export function openContextMenuAt(
  e: { clientX: number; clientY: number; preventDefault(): void; stopPropagation(): void },
  target: ContextTarget,
): void {
  e.preventDefault();
  e.stopPropagation();
  useView.getState().openContextMenu(e.clientX, e.clientY, target);
}
