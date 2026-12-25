import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  CELL_REASONS,
  cellTimes,
  cheapestNear,
  defaultPorkchopParams,
  nearestCell,
  nextWindows,
  type PorkchopParams,
} from '../../../gameplay/planning/porkchop';
import { hasSoi } from '../../../gameplay/planning/context';
import type { ToolParams } from '../../../gameplay/planning/types';
import { cancelPorkchop, requestPorkchop, usePorkchop } from '../../store/porkchop';
import { useSimTime, useWorld } from '../../store/useWorld';
import { QuantityField } from '../fields/QuantityField';
import { formatDuration } from '../format';
import { useFormat } from '../useFormat';
import { parseDuration } from '../parse';
import styles from './Porkchop.module.css';
import planStyles from '../panels/Plan.module.css';
import {
  CLAMP,
  PLOT_H,
  PLOT_W,
  RAMP,
  cellAt,
  cellColor,
  cellRect,
  depTicks,
  formatDay,
  hoverText,
  tofTicks,
} from './porkchopPlot';

/** The plot's margins inside the canvas: the time-of-flight labels left, the dates below. */
const LEFT = 30;
const BOTTOM = 14;
const W = LEFT + PLOT_W;
const H = PLOT_H + BOTTOM;

/**
 * The porkchop planner's panel (S8-17 in planning/archive/sprint-8.md), inline in the tool panel: the
 * ranges and capture fields, the plot (computed as a job, with progress and Cancel), hover
 * details, click or arrow keys to pick a cell — the draft then becomes that transfer — and the
 * next Hohmann windows, each picking its nearest cell.
 */
