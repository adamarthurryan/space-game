import { useRef } from 'react';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { ActiveShipPanel } from '../panels/ActiveShipPanel';
import { BodyInspector } from '../panels/BodyInspector';
import { FleetInspector } from '../panels/FleetInspector';
import { inspectorTabId, selectionIsActiveShip, shownTab } from '../panels/inspectorTabs';
import { ShipInspector } from '../panels/ShipInspector';
import styles from './Inspector.module.css';
import { InspectorTabs } from './InspectorTabs';
import { useStickySections } from './useStickySections';

/**
 * The right sidebar (S12-1 in planning/archive/sprint-12.md): two tabs, one shown at a time. The ★ tab
 * has the active ship's controls (`ActiveShipPanel`); the Selection tab, the details of the
 * selection: a body, a ship (a selected node shows its ship, S5b-17), or a fleet (S6-10). The
 * active ship there has no Plan or Target, which are on the ★ tab (S12-3). It is the scroll pane
 * of the sections' sticky titles (S12-7).
 */
export function Inspector() {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const selected = useView((s) => s.selected);
  const activeShipId = useView((s) => s.activeShipId);
  const inspectorTab = useView((s) => s.inspectorTab);
  const tab = shownTab(world, { inspectorTab, activeShipId });
  const omit = selectionIsActiveShip(world, { activeShipId, selected });
  const pane = useRef<HTMLElement>(null);
  useStickySections(pane);
  return (
    <aside
      ref={pane}
      className={styles['inspector']}
      aria-label="Inspector"
      id="inspector"
      data-sticky-pane=""
    >
      <h2 className={styles['heading']}>Inspector</h2>
      <InspectorTabs />
      <div
        role="tabpanel"
        className={styles['panel']}
        id="inspector-tabpanel"
        aria-labelledby={inspectorTabId(tab)}
        data-tabpanel={tab}
      >
        {tab === 'active' && activeShipId !== null ? (
          <ActiveShipPanel id={activeShipId} />
        ) : selected?.kind === 'ship' ? (
          <ShipInspector id={selected.id} omitActiveSections={omit} />
        ) : selected?.kind === 'node' ? (
          <ShipInspector id={selected.shipId} omitActiveSections={omit} />
        ) : selected?.kind === 'fleet' ? (
          <FleetInspector id={selected.id} />
        ) : (
          <BodyInspector />
        )}
      </div>
    </aside>
  );
}
