import { isBurning } from '../../../model/sim/stack';
import { useView } from '../../store/useView';
import { openSensors } from '../../store/useSensors';
import { useSimTime, useWorld } from '../../store/useWorld';
import { Section } from '../layout/Section';
import { useFormat } from '../useFormat';
import styles from './BodyInspector.module.css';
import { BurnSection } from './BurnSection';
import { PlanSection } from './PlanSection';
import { shipDetails } from './shipDetails';
import { TargetSection } from './TargetSection';
import { useInspectorTime } from './useInspectorTime';

/**
 * The ★ tab of the right sidebar (S12-2 in planning/archive/sprint-12.md): the controls that need the
 * active ship, whatever is selected. A compact header (name, status, Focus, Telescope (S16e-10), the Δv left), then
 * Plan (the node list, the node editor, Plan ▾ and the tool panel), Burn while one runs (unless
 * its node is selected, whose editor shows it), and
 * Target: the same components, and section IDs, as the ship inspector's, so open and closed
 * choices carry over.
 */
export function ActiveShipPanel({ id }: { id: string }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const now = useSimTime();
  const { t, previewing } = useInspectorTime(now);
  const f = useFormat();
  const selected = useView((s) => s.selected);
  const ship = world.ships[id];
  if (!ship) return null;
  const d = shipDetails(world, id, t);
  // The running burn, unless its node's row is expanded, whose editor shows the burn already.
  const burnNodeId =
    ship.burn && !(selected?.kind === 'node' && selected.id === ship.burn.nodeId)
      ? ship.burn.nodeId
      : null;

  return (
    <section aria-label={`${d.name} controls`} data-panel="active-ship">
      <h3 className={styles['name']}>★ {d.name}</h3>
      <p className={styles['subtitle']}>
        {d.designName} · {isBurning(world, id) ? 'burning' : d.status} ·{' '}
        <span aria-label="Δv left">Δv {f.speed(d.stats.dv)}</span>
      </p>
      <div className={styles['header']}>
        <button
          type="button"
          className={styles['action']}
          title="Centre the map on this ship (F)"
          onClick={() => useView.getState().focusOn({ kind: 'ship', id })}
        >
          Focus
        </button>
        <button
          type="button"
          className={styles['action']}
          title={`Look through a telescope on ${d.name}: the sensors view (S)`}
          onClick={() => openSensors({ ship: id })}
        >
          Telescope
        </button>
      </div>
      <PlanSection shipId={id} />
      {burnNodeId !== null && (
        <Section id="ship.burn" title="Burn" defaultOpen previewT={previewing ? t : null} now={now}>
          <BurnSection
            shipId={id}
            nodeId={burnNodeId}
            t={t}
            now={now}
            previewing={previewing}
            readOnly={false}
            heading={false}
          />
        </Section>
      )}
      <TargetSection shipId={id} t={t} now={now} previewing={previewing} editable />
    </section>
  );
}
