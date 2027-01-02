import {
  heldOffset,
  SENSOR_GRID,
  zoomBy,
  type FieldLimits,
  type View,
} from '../../../model/sensing';
import {
  drawnView,
  limitsOf,
  REGION,
  settingsOf,
  shownView,
  useSensors,
  viewOf,
  type Region,
} from '../../store/useSensors';
import { DRAG_THRESHOLD_PX, wheelNotches } from '../camera/controller';
import { offsetAt } from './sensorFrame';

/**
 * The view dragged by some pixels of a picture `height` high: what was under the pointer stays there. The target may go no farther from the
 * middle than where the widest view from here ends, so that it can always be found again.
 */
export function dragged(
  view: View,
  dx: number,
  dy: number,
  height: number,
  limits: FieldLimits,
): View {
  const perPixel = view.field / height;
  return {
    ...view,
    offset: [
      heldOffset(view.offset[0] - dx * perPixel, limits),
      heldOffset(view.offset[1] + dy * perPixel, limits),
    ],
  };
}

/**
 * The wheel zooms, easing to each step, a drag pans, and a double click puts the target back in the middle (S16e-20). A click marks the part that the automatic
 * exposure goes by (step 14c), while there is one. Returns what detaches them.
 */
export function attachSensorInput(el: HTMLElement): () => void {
  let press: { id: number; x: number; y: number; dragging: boolean } | null = null;
  /** A drag ends with a click too. */
  let wasDrag = false;
  /** What was marked before the first of two clicks: the double click puts it back, as it is for something else. */
  let before: Region | null = null;
  const now = () => {
    const s = useSensors.getState();
    const limits = limitsOf(s);
    return (
      limits && { view: shownView(s), drawn: drawnView(s), chosen: viewOf(s).view, limits, ...s }
    );
  };
  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    const s = now();
    if (s) s.glideTo(zoomBy(s.view, -wheelNotches(e), s.limits));
  };
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0 || press) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
    wasDrag = false;
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== press?.id) return;
    const [dx, dy] = [e.clientX - press.x, e.clientY - press.y];
    if (!press.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      press.dragging = wasDrag = true;
      el.setPointerCapture(e.pointerId);
    }
    const s = now();
    if (s) s.pan(dragged(s.drawn, dx, dy, el.clientHeight, s.limits).offset);
    press.x = e.clientX;
    press.y = e.clientY;
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerId !== press?.id) return;
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    press = null;
  };
  const onClick = (e: MouseEvent) => {
    const s = now();
    if (!s || wasDrag || e.detail > 1) return;
    before = viewOf(s).region;
    if (s.sensor === 'eye' || settingsOf(s).exposure !== 'auto') return;
    const box = el.getBoundingClientRect();
    const width = s.aspect * SENSOR_GRID;
    const x = ((e.clientX - box.left) / box.width) * width;
    const y = (1 - (e.clientY - box.top) / box.height) * SENSOR_GRID;
    s.setRegion({ offset: offsetAt(s.drawn, width, x, y), size: REGION * s.drawn.field });
  };
  const onDouble = () => {
    const s = now();
    if (!s) return;
    s.setRegion(before);
    s.glideTo({ ...s.chosen, offset: [0, 0] });
  };
  const on = [
    ['wheel', onWheel],
    ['pointerdown', onDown],
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', onUp],
    ['click', onClick],
    ['dblclick', onDouble],
  ] as const;
  for (const [name, f] of on) el.addEventListener(name, f as EventListener, { passive: false });
  return () => {
    for (const [name, f] of on) el.removeEventListener(name, f as EventListener);
  };
}
