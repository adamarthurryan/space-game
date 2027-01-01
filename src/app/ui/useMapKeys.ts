import { useEffect } from 'react';
import {
  focusRefOf,
  mapSelection,
  resolveActiveShip,
  shipOf,
  useView,
  type LeftTab,
} from '../store/useView';
import {
  clearArrows,
  isArrowKey,
  pressArrow,
  releaseArrow,
  setArrowFine,
  type ArrowKey,
} from '../store/orbitKeys';
import { warpSearchShips } from '../store/shown';
import { ghostUnderPointer } from '../render/input/pointerInput';
import { activeKeymap, bindingFor, eventKey, type KeyContext, type KeyId } from './keymap';
import { warpNodeTarget } from './timeline/warpTo';
import { quickSave } from '../store/saves';
import { openSensors } from '../store/useSensors';
import { useWorld } from '../store/useWorld';
import { cycleShip, type CycleMode } from './fleet/cycle';
import { targetChoice, targetRefOf } from './targeting';
import { dockKeyChoice } from './docking';
import { isFullscreen, toggleFullscreen } from './useFullscreen';
import { isAliveId, isFlying } from '../../model/sim/stack';

/**
 * Whether the selection has an orbital plane to snap to: a body other than the root, or a
 * ship that isn't destroyed (S3-15; a docked one has its stack's orbit).
 */
export function canSnapToSelectedOrbit(): boolean {
  const selected = mapSelection(useView.getState().selected);
  if (!selected) return false;
  const world = useWorld.getState().world;
  const ref = focusRefOf(selected);
  if (ref.kind === 'ship') return isAliveId(world, ref.id);
  return !!world.system.bodies[ref.id]?.orbit;
}
/** Widgets that use the arrow keys themselves (S8b-18). */
const ARROW_WIDGETS =
  '[role="tree"], [role="listbox"], [role="tablist"], [role="menu"], [role="dialog"], [role="slider"]';

/**
 * Text fields keep every key; buttons, tabs and tree rows keep Space and Enter; the System tree,
 * the Fleets list, the tabs, menus, dialogs and sliders keep the arrows (S8b-18).
 */
export function ignoredFor(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest('input, textarea, select')) return true;
  if (key === ' ' && target.closest('button, a, [role="treeitem"], [role="tab"]')) return true;
  if (isArrowKey(key) && target.closest(ARROW_WIDGETS)) return true;
  return false;
}

/** The cycling modes of the cycling keys (S6-8). */
const CYCLE_MODES: Partial<Record<KeyId, CycleMode>> = {
  'next-ship': 'next',
  'previous-ship': 'previous',
  'next-in-fleet': 'next-in-fleet',
  'previous-in-fleet': 'previous-in-fleet',
  'next-idle': 'next-idle',
};

/** Cycles the active ship (S6-8): activates, selects and focuses the ship it lands on. */
function cycle(id: KeyId): boolean {
  const world = useWorld.getState().world;
  const view = useView.getState();
  const shipId = cycleShip(world, resolveActiveShip(world, view.activeShipId), CYCLE_MODES[id]!);
  if (shipId === null) return false;
  view.activate(shipId);
  view.focusOn({ kind: 'ship', id: shipId });
  return true;
}

/** Shows a tab of the left sidebar, opening the sidebar if it is hidden (S10-25). */
function showTab(tab: LeftTab): boolean {
  const view = useView.getState();
  if (!view.leftPanelOpen) view.toggleLeftPanel();
  view.setLeftTab(tab);
  return true;
}

/** Turns a Filters layer on or off (S6-26, S10-25). */
function toggleLayer(k: 'labels' | 'orbits'): boolean {
  const view = useView.getState();
  view.setLayer(k, !view.filters.layers[k]);
  return true;
}

/**
 * N (S10-25): adds a node to the active ship at the ghost node under the pointer, and selects it,
 * as a click there does (S4-12). Without a ghost, it opens the Plan section's Add node ▾, selecting
 * the ship (unless one of its nodes is selected) and showing the inspector. Nothing for a ship
 * that isn't flying (docked or anchored, S9-22). The keymap keeps it out of a preview, where map
 * editing is off (S5-11).
 */
