import { useEffect } from 'react';
import { focusRefOf, mapSelection, resolveActiveShip, shipOf, useView } from '../store/useView';
import {
  clearArrows,
  isArrowKey,
  pressArrow,
  releaseArrow,
  setArrowFine,
} from '../store/orbitKeys';
import { quickSave } from '../store/saves';
import { useWorld } from '../store/useWorld';
import { cycleShip, type CycleMode } from './fleet/cycle';
import { targetChoice, targetRefOf } from './targeting';
import { dockKeyChoice } from './docking';
import { isAliveId } from '../sim/stack';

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
/** The cycling keys (S6-8). */
const CYCLE_KEYS: Record<string, CycleMode> = {
  ']': 'next',
  '[': 'previous',
  '}': 'next-in-fleet',
  '{': 'previous-in-fleet',
  i: 'next-idle',
  I: 'next-idle',
};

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

/**
 * Map shortcuts (S2-20): Space ×1 ↔ the last warp (S10-4), `,` and `.` warp down and up, F focus the selection,
 * A fly (activate) the selected ship, E and P snap to the ecliptic and the selected body's or
 * ship's orbit, Esc close a tool, end a preview, clear the selection, or else open the game menu
 * (S10-5), Delete remove the selected node (F on
 * a node focuses its ship), `]` `[` next and previous ship, `}` `{` next and previous in the
 * active ship's fleet, I next idle ship (S6-8; cycling activates, selects and focuses), T target
 * the hovered object or the selection for the active ship (S7-4), held arrows orbit the camera
 * (S8b-17), D dock the active ship with what it is in rendezvous with (S9-21), Ctrl+S quick save
 * (S10-14; also in text fields and the game menu). Others are ignored
 * while a text field has focus, with Ctrl, Alt or Meta held, and while the game menu is open (it
 * handles its own keys).
 */
export function useMapKeys(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setArrowFine(true);
      // Ctrl+S quick saves everywhere, the menu and text fields included (S10-14).
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        if (!e.repeat) quickSave();
        return;
      }
      if (e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
      // The app root is inert behind the game menu; window listeners aren't, so check (S10-5).
      if (useView.getState().menu) return;
      if (ignoredFor(e.target, e.key)) return;
      if (isArrowKey(e.key)) {
        // Held arrows orbit the camera, as a drag does (S8b-17).
        pressArrow(e.key, e.shiftKey);
        e.preventDefault();
        return;
      }
      const world = useWorld.getState();
      const view = useView.getState();
      switch (e.key) {
        case ' ':
          world.toggleX1();
          break;
        case ',':
          world.warpDown();
          break;
        case '.':
          world.warpUp();
          break;
        case 'f':
        case 'F': {
          const sel = mapSelection(view.selected);
          if (!sel) return;
          view.focusOn(sel);
          break;
        }
        case 'a':
        case 'A': {
          // Flies the selected ship, or the selected node's ship (S5b-6).
          const id = shipOf(view.selected);
          if (id === null || !isAliveId(world.world, id)) return;
          view.activate(id);
          break;
        }
        case 'e':
        case 'E':
          view.snapTo('ecliptic');
          break;
        case 'p':
        case 'P':
          if (!canSnapToSelectedOrbit()) return;
          view.snapTo('selected-orbit');
          break;
        case 'Escape':
          // An open tool closes first (S7-22), then a preview ends (S5-13); then the selection is
          // cleared; at the end of the chain, the game menu opens (S10-5).
          if (view.toolDraft) view.closeTool();
          else if (view.preview) view.endPreview();
          else if (view.selected) view.select(null);
          else view.openMenu();
          break;
        case ']':
        case '[':
        case '}':
        case '{':
        case 'i':
        case 'I': {
          const mode = CYCLE_KEYS[e.key]!;
          const id = cycleShip(
            world.world,
            resolveActiveShip(world.world, view.activeShipId),
            mode,
          );
          if (id === null) return;
          view.activate(id);
          view.focusOn({ kind: 'ship', id });
          break;
        }
        case 't':
        case 'T': {
          // Targets the hovered object, else the selection; T on the target clears it (S7-4).
          const ref = targetRefOf(view.hovered) ?? targetRefOf(view.selected);
          if (!ref) return;
          const c = targetChoice(world.world, view.activeShipId, ref);
          if (!c || c.disabled || !c.shipId) return;
          world.setTarget(c.shipId, c.next);
          break;
        }
        case 'd':
        case 'D': {
          // Docks the active ship with what it is in rendezvous with, its target first (S9-21).
          const c = dockKeyChoice(world.world, view.activeShipId);
          if (!c || c.disabled) return;
          world.dockWith(c.shipId, c.with);
          break;
        }
        case 'Delete':
        case 'Backspace': {
          // Deletes the selected node of the active ship, and selects its ship (S4-10, S5b-8).
          const sel = view.selected;
          if (sel?.kind !== 'node' || sel.shipId !== view.activeShipId) return;
          if (world.deleteNode(sel.shipId, sel.id).ok)
            view.select({ kind: 'ship', id: sel.shipId });
          break;
        }
        default:
          return;
      }
      e.preventDefault();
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
