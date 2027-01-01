import { create } from 'zustand';
import type { BodyId } from '../../model/system/body';
import type { AlarmId, AlarmScope, AlarmTrigger } from '../../model/sim/alarms';
import type { FleetId } from '../../model/sim/fleet';
import type { UpcomingEvent } from '../../model/sim/upcoming';
import type { NodeId } from '../../model/sim/maneuver';
import type { ShipId, ShipStatus } from '../../model/sim/ship';
import { isAlive } from '../../model/sim/stack';
import { shipBodyAt } from '../../model/sim/world';
import type { ToolParams } from '../../gameplay/planning/types';
import type { ViewHint } from '../../gameplay/game/save';
import { DEFAULT_FILTERS, type CategoryKey, type MapFilters, type MapLayers } from './mapFilters';
import { useSettings } from './settings';
import { clearArrows } from './orbitKeys';
import { onWorldReplaced, useWorld } from './useWorld';
import { resolveViewHint, validPose, viewHintOf, type CameraPose } from './viewHint';

/** Something the camera can focus (S3-15): a body or a ship. */
export type FocusRef = { kind: 'body'; id: BodyId } | { kind: 'ship'; id: ShipId };
/** Something on the map that can be selected or hovered: also a ship's node (S4-10). */
export type MapObjectRef = FocusRef | { kind: 'node'; shipId: ShipId; id: NodeId };

/** What can be selected: a map object, or a fleet (S6-7 in planning/archive/sprint-6.md). */
export type SelectionRef = MapObjectRef | { kind: 'fleet'; id: FleetId };

/** The selection as a map object: null for a fleet, which isn't on the map (S6-7). */
export const mapSelection = (ref: SelectionRef | null): MapObjectRef | null =>
  ref?.kind === 'fleet' ? null : ref;

/** Whose events the timeline strip shows (S6-25). */
export type ShowRef =
  { kind: 'active' } | { kind: 'selection' } | { kind: 'fleet'; id: FleetId } | { kind: 'all' };

/**
 * What a context menu is for (S6-19): an object, an event, a time on the strip (S8b-14), a time
 * on a ship's path, from the ghost (S12-19 in planning/archive/sprint-12.md), or the ships under a click,
 * to choose one (S12-14).
 */
export type ContextTarget =
  | SelectionRef
  | { kind: 'event'; event: UpcomingEvent }
  | { kind: 'strip-time'; t: number }
  | { kind: 'path-time'; shipId: ShipId; t: number }
  | { kind: 'ships'; ids: ShipId[] };

export interface ContextMenuState {
  /** Viewport px. */
  x: number;
  y: number;
  target: ContextTarget;
}

/** The alarm form (S6-21): a new alarm for a scope (with a starting trigger), or an edit. */
export interface AlarmFormState {
  x: number;
  y: number;
  scope: AlarmScope;
  trigger?: AlarmTrigger;
  leadTime?: number;
  editId?: AlarmId;
}

/** A fleet being renamed in its header, or asked about before deleting (S6-19). */
export interface FleetEdit {
  id: FleetId;
  mode: 'rename' | 'delete';
}

/** An open planning tool: its ship and parameters (S7-19). */
export interface ToolDraft {
  shipId: ShipId;
  params: ToolParams;
}

/** The Fleets tab's status filter (S6-4). */
/** The Fleets tab's status filter (S6-4); Docked: stack members and anchored roots (S9-23). */
export type FleetsFilter = 'all' | 'idle' | 'trouble' | 'docked';

/** The object a ref focuses: a node focuses its ship (S4-10). */
export const focusRefOf = (ref: MapObjectRef): FocusRef =>
  ref.kind === 'node' ? { kind: 'ship', id: ref.shipId } : ref;

/** The ship a ref names: a ship, or a node's ship. */
export const shipOf = (ref: SelectionRef | null): ShipId | null =>
  ref?.kind === 'ship' ? ref.id : ref?.kind === 'node' ? ref.shipId : null;

/**
 * The active ship, if it still exists and isn't destroyed (S4-9). A docked member or an anchored
 * root can be active: it is the ship that undocks (S9-13, S9-22 in planning/archive/sprint-9.md).
 */
export function resolveActiveShip(
  world: { ships: Record<ShipId, { status: ShipStatus }> },
  id: ShipId | null,
): ShipId | null {
  const ship = id === null ? undefined : world.ships[id];
  return id !== null && ship !== undefined && isAlive(ship) ? id : null;
}

