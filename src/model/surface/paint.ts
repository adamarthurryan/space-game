/**
 * Readings of a surface's physical layers as pictures (S16d-9 in planning/sprint-16d.md): the only
 * place that knows a colour. A map at another wavelength would be another `Band`.
 *
 * Only the types are here so far: `paint` throws until sprint 16d's step 3, `cloudMap` until its
 * step 9.
 */

import type { SurfaceInput } from './input';
import type { SurfaceLayers, SurfaceSpec } from './layers';
import { notBuilt } from './notBuilt';

/** Part of every map's key (`surfaceKey`): raise it when the same input would give other pixels. */
export const SURFACE_VERSION = 1;

/** What a map is a picture of. 'thermal', 'radar'… would be added here. */
export type Band = 'visible';

/** An sRGB colour, each part 0 to 255. */
export type Rgb = readonly [number, number, number];

/** A cloud shell's look. */
export interface CloudMap {
  /** The alpha map, one byte a pixel. */
  cover: Uint8ClampedArray;
  color: Rgb;
  /** It hides the ground everywhere (S16d-3). */
  opaque: boolean;
}

/** RGBA, 8 bits each, in sRGB: the map as it is drawn. */
export function paint(layers: SurfaceLayers, input: SurfaceInput, band: Band): Uint8ClampedArray {
  return notBuilt('paint', 3, layers, input, band);
}

/** The cloud shell: null without clouds. */
export function cloudMap(input: SurfaceInput, spec: SurfaceSpec): CloudMap | null {
  return notBuilt('cloudMap', 9, input, spec);
}
