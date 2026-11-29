import { shipStatus } from '../../sim/shipStatus';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { AboutMenu } from '../about/AboutMenu';
import { AlarmList } from '../alarms/AlarmList';
import styles from './TopBar.module.css';

/**
 * The ≡ menu (About and the texture credits, S8b-1; saves join it in sprint 10), the title, the
 * alarm list (⏰ n, S6-22), the count of ships in trouble (⚠ n, S6-24), and the panel toggles.
 * The phase, reserves and stockpile summary from the interface.md mock-up are hidden until they
 * are built (S5b-22 in planning/sprint-5b.md).
 */
export function TopBar() {
  const leftPanelOpen = useView((s) => s.leftPanelOpen);
  const rightPanelOpen = useView((s) => s.rightPanelOpen);
  const toggleLeftPanel = useView((s) => s.toggleLeftPanel);
  const toggleRightPanel = useView((s) => s.toggleRightPanel);
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  const trouble = Object.keys(world.ships).filter((id) => shipStatus(world, id).inTrouble).length;
  const showTrouble = () => {
    const v = useView.getState();
    if (!v.leftPanelOpen) v.toggleLeftPanel();
    v.setLeftTab('fleets');
    v.setFleetsFilter('trouble');
  };

  return (
    <header className={styles['bar']}>
      <AboutMenu buttonClassName={styles['button']} />
      <h1 className={styles['title']}>Sandbox</h1>
      <div className={styles['spacer']} />
      <AlarmList buttonClassName={styles['button']} />
      <button
        type="button"
        className={styles['button']}
        aria-label={`Ships in trouble: ${trouble}`}
        title="Ships in trouble: low propellant, an impact predicted, or a plan over budget"
        onClick={showTrouble}
      >
        ⚠ {trouble}
      </button>
      <button
        type="button"
        className={styles['button']}
        aria-label="Sidebar"
        aria-pressed={leftPanelOpen}
        title="Toggle sidebar"
        onClick={toggleLeftPanel}
      >
        ◧
      </button>
      <button
        type="button"
        className={styles['button']}
        aria-label="Inspector"
        aria-pressed={rightPanelOpen}
        title="Toggle inspector"
        onClick={toggleRightPanel}
      >
        ◨
      </button>
    </header>
  );
}
