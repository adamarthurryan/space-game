import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { Popover } from '../layout/Popover';
import styles from '../panels/Plan.module.css';
import {
  defaultParams,
  menuRefusal,
  NEEDS_TARGET_TEXT,
  TOOL_GROUPS,
  TOOL_NAMES,
} from './toolFields';

/**
 * Plan ▾ (S7-21 in planning/archive/sprint-7.md), in the active ship's Plan section: the planning tools,
 * grouped. Tools that need a target are disabled without one, and Return from moon away from a
 * moon. Choosing a tool opens its panel
 * (S7-22); nothing else in the game opens or suggests one.
 */
export function PlanMenu({ shipId }: { shipId: string }) {
  const world = useWorld((s) => s.world);
  useWorld((s) => s.version);
  return (
    <Popover
      label="Plan ▾"
      ariaLabel="Plan ▾"
      title="Planning tools"
      className={styles['menu']}
      buttonClassName={styles['action']}
      panelClassName={styles['popover']}
    >
      {(close) => (
        <div role="menu" aria-label="Planning tools" className={styles['menuItems']}>
          {TOOL_GROUPS.map((g) => (
            <div key={g.name} role="group" aria-label={g.name} className={styles['menuItems']}>
              <span className={styles['groupName']}>{g.name}</span>
              {g.tools.map((tool) => {
                const reason = menuRefusal(world, shipId, tool);
                return (
                  <button
                    key={tool}
                    type="button"
                    role="menuitem"
                    aria-label={TOOL_NAMES[tool]}
                    disabled={reason !== null}
                    title={reason ?? undefined}
                    onClick={() => {
                      close();
                      const w = useWorld.getState().world;
                      useView.getState().openTool(shipId, defaultParams(w, shipId, tool));
                    }}
                  >
                    {TOOL_NAMES[tool]}
                    {reason && (
                      <span className={styles['reason']}>
                        {reason === NEEDS_TARGET_TEXT ? 'Needs a target' : reason}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </Popover>
  );
}