/** Whether two refs name the same object. */
export const sameRef = (a: SelectionRef | null, b: SelectionRef | null): boolean =>
  a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);

/**
 * The reference frame (S5b-1 to S5b-3 in planning/archive/sprint-5b.md): the body ship trajectories are
 * drawn relative to. A fixed body, or the active ship's parent, followed as it changes SOI.
 */
export type FrameRef = { kind: 'body'; id: BodyId } | { kind: 'ship-parent'; shipId: ShipId };

/** Planes the camera can snap to (S2-12). */
export type SnapPlane = 'ecliptic' | 'selected-orbit';

/**
 * A look at the future (S5-9 in planning/archive/sprint-5.md): the map is drawn at `t`. A transient
 * preview follows a drag of the timeline and ends on release; a sticky one stays until Esc,
 * Now, or the clock catching up.
 */
export interface Preview {
  t: number;
  sticky: boolean;
}

/** How long a flash lasts, wall ms (S5b-11). */
export const FLASH_MS = 2000;

/** An object that flashes on the map until `until` (performance.now() ms, S5b-11). */
export interface Flash {
  ref: MapObjectRef;
  until: number;
}

/** An approach marker on the map (S9-10 in planning/archive/sprint-9.md). */
export interface ApproachPickRef {
  shipId: ShipId;
  key: 'ca-1' | 'ca-2' | 'ca-min';
  draft: boolean;
}

/** What fills the middle of the screen: the map, or a telescope's picture (S16e-9 in planning/sprint-16e.md). */
export type MainView = 'map' | 'sensors';

/** Tabs of the left sidebar. */
export type LeftTab = 'system' | 'fleets';

/**
 * The game menu's pages (S10-5): the main page, or one with a Back button, which the menu can also
 * open on straight away (`?` opens the shortcuts, S10-24).
 */
export type MenuPage = 'main' | 'settings' | 'about' | 'shortcuts' | 'systems';

/**
 * The right sidebar's tabs (S12-1 in planning/archive/sprint-12.md): the active ship's (★) and the
 * selection's.
 */
export type InspectorTab = 'active' | 'selection';

/** Why the ★ tab's Plan section was revealed (S12-6): a selected node, an opened tool, N. */
export type RevealReason = 'node' | 'tool' | 'add-node';

/** The section `revealActive` opens: the active ship's Plan (S12-6). */
export const PLAN_SECTION_ID = 'ship.plan';

/**
 * The tab the right sidebar shows (S12-1): the chosen one, except that with no active ship it is
 * always the Selection tab.
 */
export function effectiveInspectorTab(
  view: { inspectorTab: InspectorTab; activeShipId: ShipId | null },
  world: { ships: Record<ShipId, { status: ShipStatus }> },
): InspectorTab {
  return resolveActiveShip(world, view.activeShipId) === null ? 'selection' : view.inspectorTab;
}

/** A request to open a ship's Add node ▾ (N without a ghost, S10-25). */
export interface AddNodeRequest {
  shipId: ShipId;
  seq: number;
}

