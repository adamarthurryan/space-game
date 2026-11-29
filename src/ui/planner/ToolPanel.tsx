import { useState, type KeyboardEvent } from 'react';
import type { ToolParams, When } from '../../planning/types';
import { useToolDraft } from '../../store/toolDraft';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { QuantityField } from '../fields/QuantityField';
import { formatAngle, formatDistance, formatDuration, formatDv } from '../format';
import { parseAngle, parseDistance, parseDuration } from '../parse';
import styles from '../panels/Plan.module.css';
import { resultAfter, resultText } from '../panels/planDetails';
import {
  startOrbit,
  TOOL_NAMES,
  WHEN_LABELS,
  whenChoices,
  whenKey,
  type WhenKey,
} from './toolFields';
import { nodeLine, readoutLines } from './toolText';

const ok = () => null;

/** The When select: its choices for the tool, and the time field for "After a time". */
function WhenField({
  params,
  when,
  set,
}: {
  params: ToolParams;
  when: When;
  set: (w: When) => void;
}) {
  const world = useWorld((s) => s.world);
  const choices = whenChoices(params.tool, startOrbit(world, useView.getState().toolDraft!.shipId));
  return (
    <>
      <label className={styles['field']}>
        When
        <select
          aria-label="When"
          value={whenKey(when)}
          onChange={(e) => {
            const k = e.target.value as WhenKey;
            set(k === 'after' ? { after: 600 } : k);
          }}
        >
          {choices.map((c) => (
            <option key={c.key} value={c.key} disabled={!!c.disabled}>
              {WHEN_LABELS[c.key]}
              {c.disabled ? ` (${c.disabled})` : ''}
            </option>
          ))}
        </select>
      </label>
      {typeof when === 'object' && (
        <QuantityField
          label="After (from the end of the plan)"
          value={when.after}
          format={formatDuration}
          parse={parseDuration}
          invalidText="Use a duration such as 1h 30m"
          onCommit={(v) => (v > 0 ? (set({ after: v }), null) : 'The time must be positive')}
        />
      )}
    </>
  );
}

/** The tool's parameter fields (S7-22). */
function Fields({ params, set }: { params: ToolParams; set: (p: ToolParams) => void }) {
  switch (params.tool) {
    case 'change-pe':
    case 'change-ap':
      return (
        <>
          <QuantityField
            label={params.tool === 'change-pe' ? 'New Pe altitude' : 'New Ap altitude'}
            value={params.altitude}
            format={formatDistance}
            parse={parseDistance}
            invalidText="Use a distance such as 400 km"
            onCommit={(altitude) => (set({ ...params, altitude }), ok())}
          />
          <WhenField params={params} when={params.when} set={(when) => set({ ...params, when })} />
        </>
      );
    case 'circularise':
      return (
        <WhenField params={params} when={params.when} set={(when) => set({ ...params, when })} />
      );
    case 'change-inclination':
      return (
        <>
          <QuantityField
            label="New inclination"
            value={params.inclination}
            format={formatAngle}
            parse={parseAngle}
            invalidText="Use an angle such as 28.5°"
            onCommit={(inclination) => (set({ ...params, inclination }), ok())}
          />
          <WhenField params={params} when={params.when} set={(when) => set({ ...params, when })} />
        </>
      );
    case 'change-lan':
      return (
        <QuantityField
          label="New LAN"
          value={params.lan}
          format={formatAngle}
          parse={parseAngle}
          invalidText="Use an angle such as 120°"
          onCommit={(lan) => (set({ ...params, lan }), ok())}
        />
      );
    case 'match-planes':
      return (
        <label className={styles['field']}>
          Where
          <select
            aria-label="Where"
            value={params.at}
            onChange={(e) => set({ ...params, at: e.target.value as 'soonest' | 'an' | 'dn' })}
          >
            <option value="soonest">At the next crossing</option>
            <option value="an">At the AN</option>
            <option value="dn">At the DN</option>
          </select>
        </label>
      );
    case 'hohmann':
      return (
        <label className={styles['check']}>
          <input
            type="checkbox"
            checked={params.capture}
            onChange={(e) => set({ ...params, capture: e.target.checked })}
          />
          Capture at the target
        </label>
      );
    default: {
      const never: never = params;
      return never;
    }
  }
}

