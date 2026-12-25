import { useMemo } from 'react';
import { filtersActive, visibleSet, type VisibleSet } from '../../store/mapFilters';
import { resolveActiveShip, useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';

/**
 * The bodies and ships the Filters panel leaves visible (S6-28 in planning/archive/sprint-6.md), for
 * the lists; null when nothing is filtered. The map uses the same rule.
 */
export function useVisible(): VisibleSet | null {
  const world = useWorld((s) => s.world);
  const version = useWorld((s) => s.version);
  const filters = useView((s) => s.filters);
  const focus = useView((s) => s.focus);
  const selected = useView((s) => s.selected);
  const activeShipId = useView((s) => s.activeShipId);
  return useMemo(
    () =>
      filtersActive(filters)
        ? visibleSet(world, filters, {
            focus,
            selected,
            activeShipId: resolveActiveShip(world, activeShipId),
            t: world.clock.t,
          })
        : null,
    // The world is mutated in place; `version` says when its ships changed.
    [world, version, filters, focus, selected, activeShipId],
  );
}
