import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { SystemRow } from '../../../generation/systems/stats';
import { useSystemBrowser } from '../../store/systemBrowser';
import { ROW_HEIGHT, rowWindow, scrollToRow } from './browserLayout';
import styles from './SystemBrowser.module.css';
import { DiagramScale, SystemDiagram } from './SystemDiagram';
import { COLUMNS } from './systemText';

/** px: the header's height, stuck over the rows. */
const HEADER_HEIGHT = 40;
/** The rows' view where there is no layout (jsdom), px. */
const FALLBACK_HEIGHT = 560;

const rowId = (seed: string) => `system-${encodeURIComponent(seed)}`;

const Row = memo(function Row({
  row,
  index,
  selected,
}: {
  row: SystemRow;
  index: number;
  selected: boolean;
}) {
  return (
    <div
      id={rowId(row.seed)}
      role="row"
      // The header is row 1.
      aria-rowindex={index + 2}
      aria-selected={selected}
      className={styles['row']}
      style={{ top: index * ROW_HEIGHT, height: ROW_HEIGHT }}
      onClick={() => useSystemBrowser.getState().select(row.seed)}
    >
      {COLUMNS.map((c) => (
        <span
          key={c.key}
          role="gridcell"
          className={styles['cell']}
          data-column={c.key}
          data-numeric={c.numeric ? 'true' : undefined}
          title={c.key === 'seed' || c.key === 'name' ? c.text(row) : undefined}
        >
          {c.text(row)}
        </span>
      ))}
      <span role="gridcell" className={styles['cell']}>
        <SystemDiagram row={row} />
      </span>
    </div>
  );
});

/**
 * The table of systems (S14-31, S14-32 in planning/sprint-14.md). Only the rows in view are drawn,
 * plus a few, placed by a fixed row height. A header sorts, and again reverses. The table is one
 * tab stop: the arrows, Page Up and Down, Home and End move the selection, which the detail pane
 * follows.
 */
export function SystemTable({ rows }: { rows: readonly SystemRow[] }) {
  const sort = useSystemBrowser((s) => s.sort);
  const selected = useSystemBrowser((s) => s.selected);
  const scroller = useRef<HTMLDivElement>(null);
  const [range, setRange] = useState(() => rowWindow(0, FALLBACK_HEIGHT, rows.length));

  /** The height of the rows' view, without the header stuck over it. */
  const viewHeight = () => {
    const height = scroller.current?.clientHeight ?? 0;
    return height > HEADER_HEIGHT ? height - HEADER_HEIGHT : FALLBACK_HEIGHT;
  };
  // The state changes only when other rows come into view, not with every pixel.
  const update = useCallback(() => {
    const next = rowWindow(scroller.current?.scrollTop ?? 0, viewHeight(), rows.length);
    setRange((r) => (r.first === next.first && r.end === next.end ? r : next));
  }, [rows.length]);

  const reveal = useCallback(
    (index: number) => {
      const el = scroller.current;
      if (!el || index < 0) return;
      el.scrollTop = scrollToRow(index, el.scrollTop, viewHeight());
      update();
    },
    [update],
  );

  const index = rows.findIndex((r) => r.seed === selected);
  // Coming back to the page shows the selected row again (S14-37), and so does a pane that opens
  // under the table and shortens it. The latest index, without re-observing.
  const latest = useRef(index);
  useLayoutEffect(() => {
    latest.current = index;
  });
  useLayoutEffect(() => {
    reveal(latest.current);
    const el = scroller.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let height = el.clientHeight;
    const ro = new ResizeObserver(() => {
      if (el.clientHeight < height) reveal(latest.current);
      height = el.clientHeight;
      update();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [reveal, update]);

  // Another list (sorted, filtered or made anew) starts from its top.
  const shown = useRef(rows);
  useEffect(() => {
    if (shown.current === rows) return;
    shown.current = rows;
    if (scroller.current) scroller.current.scrollTop = 0;
    update();
  }, [rows, update]);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Not the header's buttons.
    if (e.target !== e.currentTarget || rows.length === 0) return;
    const page = Math.max(Math.floor(viewHeight() / ROW_HEIGHT) - 1, 1);
    const last = rows.length - 1;
    const to: Record<string, number> = {
      ArrowDown: index + 1,
      ArrowUp: index < 0 ? 0 : index - 1,
      PageDown: Math.max(index, 0) + page,
      PageUp: index - page,
      Home: 0,
      End: last,
    };
    const next = to[e.key];
    if (next === undefined || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const k = Math.min(Math.max(next, 0), last);
    useSystemBrowser.getState().select(rows[k]!.seed);
    reveal(k);
  };

  const drawn = rows.slice(range.first, range.end);
  const active = index >= range.first && index < range.end ? rows[index] : undefined;
  return (
    <div
      ref={scroller}
      className={styles['table']}
      role="grid"
      aria-label="Systems"
      aria-rowcount={rows.length + 1}
      aria-activedescendant={active ? rowId(active.seed) : undefined}
      tabIndex={0}
      onScroll={update}
      onKeyDown={onKeyDown}
    >
      <div
        role="row"
        aria-rowindex={1}
        className={styles['header']}
        style={{ height: HEADER_HEIGHT }}
      >
        {COLUMNS.map((c) => {
          const on = sort.key === c.key;
          return (
            <span
              key={c.key}
              role="columnheader"
              className={styles['heading']}
              data-column={c.key}
              data-numeric={c.numeric ? 'true' : undefined}
              aria-sort={on ? (sort.descending ? 'descending' : 'ascending') : undefined}
            >
              <button
                type="button"
                title={`${c.title}. Click to sort${on ? ' the other way' : ''}`}
                onClick={() => useSystemBrowser.getState().sortBy(c.key)}
              >
                <span>{c.label}</span>
                <span className={styles['unit']}>
                  {c.unit}
                  {on && (
                    <span className={styles['arrow']} aria-hidden="true">
                      {sort.descending ? ' ▼' : ' ▲'}
                    </span>
                  )}
                </span>
              </button>
            </span>
          );
        })}
        <span role="columnheader" className={styles['heading']}>
          <span title="Distance from the star, on a logarithmic scale">Diagram, AU</span>
          <DiagramScale />
        </span>
      </div>
      <div role="rowgroup" className={styles['rows']} style={{ height: rows.length * ROW_HEIGHT }}>
        {/* Keyed by place, so sorting rewrites the rows in view instead of making them anew. */}
        {drawn.map((row, k) => (
          <Row
            key={range.first + k}
            row={row}
            index={range.first + k}
            selected={row.seed === selected}
          />
        ))}
      </div>
    </div>
  );
}