interface ViewState {
  /**
   * The view shown (S16e-9). Not saved: a load or a new game opens on the map. To open the sensors view, call `openSensors`
   * in `useSensors.ts`, which picks its ship. Focusing anything and starting a preview show the map, as both are seen only there.
   */
  mainView: MainView;
  setMainView(view: MainView): void;
  leftPanelOpen: boolean;
  rightPanelOpen: boolean;
  leftTab: LeftTab;
  /** Drives the inspector and the list highlights (S2-13); a fleet too (S6-7). */
  selected: SelectionRef | null;
  hovered: MapObjectRef | null;
  /** The camera's centre (S2-13, S5b-5). */
  focus: FocusRef;
  /** The body trajectories are drawn relative to (S5b-1); set by focusing and activating (decision 183). */
  frame: FrameRef;
  /** The ship flown: map editing, the strip, warp-to. Set only by `activate` (S5b-6). */
  activeShipId: ShipId | null;
  /** Bumped by every focusOn, so refocusing the same body re-frames it. */
  focusSeq: number;
  /** The latest snap request; the camera rig reacts to a new seq. */
  snapRequest: { plane: SnapPlane; seq: number } | null;
  /** System tab tree state. */
  expanded: Record<BodyId, boolean>;
  /** Whether the Fleets tab shows the spawn form (S3-14). */
  spawnFormOpen: boolean;
  /** The preview, or null when the map shows now (S5-9). */
  preview: Preview | null;
  /** The object flashing on the map, e.g. a ship just spawned (S5b-11). */
  flash: Flash | null;
  /** Whose events the timeline shows (S6-25). */
  show: ShowRef;
  /** Collapsed groups of the Fleets tab: a FleetId, or 'unassigned' (S6-4). */
  collapsedFleets: Record<string, boolean>;
  /** The Fleets tab's status filter (S6-4). */
  fleetsFilter: FleetsFilter;
  /** The open context menu (S6-19). */
  contextMenu: ContextMenuState | null;
  /** The open alarm form (S6-21). */
  alarmForm: AlarmFormState | null;
  fleetEdit: FleetEdit | null;
  /** The Filters panel: map layers, categories and search (S6-26, S6-28). */
  filters: MapFilters;
  /**
   * The open planning tool's draft (S7-19 in planning/archive/sprint-7.md): only its parameters;
   * `store/toolDraft.ts` computes its nodes and path. Null when no tool is open.
   */
  toolDraft: ToolDraft | null;
  /**
   * The approach marker clicked on the map (S9-10 in planning/archive/sprint-9.md): the target's ghost
   * is drawn there instead of at CA 1. On the active ship's path, or its draft's.
   */
  approachPick: ApproachPickRef | null;
  /** The camera distance for the next focus, km (Frame pair, S9-20); null: the usual rule. */
  focusDistance: number | null;
  /** The right sidebar's tab (S12-1). Not saved. Read it through `effectiveInspectorTab`. */
  inspectorTab: InspectorTab;
  /** Bumped when the selection changes to another object, for the Selection tab's flash (S12-4). */
  selectionFlash: number;
  /** The last reveal of the ★ tab's Plan section (S12-6), or null; `seq` grows with each. */
  activeReveal: { reason: RevealReason; seq: number } | null;
  setInspectorTab(tab: InspectorTab): void;
  /** V (S12-5): the other tab; nothing without an active ship. */
  toggleInspectorTab(): void;
  /**
   * Switches to the ★ tab and opens its Plan section (S12-6): a selected node of the active ship,
   * an opened tool, N's Add node ▾. Nothing without an active ship.
   */
  revealActive(reason: RevealReason): void;
  toggleLeftPanel(): void;
  toggleRightPanel(): void;
  setLeftTab(tab: LeftTab): void;
  /**
   * Selects. It never changes the focus, the frame or the active ship (decision 183). Selecting a
   * fleet also shows it on the timeline (S6-7).
   */
  select(ref: SelectionRef | null): void;
  setShow(show: ShowRef): void;
  toggleFleetCollapsed(id: FleetId | 'unassigned'): void;
  setFleetsFilter(f: FleetsFilter): void;
  openContextMenu(x: number, y: number, target: ContextTarget): void;
  closeContextMenu(): void;
  openAlarmForm(f: AlarmFormState): void;
  closeAlarmForm(): void;
  setFleetEdit(e: FleetEdit | null): void;
  setLayer<K extends keyof MapLayers>(k: K, v: MapLayers[K]): void;
  setCategory(k: CategoryKey, on: boolean): void;
  setSearch(q: string): void;
  resetFilters(): void;
  setHovered(ref: MapObjectRef | null): void;
  /** Opens a tool for the ship, replacing any open one (S7-19). */
  openTool(shipId: ShipId, params: ToolParams): void;
  /** Changes the open tool's parameters; nothing without one. */
  setToolParams(params: ToolParams): void;
  closeTool(): void;
  /** Focuses and selects, and sets the frame (decision 183); a node focuses its ship. */
  focusOn(ref: MapObjectRef): void;
  /**
   * Frames a ship and its target together (S9-20): focuses the ship (without selecting) at
   * `distance` km.
   */
  framePair(shipId: ShipId, distance: number): void;
  /** Picks an approach marker for the ghost, or clears the pick (S9-10). */
  pickApproach(p: ApproachPickRef | null): void;
  /** Makes a coasting ship active, and the frame follows it (S5b-3, S5b-6). */
  activate(id: ShipId): void;
  /** A fixed body frame (Frame ▾, S5b-4): stops following. */
  setFrame(id: BodyId): void;
  /** Flashes an object for FLASH_MS of wall time (S5b-11). */
  flashObject(ref: MapObjectRef): void;
  snapTo(plane: SnapPlane): void;
  toggleExpanded(id: BodyId): void;
  setSpawnFormOpen(open: boolean): void;
  setExpanded(id: BodyId, expanded: boolean): void;
  startPreview(t: number, sticky: boolean): void;
  /** Moves the preview, keeping whether it is sticky; does nothing without one. */
  movePreview(t: number): void;
  endPreview(): void;
  /** Expands every listed body (no change, and no update, if all are expanded). */
  expand(ids: readonly BodyId[]): void;
  /**
   * Whether the game menu is open (S10-5 in planning/archive/sprint-10.md): the true pause. The clock
   * stage doesn't run, and the app root is inert, while it is.
   */
  menu: boolean;
  /** The page the menu opened on (`?` opens the shortcuts sheet, S10-24). */
  menuPage: MenuPage;
  openMenu(page?: MenuPage): void;
  closeMenu(): void;
  /** Hides both side panels, or shows both when both are hidden (the backslash key, S10-25). */
  toggleSidePanels(): void;
  /**
   * An open request for the Plan section's Add node ▾ (N, S10-25): the active ship's Plan section
   * opens the menu and takes the request. Null when none is pending.
   */
  addNodeRequest: AddNodeRequest | null;
  requestAddNodeMenu(shipId: ShipId): void;
  /** Takes the pending request for the ship: whether there was one. */
  takeAddNodeRequest(shipId: ShipId): boolean;
  /** The dev-only performance overlay (S10-18), toggled with the backquote key. */
  perfOverlay: boolean;
  togglePerfOverlay(): void;
  /**
   * A camera pose for the camera stage to jump to (S10-9): a load's, or null for the start view
   * of a new game. The camera stage applies it when `seq` changes, and when it is created.
   */
  cameraRequest: { pose: CameraPose | null; seq: number } | null;
  /**
   * Applies a load's view hint to the current world (S10-9), skipping any ID that no longer
   * resolves; null gives a new game's defaults. Clears the preview, the tool draft, the popover
   * state kept here (context menu, alarm form, fleet edit), the hover, the flash and the
   * approach pick. The menu stays as it is.
   */
  applyViewHint(hint: ViewHint | null): void;
  /** The view hint a save keeps (S10-9), with the camera's last reported pose. */
  viewHint(): ViewHint;
}

