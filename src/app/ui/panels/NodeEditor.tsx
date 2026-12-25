import { useState } from 'react';
import { snapRefusal } from '../../../gameplay/game/actions';
import { calendarFromJd, jdFromSimTime } from '../../../foundation/math/time';
import type { LocalDv } from '../../../foundation/orbital/frames';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { QuantityField } from '../fields/QuantityField';
import { formatDate, formatDuration } from '../format';
import { useFormat } from '../useFormat';
import { parseDate, parseDuration } from '../parse';
import styles from './Plan.module.css';
import { withUnits } from '../layout/Readout';
import { planDetails, resultText, type NodeDetails } from './planDetails';
import { BurnSection } from './BurnSection';
import { useInspectorTime } from './useInspectorTime';

const AXES: { key: keyof LocalDv; label: string }[] = [
  { key: 'prograde', label: 'Prograde' },
  { key: 'normal', label: 'Normal' },
  { key: 'radial', label: 'Radial (out)' },
];
/** Why a non-active ship's node can't be edited (S5b-8), as the disabled controls' tooltip. */
const READ_ONLY = 'Fly this ship to edit its plan (A)';
/** Why a running burn's node can't be edited (S11-14). */
const RUNNING = 'The burn is running';
const DV_NUDGE = { step: 0.001, fine: 0.0001, coarse: 0.01 };
const T_NUDGE = { step: 10, fine: 1, coarse: 600 };

/** `T+1 h 23 min`; parsed back by stripping the `T`. */
const formatRelative = (s: number) => `T${s < 0 ? '−' : '+'}${formatDuration(Math.abs(s))}`;
const parseRelative = (text: string) => parseDuration(text.trim().replace(/^T/i, ''));

/** The feedback lines of one node (S4-17). */
export function NodeFeedback({ n }: { n: NodeDetails }) {
  const f = useFormat();
  const rows: [string, string, string?][] = [
    ['Δv', f.dv(n.dvRequested)],
    ...n.propellant.map((p): [string, string] => [p.name, f.shipMass(p.mass)]),
  ];
  return (
    <>
      <dl className={styles['list']}>
        {rows.map(([k, v]) => (
          <div key={k} style={{ display: 'contents' }}>
            <dt>{k}</dt>
            <dd>{withUnits(v)}</dd>
          </div>
        ))}
      </dl>
      {n.overBudget && (
        <p className={styles['danger']} role="alert">
          Over budget: {f.dv(n.dvApplied)} of {f.dv(n.dvRequested)}
        </p>
      )}
      {n.longBurn && n.prePeriod !== undefined && (
        <p className={styles['warning']}>
          Long burn: {Math.round((100 * n.burnDuration) / n.prePeriod)}% of the orbit period
        </p>
      )}
      {!n.reached && <p className={styles['warning']}>Not reached: the trajectory ends first</p>}
      <p className={styles['result']} aria-label="Result">
        {resultText(n.result, f.units)}
      </p>
    </>
  );
}

/**
 * The selected node (S4-15): time, Δv, its burn (S11-25 in planning/archive/sprint-11.md: `BurnSection`),
 * the feedback, and its actions. It is the body of the
 * node's expanded row in the ship's Plan list (S5b-17). A non-active ship's node is read-only:
 * every control is disabled (S5b-8).
 */
