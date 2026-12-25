import { mapSelection, useView, type MapObjectRef } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { DRAG_THRESHOLD_PX } from '../camera/controller';
import { resolveFrameBody, type Ghost, type MapFrame } from '../mapFrame';
import type { NodeGizmo } from '../NodeGizmo';
import { ghostOnPath, PATH_PICK_PX } from '../pathPicking';
import { pick, pickApproachMarker, pickPath, pickShipsAt, pickTrajectoryMarker } from '../picking';
import type { PlacedMarker } from '../overlays/trajectoryMarkerLayout';
import { upcomingEvents } from '../../../model/sim/upcoming';

const sameRef = (a: MapObjectRef | null, b: MapObjectRef | null) =>
  a === b || (a !== null && b !== null && a.kind === b.kind && a.id === b.id);

/** Where the ghost node under the pointer is read from: the attached map's frame (S10-25). */
let ghostSource: (() => Ghost | null) | null = null;

/**
 * The ghost node under the pointer on the map, if any (S4-12): where N adds a node (S10-25 in
 * planning/archive/sprint-10.md). Null without a map, a ghost, or with the pointer off the map.
 */
export function ghostUnderPointer(): Ghost | null {
  return ghostSource?.() ?? null;
}

/** Sets where `ghostUnderPointer` reads from (the pointer input; tests); null for none. */
export function setGhostSource(source: (() => Ghost | null) | null): void {
  ghostSource = source;
}

/** A press that the map input owns, rather than the camera (S4-14). */
type Claim =
  | { kind: 'handle'; id: number }
  | {
      kind: 'node';
      id: number;
      x: number;
      y: number;
      moved: boolean;
      ref: Extract<MapObjectRef, { kind: 'node' }>;
    };

/**
 * Map pointer input (S2-13, S2-14, S4-12 to S4-14): hover with a pointer cursor, click to
 * select, double-click to focus. Where nothing else is under the pointer, the active ship's path
 * shows a ghost node, and a click there creates a node and selects it. A press on a gizmo handle
 * drags it; a press on one of the active ship's nodes drags it along its path (or selects it, if
 * it doesn't move), unless the node is behind a body's disc or its gizmo is hidden at small scale
 * (S5b-14, S5b-15 in planning/archive/sprint-5b.md), when it can only be clicked. Those presses are claimed before the camera input sees them
 * (`stopImmediatePropagation`; these listeners are attached first). Any other press that moves
 * 4 px or more is a camera drag; a click on empty space changes nothing. Returns a function that
 * detaches the listeners.
 */
