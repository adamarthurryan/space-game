import { useEffect, useRef, useState } from 'react';
import { addApsisRefusal } from '../../../gameplay/game/actions';
import type { PassageKind } from '../../../foundation/orbital/passages';
import { useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { formatCountdown } from '../format';
import { useFormat } from '../useFormat';
import { Popover } from '../layout/Popover';
import { parseDuration } from '../parse';
import { NodeEditor } from './NodeEditor';
import { openContextMenuAt } from '../layout/contextItems';
import styles from './Plan.module.css';
import { Section } from '../layout/Section';
import { withUnits } from '../layout/Readout';
import { planDetails } from './planDetails';
import { PlanMenu } from '../planner/PlanMenu';
import { ToolPanel } from '../planner/ToolPanel';
import { isAlive, isFlying, notFlyingReason } from '../../../model/sim/stack';
import type { Ship } from '../../../model/sim/ship';
import type { World } from '../../../model/sim/world';

const ADD: { at: PassageKind; label: string }[] = [
  { at: 'periapsis', label: 'At next Pe' },
  { at: 'apoapsis', label: 'At next Ap' },
  { at: 'ascending-node', label: 'At next AN' },
  { at: 'descending-node', label: 'At next DN' },
];

/** "Docked to Kestrel: undock to plan", "Anchored to Bennu: undock to plan" (S9-22). */
function dockedPlanText(world: World, ship: Ship): string {
  const reason = notFlyingReason(world, ship) ?? '';
  const prefix = `${ship.name} is `;
  const rest = reason.startsWith(prefix) ? reason.slice(prefix.length) : reason;
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

/**
 * The ship's plan (S4-16, S4-17): the node list, the totals and "Add node ▾". The selected
 * node's row expands in place into the node editor (S5b-17); clicking its header selects the
 * ship, which collapses it. A non-active ship's plan is read-only (S5b-8).
 */
export function PlanSection({ shipId, readOnly = false }: { shipId: string; readOnly?: boolean }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const now = useSimTime();
  const f = useFormat();
  const selected = useView((s) => s.selected);
  const [atTime, setAtTime] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const expandedRef = useRef<HTMLLIElement>(null);
  // N without a ghost opens Add node ▾ (S10-25 in planning/sprint-10.md): the request opens the
  // popover, and is taken once seen, so a later remount doesn't open it again.
  const addNodeRequest = useView((s) => s.addNodeRequest);
  const addOpenSeq = !readOnly && addNodeRequest?.shipId === shipId ? addNodeRequest.seq : 0;
  useEffect(() => {
    if (addOpenSeq !== 0) useView.getState().takeAddNodeRequest(shipId);
  }, [addOpenSeq, shipId]);
  const expandedId = selected?.kind === 'node' && selected.shipId === shipId ? selected.id : null;
  const toolName = useView((s) =>
    s.toolDraft?.shipId === shipId ? s.toolDraft.params.tool : null,
  );
  // A selected node, an open tool or N's Add node ▾ opens the section (S10-27).
  const reveal =
    [
      addOpenSeq ? `add:${addOpenSeq}` : '',
      expandedId ? `node:${expandedId}` : '',
      toolName ? `tool:${toolName}` : '',
    ]
      .filter(Boolean)
      .join('|') || null;
  useEffect(() => {
    if (expandedId) expandedRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [expandedId]);
  const ship = world.ships[shipId];
  if (!ship || !isAlive(ship)) return null;
  if (!isFlying(ship)) {
    // A docked member or an anchored root has no plan of its own (S9-22).
    return (
      <Section id="ship.plan" title="Plan" defaultOpen>
        <p className={styles['dim']} role="note">
          {dockedPlanText(world, ship)}
        </p>
      </Section>
    );
  }
  const d = planDetails(world, shipId, now);
  const { select } = useView.getState();

  const added = (
    r: { ok: true; value: string } | { ok: false; error: string },
    close: () => void,
  ) => {
    if (r.ok) {
      close();
      setAtTime(null);
      setError(null);
      select({ kind: 'node', shipId, id: r.value });
    } else {
      setError(r.error);
    }
  };
  const addAt = (at: PassageKind, close: () => void) =>
    added(useWorld.getState().addNodeAt(shipId, at), close);
  const addAtTime = (close: () => void) => {
    const dt = parseDuration(atTime ?? '');
    if (dt === null) return setError('Use a duration such as 1d 2h 30m');
    added(useWorld.getState().addNodeAt(shipId, { t: now + dt }), close);
  };

  return (
    <Section
      id="ship.plan"
      title="Plan"
      defaultOpen
      reveal={reveal}
      badge={{ count: d.nodes.length, warning: d.overBudget ? 'Plan over budget' : null }}
      actions={!readOnly && <PlanMenu shipId={shipId} />}
    >
      {!readOnly && <ToolPanel shipId={shipId} />}
      {readOnly && (
        <p className={styles['dim']} role="note">
          Read-only: fly this ship to edit (A)
        </p>
      )}
      {d.nodes.length === 0 ? (
        <p className={styles['empty']}>No nodes</p>
      ) : (
        <ul className={styles['nodes']} aria-label="Nodes">
          {d.nodes.map((n, i) => {
            const expanded = n.nodeId === expandedId;
            return (
              <li
                key={n.nodeId}
                ref={expanded ? expandedRef : undefined}
                className={expanded ? styles['expanded'] : undefined}
              >
                <button
                  type="button"
                  className={styles['nodeRow']}
                  onContextMenu={(e) =>
                    openContextMenuAt(e, { kind: 'node', shipId, id: n.nodeId })
                  }
                  aria-current={expanded ? 'true' : undefined}
                  aria-expanded={expanded}
                  onClick={() =>
                    select(
                      expanded
                        ? { kind: 'ship', id: shipId }
                        : { kind: 'node', shipId, id: n.nodeId },
                    )
                  }
                >
                  <span>◆ Node {i + 1}</span>
                  <span className={styles['mono']}>
                    {withUnits(`in ${formatCountdown(n.countdown)}`)}
                  </span>
                  <span className={`${styles['mono']} ${n.overBudget ? styles['danger'] : ''}`}>
                    {withUnits(f.dv(n.dvRequested))}
                  </span>
                  {(!n.enabled || !n.reached) && (
                    <span className={styles['dim']}>{!n.enabled ? 'disabled' : 'not reached'}</span>
                  )}
                </button>
                {expanded && <NodeEditor shipId={shipId} nodeId={n.nodeId} readOnly={readOnly} />}
              </li>
            );
          })}
        </ul>
      )}
      <dl className={styles['list']}>
        <dt>Δv planned</dt>
        <dd>{withUnits(f.dv(d.dvPlanned))}</dd>
        <dt>Δv left after plan</dt>
        <dd className={d.overBudget ? styles['danger'] : ''} aria-label="Δv left after plan">
          {withUnits(`${d.overBudget ? '−' : ''}${f.dv(Math.abs(d.dvLeft))}`)}
        </dd>
      </dl>
      <Popover
        label="Add node ▾"
        disabled={readOnly}
        openSeq={addOpenSeq}
        title={readOnly ? 'Fly this ship to edit its plan (A)' : 'Add a node (N)'}
        className={styles['menu']}
        buttonClassName={styles['action']}
        panelClassName={styles['popover']}
        onClose={() => setAtTime(null)}
      >
        {(close) => (
          <div role="menu" aria-label="Add node" className={styles['menuItems']}>
            {ADD.map((a) => {
              // Pe and Ap are disabled on a circular orbit, with the reason (S5b-20).
              const refusal =
                a.at === 'periapsis' || a.at === 'apoapsis'
                  ? addApsisRefusal(world, shipId, a.at)
                  : null;
              return (
                <button
                  key={a.at}
                  type="button"
                  role="menuitem"
                  aria-label={a.label}
                  disabled={refusal !== null}
                  title={refusal ?? undefined}
                  onClick={() => addAt(a.at, close)}
                >
                  {a.label}
                  {refusal && <span className={styles['reason']}>{refusal}</span>}
                </button>
              );
            })}
            {atTime === null ? (
              <button type="button" role="menuitem" onClick={() => setAtTime('')}>
                At time T…
              </button>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addAtTime(close);
                }}
              >
                <label>
                  T+{' '}
                  <input
                    autoFocus
                    value={atTime}
                    placeholder="1h 30m"
                    onChange={(e) => setAtTime(e.target.value)}
                  />
                </label>
                <button type="submit">Add</button>
              </form>
            )}
          </div>
        )}
      </Popover>
      {error && (
        <p className={styles['warning']} role="alert">
          {error}
        </p>
      )}
    </Section>
  );
}