function addNodeKey(): boolean {
  const world = useWorld.getState();
  const view = useView.getState();
  const shipId = resolveActiveShip(world.world, view.activeShipId);
  if (shipId === null || !isFlying(world.world.ships[shipId]!)) return false;
  const g = ghostUnderPointer();
  if (g && g.shipId === shipId) {
    const r = world.addNode(shipId, { t: g.t });
    if (r.ok) view.select({ kind: 'node', shipId, id: r.value });
    return true;
  }
  if (shipOf(view.selected) !== shipId) view.select({ kind: 'ship', id: shipId });
  if (!view.rightPanelOpen) view.toggleRightPanel();
  view.requestAddNodeMenu(shipId);
  return true;
}

/**
 * What each binding of the keymap does (S10-24): true when the key was used, which prevents its
 * default. A key that can't act (no selection, a refused action) does nothing and returns false.
 * Looked up when a key is pressed, so a test can replace one.
 */
export const KEY_HANDLERS: Record<KeyId, (e: KeyboardEvent) => boolean> = {
  'view-map': () => (useView.getState().setMainView('map'), true),
  // Nothing without a ship to look from.
  'view-sensors': () => openSensors(),
  'toggle-x1': () => (useWorld.getState().toggleX1(), true),
  'warp-down': () => (useWorld.getState().warpDown(), true),
  'warp-up': () => (useWorld.getState().warpUp(), true),
  'warp-next-event': () => {
    // As the timeline's ⏭: the earliest event of the shown ships (S5-5, S6-25).
    const w = useWorld.getState();
    const v = useView.getState();
    w.warpToNextEvent(warpSearchShips(w.world, v.show, v.selected, v.activeShipId));
    return true;
  },
  'warp-next-node': () => {
    // The active ship's next enabled, reached node, a minute before it (S5-4).
    const w = useWorld.getState();
    const target = warpNodeTarget(w.world, useView.getState().activeShipId, null);
    if (!target) return false;
    w.warpToNode(target.shipId, target.nodeId);
    return true;
  },
  focus: () => {
    const view = useView.getState();
    const sel = mapSelection(view.selected);
    if (!sel) return false;
    view.focusOn(sel);
    return true;
  },
  'snap-ecliptic': () => (useView.getState().snapTo('ecliptic'), true),
  'snap-orbit': () => {
    if (!canSnapToSelectedOrbit()) return false;
    useView.getState().snapTo('selected-orbit');
    return true;
  },
  orbit: (e) => {
    // Held arrows orbit the camera, as a drag does (S8b-17).
    pressArrow(e.key as ArrowKey, e.shiftKey);
    return true;
  },
  fly: () => {
    // Flies the selected ship, or the selected node's ship (S5b-6).
    const view = useView.getState();
    const id = shipOf(view.selected);
    if (id === null || !isAliveId(useWorld.getState().world, id)) return false;
    view.activate(id);
    return true;
  },
  'next-ship': () => cycle('next-ship'),
  'previous-ship': () => cycle('previous-ship'),
  'next-in-fleet': () => cycle('next-in-fleet'),
  'previous-in-fleet': () => cycle('previous-in-fleet'),
  'next-idle': () => cycle('next-idle'),
  target: () => {
    // Targets the hovered object, else the selection; T on the target clears it (S7-4).
    const world = useWorld.getState();
    const view = useView.getState();
    const ref = targetRefOf(view.hovered) ?? targetRefOf(view.selected);
    if (!ref) return false;
    const c = targetChoice(world.world, view.activeShipId, ref);
    if (!c || c.disabled || !c.shipId) return false;
    world.setTarget(c.shipId, c.next);
    return true;
  },
  dock: () => {
    // Docks the active ship with its target, in rendezvous (S9-21, S10-30).
    const world = useWorld.getState();
    const c = dockKeyChoice(world.world, useView.getState().activeShipId);
    if (!c || c.disabled) return false;
    world.dockWith(c.shipId, c.with);
    return true;
  },
  'add-node': addNodeKey,
  'delete-node': () => {
    // Deletes the selected node of the active ship, and selects its ship (S4-10, S5b-8); a
    // running burn's node stops the burn (S11-14).
    const view = useView.getState();
    const sel = view.selected;
    if (sel?.kind !== 'node' || sel.shipId !== view.activeShipId) return false;
    if (useWorld.getState().deleteNode(sel.shipId, sel.id).ok)
      view.select({ kind: 'ship', id: sel.shipId });
    return true;
  },
  'tab-system': () => showTab('system'),
  'tab-fleets': () => showTab('fleets'),
  labels: () => toggleLayer('labels'),
  'orbit-lines': () => toggleLayer('orbits'),
  'side-panels': () => (useView.getState().toggleSidePanels(), true),
  'inspector-tab': () => {
    // Shows the right sidebar if it is hidden (as 1 and 2 do the left).
    const view = useView.getState();
    if (!view.rightPanelOpen) view.toggleRightPanel();
    else view.toggleInspectorTab();
    return true;
  },
  fullscreen: () => (void toggleFullscreen(), true),
  escape: () => {
    // An open tool closes first (S7-22), then a preview ends (S5-13); then the selection is
    // cleared; at the end of the chain, the game menu opens (S10-5). In full screen the first Esc
    // is the browser's, which leaves it; the menu opens on the next (S12-29). In the sensors view
    // it goes back to the map (S16e-10): a tool, a preview and the selection there stay as they are.
    const view = useView.getState();
    if (view.mainView === 'sensors') {
      if (isFullscreen(document)) return false;
      view.setMainView('map');
      return true;
    }
    if (view.toolDraft) view.closeTool();
    else if (view.preview) view.endPreview();
    else if (view.selected) view.select(null);
    else if (isFullscreen(document)) return false;
    else view.openMenu();
    return true;
  },
  'quick-save': (e) => {
    if (!e.repeat) quickSave();
    return true;
  },
  shortcuts: () => (useView.getState().openMenu('shortcuts'), true),
  'perf-overlay': () => (useView.getState().togglePerfOverlay(), true),
};

