import type { Ship } from '../../model/sim/ship';
import type { World } from '../../model/sim/world';

/**
 * How ships are drawn (decisions S3-18 and S3-20 in planning/archive/sprint-3.md): a ship takes its
 * fleet's colour, and a ship in no fleet the player colour (S8b-11 in planning/archive/sprint-8b.md).
 */

/** Vivid colours, unlike the bodies' muted ones: one per fleet, by `fleet.seq` (S8b-11). */
export const FLEET_PALETTE = [
  '#3ddc84',
  '#ff4fd8',
  '#ff8a1f',
  '#b6ff3b',
  '#ff4a5c',
  '#9a6bff',
  '#1de9b6',
] as const;

/** Every ship in no fleet (S8b-11). Not in FLEET_PALETTE, so the two never collide. */
export const PLAYER_SHIP_COLOR = '#00b8ff';

/** Reserved for ships the player doesn't control (S8b-12); nothing uses it yet. */
export const OTHER_SHIP_COLOR = '#8a9099';

/**
 * The warning colour (S10-26 in planning/archive/sprint-10.md): a predicted impact's ✕ on the map, and
 * ⚠ in the interface (`--color-warning` in ui/theme.css, checked by ui/theme.test.ts).
 */
export const WARNING_COLOR = '#f0b43c';

/** Ship marker size, CSS px (S3-20). */
export const SHIP_MARKER_PX = 7;
/** How much a highlighted ship is lightened towards white (S3-18). */
export const HIGHLIGHT_LIGHTEN = 0.35;

/** A fleet's CSS colour, by its creation number. */
export function fleetColor(seq: number): string {
  const n = FLEET_PALETTE.length;
  return FLEET_PALETTE[((seq % n) + n) % n]!;
}

/** The ship's CSS colour: its fleet's, or the player colour (S8b-11, S8b-13). */
export function shipColor(
  world: Pick<World, 'fleets'>,
  ship: Pick<Ship, 'fleetId'> | undefined,
): string {
  const fleet = ship?.fleetId ? world.fleets[ship.fleetId] : undefined;
  return fleet ? fleetColor(fleet.seq) : PLAYER_SHIP_COLOR;
}

/** sRGB components in [0, 1] of a #rrggbb colour. */
export function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.slice(1), 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** The colour lightened by HIGHLIGHT_LIGHTEN towards white, as sRGB components. */
export function highlightRgb(rgb: readonly [number, number, number]): [number, number, number] {
  return [
    rgb[0] + (1 - rgb[0]) * HIGHLIGHT_LIGHTEN,
    rgb[1] + (1 - rgb[1]) * HIGHLIGHT_LIGHTEN,
    rgb[2] + (1 - rgb[2]) * HIGHLIGHT_LIGHTEN,
  ];
}