/**
 * The open tool's panel (S7-22 in planning/sprint-7.md), inline at the top of the Plan section:
 * its fields, the live result of the draft (nodes, Δv and Δv left, the resulting orbit or
 * encounter), the readouts and warnings, or the error; Apply (Enter) and Cancel (Esc).
 */
export function ToolPanel({ shipId }: { shipId: string }) {
  const draft = useView((s) => s.toolDraft);
  const preview = useToolDraft((s) => s.preview);
  const world = useWorld((s) => s.world);
  const now = useSimTime();
  const [applyError, setApplyError] = useState<string | null>(null);
  if (!draft || draft.shipId !== shipId) return null;
  const { setToolParams, closeTool, select } = useView.getState();
  const set = (p: ToolParams) => {
    setApplyError(null);
    setToolParams(p);
  };
  const r = preview?.params === draft.params ? preview.result : null;

  const apply = () => {
    const res = useWorld.getState().applyTool(shipId, draft.params);
    if (!res.ok) return setApplyError(res.error);
    closeTool();
    const first = res.value[0];
    if (first) select({ kind: 'node', shipId, id: first });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    const inField = (e.target as HTMLElement).closest('input, select, textarea');
    if (e.key === 'Escape' && !inField) {
      e.stopPropagation();
      e.preventDefault();
      closeTool();
    } else if (e.key === 'Enter' && !inField && r?.ok) {
      e.preventDefault();
      apply();
    }
  };

  let resultLine: string | null = null;
  if (r?.ok && preview?.trajectory) {
    const segs = preview.trajectory.segments;
    const lastId = preview.nodes.at(-1)?.id;
    const i = segs.findIndex((s) => s.endEvent === 'maneuver' && s.endNodeId === lastId);
    if (i >= 0) resultLine = resultText(resultAfter(world, segs, i, now));
  }
  const total = r?.ok
    ? r.nodes.reduce((s, n) => s + Math.hypot(n.dv.prograde, n.dv.normal, n.dv.radial), 0)
    : 0;
  const dvLeft = preview?.budget?.dvLeft;

  return (
    <section
      className={styles['toolPanel']}
      aria-label={`${TOOL_NAMES[draft.params.tool]} tool`}
      onKeyDown={onKeyDown}
    >
      <h5 className={styles['toolName']}>{TOOL_NAMES[draft.params.tool]}</h5>
      <div className={styles['editor']}>
        <Fields params={draft.params} set={set} />
      </div>
      {!r ? (
        <p className={styles['dim']}>Computing…</p>
      ) : !r.ok ? (
        <p className={styles['error']} role="alert">
          {r.error}
        </p>
      ) : (
        <>
          <ul className={styles['toolNodes']} aria-label="Draft nodes">
            {r.nodes.map((n, k) => (
              <li key={k} className={styles['mono']}>
                ◇ {nodeLine(n, now)}
              </li>
            ))}
          </ul>
          <dl className={styles['list']}>
            <dt>Δv of the tool</dt>
            <dd>{formatDv(total)}</dd>
            {dvLeft !== undefined && (
              <>
                <dt>Δv left after it</dt>
                <dd
                  className={dvLeft < 0 ? styles['danger'] : ''}
                  aria-label="Δv left after the tool"
                >
                  {dvLeft < 0 ? '−' : ''}
                  {formatDv(Math.abs(dvLeft))}
                </dd>
              </>
            )}
            {readoutLines(r.info, world.system.epochJd, now).map(([k, v]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {resultLine && <p className={styles['result']}>{resultLine}</p>}
          {r.info.warnings.map((w) => (
            <p key={w} className={styles['warning']} role="note">
              {w}
            </p>
          ))}
        </>
      )}
      {applyError && (
        <p className={styles['error']} role="alert">
          {applyError}
        </p>
      )}
      <div className={styles['actions']}>
        <button
          type="button"
          className={styles['action']}
          disabled={!r?.ok}
          onClick={apply}
          title="Add the nodes to the plan (Enter)"
        >
          Apply
        </button>
        <button type="button" className={styles['action']} onClick={closeTool} title="Esc">
          Cancel
        </button>
      </div>
    </section>
  );
}