export function NodeEditor({
  shipId,
  nodeId,
  readOnly = false,
}: {
  shipId: string;
  nodeId: string;
  readOnly?: boolean;
}) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const now = useSimTime();
  // The Burn section follows the preview (S11-25); the fields edit the node at now.
  const inspector = useInspectorTime(now);
  const store = useWorld.getState();
  const { select } = useView.getState();
  const [warpError, setWarpError] = useState<string | null>(null);
  const f = useFormat();
  const ship = world.ships[shipId];
  const node = ship?.plan.find((n) => n.id === nodeId);
  if (!ship || !node) return <p className={styles['empty']}>The node no longer exists</p>;
  const d = planDetails(world, shipId, now).nodes.find((n) => n.nodeId === nodeId)!;
  const epoch = world.system.epochJd;
  const err = (r: { ok: boolean; error?: string }) => (r.ok ? null : (r.error ?? 'Refused'));
  const edit = (e: Parameters<typeof store.editNode>[2]) => err(store.editNode(shipId, nodeId, e));
  // Snap is disabled on a circular orbit, with the reason (S5b-20).
  const circular = snapRefusal(world, shipId, nodeId);
  // A running burn can only be stopped (S11-14): Delete and Disable stop it.
  const running = ship.burn?.nodeId === nodeId;
  const locked = readOnly || running;
  const lockedReason = readOnly ? READ_ONLY : RUNNING;

  return (
    <section aria-label="Node editor" className={styles['editor']}>
      <QuantityField
        label="Time"
        value={node.t}
        format={(t) => formatDate(calendarFromJd(jdFromSimTime(epoch, t)))}
        parse={(text) => parseDate(text, epoch)}
        invalidText="Use YYYY-MM-DD hh:mm:ss"
        nudge={T_NUDGE}
        disabled={locked}
        disabledReason={lockedReason}
        onCommit={(t) => edit({ t })}
      />
      <QuantityField
        label="From now"
        value={node.t - now}
        format={formatRelative}
        parse={parseRelative}
        invalidText="Use a duration such as 1d 2h 30m"
        nudge={T_NUDGE}
        disabled={locked}
        disabledReason={lockedReason}
        onCommit={(dt) => edit({ t: now + dt })}
      />
      {AXES.map((a) => (
        <QuantityField
          key={a.key}
          label={a.label}
          value={node.dv[a.key]}
          format={f.dv}
          parse={f.parseSpeed}
          invalidText="Use a speed such as 12 m/s or 3.1 km/s"
          nudge={DV_NUDGE}
          disabled={locked}
          disabledReason={lockedReason}
          onCommit={(v) => edit({ dv: { [a.key]: v } })}
        />
      ))}
      <BurnSection
        shipId={shipId}
        nodeId={nodeId}
        t={inspector.t}
        now={now}
        previewing={inspector.previewing}
        readOnly={readOnly}
      />
      <NodeFeedback n={d} />
      <div className={styles['actions']}>
        <label className={styles['check']}>
          <input
            type="checkbox"
            checked={node.enabled}
            disabled={readOnly}
            title={readOnly ? READ_ONLY : running ? 'Disabling stops the burn now' : undefined}
            onChange={(e) => edit({ enabled: e.target.checked })}
          />
          Enabled
        </label>
        <button
          type="button"
          className={styles['action']}
          disabled={locked || circular !== null}
          title={locked ? lockedReason : (circular ?? 'Move the node to the next periapsis')}
          onClick={() => store.snapNode(shipId, nodeId, 'periapsis')}
        >
          Snap to Pe
        </button>
        <button
          type="button"
          className={styles['action']}
          disabled={locked || circular !== null}
          title={locked ? lockedReason : (circular ?? 'Move the node to the next apoapsis')}
          onClick={() => store.snapNode(shipId, nodeId, 'apoapsis')}
        >
          Snap to Ap
        </button>
        {/* A running burn is stopped from the Burn section (S11-25). */}
        {!running && (
          <button
            type="button"
            className={styles['action']}
            disabled={readOnly}
            title={readOnly ? READ_ONLY : 'Delete the node (Delete)'}
            onClick={() => {
              if (store.deleteNode(shipId, nodeId).ok) select({ kind: 'ship', id: shipId });
            }}
          >
            Delete
          </button>
        )}
        <button
          type="button"
          className={styles['action']}
          disabled={readOnly}
          title={
            readOnly
              ? READ_ONLY
              : running
                ? "Warp to the burn's end, arriving at ×1"
                : "Warp to 1 min before the burn's start, arriving at ×1"
          }
          onClick={() => setWarpError(err(store.warpToNode(shipId, nodeId)))}
        >
          {running ? 'Warp to burn end' : 'Warp to node'}
        </button>
      </div>
      {warpError && (
        <p role="alert" className={styles['error']}>
          {warpError}
        </p>
      )}
    </section>
  );
}