export function attachPointerInput(
  el: HTMLElement,
  frame: MapFrame,
  gizmo: NodeGizmo,
  placedMarkers: () => readonly PlacedMarker[] = () => [],
): () => void {
  let press: { id: number; x: number; y: number; moved: boolean } | null = null;
  let claim: Claim | null = null;
  /** The ghost shown when the button went down: a click creates the node there (S4-12). */
  let pressGhost: MapFrame['ghost'] = null;

  const local = (e: MouseEvent) => {
    const r = el.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const at = (e: MouseEvent) => {
    const p = local(e);
    return pick(frame, p.x, p.y);
  };
  const approachAt = (e: MouseEvent) => {
    const p = local(e);
    return pickApproachMarker(placedMarkers(), p.x, p.y);
  };
  const pathShipAt = (e: MouseEvent) => {
    const p = local(e);
    return pickPath(frame, p.x, p.y);
  };
  /**
   * Selects a click's object; on a ship (or a merged label's "+N") with more than one ship under
   * the click, opens the chooser instead (S12-14).
   */
  const selectAt = (e: MouseEvent, hit: MapObjectRef) => {
    const view = useView.getState();
    if (hit.kind !== 'node') {
      const p = local(e);
      const ships = pickShipsAt(frame, p.x, p.y);
      if (ships.length > 1) {
        view.openContextMenu(e.clientX, e.clientY, { kind: 'ships', ids: ships });
        return;
      }
    }
    view.select(hit);
  };
  /** Map editing is off in a preview (S5-11): no ghost, no node drags. */
  const previewing = () => useView.getState().preview !== null;
  /**
   * Whether a node can be dragged: the active ship's, outside a preview, not behind a body's
   * disc (S5b-14), and not the selected node while its gizmo is hidden at small scale (S5b-15).
   */
  const draggable = (ref: Extract<MapObjectRef, { kind: 'node' }>) => {
    const view = useView.getState();
    if (ref.shipId !== view.activeShipId || previewing()) return false;
    const placed = frame.nodes.find((n) => n.shipId === ref.shipId && n.nodeId === ref.id);
    if (!placed || placed.occluded) return false;
    return !(sameRef(mapSelection(view.selected), ref) && gizmo.tooSmall);
  };
  /** The ghost under the pointer, when nothing else is (S4-12); none in a preview. */
  const updateGhost = (e: MouseEvent, hit: MapObjectRef | null) => {
    const p = local(e);
    const h = hit || previewing() ? null : ghostOnPath(frame.paths, p.x, p.y);
    frame.ghost = h
      ? { shipId: h.shipId, segmentIndex: h.segmentIndex, t: h.t, x: h.screenX, y: h.screenY }
      : null;
  };
  const take = (e: PointerEvent) => {
    e.stopImmediatePropagation();
    el.setPointerCapture(e.pointerId);
  };
  const release = (e: PointerEvent) => {
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
  };

  const onMove = (e: PointerEvent) => {
    if (claim && e.pointerId === claim.id) {
      e.stopImmediatePropagation();
      const p = local(e);
      if (claim.kind === 'node' && !claim.moved) {
        if (Math.hypot(p.x - claim.x, p.y - claim.y) < DRAG_THRESHOLD_PX) return;
        claim.moved = true;
        useView.getState().select(claim.ref);
        const fb = resolveFrameBody(useWorld.getState().world, useView.getState().frame, frame.t);
        if (!gizmo.beginTimeDrag(claim.ref.shipId, claim.ref.id, fb, frame.t)) return;
      }
      gizmo.dragTo(p.x, p.y, frame, e);
      return;
    }
    if (press && e.pointerId === press.id) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) >= DRAG_THRESHOLD_PX) {
        press.moved = true;
        frame.ghost = null;
      }
      return;
    }
    if (e.buttons !== 0) return;
    const p = local(e);
    const handle = gizmo.hitHandle(p.x, p.y, frame);
    gizmo.setHovered(handle);
    if (handle) {
      frame.ghost = null;
      el.style.cursor = 'grab';
      el.title = gizmo.tooltip(handle);
      return;
    }
    const hit = at(e);
    const view = useView.getState();
    // The selected node's gizmo is hidden at small scale (S5b-15): say how to get it back.
    el.title =
      hit?.kind === 'node' && sameRef(mapSelection(view.selected), hit) && gizmo.tooSmall
        ? 'Zoom in to drag the node'
        : '';
    // An approach marker shows the target's ghost there when clicked (S9-10).
    const approach = hit ? null : approachAt(e);
    if (approach) {
      if (!sameRef(view.hovered, null)) view.setHovered(null);
      frame.ghost = null;
      el.style.cursor = 'pointer';
      el.title = 'Show the target at this approach';
      return;
    }
    updateGhost(e, hit);
    // A drawn path away from the ghost selects its ship on a click: it hovers it (S12-15).
    const onPath = hit || frame.ghost ? null : pathShipAt(e);
    const hover: MapObjectRef | null = hit ?? (onPath ? { kind: 'ship', id: onPath } : null);
    if (!sameRef(view.hovered, hover)) view.setHovered(hover);
    el.style.cursor = hover ? 'pointer' : frame.ghost ? 'copy' : '';
  };

  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    const p = local(e);
    pressGhost = frame.ghost;
    frame.ghost = null;
    const handle = gizmo.hitHandle(p.x, p.y, frame);
    if (handle && gizmo.beginHandleDrag(handle, p.x, p.y, frame, e)) {
      take(e);
      claim = { kind: 'handle', id: e.pointerId };
      el.style.cursor = 'grabbing';
      return;
    }
    const hit = pick(frame, p.x, p.y);
    if (hit?.kind === 'node' && draggable(hit)) {
      take(e);
      claim = { kind: 'node', id: e.pointerId, x: p.x, y: p.y, moved: false, ref: hit };
      return;
    }
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
  };

  const onUp = (e: PointerEvent) => {
    if (claim && e.pointerId === claim.id) {
      e.stopImmediatePropagation();
      release(e);
      const c = claim;
      claim = null;
      if (c.kind === 'node' && !c.moved) useView.getState().select(c.ref);
      else gizmo.endDrag();
      el.style.cursor = '';
      return;
    }
    if (!press || e.pointerId !== press.id) return;
    const click = !press.moved;
    press = null;
    if (!click) return;
    const hit = at(e);
    if (hit) {
      selectAt(e, hit);
      pressGhost = null;
      return;
    }
    // A click on an approach marker moves the target's ghost there, or back to CA 1 (S9-10).
    const approach = approachAt(e);
    if (approach?.approachKey) {
      const view = useView.getState();
      const cur = view.approachPick;
      const same = cur?.shipId === approach.shipId && cur.key === approach.approachKey;
      view.pickApproach(
        same ? null : { shipId: approach.shipId, key: approach.approachKey, draft: false },
      );
      pressGhost = null;
      return;
    }
    // A click on the active ship's path creates a node where the ghost was (S4-12).
    if (!pressGhost) updateGhost(e, null);
    const g = pressGhost ?? frame.ghost;
    pressGhost = null;
    if (!g) {
      // A click on a drawn path, away from the ghost, selects its ship (S12-15).
      const id = pathShipAt(e);
      if (id) useView.getState().select({ kind: 'ship', id });
      return;
    }
    const r = useWorld.getState().addNode(g.shipId, { t: g.t });
    if (r.ok) useView.getState().select({ kind: 'node', shipId: g.shipId, id: r.value });
    frame.ghost = null;
  };
  const onCancel = (e: PointerEvent) => {
    if (claim && e.pointerId === claim.id) {
      claim = null;
      gizmo.endDrag();
    }
  };
  const onDouble = (e: MouseEvent) => {
    const hit = at(e);
    if (hit) useView.getState().focusOn(hit);
  };
  const onLeave = () => {
    if (useView.getState().hovered) useView.getState().setHovered(null);
    gizmo.setHovered(null);
    frame.ghost = null;
    el.style.cursor = '';
  };

  /**
   * Right-click (S6-19 in planning/archive/sprint-6.md): the ghost's menu (S12-19 in
   * planning/archive/sprint-12.md), else the context menu of the object under the pointer, or of an SOI
   * or impact marker, or of the ship whose path is under it (S12-15).
   */
  const onContext = (e: MouseEvent) => {
    const p = local(e);
    const view = useView.getState();
    const g = frame.ghost;
    if (g && !previewing() && Math.hypot(p.x - g.x, p.y - g.y) <= PATH_PICK_PX) {
      e.preventDefault();
      view.openContextMenu(e.clientX, e.clientY, { kind: 'path-time', shipId: g.shipId, t: g.t });
      return;
    }
    const hit = at(e);
    if (hit) {
      e.preventDefault();
      view.openContextMenu(e.clientX, e.clientY, hit);
      return;
    }
    // CA 1 is the upcoming 'approach' event (S9-24); SOI and impact markers are theirs (S6-19).
    const m = pickTrajectoryMarker(placedMarkers(), p.x, p.y) ?? approachAt(e);
    if (!m) {
      const id = pathShipAt(e);
      if (!id) return;
      e.preventDefault();
      view.openContextMenu(e.clientX, e.clientY, { kind: 'ship', id });
      return;
    }
    const event = upcomingEvents(useWorld.getState().world, m.shipId).events.find(
      (u) => u.t === m.t && u.kind === m.kind,
    );
    if (!event) return;
    e.preventDefault();
    view.openContextMenu(e.clientX, e.clientY, { kind: 'event', event });
  };

  const readGhost = () => frame.ghost;
  ghostSource = readGhost;
  el.addEventListener('contextmenu', onContext);
  el.addEventListener('pointermove', onMove);
  el.addEventListener('pointerdown', onDown);
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onCancel);
  el.addEventListener('dblclick', onDouble);
  el.addEventListener('pointerleave', onLeave);
  return () => {
    if (ghostSource === readGhost) ghostSource = null;
    el.removeEventListener('contextmenu', onContext);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    el.removeEventListener('dblclick', onDouble);
    el.removeEventListener('pointerleave', onLeave);
  };
}
