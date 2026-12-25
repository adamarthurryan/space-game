import { useState } from 'react';
import { warpRate } from '../../../model/sim/clock';
import { warpSearchShips } from '../../store/shown';
import { mapSelection, resolveActiveShip, useView } from '../../store/useView';
import { useSimTime, useWorld } from '../../store/useWorld';
import { formatCountdown, formatWarp } from '../format';
import styles from '../layout/Timeline.module.css';
import { shownWarpStep, warpNodeTarget } from './warpTo';

/**
 * "Warp to next event" and "Warp to node" (decisions S5-3 to S5-5 in planning/archive/sprint-5.md), and
 * the ⏩ readout while a warp-to runs. A refused action's error is the button's title.
 */
export function WarpToButtons() {
  useWorld((s) => s.version);
  const world = useWorld((s) => s.world);
  const t = useSimTime();
  const activeShipId = useView((s) => s.activeShipId);
  const selected = useView((s) => s.selected);
  const [error, setError] = useState<{ which: 'event' | 'node'; text: string } | null>(null);

  const nodeTarget = warpNodeTarget(world, activeShipId, mapSelection(selected));
  const warpTo = world.clock.warpTo;

  const nextEvent = () => {
    const v = useView.getState();
    const ships = warpSearchShips(world, v.show, v.selected, v.activeShipId);
    const r = useWorld.getState().warpToNextEvent(ships);
    setError(r.ok ? null : { which: 'event', text: r.error });
  };
  const toNode = () => {
    if (!nodeTarget) return;
    const r = useWorld.getState().warpToNode(nodeTarget.shipId, nodeTarget.nodeId);
    setError(r.ok ? null : { which: 'node', text: r.error });
  };

  return (
    <div className={styles['controls']} role="group" aria-label="Warp to">
      <button
        type="button"
        className={styles['button']}
        aria-label="Warp to next event"
        title={error?.which === 'event' ? error.text : 'Warp to next event'}
        onClick={nextEvent}
      >
        ⏭
      </button>
      <button
        type="button"
        className={styles['button']}
        aria-label="Warp to node"
        title={
          error?.which === 'node'
            ? error.text
            : nodeTarget
              ? 'Warp to node (1 min before)'
              : resolveActiveShip(world, activeShipId)
                ? 'The active ship has no enabled node ahead'
                : 'No active ship: fly a ship to warp to its node (A)'
        }
        disabled={!nodeTarget}
        onClick={toNode}
      >
        ◆⏭
      </button>
      {/*
          The ⏩ readout floats above the timeline from a slot of no width in this group, so the
          strip never resizes (S12-22).
        */}
      <div className={styles['warpToSlot']} data-warpto-slot>
        {warpTo && (
          <output className={`${styles['readout']} ${styles['warpTo']}`} aria-label="Warping to">
            ⏩ {warpTo.label} · {formatCountdown(warpTo.t - t)} ·{' '}
            {formatWarp(shownWarpStep(warpRate(world.clock)))}
          </output>
        )}
      </div>
    </div>
  );
}
