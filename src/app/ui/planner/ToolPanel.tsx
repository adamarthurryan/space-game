import { useState, type KeyboardEvent } from 'react';
import { hasSoi, minTofs } from '../../../gameplay/planning/lambertTransfer';
import type { ToolParams, When } from '../../../gameplay/planning/types';
import { useToolDraft } from '../../store/toolDraft';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { QuantityField } from '../fields/QuantityField';
import { formatAngle, formatDuration } from '../format';
import { useFormat } from '../useFormat';
import { parseAngle, parseDuration } from '../parse';
import styles from '../panels/Plan.module.css';
import { withUnits } from '../layout/Readout';
import { resultAfter, resultText } from '../panels/planDetails';
import { afterBurnIndex } from '../../../model/sim/trajectory';
import {
  startOrbit,
  TOOL_NAMES,
  WHEN_LABELS,
  whenChoices,
  whenKey,
  type WhenKey,
} from './toolFields';
import { burnLine, nodeLine, readoutLines } from './toolText';
import { PorkchopPanel } from './PorkchopPanel';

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
  const f = useFormat();
  switch (params.tool) {
    case 'change-pe':
    case 'change-ap':
      return (
        <>
          <QuantityField
            label={params.tool === 'change-pe' ? 'New Pe altitude' : 'New Ap altitude'}
            value={params.altitude}
            format={f.distance}
            parse={f.parseDistance}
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
      return <HohmannFields params={params} set={set} />;
    case 'intercept':
      return <InterceptFields params={params} set={set} />;
    case 'bi-elliptic':
      return (
        <>
          <QuantityField
            label="Final altitude"
            value={params.altitude}
            format={f.distance}
            parse={f.parseDistance}
            invalidText="Use a distance such as 35786 km"
            onCommit={(altitude) => (set({ ...params, altitude }), ok())}
          />
          <QuantityField
            label="Intermediate Ap altitude"
            value={params.apoapsis}
            format={f.distance}
            parse={f.parseDistance}
            invalidText="Use a distance such as 100000 km"
            onCommit={(apoapsis) => (set({ ...params, apoapsis }), ok())}
          />
          <WhenField params={params} when={params.when} set={(when) => set({ ...params, when })} />
          <label className={styles['check']}>
            <input
              type="checkbox"
              checked={params.circularise}
              onChange={(e) => set({ ...params, circularise: e.target.checked })}
            />
            Circularise at the end
          </label>
        </>
      );
    case 'porkchop':
      return (
        <PorkchopPanel shipId={useView.getState().toolDraft!.shipId} params={params} set={set} />
      );
    case 'return-from-moon':
      return (
        <>
          <QuantityField
            label="Periapsis altitude"
            value={params.periapsis}
            format={f.distance}
            parse={f.parseDistance}
            invalidText="Use a distance such as 300 km"
            onCommit={(periapsis) => (set({ ...params, periapsis }), ok())}
          />
          <label className={styles['check']}>
            <input
              type="checkbox"
              checked={params.capture}
              onChange={(e) => set({ ...params, capture: e.target.checked })}
            />
            Circularise at the periapsis
          </label>
        </>
      );
    case 'match-velocity':
      return (
        <>
          <ApproachField value={params.approach} set={(approach) => set({ ...params, approach })} />
          <QuantityField
            label="Burn before the approach"
            value={params.lead}
            format={formatDuration}
            parse={parseDuration}
            invalidText="Use a duration such as 5m"
            onCommit={(lead) =>
              lead >= 0 ? (set({ ...params, lead }), null) : 'The time must be zero or more'
            }
          />
        </>
      );
    case 'fine-tune':
      return (
        <>
          <ApproachField value={params.approach} set={(approach) => set({ ...params, approach })} />
          <QuantityField
            label="Approach distance"
            value={params.distance}
            format={f.closeDistance}
            parse={f.parseDistance}
            invalidText="Use a distance such as 200 m"
            onCommit={(distance) =>
              distance >= 0
                ? (set({ ...params, distance }), null)
                : 'The distance must be zero or more'
            }
          />
          <WhenField params={params} when={params.when} set={(when) => set({ ...params, when })} />
        </>
      );
    case 'intercept-target':
      return <InterceptTargetFields params={params} set={set} />;
    default: {
      const never: never = params;
      return never;
    }
  }
}

