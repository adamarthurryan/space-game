import { shipOf, useView, type ShowRef } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import styles from '../layout/Timeline.module.css';
import { Popover } from '../layout/Popover';

/**
 * Show ▾ (S6-25 in planning/archive/sprint-6.md): whose events the timeline strip shows: the active ship,
 * the selection (a ship or a fleet), a fleet, or every ship.
 */
export function ShowMenu() {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const show = useView((s) => s.show);
  const selected = useView((s) => s.selected);
  const activeShipId = useView((s) => s.activeShipId);
  const { setShow } = useView.getState();
  const fleets = Object.values(world.fleets).sort((a, b) => a.seq - b.seq);

  const shipName = (id: string | null) => (id ? (world.ships[id]?.name ?? id) : null);
  const selectionName =
    selected?.kind === 'fleet'
      ? (world.fleets[selected.id]?.name ?? null)
      : shipName(shipOf(selected));
  const label = (s: ShowRef): string => {
    switch (s.kind) {
      case 'active':
        return activeShipId && world.ships[activeShipId]
          ? `★ ${shipName(activeShipId)}`
          : 'Active ship';
      case 'selection':
        return selectionName ? `Selection (${selectionName})` : 'Selection';
      case 'fleet':
        return world.fleets[s.id]?.name ?? 'Active ship';
      case 'all':
        return 'All ships';
      default: {
        const never: never = s;
        return never;
      }
    }
  };
  const options: ShowRef[] = [
    { kind: 'active' },
    { kind: 'selection' },
    ...fleets.map((f): ShowRef => ({ kind: 'fleet', id: f.id })),
    { kind: 'all' },
  ];
  const same = (a: ShowRef, b: ShowRef) =>
    a.kind === b.kind && (a.kind !== 'fleet' || (b.kind === 'fleet' && a.id === b.id));

  return (
    <Popover
      label={`Show: ${label(show)} ▾`}
      title="Whose events the timeline shows"
      buttonClassName={styles['button']}
      panelClassName={styles['dropMenu']}
    >
      {(close) => (
        <div role="menu" aria-label="Show" className={styles['menu']}>
          {options.map((o) => (
            <button
              key={o.kind === 'fleet' ? o.id : o.kind}
              type="button"
              role="menuitemradio"
              aria-checked={same(o, show)}
              className={styles['menuItem']}
              onClick={() => {
                setShow(o);
                close();
              }}
            >
              {o.kind === 'active' ? 'Active ship' : label(o)}
            </button>
          ))}
        </div>
      )}
    </Popover>
  );
}