/** The camera's settled pose, reported by the camera stage each frame (S10-9); not reactive. */
let cameraPose: CameraPose | null = null;

/** The camera stage reports its pose here each frame, for the view hint of a save (S10-9). */
export function reportCameraPose(pose: CameraPose): void {
  cameraPose = pose;
}

/** Counts Add node ▾ requests, so each has a new seq even after one was taken (S10-25). */
let addNodeSeq = 0;

/** The time the view is drawn at: the preview time, or now. */
function viewTimeOf(preview: Preview | null): number {
  return preview?.t ?? useWorld.getState().world.clock.t;
}

/**
 * The frame a focus sets (decision 183, revising S5b-2): a body is itself; the active ship (or
 * its node) is followed; any other ship (or its node) gives its parent at the view time, as a
 * fixed body.
 */
function frameForFocus(
  ref: MapObjectRef,
  activeShipId: ShipId | null,
  preview: Preview | null,
): FrameRef {
  if (ref.kind === 'body') return { kind: 'body', id: ref.id };
  const shipId = ref.kind === 'ship' ? ref.id : ref.shipId;
  if (shipId === activeShipId) return { kind: 'ship-parent', shipId };
  return { kind: 'body', id: shipBodyAt(useWorld.getState().world, shipId, viewTimeOf(preview)) };
}

/** The Selection tab flashes when the selection changes to another object (S12-4). */
function flashOf(
  s: { selected: SelectionRef | null; selectionFlash: number },
  ref: SelectionRef | null,
): { selectionFlash: number } | Record<string, never> {
  return sameRef(s.selected, ref) && sameNodeShip(s.selected, ref)
    ? {}
    : { selectionFlash: s.selectionFlash + 1 };
}

const sameNodeShip = (a: SelectionRef | null, b: SelectionRef | null) =>
  a?.kind !== 'node' || b?.kind !== 'node' || a.shipId === b.shipId;

/** Selecting one of the active ship's nodes shows it in the ★ tab (S12-4, S12-6). */
function revealForNode(ref: SelectionRef | null): void {
  const s = useView.getState();
  if (ref?.kind === 'node' && ref.shipId === s.activeShipId) s.revealActive('node');
}

