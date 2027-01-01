import { heldOffset, zoomBy, type FieldLimits, type View } from '../../../model/sensing';
import { drawnView, limitsOf, shownView, useSensors, viewOf } from '../../store/useSensors';
import { DRAG_THRESHOLD_PX, wheelNotches } from '../camera/controller';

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

/** The wheel zooms, easing to each step, a drag pans, and a double click puts the target back in the middle (S16e-20). Returns what detaches them. */
export function attachSensorInput(el: HTMLElement): () => void {
  let press: { id: number; x: number; y: number; dragging: boolean } | null = null;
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
    if (e.button === 0 && !press)
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== press?.id) return;
    const [dx, dy] = [e.clientX - press.x, e.clientY - press.y];
    if (!press.dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      press.dragging = true;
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
  const onDouble = () => {
    const s = now();
    if (s) s.glideTo({ ...s.chosen, offset: [0, 0] });
  };
  const on = [
    ['wheel', onWheel],
    ['pointerdown', onDown],
    ['pointermove', onMove],
    ['pointerup', onUp],
    ['pointercancel', onUp],
    ['dblclick', onDouble],
  ] as const;
  for (const [name, f] of on) el.addEventListener(name, f as EventListener, { passive: false });
  return () => {
    for (const [name, f] of on) el.removeEventListener(name, f as EventListener);
  };
}
