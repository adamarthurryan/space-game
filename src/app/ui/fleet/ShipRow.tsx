import { memo, type DragEvent } from 'react';
import { useSensors } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { openContextMenuAt } from '../layout/contextItems';
import styles from './FleetsTab.module.css';
import { withUnits } from '../layout/Readout';
import { sameRow, type ShipRowData } from './shipRows';

const inSensors = () => useView.getState().mainView === 'sensors';

/** The drag data type of a ship row (S6-6). */
export const SHIP_DRAG_TYPE = 'application/x-space-game-ship';

/**
 * One ship in the Fleets tab (S6-5): ★, swatch, name, status icons and Δv, then the design and
 * engine, SOI and next-event countdown. Click selects, double-click focuses; draggable onto a
 * fleet header (S6-6). A stack member is indented under its root (S9-23). Memoised: a row whose
 * text didn't change isn't rendered again (S10-20 in planning/archive/sprint-10.md).
 */
export const ShipRow = memo(
  ShipRowView,
  (p, q) => p.selected === q.selected && p.onDragState === q.onDragState && sameRow(p.row, q.row),
);

function ShipRowView({
  row,
  selected,
  onDragState,
}: {
  row: ShipRowData;
  selected: boolean;
  onDragState(dragging: boolean): void;
}) {
  const { select, focusOn } = useView.getState();
  const onDragStart = (e: DragEvent) => {
    e.dataTransfer.setData(SHIP_DRAG_TYPE, row.id);
    e.dataTransfer.effectAllowed = 'move';
    onDragState(true);
  };
  return (
    <div
      id={`ship-row-${row.id}`}
      role="option"
      aria-label={row.name}
      aria-selected={selected}
      data-ship={row.id}
      data-depth={row.depth}
      draggable
      onDragStart={onDragStart}
      onDragEnd={() => onDragState(false)}
      className={`${styles['row']} ${row.destroyed ? styles['destroyed'] : ''} ${
        row.depth === 1 ? styles['member'] : ''
      }`}
      onClick={() => {
        // In the sensors view: the ship to look from (S16e-11). A destroyed one has no telescope left.
        if (inSensors()) useSensors.getState().selectShip(row.id);
        else select({ kind: 'ship', id: row.id });
      }}
      onDoubleClick={() => {
        if (inSensors()) return;
        focusOn({ kind: 'ship', id: row.id });
        // A double-click shows the Selection tab (S12-4).
        useView.getState().setInspectorTab('selection');
      }}
      onContextMenu={(e) => openContextMenuAt(e, { kind: 'ship', id: row.id })}
    >
      <span className={styles['swatch']} style={{ color: row.color }} aria-hidden="true">
        ▲
      </span>
      <span className={styles['name']}>
        {row.active && (
          <span className={styles['active']} aria-label="active ship" title="Active ship">
            ★{' '}
          </span>
        )}
        {row.name}
        {row.icons.length > 0 && (
          <span className={styles['icons']}>
            {row.icons.map((i) => (
              <span
                key={i.glyph}
                title={i.title}
                aria-label={i.title}
                role="img"
                className={i.glyph === '⚠' ? styles['warning'] : undefined}
              >
                {i.glyph}
              </span>
            ))}
          </span>
        )}
      </span>
      <span className={styles['dv']}>{row.destroyed ? '' : withUnits(row.dv)}</span>
      <span className={styles['meta']}>
        {row.design} ({row.engine}) · {row.destroyed ?? row.soi}
        {!row.destroyed && row.next ? ` · ${row.next}` : ''}
      </span>
    </div>
  );
}