export function PorkchopPanel({
  shipId,
  params,
  set,
}: {
  shipId: string;
  params: PorkchopParams;
  set: (p: ToolParams) => void;
}) {
  const world = useWorld((s) => s.world);
  const version = useWorld((s) => s.version);
  const now = useSimTime();
  const f = useFormat();
  const job = usePorkchop((s) => s.state);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [hover, setHover] = useState<{ i: number; j: number } | null>(null);
  const ref = world.ships[shipId]?.target;
  const epochJd = world.system.epochJd;

  // (Re)start the grid when its inputs change; stop it when the panel closes.
  useEffect(() => {
    requestPorkchop(useWorld.getState().world, shipId, params);
    // The pick doesn't change the grid.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    shipId,
    version,
    params.depFrom,
    params.depTo,
    params.tofMin,
    params.tofMax,
    params.capture,
    params.periapsis,
  ]);
  useEffect(() => () => cancelPorkchop(), []);

  const spec = job?.spec ?? null;
  const grid = job?.grid ?? null;
  const pickCell =
    spec && params.pick
      ? nearestCell(spec, params.pick.tDep, params.pick.tArr - params.pick.tDep)
      : null;

  const pickI = pickCell?.i ?? null;
  const pickJ = pickCell?.j ?? null;

  // Draw the cells, the minimum's ring and the pick's.
  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext?.('2d');
    if (!c || !ctx) return;
    const dpr = window.devicePixelRatio || 1;
    c.width = W * dpr;
    c.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!spec) return;
    const css = getComputedStyle(c);
    const dim = css.getPropertyValue('--color-text-dim').trim() || '#888';
    const ring = css.getPropertyValue('--color-text').trim() || '#fff';
    // The picked cell in the preview colour, as the draft it makes (S10-26: from the theme).
    const picked = css.getPropertyValue('--color-preview').trim() || ring;
    ctx.font = '9px ui-monospace, monospace';
    ctx.fillStyle = dim;
    ctx.textAlign = 'right';
    for (const t of tofTicks(spec)) ctx.fillText(t.label, LEFT - 3, t.y + 3);
    ctx.textAlign = 'center';
    for (const t of depTicks(spec, epochJd)) ctx.fillText(t.label, LEFT + t.x, PLOT_H + 11);
    if (!grid) return;
    const hatch = ctx.createPattern(hatchTile(dim), 'repeat');
    const min = grid.min?.dv ?? 0;
    for (let i = 0; i < spec.dep.n; i++) {
      for (let j = 0; j < spec.tof.n; j++) {
        const r = cellRect(i, j, spec);
        const col = cellColor(grid.dv[i * spec.tof.n + j]!, min);
        ctx.fillStyle = col ?? hatch ?? 'transparent';
        ctx.fillRect(LEFT + r.x, r.y, r.w + 0.5, r.h + 0.5);
      }
    }
    const outline = (cell: { i: number; j: number } | null, colour: string) => {
      if (!cell) return;
      const r = cellRect(cell.i, cell.j, spec);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(LEFT + r.x - 1.5, r.y - 1.5, r.w + 3, r.h + 3);
    };
    outline(grid.min, ring);
    outline(pickI === null || pickJ === null ? null : { i: pickI, j: pickJ }, picked);
  }, [spec, grid, pickI, pickJ, epochJd]);

  const windows = useMemo(
    () => nextWindows(useWorld.getState().world, shipId, 3),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shipId, version, ref?.id],
  );

  const pick = (i: number, j: number) => {
    if (!spec) return;
    set({ ...params, pick: cellTimes(spec, i, j) });
  };
  const at = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!spec) return null;
    const b = e.currentTarget.getBoundingClientRect();
    return cellAt(e.clientX - b.left - LEFT, e.clientY - b.top, spec);
  };
  const onKeyDown = (e: KeyboardEvent<HTMLCanvasElement>) => {
    if (!spec || !grid) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[
      e.key
    ];
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    const from = pickCell ?? grid.min ?? { i: 0, j: 0 };
    const i = Math.max(0, Math.min(spec.dep.n - 1, from.i + step[0]!));
    const j = Math.max(0, Math.min(spec.tof.n - 1, from.j + step[1]!));
    pick(i, j);
  };

  const shown = hover ?? pickCell ?? grid?.min ?? null;
  const date = (t: number) => formatDay(epochJd, t);

  return (
    <div className={styles['porkchop']}>
      <div className={styles['ranges']}>
        <QuantityField
          label="Depart from (in)"
          value={params.depFrom - now}
          format={formatDuration}
          parse={parseDuration}
          invalidText="Use a duration such as 30d"
          onCommit={(v) => {
            const span = params.depTo - params.depFrom;
            return v >= 0
              ? (set({ ...params, depFrom: now + v, depTo: now + v + span, pick: null }), null)
              : 'The departures must be in the future';
          }}
        />
        <QuantityField
          label="Departure span"
          value={params.depTo - params.depFrom}
          format={formatDuration}
          parse={parseDuration}
          invalidText="Use a duration such as 2y"
          onCommit={(v) =>
            v > 0
              ? (set({ ...params, depTo: params.depFrom + v, pick: null }), null)
              : 'The span must be positive'
          }
        />
        <QuantityField
          label="Flight from"
          value={params.tofMin}
          format={formatDuration}
          parse={parseDuration}
          invalidText="Use a duration such as 100d"
          onCommit={(v) =>
            v > 0 && v < params.tofMax
              ? (set({ ...params, tofMin: v, pick: null }), null)
              : 'Shorter than the longest flight, and positive'
          }
        />
        <QuantityField
          label="Flight to"
          value={params.tofMax}
          format={formatDuration}
          parse={parseDuration}
          invalidText="Use a duration such as 400d"
          onCommit={(v) =>
            v > params.tofMin
              ? (set({ ...params, tofMax: v, pick: null }), null)
              : 'Longer than the shortest flight'
          }
        />
      </div>
      <label className={planStyles['check']}>
        <input
          type="checkbox"
          checked={params.capture}
          onChange={(e) => set({ ...params, capture: e.target.checked })}
        />
        {ref && hasSoi(world, ref) ? 'Capture at the target' : 'Match velocity at the target'}
      </label>
      {ref && hasSoi(world, ref) && (
        <QuantityField
          label="Arrival Pe"
          value={params.periapsis}
          format={f.distance}
          parse={f.parseDistance}
          invalidText="Use a distance such as 300 km"
          onCommit={(v) =>
            v >= 0
              ? (set({ ...params, periapsis: v }), null)
              : 'The periapsis must be above the surface'
          }
        />
      )}

      <div className={styles['plotWrap']}>
        <canvas
          ref={canvas}
          className={styles['plot']}
          style={{ width: W, height: H }}
          role="img"
          aria-label={
            grid?.min ? `Porkchop plot: lowest Δv ${f.dv(grid.min.dv)}` : 'Porkchop plot, computing'
          }
          tabIndex={0}
          data-progress={job?.progress ?? 0}
          onPointerMove={(e) => setHover(at(e))}
          onPointerLeave={() => setHover(null)}
          onClick={(e) => {
            const c = at(e as unknown as PointerEvent<HTMLCanvasElement>);
            if (c) pick(c.i, c.j);
          }}
          onKeyDown={onKeyDown}
        />
        {job && !grid && !job.error && (
          <div className={styles['progress']} role="status">
            <div
              className={styles['bar']}
              style={{ width: `${Math.round((job.progress ?? 0) * 100)}%` }}
            />
            <span>Computing… {Math.round((job.progress ?? 0) * 100)}%</span>
            <button type="button" className={planStyles['action']} onClick={cancelPorkchop}>
              Cancel
            </button>
          </div>
        )}
      </div>
      {job?.error && (
        <p className={planStyles['error']} role="alert">
          {job.error}
        </p>
      )}
      {grid?.min && (
        <div className={styles['legend']} aria-label="Colour scale">
          <span>{f.dv(grid.min.dv)}</span>
          <span
            className={styles['ramp']}
            style={{ background: `linear-gradient(to right, ${RAMP.join(', ')})` }}
          />
          <span>≥ {CLAMP}×</span>
          <span className={styles['hatchKey']} title={CELL_REASONS.slice(1).join(', ')}>
            ▨ none
          </span>
        </div>
      )}
      {grid && spec && shown && (
        <div className={styles['hover']} aria-live="polite">
          {hoverText(grid, spec, shown.i, shown.j, epochJd, f.units).map((l) => (
            <div key={l}>{l}</div>
          ))}
        </div>
      )}
      {!params.pick && grid && (
        <p className={planStyles['dim']}>
          Click a cell (or use the arrow keys) to pick a transfer.
        </p>
      )}
      {spec && params.depFrom < now && (
        <p className={planStyles['dim']}>
          Departures before now are in the past.{' '}
          <button
            type="button"
            className={planStyles['action']}
            onClick={() => {
              const d = defaultPorkchopParams(useWorld.getState().world, shipId);
              set({
                ...params,
                depFrom: d.depFrom,
                depTo: d.depFrom + (params.depTo - params.depFrom),
                pick: null,
              });
            }}
          >
            Recompute
          </button>
        </p>
      )}

      {windows.length > 0 && (
        <div className={styles['windows']}>
          <span className={planStyles['groupName']}>Hohmann windows</span>
          <ul aria-label="Hohmann windows">
            {windows.map((w, k) => (
              <li key={k}>
                <button
                  type="button"
                  className={styles['window']}
                  disabled={!spec || !grid}
                  onClick={() => {
                    const c = spec && grid ? cheapestNear(grid, spec, w.tDep) : null;
                    if (c) pick(c.i, c.j);
                  }}
                  title={
                    spec && grid
                      ? 'Pick the cheapest transfer around this window'
                      : 'Wait for the porkchop plot to be computed'
                  }
                >
                  {date(w.tDep)} · {formatDuration(w.tof)} · ≈ {f.dv(w.dv)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** A small diagonal-hatch tile for cells with no value. */
function hatchTile(colour: string): HTMLCanvasElement {
  const t = document.createElement('canvas');
  t.width = 6;
  t.height = 6;
  const g = t.getContext('2d');
  if (g) {
    g.strokeStyle = colour;
    g.globalAlpha = 0.35;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(0, 6);
    g.lineTo(6, 0);
    g.stroke();
  }
  return t;
}