/**
 * View state: panels, selection, hover, focus, frame, the active ship and snap requests. The camera's animated state
 * is not here: it lives in the camera controller, which reacts to the requests (S2-17).
 */
export const useView = create<ViewState>()((set) => ({
  mainView: 'map',
  setMainView: (mainView) => {
    clearArrows();
    set((s) => (s.mainView === mainView ? s : { mainView, hovered: null, contextMenu: null }));
  },
  leftPanelOpen: true,
  rightPanelOpen: true,
  leftTab: 'system',
  selected: null,
  hovered: null,
  focus: { kind: 'body', id: 'earth' },
  frame: { kind: 'body', id: 'earth' },
  activeShipId: null,
  focusSeq: 0,
  snapRequest: null,
  expanded: { sun: true },
  spawnFormOpen: false,
  preview: null,
  flash: null,
  show: { kind: 'active' },
  collapsedFleets: {},
  fleetsFilter: 'all',
  contextMenu: null,
  alarmForm: null,
  fleetEdit: null,
  filters: DEFAULT_FILTERS,
  toolDraft: null,
  approachPick: null,
  focusDistance: null,
  inspectorTab: 'active',
  selectionFlash: 0,
  activeReveal: null,
  setInspectorTab: (tab) =>
    set((s) =>
      tab === 'active' && resolveActiveShip(useWorld.getState().world, s.activeShipId) === null
        ? s
        : { inspectorTab: tab },
    ),
  toggleInspectorTab: () =>
    set((s) =>
      resolveActiveShip(useWorld.getState().world, s.activeShipId) === null
        ? s
        : { inspectorTab: s.inspectorTab === 'active' ? 'selection' : 'active' },
    ),
  revealActive: (reason) => {
    const s = useView.getState();
    if (resolveActiveShip(useWorld.getState().world, s.activeShipId) === null) return;
    // Opened through the setting, so it holds when the section mounts with the tab (S12-6).
    useSettings.getState().setSectionOpen(PLAN_SECTION_ID, true);
    set({ inspectorTab: 'active', activeReveal: { reason, seq: (s.activeReveal?.seq ?? 0) + 1 } });
  },
  openTool: (shipId, params) => {
    set({ toolDraft: { shipId, params } });
    if (shipId === useView.getState().activeShipId) useView.getState().revealActive('tool');
  },
  setToolParams: (params) =>
    set((s) => (s.toolDraft ? { toolDraft: { shipId: s.toolDraft.shipId, params } } : s)),
  closeTool: () => set((s) => (s.toolDraft ? { toolDraft: null } : s)),
  setLayer: (k, v) =>
    set((s) => ({ filters: { ...s.filters, layers: { ...s.filters.layers, [k]: v } } })),
  setCategory: (k, on) =>
    set((s) => {
      const hidden = { ...s.filters.hidden };
      if (on) delete hidden[k];
      else hidden[k] = true;
      return { filters: { ...s.filters, hidden } };
    }),
  setSearch: (search) => set((s) => ({ filters: { ...s.filters, search } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
  openContextMenu: (x, y, target) => set({ contextMenu: { x, y, target } }),
  closeContextMenu: () => set((s) => (s.contextMenu ? { contextMenu: null } : s)),
  openAlarmForm: (alarmForm) => set({ alarmForm, contextMenu: null }),
  closeAlarmForm: () => set((s) => (s.alarmForm ? { alarmForm: null } : s)),
  setFleetEdit: (fleetEdit) => set({ fleetEdit }),
  toggleLeftPanel: () => set((s) => ({ leftPanelOpen: !s.leftPanelOpen })),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
  setLeftTab: (tab) => set({ leftTab: tab }),
  select: (ref) => {
    set((s) => ({
      ...(ref?.kind === 'fleet'
        ? { selected: ref, show: { kind: 'fleet', id: ref.id } }
        : { selected: ref }),
      ...flashOf(s, ref),
    }));
    revealForNode(ref);
  },
  setShow: (show) => set({ show }),
  toggleFleetCollapsed: (id) =>
    set((s) => ({ collapsedFleets: { ...s.collapsedFleets, [id]: !s.collapsedFleets[id] } })),
  setFleetsFilter: (fleetsFilter) => set({ fleetsFilter }),
  activate: (id) =>
    set((s) =>
      resolveActiveShip(useWorld.getState().world, id) !== null
        ? {
            activeShipId: id,
            frame: { kind: 'ship-parent', shipId: id },
            // Fly / A show the ship's controls (S12-4).
            inspectorTab: 'active',
            // A draft belongs to the active ship (S7-19).
            toolDraft: s.toolDraft?.shipId === id ? s.toolDraft : null,
          }
        : s,
    ),
  setFrame: (id) => set({ frame: { kind: 'body', id } }),
  flashObject: (ref) => set({ flash: { ref, until: performance.now() + FLASH_MS } }),
  setHovered: (ref) => set({ hovered: ref }),
  focusOn: (ref) => {
    set((s) => ({
      mainView: 'map',
      focus: focusRefOf(ref),
      selected: ref,
      frame: frameForFocus(ref, s.activeShipId, s.preview),
      focusSeq: s.focusSeq + 1,
      focusDistance: null,
      ...flashOf(s, ref),
    }));
    revealForNode(ref);
  },
  framePair: (shipId, distance) =>
    set((s) => {
      const ref: MapObjectRef = { kind: 'ship', id: shipId };
      return {
        focus: ref,
        frame: frameForFocus(ref, s.activeShipId, s.preview),
        focusSeq: s.focusSeq + 1,
        focusDistance: distance,
      };
    }),
  pickApproach: (approachPick) => set({ approachPick }),
  snapTo: (plane) => set((s) => ({ snapRequest: { plane, seq: (s.snapRequest?.seq ?? 0) + 1 } })),
  setSpawnFormOpen: (open) => set({ spawnFormOpen: open }),
  startPreview: (t, sticky) => set({ mainView: 'map', preview: { t, sticky } }),
  movePreview: (t) => set((s) => (s.preview ? { preview: { t, sticky: s.preview.sticky } } : s)),
  endPreview: () => set((s) => (s.preview ? { preview: null } : s)),
  menu: false,
  menuPage: 'main',
  openMenu: (page = 'main') =>
    set((s) => (s.menu ? s : { menu: true, menuPage: page, contextMenu: null, hovered: null })),
  closeMenu: () => set((s) => (s.menu ? { menu: false } : s)),
  toggleSidePanels: () =>
    set((s) => {
      const show = !s.leftPanelOpen && !s.rightPanelOpen;
      return { leftPanelOpen: show, rightPanelOpen: show };
    }),
  addNodeRequest: null,
  requestAddNodeMenu: (shipId) => {
    set({ addNodeRequest: { shipId, seq: ++addNodeSeq } });
    if (shipId === useView.getState().activeShipId) useView.getState().revealActive('add-node');
  },
  takeAddNodeRequest: (shipId) => {
    if (useView.getState().addNodeRequest?.shipId !== shipId) return false;
    set({ addNodeRequest: null });
    return true;
  },
  perfOverlay: false,
  togglePerfOverlay: () => set((s) => ({ perfOverlay: !s.perfOverlay })),
  cameraRequest: null,
  applyViewHint: (hint) =>
    set((s) => ({
      ...resolveViewHint(useWorld.getState().world, hint, s.leftTab),
      // The System tab opens at the root's children, whatever the star is called (S13-28).
      expanded: { ...s.expanded, [useWorld.getState().world.system.rootId]: true },
      cameraRequest: { pose: validPose(hint?.camera), seq: (s.cameraRequest?.seq ?? 0) + 1 },
      mainView: 'map',
      preview: null,
      toolDraft: null,
      contextMenu: null,
      alarmForm: null,
      fleetEdit: null,
      hovered: null,
      flash: null,
      approachPick: null,
      focusDistance: null,
      spawnFormOpen: false,
      addNodeRequest: null,
      inspectorTab: 'active',
      activeReveal: null,
    })),
  viewHint: (): ViewHint => viewHintOf(useView.getState(), cameraPose),
  toggleExpanded: (id) => set((s) => ({ expanded: { ...s.expanded, [id]: !s.expanded[id] } })),
  setExpanded: (id, value) => set((s) => ({ expanded: { ...s.expanded, [id]: value } })),
  expand: (ids) =>
    set((s) => {
      if (ids.every((id) => s.expanded[id])) return s;
      const expanded = { ...s.expanded };
      for (const id of ids) expanded[id] = true;
      return { expanded };
    }),
}));

// A load or a new game applies its view hint (S10-9).
onWorldReplaced((view) => useView.getState().applyViewHint(view));
