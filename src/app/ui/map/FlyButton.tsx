import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { flyState, starClick } from './flyState';
import styles from './MapToolbar.module.css';

/**
 * The map toolbar's Fly button (S5b-6, S5b-7): flies the selected ship, and shows the active one.
 * The ★ button selects the active ship and shows the ★ tab, and a second click focuses it (S12-13).
 */
export function FlyButton() {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const selected = useView((s) => s.selected);
  const activeShipId = useView((s) => s.activeShipId);
  const { activate, select, focusOn, setInspectorTab } = useView.getState();
  const st = flyState(world, selected, activeShipId);

  if (st.kind === 'fly') {
    return (
      <button
        type="button"
        className={`${styles['button']} ${styles['fly']}`}
        data-fly="fly"
        aria-label={`Fly ${st.name} (A)`}
        title={`Fly ${st.name}: plan and warp with it (A)`}
        onClick={() => activate(st.shipId)}
      >
        Fly {st.name}
        <span className={styles['key']}>A</span>
      </button>
    );
  }
  const name = st.name === null ? 'No active ship' : `★ ${st.name}`;
  const onStar = () => {
    const shipId = st.shipId;
    if (shipId === null) return;
    const action = starClick(useView.getState().selected, shipId);
    if (action === 'focus') focusOn({ kind: 'ship', id: shipId });
    else if (action === 'select') select({ kind: 'ship', id: shipId });
    // The ★ tab shows its controls (S12-13).
    if (action !== null) setInspectorTab('active');
  };
  return (
    <button
      type="button"
      className={`${styles['button']} ${styles['flown']}`}
      data-fly={st.kind}
      aria-label={name}
      aria-pressed={st.kind === 'active'}
      disabled={st.shipId === null}
      title={
        st.name === null
          ? 'Select a ship and press A to fly it'
          : selected?.kind === 'ship' && selected.id === st.shipId
            ? `${st.name} is the active ship. Click to focus it (F)`
            : `${st.name} is the active ship. Click to select it`
      }
      onClick={onStar}
    >
      {name}
    </button>
  );
}
