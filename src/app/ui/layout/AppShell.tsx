import { Profiler, useEffect } from 'react';
import { startAutosaveTimer } from '../../store/saves';
import { useView } from '../../store/useView';
import { AlarmForm } from '../alarms/AlarmForm';
import { PerfOverlay } from '../dev/PerfOverlay';
import { countCommit } from '../dev/profile';
import { GameMenu } from '../menu/GameMenu';
import { Toast } from '../menu/Toast';
import styles from './AppShell.module.css';
import { suppressBrowserMenu } from './browserMenu';
import { ContextMenu } from './ContextMenu';
import { Inspector } from './Inspector';
import { LeftSidebar } from './LeftSidebar';
import { MapView } from './MapView';
import { Timeline } from './Timeline';
import { TopBar } from './TopBar';

/**
 * The screen layout of docs/interface.md: top bar, left sidebar, map, inspector and timeline.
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
        data-left={leftPanelOpen ? 'open' : 'closed'}
        data-right={rightPanelOpen ? 'open' : 'closed'}
      >
        <TopBar />
        {leftPanelOpen && (
          <Profiler id="sidebar" onRender={countCommit}>
            <LeftSidebar />
          </Profiler>
        )}
        <MapView />
        {rightPanelOpen && (
          <Profiler id="inspector" onRender={countCommit}>
            <Inspector />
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
