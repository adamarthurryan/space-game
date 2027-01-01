/** What a picture takes in: its width on the sky, its offset from the target, and how far it may zoom (S16e-20). */

import type { Sensor, Telescope } from '../../foundation/content/telescopes';
import { notBuilt } from './notBuilt';

/** Pixels: how high every sensor's picture is, whatever the screen's. One is one pixel of the sensor (S16e-21). */
export const SENSOR_GRID = 1024;
/** Pixels: how wide the finest detail is drawn at the nearest zoom, far enough past the limit for its softness to show. */
export const FINEST_PX = 8;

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

/** The field a new target is framed by: the target over 60% of the picture's height. */
export const defaultField: (angularDiameter: number) => number = notBuilt('defaultField');

/** In to `FINEST_PX`; out to the target's moons, but for the eye no wider than its pupil allows (`PUPIL`). */
export const fieldLimits: (
  telescope: Telescope,
  sensor: Sensor,
  target: TargetSize,
) => FieldLimits = notBuilt('fieldLimits');

/** The view some steps of the wheel nearer (positive) or farther, within its limits. */
export const zoomBy: (view: View, steps: number, limits: FieldLimits) => View = notBuilt('zoomBy');
