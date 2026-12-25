import { UNIT_CHOICES, useSettings, type UnitPrefs } from '../../store/settings';
import styles from './GameMenu.module.css';

const ROWS: { key: keyof UnitPrefs; label: string; auto: string }[] = [
  { key: 'distance', label: 'Distance', auto: 'km below 10⁷ km, AU above' },
  { key: 'speed', label: 'Speed', auto: 'm/s below 1 km/s, km/s above; plan Δv in m/s' },
  { key: 'mass', label: 'Ship mass', auto: 'kg below 10 t, t above' },
];

/**
 * The game menu's Settings (S10-22 in planning/archive/sprint-10.md): the units as three segmented
 * controls, and the developer settings (S15-36 in planning/sprint-15.md). They are kept in
 * localStorage, not in saved games, and apply at once.
 */
export function SettingsPanel() {
  const units = useSettings((s) => s.units);
  const setUnit = useSettings((s) => s.setUnit);
  const developer = useSettings((s) => s.developer);
  return (
    <section aria-label="Settings">
      <h3 className={styles['subtitle']}>Units</h3>
      <div className={styles['settings']}>
        {ROWS.map((r) => (
          <div key={r.key} style={{ display: 'contents' }}>
            <span id={`units-${r.key}`}>{r.label}</span>
            <div role="group" aria-labelledby={`units-${r.key}`} className={styles['segmented']}>
              {UNIT_CHOICES[r.key].map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={units[r.key] === c}
                  title={c === 'auto' ? `Auto: ${r.auto}` : `Always ${c}`}
                  onClick={() => setUnit(r.key, c as never)}
                >
                  {c === 'auto' ? 'Auto' : c}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <p className={styles['hint']}>
        Close-range readouts below 1 km and 1 m/s stay in m and m/s. Body masses, times and angles
        don’t change. A number typed without a unit is read in the unit its field shows.
      </p>
      <h3 className={styles['subtitle']}>Developer</h3>
      <label className={styles['check']}>
        <input
          type="checkbox"
          checked={developer.generatorHistory}
          onChange={(e) =>
            useSettings.getState().setDeveloper('generatorHistory', e.target.checked)
          }
        />
        Show generator history
      </label>
      <p className={styles['hint']}>
        A generated body’s inspector lists what the generator did to it, from its forming to the
        present day. It gives away what the player isn’t meant to know yet.
      </p>
    </section>
  );
}
