import { useCallback, useMemo } from 'react';
import { getBody } from '../../../model/system/body';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { shipColor } from '../shipStyle';
import styles from './LabelOverlay.module.css';
import { attachLabelContainer, attachReticle, stackLabel, type LabelRegistry } from './labelLayout';
import { isAlive } from '../../../model/sim/stack';

/**
 * The DOM label layer over the canvas (S2-15, S3-20): one span per body and per drawn ship, with
 * `pointer-events: none`. The labels stage (stages.ts) positions the spans every frame.
 */
export function LabelOverlay({ registry, order }: { registry: LabelRegistry; order: string[] }) {
  const system = useWorld((s) => s.world.system);
  const version = useWorld((s) => s.version);
  const world = useWorld((s) => s.world);
  const ships = useMemo(
    () =>
      Object.values(world.ships)
        // Stack members have no label of their own: the root's reads "Kestrel +2" (S9-23 in
        // planning/archive/sprint-9.md).
        .filter((s) => isAlive(s) && s.dockedTo === null)
        .map((s) => ({ id: s.id, name: stackLabel(world, s.id), color: shipColor(world, s) })),
    // The world is mutated in place; `version` says when its ships may have changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [world, version],
  );
  // The reticle is in the active ship's colour (S7-7).
  const activeShipId = useView((s) => s.activeShipId);
  const active = activeShipId ? world.ships[activeShipId] : undefined;
  const reticleColor = active ? shipColor(world, active) : undefined;
  // A stable ref: a new one each render would detach and reattach the container.
  const attachContainer = useCallback(
    (el: HTMLDivElement | null) => attachLabelContainer(registry, el),
    [registry],
  );
  return (
    <div
      className={styles['overlay']}
      aria-hidden="true"
      data-testid="label-overlay"
      ref={attachContainer}
    >
      {order.map((id, i) => (
        <span
          key={id}
          className={styles['label']}
          data-body={id}
          ref={(el) => {
            registry.spans[i] = el;
          }}
        >
          {getBody(system, id).name}
        </span>
      ))}
      {(system.belts ?? []).map((b, i) => (
        <span
          key={b.id}
          className={`${styles['label']} ${styles['belt']}`}
          data-belt={b.id}
          ref={(el) => {
            registry.beltSpans[i] = el;
          }}
        >
          {b.name}
        </span>
      ))}
      {ships.map((s) => (
        <span
          // A new name ("Kestrel +2", S9-23) is a new span, measured again.
          key={`${s.id}|${s.name}`}
          className={styles['label']}
          data-ship={s.id}
          style={{ color: s.color }}
          ref={(el) => {
            if (el) {
              if (registry.shipSpans.get(s.id) !== el) registry.shipSizes.delete(s.id);
              registry.shipSpans.set(s.id, el);
            } else if (registry.shipSpans.get(s.id)?.isConnected === false) {
              registry.shipSpans.delete(s.id);
            }
          }}
        >
          {s.name}
        </span>
      ))}
      <div
        className={styles['reticle']}
        data-testid="target-reticle"
        style={{ color: reticleColor }}
        ref={(el) => attachReticle(registry, el)}
      >
        <i />
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
