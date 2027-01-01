import { Profiler, useEffect, useRef } from 'react';
import { startAutosaveTimer } from '../../store/saves';
import { useView, type MainView } from '../../store/useView';
import { AlarmForm } from '../alarms/AlarmForm';
import { PerfOverlay } from '../dev/PerfOverlay';
import { countCommit } from '../dev/profile';
import { GameMenu } from '../menu/GameMenu';
import { Toast } from '../menu/Toast';
import styles from './AppShell.module.css';
import { suppressBrowserMenu } from './browserMenu';
import { ContextMenu } from './ContextMenu';
import { Inspector } from './Inspector';
import { SensorPanel } from '../sensors/SensorPanel';
import { SensorView } from '../sensors/SensorView';
import { useMapKeys } from '../useMapKeys';
import { LeftSidebar } from './LeftSidebar';
import { MapView } from './MapView';
import { Timeline } from './Timeline';
import { TopBar } from './TopBar';

/**
 * A change of view takes away what had the focus, unless that was in the top bar or the left sidebar. The view shown then takes it, so that
 * a screen reader says where it is and Tab goes on from there.
 */
function useFocusOnSwitch(mainView: MainView): void {
  const shown = useRef(mainView);
  useEffect(() => {
    if (shown.current === mainView) return;
    shown.current = mainView;
    const active = document.activeElement;
    if (active && active !== document.body && !active.closest('[inert]')) return;
    const view = document.getElementById(mainView === 'map' ? 'map-view' : 'sensor-view');
    if (!view) return;
    view.tabIndex = -1;
    view.addEventListener('blur', () => view.removeAttribute('tabindex'), { once: true });
    view.focus({ preventScroll: true });
  }, [mainView]);
}

/**
 * The screen layout of docs/interface.md: top bar, left sidebar, map, inspector and timeline. In the sensors view (S16e-9 in
 * planning/sprint-16e.md) its picture and its panel take the places of the map and the inspector.
 * A closed side panel is not rendered, and its grid column shrinks to 0 so the map takes the space.
 * While the game menu is open, the shell is `inert` behind it (S10-5 in planning/archive/sprint-10.md).
 * The save toast sits beside both, and the 5-minute autosave runs while the shell is mounted
 * (S10-14). The side panels and the timeline count their React commits into the frame
 * statistics, and dev builds have the performance overlay (S10-18). The browser's context menu
 * is prevented everywhere in the document but text fields (S12-25), the game menu included.
 */
export function AppShell() {
  const leftPanelOpen = useView((s) => s.leftPanelOpen);
  const rightPanelOpen = useView((s) => s.rightPanelOpen);
  const menu = useView((s) => s.menu);
  const mainView = useView((s) => s.mainView);
  const sensors = mainView === 'sensors';
  useMapKeys();
  useFocusOnSwitch(mainView);
  useEffect(() => startAutosaveTimer(), []);
  useEffect(() => {
    document.addEventListener('contextmenu', suppressBrowserMenu);
    return () => document.removeEventListener('contextmenu', suppressBrowserMenu);
  }, []);

  return (
    <>
      <div
        className={styles['shell']}
        data-testid="app-root"
        inert={menu}
        data-view={mainView}
        data-left={leftPanelOpen ? 'open' : 'closed'}
        data-right={rightPanelOpen ? 'open' : 'closed'}
      >
        <TopBar />
        {leftPanelOpen && (
          <Profiler id="sidebar" onRender={countCommit}>
            <LeftSidebar />
          </Profiler>
        )}
        <MapView hidden={sensors} />
        {sensors && <SensorView />}
        {rightPanelOpen && (
          <Profiler id="inspector" onRender={countCommit}>
            {sensors ? <SensorPanel /> : <Inspector />}
          </Profiler>
        )}
        <Profiler id="timeline" onRender={countCommit}>
          <Timeline />
        </Profiler>
        <ContextMenu />
        <AlarmForm />
      </div>
      <GameMenu />
      <Toast />
      {import.meta.env.DEV && <PerfOverlay />}
    </>
  );
}
