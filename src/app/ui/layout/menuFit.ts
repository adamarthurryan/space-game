/**
 * Fitting a menu to the screen (S12-23 in planning/archive/sprint-12.md): `Popover` and `ContextMenu`
 * open below their anchor, or above it when it doesn't fit below and there is more room above,
 * and never grow past the room on that side: they scroll inside. Pure, tested apart from React.
 */

/** Space kept between a menu and the edge of its bounds, px. */
export const MENU_MARGIN_PX = 8;

export interface MenuFit {
  side: 'below' | 'above';
  /** The most the menu may be tall, px; it scrolls past it. */
  maxHeight: number;
}

/**
 * Where a menu of natural `height` opens against an anchor spanning `anchorTop` to
 * `anchorBottom` (equal for a point) inside vertical bounds `boundsTop` to `boundsBottom` (the
 * viewport, or the scroll area that clips it).
 */
export function fitMenu(
  anchorTop: number,
  anchorBottom: number,
  boundsTop: number,
  boundsBottom: number,
  height: number,
  margin = MENU_MARGIN_PX,
): MenuFit {
  const below = Math.max(0, boundsBottom - anchorBottom - margin);
  const above = Math.max(0, anchorTop - boundsTop - margin);
  const side = height <= below || below >= above ? 'below' : 'above';
  return { side, maxHeight: Math.floor(side === 'below' ? below : above) };
}

/**
 * The vertical bounds a positioned element is clipped to: the viewport, narrowed by every
 * ancestor that clips its overflow (a scrolling sidebar).
 */
export function clipBounds(el: HTMLElement): { top: number; bottom: number } {
  let top = 0;
  let bottom = window.innerHeight;
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if (o === 'visible' || o === '') continue;
    const r = p.getBoundingClientRect();
    // An element with no layout (jsdom) doesn't clip.
    if (r.height <= 0) continue;
    top = Math.max(top, r.top);
    bottom = Math.min(bottom, r.bottom);
  }
  return { top, bottom };
}
