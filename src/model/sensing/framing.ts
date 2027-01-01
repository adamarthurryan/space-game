/** What a picture takes in: its width on the sky, its offset from the target, and how far it may zoom (S16e-20). */

import { addScaled, dot, norm, type Vec3 } from '../../foundation/math/vec3';
import { FILTERS, type Sensor, type Telescope } from '../../foundation/content/telescopes';
import { PUPIL } from './eye';
import { SENSOR_GRID, sharpness, wavelengthOf } from './optics';

/** Pixels: how wide the finest detail is drawn at the nearest zoom, far enough past the limit for its softness to show. */
export const FINEST_PX = 8;

const DEG = Math.PI / 180;
/** The share of the picture's height that a new target fills. */
const FILLED = 0.6;
/** How many times the target's width the widest view takes in, if it has no moons farther out. */
const TARGETS_WIDE = 10;
/** Half the widest view over the distance to the outermost moon: the map's own framing (`camera/framing.ts`, 3 × tan 25°). */
const MOON_ROOM = 1.4;
/** rad: the widest view of all, for a world close by. A choice: a flat picture stretches its edges by a third at this width. */
const WIDEST = 60 * DEG;
/** One step of the wheel: a choice, and a small one (look 2 of sprint 16e). */
const ZOOM_STEP = 1.1;
/** Seconds, a time constant: a view eases to the one chosen, 95% of the way in 0.24 s. A little slower than the map's (`ZOOM_TAU`, 0.05). */
const GLIDE = 0.08;
/** The share of a view's field that it is from the one chosen when it is taken for there: less than half a pixel at its edge. */
const ARRIVED = 5e-4;
/**
 * rad: how wide the picture looks through the eyepiece. A Plössl's, the commonest design, is about 50°. So a view's magnification is this
 * over its field.
 */
export const APPARENT_FIELD = 50 * DEG;

export interface View {
  /** The angle the picture's height covers, rad. */
  field: number;
  /** Pan from the target, rad: right, up. */
  offset: readonly [number, number];
}

/** The narrowest and the widest `View.field`, rad. */
export interface FieldLimits {
  min: number;
  max: number;
}

/** How large a target and what goes with it look from the viewer. */
export interface TargetSize {
  /** rad. */
  angularDiameter: number;
  /** rad, from the target's centre out to its outermost major moon; null without one. */
  moons: number | null;
}

/**
 * The field a new target is framed by: the target over 60% of the picture's height. Put it within `fieldLimits`
 * (`zoomBy` by no steps), as a target too far to show a disc asks for a field narrower than any.
 */
export const defaultField = (angularDiameter: number): number =>
  Math.min(WIDEST, angularDiameter / FILLED);

/**
 * In to `FINEST_PX`; out to the target's moons or ten times its width, whichever is farther, and at least to
 * where the finest detail is one pixel, so that a mere point can be zoomed too. But for the eye no wider than its pupil allows
 * (`PUPIL`). By the middle of visible light, or of the thermal sensor's own band, whatever the filter.
 */
export function fieldLimits(
  { aperture }: Telescope,
  sensor: Sensor,
  { angularDiameter, moons }: TargetSize,
): FieldLimits {
  const perPixel = sharpness(aperture, wavelengthOf(sensor, FILTERS.clear));
  const min = (perPixel * SENSOR_GRID) / FINEST_PX;
  const wanted = Math.max(
    TARGETS_WIDE * angularDiameter,
    2 * MOON_ROOM * (moons ?? 0),
    FINEST_PX * min,
  );
  const allowed = sensor.id === 'eye' ? (APPARENT_FIELD * PUPIL) / aperture : WIDEST;
  const max = Math.min(wanted, allowed, WIDEST);
  return { min: Math.min(min, max), max };
}

/** The view some steps of the wheel nearer (positive) or farther, within its limits. Its offset stays. */
export const zoomBy = (view: View, steps: number, { min, max }: FieldLimits): View => ({
  ...view,
  field: Math.min(max, Math.max(min, view.field * ZOOM_STEP ** -steps)),
});

/** A view as one telescope and sensor show it: within their limits, and the target in reach of the widest view. */
export const heldWithin = (view: View, limits: FieldLimits): View => ({
  field: zoomBy(view, 0, limits).field,
  offset: [heldOffset(view.offset[0], limits), heldOffset(view.offset[1], limits)],
});
/** rad: no farther from the target than where the widest view ends, so that it can always be found again. */
export const heldOffset = (v: number, { max }: FieldLimits): number =>
  Math.min(max / 2, Math.max(-max / 2, v));

/**
 * The view some real seconds on from `from` on its way to `to`; `to` itself once there. Its field goes in factors, as steps of the wheel do, so
 * zooming looks as fast near as far; however the seconds are split, it comes to the same.
 */
export function glide(from: View, to: View, seconds: number): View {
  const left = Math.exp(-seconds / GLIDE);
  const field = to.field * (from.field / to.field) ** left;
  const part = (k: 0 | 1) => to.offset[k] + left * (from.offset[k] - to.offset[k]);
  const offset: View['offset'] = [part(0), part(1)];
  const there =
    Math.abs(Math.log(field / to.field)) < ARRIVED &&
    Math.hypot(offset[0] - to.offset[0], offset[1] - to.offset[1]) < ARRIVED * to.field;
  return there ? to : { field, offset };
}

/** How many times larger than to the naked eye things look in a view. */
export const magnificationOf = (view: View): number => APPARENT_FIELD / view.field;

/** Whether a ball at `ball` (km from the viewer, as `at` is) is in the way of a point. */
export function hides(ball: Vec3, radius: number, at: Vec3): boolean {
  const far = norm(at);
  const along = dot(ball, at) / far;
  if (along <= 0 || norm(ball) >= far) return false;
  return norm(addScaled(ball, at, -along / far)) < radius;
}

/** Whether it is in the way of all of something that reaches this far (km) round a point. It may say no of what is only just hidden. */
export function hidesAll(ball: Vec3, radius: number, at: Vec3, reach: number): boolean {
  const [near, far] = [norm(ball), norm(at) - reach];
  // At the ball's distance, a line to its edge is no farther than this from the line to its middle.
  return far > near + radius && hides(ball, radius - (reach * near) / far, at);
}