/** The rendezvous tools' approach choice (S9-16): the next one, or the closest in the span. */
function ApproachField({
  value,
  set,
}: {
  value: 'next' | 'closest';
  set: (v: 'next' | 'closest') => void;
}) {
  return (
    <label className={styles['field']}>
      Approach
      <select
        aria-label="Approach"
        value={value}
        onChange={(e) => set(e.target.value as 'next' | 'closest')}
      >
        <option value="next">Next</option>
        <option value="closest">Closest</option>
      </select>
    </label>
  );
}

/** Intercept target's fields (S9-19): the departure range, the time of flight, capture. */
function InterceptTargetFields({
  params,
  set,
}: {
  params: Extract<ToolParams, { tool: 'intercept-target' }>;
  set: (p: ToolParams) => void;
}) {
  const positive = (v: number) => v > 0;
  return (
    <>
      <QuantityField
        label="Depart within"
        value={params.depWithin}
        format={formatDuration}
        parse={parseDuration}
        invalidText="Use a duration such as 2d"
        onCommit={(v) =>
          positive(v) ? (set({ ...params, depWithin: v }), null) : 'The time must be positive'
        }
      />
      <QuantityField
        label="Shortest flight"
        value={params.tofMin}
        format={formatDuration}
        parse={parseDuration}
        invalidText="Use a duration such as 20m"
        onCommit={(v) =>
          positive(v) && v < params.tofMax
            ? (set({ ...params, tofMin: v }), null)
            : 'Use a positive time shorter than the longest flight'
        }
      />
      <QuantityField
        label="Longest flight"
        value={params.tofMax}
        format={formatDuration}
        parse={parseDuration}
        invalidText="Use a duration such as 2h"
        onCommit={(v) =>
          v > params.tofMin
            ? (set({ ...params, tofMax: v }), null)
            : 'Use a time longer than the shortest flight'
        }
      />
      <label className={styles['check']}>
        <input
          type="checkbox"
          checked={params.capture}
          onChange={(e) => set({ ...params, capture: e.target.checked })}
        />
        Match velocity at the target
      </label>
    </>
  );
}

/** Hohmann to target's fields: Capture, and the arrival periapsis for a body with an SOI (S8-14). */
function HohmannFields({
  params,
  set,
}: {
  params: Extract<ToolParams, { tool: 'hohmann' }>;
  set: (p: ToolParams) => void;
}) {
  const f = useFormat();
  const world = useWorld((s) => s.world);
  const ref = world.ships[useView.getState().toolDraft!.shipId]?.target;
  return (
    <>
      <label className={styles['check']}>
        <input
          type="checkbox"
          checked={params.capture}
          onChange={(e) => set({ ...params, capture: e.target.checked })}
        />
        Capture at the target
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
    </>
  );
}

/**
 * Intercept at time's fields (S8-11): the departure (from now) and time of flight, the
 * revolutions (those without a solution disabled, with their minimum time of flight) and branch,
 * capture, and the arrival periapsis for a body with an SOI.
 */
