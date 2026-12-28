import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { shortlistReason } from '../../../foundation/content/shortlist';
import type { SystemRow } from '../../../generation/systems/stats';
import { useSystemBrowser, type SortKey } from '../../store/systemBrowser';
import { ROW_HEIGHT, rowWindow, scrollToRow } from './browserLayout';
import styles from './SystemBrowser.module.css';
import { DiagramScale, SystemDiagram } from './SystemDiagram';
import { materialsText } from '../panels/depositText';
import {
  COLUMNS,
  COMPANION_COLUMN,
  companionText,
  MATERIAL_GROUPS,
  MATERIALS_COLUMN,
  MIGRATION_NAME,
} from './systemText';
import { PHASE_NAME } from '../panels/starText';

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
  const materials = materialsText(row.materials);
  const picked = shortlistReason(row.seed);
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
          title={
            c.key === 'seed' || c.key === 'name'
              ? c.text(row) + (picked === undefined ? '' : `: ${picked}`)
              : c.key === 'migration'
                ? MIGRATION_NAME[row.migration]
                : c.key === 'starType' && row.starPhase !== 'main-sequence'
                  ? `${row.starType} star, now a ${PHASE_NAME[row.starPhase]}`
                  : undefined
          }
        >
          {c.text(row)}
        </span>
      ))}
      <span role="gridcell" className={styles['cell']} data-column="materials" title={materials}>
        <MaterialCells materials={row.materials} text={materials} />
      </span>
      <span role="gridcell" className={styles['cell']} data-column="diagram">
        <SystemDiagram row={row} />
      </span>
      <span
        role="gridcell"
        className={styles['cell']}
        data-column="companion"
        title={companionText(row)}
      >
        {COMPANION_COLUMN.text(row)}
      </span>
    </div>
  );
});

/** A header that sorts by its column, and again the other way (S14-32). */
function SortHeading({
  sortKey,
  label,
  unit,
  title,
  column,
  numeric = false,
}: {
  sortKey: SortKey;
  label: string;
  unit?: string | undefined;
  title: string;
  column: string;
  numeric?: boolean;
}) {
  const sort = useSystemBrowser((s) => s.sort);
  const on = sort.key === sortKey;
  return (
    <span
      role="columnheader"
      className={styles['heading']}
      data-column={column}
      data-numeric={numeric ? 'true' : undefined}
      aria-sort={on ? (sort.descending ? 'descending' : 'ascending') : undefined}
    >
      <button
        type="button"
        title={`${title}. Click to sort${on ? ' the other way' : ''}`}
        onClick={() => useSystemBrowser.getState().sortBy(sortKey)}
      >
        <span>{label}</span>
        <span className={styles['unit']}>
          {unit}
          {on && (
            <span className={styles['arrow']} aria-hidden="true">
              {sort.descending ? ' ▼' : ' ▲'}
            </span>
          )}
        </span>
      </button>
    </span>
  );
}

/** px: a material's cell, the cells of a group sharing their borders, and the gap between groups. */
const CELL = { width: 5, height: 9, pitch: 4, gap: 3 };
const GROUP_WIDTH = (n: number) => (n - 1) * CELL.pitch + CELL.width;
/** Each material's cell's left edge, in the order of `MATERIAL_GROUPS`. */
const CELL_X = MATERIAL_GROUPS.flatMap((ids, g) => {
  const left = MATERIAL_GROUPS.slice(0, g).reduce(
    (x, prev) => x + GROUP_WIDTH(prev.length) + CELL.gap,
    0,
  );
  return ids.map((id, k) => ({ id, x: left + k * CELL.pitch }));
});
const CELLS_WIDTH = CELL_X.at(-1)!.x + CELL.width;
/** Every cell's outline, the same for each row. */
const OUTLINES = CELL_X.map(
  ({ x }) => `M${x + 0.5} 0.5h${CELL.width - 1}v${CELL.height - 1}h-${CELL.width - 1}z`,
).join('');

/**
 * A system's raw materials (S16-28): a small cell each, grouped ices, rock, concentrated; filled for
 * rich, a dot for lean or bulk, empty for none. Its text alternative (`materialsText`) names them
 * by grade. One SVG of
 * three paths, not 15 elements, so that a scroll through the table stays quick.
 */
function MaterialCells({ materials, text }: { materials: SystemRow['materials']; text: string }) {
  let rich = '';
  let dots = '';
  for (const { id, x } of CELL_X) {
    const grade = materials[id];
    if (grade === 'rich') rich += `M${x} 0h${CELL.width}v${CELL.height}h-${CELL.width}z`;
    else if (grade !== 'none') dots += `M${x + 1} 3h3v3h-3z`;
  }
  return (
    <svg
      className={styles['materialCells']}
      width={CELLS_WIDTH}
      height={CELL.height}
      viewBox={`0 0 ${CELLS_WIDTH} ${CELL.height}`}
      role="img"
      aria-label={text}
    >
      <path className={styles['materialOutline']} d={OUTLINES} />
      {dots !== '' && <path className={styles['materialLean']} d={dots} />}
      {rich !== '' && <path className={styles['materialRich']} d={rich} />}
    </svg>
  );
}

/** One cell of the Materials key: empty, a dot or filled. */
function KeyCell({ grade }: { grade: 'none' | 'lean' | 'rich' }) {
  const w = CELL.width;
  const h = CELL.height;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path className={styles['materialOutline']} d={`M0.5 0.5h${w - 1}v${h - 1}h-${w - 1}z`} />
      {grade === 'lean' && <path className={styles['materialLean']} d="M1 3h3v3h-3z" />}
      {grade === 'rich' && <path className={styles['materialRich']} d={`M0 0h${w}v${h}h-${w}z`} />}
    </svg>
  );
}

/** What the Materials column's cells mean, under the table with the diagram's key. */
export function MaterialsLegend() {
  return (
    <ul className={styles['legend']} aria-label="Materials key">
      <li>Materials:</li>
      <li>
        <KeyCell grade="none" />
        none
      </li>
      <li>
        <KeyCell grade="lean" />
        lean or bulk
      </li>
      <li>
        <KeyCell grade="rich" />
        rich
      </li>
    </ul>
  );
}

/**
 * The table of systems (S14-31, S14-32 in planning/sprint-14.md). Only the rows in view are drawn,
 * plus a few, placed by a fixed row height. A header sorts, and again reverses. The table is one
 * tab stop: the arrows, Page Up and Down, Home and End move the selection, which the detail pane
 * follows.
 */
export function SystemTable({ rows }: { rows: readonly SystemRow[] }) {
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
        {COLUMNS.map((c) => (
          <SortHeading
            key={c.key}
            sortKey={c.key}
            label={c.label}
            unit={c.unit}
            title={c.title}
            column={c.key}
            numeric={c.numeric}
          />
        ))}
        <SortHeading
          sortKey={MATERIALS_COLUMN.key}
          label={MATERIALS_COLUMN.label}
          title={MATERIALS_COLUMN.title}
          column="materials"
        />
        <span role="columnheader" className={styles['heading']}>
          <span title="Distance from the star, on a logarithmic scale">Diagram, AU</span>
          <DiagramScale />
        </span>
        <SortHeading
          sortKey={COMPANION_COLUMN.key}
          label={COMPANION_COLUMN.label}
          unit={COMPANION_COLUMN.unit}
          title={COMPANION_COLUMN.title}
          column="companion"
        />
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
