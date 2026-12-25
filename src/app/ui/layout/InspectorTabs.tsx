import { useRef, type KeyboardEvent } from 'react';
import { useView, type InspectorTab } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { inspectorTabId, shownTab, tabLabels } from '../panels/inspectorTabs';
import styles from './Inspector.module.css';

const ORDER: readonly InspectorTab[] = ['active', 'selection'];

/**
 * The right sidebar's tab bar (S12-1 in planning/archive/sprint-12.md): ★ and the active ship's name
 * ("No active ship" and disabled with none), and the selection's name. The Selection tab's label
 * flashes once when the selection changes (S12-4); V toggles them (S12-5, in `useMapKeys`).
 */
export function InspectorTabs() {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const selected = useView((s) => s.selected);
  const activeShipId = useView((s) => s.activeShipId);
  const inspectorTab = useView((s) => s.inspectorTab);
  const flash = useView((s) => s.selectionFlash);
  const refs = useRef(new Map<InspectorTab, HTMLButtonElement>());
  const labels = tabLabels(world, { activeShipId, selected });
  const shown = shownTab(world, { inspectorTab, activeShipId });

  // Arrow keys move between the tabs (the ARIA tabs pattern, as the left sidebar's).
  function onKeyDown(e: KeyboardEvent) {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    e.preventDefault();
    const next = ORDER[(ORDER.indexOf(shown) + step + ORDER.length) % ORDER.length]!;
    if (labels[next].disabled) return;
    useView.getState().setInspectorTab(next);
    refs.current.get(next)?.focus();
  }

  return (
    <div
      className={styles['tabs']}
      role="tablist"
      aria-label="Inspector tabs"
      onKeyDown={onKeyDown}
    >
      {ORDER.map((tab) => {
        const l = labels[tab];
        return (
          <button
            key={tab}
            ref={(el) => {
              if (el) refs.current.set(tab, el);
              else refs.current.delete(tab);
            }}
            type="button"
            role="tab"
            id={inspectorTabId(tab)}
            data-tab={tab}
            aria-selected={tab === shown}
            aria-controls="inspector-tabpanel"
            tabIndex={tab === shown ? 0 : -1}
            disabled={l.disabled !== null}
            title={l.disabled ?? `${l.label} (V)`}
            className={styles['tab']}
            onClick={() => useView.getState().setInspectorTab(tab)}
          >
            {/* Re-keyed on each change of the selection, so the flash plays again (S12-4). */}
            <span
              key={tab === 'selection' ? flash : 0}
              className={tab === 'selection' && flash > 0 ? styles['flash'] : undefined}
            >
              {l.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