function InterceptFields({
  params,
  set,
}: {
  params: Extract<ToolParams, { tool: 'intercept' }>;
  set: (p: ToolParams) => void;
}) {
  const f = useFormat();
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const now = useSimTime();
  const shipId = useView.getState().toolDraft!.shipId;
  const ref = world.ships[shipId]?.target;
  const tof = params.tArr - params.tDep;
  const mins = minTofs(world, shipId, params.tDep, params.tArr);
  return (
    <>
      <QuantityField
        label="Depart in"
        value={params.tDep - now}
        format={formatDuration}
        parse={parseDuration}
        invalidText="Use a duration such as 3d 4h"
        onCommit={(v) =>
          v > 0
            ? (set({ ...params, tDep: now + v, tArr: now + v + tof }), null)
            : 'The departure must be in the future'
        }
      />
      <QuantityField
        label="Time of flight"
        value={tof}
        format={formatDuration}
        parse={parseDuration}
        invalidText="Use a duration such as 4d 6h"
        onCommit={(v) =>
          v > 0 ? (set({ ...params, tArr: params.tDep + v }), null) : 'The time must be positive'
        }
      />
      <label className={styles['field']}>
        Revolutions
        <select
          aria-label="Revolutions"
          value={params.revs}
          onChange={(e) => set({ ...params, revs: Number(e.target.value) })}
        >
          <option value={0}>0 (direct)</option>
          {[1, 2, 3].map((m) => {
            const min = mins[m - 1] ?? Infinity;
            const short = !(tof >= min);
            return (
              <option key={m} value={m} disabled={short}>
                {m}
                {Number.isFinite(min) ? ` (from ${formatDuration(min)})` : ' (none)'}
              </option>
            );
          })}
        </select>
      </label>
      {params.revs > 0 && (
        <label className={styles['field']}>
          Branch
          <select
            aria-label="Branch"
            value={params.branch}
            onChange={(e) => set({ ...params, branch: e.target.value as 'left' | 'right' })}
          >
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>
      )}
      <label className={styles['check']}>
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
    </>
  );
}

/**
 * The open tool's panel (S7-22 in planning/archive/sprint-7.md), inline at the top of the Plan section:
 * its fields, the live result of the draft (nodes, Δv and Δv left, the resulting orbit or
 * encounter), the readouts and warnings, or the error; Apply (Enter) and Cancel (Esc).
 */
export function ToolPanel({ shipId }: { shipId: string }) {
  const draft = useView((s) => s.toolDraft);
  const preview = useToolDraft((s) => s.preview);
  const world = useWorld((s) => s.world);
  const now = useSimTime();
  const f = useFormat();
  const [applyError, setApplyError] = useState<string | null>(null);
  if (!draft || draft.shipId !== shipId) return null;
  const { setToolParams, closeTool, select } = useView.getState();
  const set = (p: ToolParams) => {
    setApplyError(null);
    setToolParams(p);
  };
  const r = preview?.params === draft.params ? preview.result : null;
  // A porkchop has no nodes until a cell is picked (S8-17).
  const canApply = !!r?.ok && r.nodes.length > 0;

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
    } else if (e.key === 'Enter' && !inField && canApply) {
      e.preventDefault();
      apply();
    }
  };

  let resultLine: string | null = null;
  if (r?.ok && preview?.trajectory) {
    const segs = preview.trajectory.segments;
    const lastId = preview.nodes.at(-1)?.id;
    const i = lastId === undefined ? -1 : afterBurnIndex(segs, lastId) - 1;
    if (i >= 0) resultLine = resultText(resultAfter(world, segs, i, now), f.units);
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
      ) : r.ok && r.nodes.length === 0 ? null : !r.ok ? (
        <p className={styles['error']} role="alert">
          {r.error}
        </p>
      ) : (
        <>
          <ul className={styles['toolNodes']} aria-label="Draft nodes">
            {r.nodes.map((n, k) => (
              <li key={k} className={styles['mono']}>
                ◇ {withUnits(nodeLine(n, now, f.units))}
                {r.burns[k] && (
                  <div className={styles['dim']} aria-label={`Burn ${k + 1}`}>
                    {withUnits(burnLine(r.burns[k], now, f.units))}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <dl className={styles['list']}>
            <dt>Δv of the tool</dt>
            <dd>{withUnits(f.dv(total))}</dd>
            {dvLeft !== undefined && (
              <>
                <dt>Δv left after it</dt>
                <dd
                  className={dvLeft < 0 ? styles['danger'] : ''}
                  aria-label="Δv left after the tool"
                >
                  {withUnits(`${dvLeft < 0 ? '−' : ''}${f.dv(Math.abs(dvLeft))}`)}
                </dd>
              </>
            )}
            {readoutLines(r.info, world.system.epochJd, now, f.units).map(([k, v]) => (
              <div key={k} style={{ display: 'contents' }}>
                <dt>{k}</dt>
                <dd>{withUnits(v)}</dd>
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
          disabled={!canApply}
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
