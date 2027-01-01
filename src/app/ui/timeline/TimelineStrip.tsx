import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { shipColor } from '../../render/shipStyle';
import { alarmSchedule } from '../../../model/sim/alarms';
import {
  isBurnEvent,
  runningRendezvous,
  upcomingEvents,
  type UpcomingEvent,
} from '../../../model/sim/upcoming';
import { shownShips } from '../../store/shown';
import { useView } from '../../store/useView';
import { alarmSummary } from '../alarms/alarmText';
import { useSimTime, useWorld } from '../../store/useWorld';
import { eventTooltip } from './eventText';
import { dtOf, stripScale, stripTicks, xOf, type StripScale } from './scale';
import { stripGlyphs } from './stripLayout';
import { useToolDraft } from '../../store/toolDraft';
import { openContextMenuAt } from '../layout/contextItems';
import styles from './TimelineStrip.module.css';
import { useFormat } from '../useFormat';

/** Used when the strip can't be measured (jsdom). */
const FALLBACK_WIDTH = 600;
/** A press that moves less than this is a click: a sticky preview there (S6-30). */
const CLICK_PX = 4;
/** A press this close to a sticky preview's playhead drags it, keeping it sticky (S5-9). */
const PLAYHEAD_GRAB_PX = 8;

/** The strip's width, kept up to date with a ResizeObserver. */
function useWidth(el: HTMLElement | null): number {
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  useEffect(() => {
    if (!el) return;
    const measure = () => setWidth(el.clientWidth || FALLBACK_WIDTH);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [el]);
  return width;
}

/**
 * The timeline strip (decisions S5-6 to S5-9 in planning/archive/sprint-5.md): the shown ships' upcoming
 * events (Show ▾, S6-25 in planning/archive/sprint-6.md) on a logarithmic axis from now, in their
 * colours, each burn one item (a bookended bar to scale, or its node's ◆; S11-24 in
 * planning/archive/sprint-11.md), with hover details, and ⏰ at each alarm's fire time. Dragging on the strip previews
 * the time under the pointer until release; a click, on an event or anywhere else (S6-30),
 * keeps the preview there until Esc or Now. The axis spans a fixed 10 years, so its ticks never
 * move, and the time past the latest shown prediction is shaded (S5b-23, S5b-24 in
 * planning/archive/sprint-5b.md). In the sensors view the strip doesn't preview, and a click on an event shows it on the map.
 */
export function TimelineStrip() {
  useWorld((s) => s.version);
  const world = useWorld((s) => s.world);
  const { units } = useFormat();
  const now = useSimTime();
  const activeShipId = useView((s) => s.activeShipId);
  const selected = useView((s) => s.selected);
  const preview = useView((s) => s.preview);
  const show = useView((s) => s.show);
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const width = useWidth(el);
  const [hover, setHover] = useState<{ key: string; event: UpcomingEvent; x: number } | null>(null);
  const drag = useRef<{
    pointerId: number;
    sticky: boolean;
    x: number;
    t: number;
    moved: boolean;
  } | null>(null);

  const draft = useToolDraft((s) => s.preview);
  const ships = shownShips(world, show, selected, activeShipId);
  const shown = new Set(ships);
  const upcoming = ships.reduce<{ events: UpcomingEvent[]; horizon: number | null }>(
    (acc, id) => {
      const u = upcomingEvents(world, id);
      // A running rendezvous keeps its bar until its end (S12-28).
      acc.events.push(...runningRendezvous(world, id), ...u.events);
      if (u.horizon !== null) acc.horizon = Math.max(acc.horizon ?? -Infinity, u.horizon);
      return acc;
    },
    { events: [], horizon: null },
  );
  const alarmMarks = alarmSchedule(world).filter(
    (a) => (a.shipId === null || shown.has(a.shipId)) && a.fireT >= now,
  );
  const scale: StripScale = stripScale(width);
  const selectedNodeId = selected?.kind === 'node' ? selected.id : null;
  // The stop of a warp-to to a time, marked on the strip (S8b-16).
  const warpTo = world.clock.warpTo;
  const warpStop = warpTo?.kind === 'time' && warpTo.t > now ? warpTo.t : null;
  const colorOf = (id: string) => shipColor(world, world.ships[id]);
  const { glyphs, overflow } = stripGlyphs(upcoming.events, scale, now, colorOf, selectedNodeId);
  // The open tool's draft nodes (S7-23): hollow, in the ship's colour, not interactive.
  const draftMarks = (draft?.result.ok ? draft.result.nodes : [])
    .filter((n) => n.t >= now && n.t - now <= scale.span)
    .map((n, i) => ({
      key: `draft-${i}`,
      x: xOf(scale, n.t - now),
      color: colorOf(draft!.shipId),
      label: n.label,
    }));
  const ticks = stripTicks(scale);
  const horizonDt = upcoming.horizon === null ? null : upcoming.horizon - now;

  /** The sim time under a pointer, from the clock's current t. */
  const timeAt = (e: ReactPointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const clockT = useWorld.getState().world.clock.t;
    return clockT + dtOf({ span: scale.span, width }, e.clientX - r.left);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const view = useView.getState();
    // A preview is the map's: the sensors view shows now (S16e-17). Its events can be clicked, which goes to the map.
    if (view.mainView !== 'map') return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const p = view.preview;
    const clockT = useWorld.getState().world.clock.t;
    const grab = p?.sticky && Math.abs(xOf(scale, p.t - clockT) - x) <= PLAYHEAD_GRAB_PX;
    const t = timeAt(e);
    drag.current = { pointerId: e.pointerId, sticky: !!grab, x: e.clientX, t, moved: false };
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (grab) view.movePreview(t);
    else view.startPreview(t, false);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.x) < CLICK_PX) return;
    d.moved = true;
    useView.getState().movePreview(timeAt(e));
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d?.pointerId !== e.pointerId) return;
    drag.current = null;
    if (d.sticky) return;
    // A click keeps the preview where it was pressed (S6-30); a drag's ends on release (S5-9).
    if (!d.moved && e.type === 'pointerup') useView.getState().startPreview(d.t, true);
    else useView.getState().endPreview();
  };

  return (
    <div
      ref={setEl}
      className={styles['strip']}
      role="group"
      aria-label="Timeline strip"
      data-span={scale.span}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={(e) => {
        // Away from the glyphs, which open their own menus (S8b-14).
        const r = e.currentTarget.getBoundingClientRect();
        const t = useWorld.getState().world.clock.t + dtOf(scale, e.clientX - r.left);
        openContextMenuAt(e, { kind: 'strip-time', t });
      }}
    >
      {ticks.map((t) => (
        <span key={t.label} className={styles['tick']} style={{ left: t.x }} data-tick={t.label}>
          <span className={styles['tickLabel']}>{t.label}</span>
        </span>
      ))}
      <span className={styles['now']} aria-hidden="true" />
      {horizonDt !== null && horizonDt <= scale.span && (
        <>
          <span
            className={styles['beyond']}
            style={{ left: xOf(scale, horizonDt) }}
            data-testid="beyond-prediction"
            aria-hidden="true"
          />
          <span
            className={styles['horizon']}
            style={{ left: xOf(scale, horizonDt) }}
            title="End of prediction"
          />
        </>
      )}
      {alarmMarks
        .filter((m) => m.fireT - now <= scale.span)
        .map((m) => {
          const alarm = world.alarms[m.alarmId];
          const who = m.shipId ? `${world.ships[m.shipId]?.name ?? m.shipId}: ` : '';
          const title = `⏰ ${who}${alarm ? alarmSummary(world, alarm) : m.alarmId}`;
          return (
            <span
              key={`${m.alarmId}:${m.shipId ?? ''}`}
              className={styles['alarm']}
              style={{ left: xOf(scale, m.fireT - now) }}
              data-alarm-marker={m.alarmId}
              data-t={m.fireT}
              title={title}
              aria-label={title}
              role="img"
            >
              ⏰
            </span>
          );
        })}
      {glyphs.map((g) => {
        const label = eventTooltip(world.system, g.event, now, units);
        const burn = g.burn;
        const width = burn ? burn.x1 - burn.x0 : g.barWidth;
        const e = g.event;
        // A burn's click selects its node and previews the node's time (S11-24).
        const onClick = () => {
          const view = useView.getState();
          view.setMainView('map');
          const nodeId = isBurnEvent(e) ? e.nodeId : undefined;
          if (nodeId !== undefined) view.select({ kind: 'node', shipId: e.shipId, id: nodeId });
          const t = nodeId !== undefined ? (e.nodeT ?? e.t) : e.t;
          if (t > now) view.startPreview(t, true);
        };
        return (
          <button
            key={g.key}
            type="button"
            className={`${styles['glyph']} ${g.selected ? styles['selected'] : ''} ${
              e.enabled ? '' : styles['disabled']
            } ${g.barWidth !== undefined ? styles['bar'] : ''} ${burn ? styles['burn'] : ''}`}
            style={
              width !== undefined
                ? { left: g.x, width, color: g.color }
                : { left: g.x, color: g.color }
            }
            data-row={g.row}
            data-strip-glyph={e.kind}
            data-t={e.t}
            data-ship={e.shipId}
            data-burn-bar={burn ? '' : undefined}
            data-rendezvous-bar={g.rendezvous ? '' : undefined}
            aria-label={label}
            onPointerDown={(ev) => ev.stopPropagation()}
            onPointerEnter={() => setHover({ key: g.key, event: e, x: g.x })}
            onPointerLeave={() => setHover((h) => (h?.key === g.key ? null : h))}
            onClick={onClick}
            onContextMenu={(ev) => openContextMenuAt(ev, { kind: 'event', event: e })}
          >
            {burn ? (
              <>
                {burn.startShown && (
                  <span className={styles['bookendStart']} data-bookend="start" aria-hidden="true">
                    ▸
                  </span>
                )}
                <span className={styles['bookendEnd']} data-bookend="end" aria-hidden="true">
                  ◂
                </span>
                {burn.nodeX !== null && (
                  <span
                    className={styles['burnNode']}
                    style={{ left: burn.nodeX - burn.x0 }}
                    data-node-glyph=""
                    aria-hidden="true"
                  >
                    {g.glyph}
                  </span>
                )}
              </>
            ) : g.rendezvous ? (
              <>
                {g.rendezvous.startShown && (
                  <span className={styles['bookendStart']} data-bookend="start" aria-hidden="true">
                    ⊂
                  </span>
                )}
                <span className={styles['bookendEnd']} data-bookend="end" aria-hidden="true">
                  ⊃
                </span>
              </>
            ) : (
              g.glyph
            )}
          </button>
        );
      })}
      {draftMarks.map((d) => (
        <span
          key={d.key}
          className={styles['draft']}
          style={{ left: d.x, color: d.color }}
          data-draft-glyph=""
          title={`Draft: ${d.label}`}
          aria-label={`Draft: ${d.label}`}
          role="img"
        >
          ◇
        </span>
      ))}
      {overflow.map((o) => (
        <span key={o.x} className={styles['overflow']} style={{ left: o.x }}>
          +{o.count}
        </span>
      ))}
      {warpStop !== null && (
        <span
          className={styles['warpStop']}
          style={{ left: xOf(scale, warpStop - now) }}
          data-warp-stop=""
          aria-hidden="true"
        />
      )}
      {preview && (
        <span
          className={styles['playhead']}
          style={{ left: xOf(scale, preview.t - now) }}
          data-sticky={preview.sticky}
          aria-hidden="true"
        />
      )}
      {hover && (
        <span
          role="tooltip"
          className={styles['tooltip']}
          style={{ left: Math.min(hover.x, Math.max(width - 260, 0)) }}
        >
          {eventTooltip(world.system, hover.event, now, units)}
        </span>
      )}
    </div>
  );
}