/** Whether a binding's context holds now (S10-24); `always` is checked by the caller. */
function contextHolds(when: KeyContext): boolean {
  const view = useView.getState();
  if (when === 'view') return true;
  if (view.mainView !== 'map') return false;
  if (when === 'active-ship') {
    return resolveActiveShip(useWorld.getState().world, view.activeShipId) !== null;
  }
  if (when === 'not-preview') return view.preview === null;
  return true;
}

/**
 * The keyboard shortcuts of the map and the sensors view, from the keymap (`ui/keymap.ts`, S10-24): each key pressed runs
 * its binding's handler in `KEY_HANDLERS` when the binding's context holds. Ctrl+S (`always`)
 * works everywhere, text fields and the game menu included, and the browser's save dialog is
 * prevented (S10-14). The others are ignored while a text field has focus (and where `ignoredFor`
 * says, S8b-18), with Ctrl, Alt or Meta held, once another handler took the key, and while the
 * game menu is open (it handles its own keys; `inert` doesn't stop window listeners).
 */
export function useMapKeys(): void {
  useEffect(() => {
    const keymap = activeKeymap();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setArrowFine(true);
      const b = bindingFor(eventKey(e), keymap);
      if (!b) return;
      if (b.when !== 'always') {
        if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
        if (useView.getState().menu) return;
        if (ignoredFor(e.target, e.key)) return;
        if (!contextHolds(b.when)) return;
      }
      if (KEY_HANDLERS[b.id](e)) e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setArrowFine(false);
      if (isArrowKey(e.key)) releaseArrow(e.key);
    };
    // Focus moving into a field or a list, or leaving the window, drops the held arrows.
    const onFocusIn = (e: FocusEvent) => {
      if (ignoredFor(e.target, 'ArrowUp')) clearArrows();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearArrows);
    window.addEventListener('focusin', onFocusIn);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearArrows);
      window.removeEventListener('focusin', onFocusIn);
      clearArrows();
    };
  }, []);
}
