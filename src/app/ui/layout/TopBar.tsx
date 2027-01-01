import { shipStatus } from '../../../model/sim/shipStatus';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { AlarmList } from '../alarms/AlarmList';
import { scenarioTitle } from '../menu/saveText';
import { FullscreenButton } from './FullscreenButton';
import styles from './TopBar.module.css';
import { ViewTabs } from './ViewTabs';

/**
 * ≡, which opens the game menu (S10-5 in planning/archive/sprint-10.md), the title
 * (the scenario's, or a generated system's star, S13-27 in planning/sprint-13.md), the
 * view's tabs (`ViewTabs`, S16e-10 in planning/sprint-16e.md), the
 * alarm list (⏰ n, S6-22), the count of ships in trouble (⚠ n, S6-24), the panel toggles, and
 * full screen (⛶, S12-29).
 * The phase, reserves and stockpile summary from the interface.md mock-up are hidden until they
 * are built (S5b-22 in planning/archive/sprint-5b.md).
 */
export function TopBar() {
  const leftPanelOpen = useView((s) => s.leftPanelOpen);
  const rightPanelOpen = useView((s) => s.rightPanelOpen);
  const toggleLeftPanel = useView((s) => s.toggleLeftPanel);
  const toggleRightPanel = useView((s) => s.toggleRightPanel);
  const openMenu = useView((s) => s.openMenu);
  const world = useWorld((s) => s.world);
  const kind = useWorld((s) => s.scenario.params.kind);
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
      <button
        type="button"
        className={styles['button']}
        aria-label="Menu"
        title="Menu (Esc)"
        onClick={() => openMenu()}
      >
        ≡
      </button>
      <h1 className={styles['title']}>
        {scenarioTitle(kind, world.system.bodies[world.system.rootId]?.name)}
      </h1>
      <ViewTabs />
      <div className={styles['spacer']} />
      <AlarmList buttonClassName={styles['button']} />
      <button
        type="button"
        className={styles['button']}
        aria-label={`Ships in trouble: ${trouble}`}
        title="Ships in trouble: low propellant, an impact predicted, or a plan over budget"
        onClick={showTrouble}
      >
        <span className={styles['warning']}>⚠</span> {trouble}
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
      <FullscreenButton />
    </header>
  );
}
