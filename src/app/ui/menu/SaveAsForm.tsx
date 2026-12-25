import { useState, type FormEvent } from 'react';
import { useSaves } from '../../store/saves';
import { useWorld } from '../../store/useWorld';
import styles from './GameMenu.module.css';
import { defaultSaveName } from './saveText';

/**
 * Save as… (S10-15 in planning/archive/sprint-10.md): a name, by default the scenario and the sim date
 * ("Sandbox 2030-03-14"), then a new save that becomes the current slot.
 */
export function SaveAsForm() {
  const setNaming = useSaves((s) => s.setNaming);
  const [name, setName] = useState(() => {
    const { world, scenario } = useWorld.getState();
    const { system } = world;
    const star = system.bodies[system.rootId]?.name;
    return defaultSaveName(scenario.params.kind, system.epochJd, world.clock.t, star);
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const r = await useSaves.getState().saveAs(name);
    setBusy(false);
    if (!r.ok) setError(r.error);
  };

  return (
    <form className={styles['saveAs']} aria-label="Save as" onSubmit={(e) => void submit(e)}>
      <label className={styles['field']}>
        <span>Name</span>
        <input
          type="text"
          value={name}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
        />
      </label>
      {error && (
        <p className={styles['error']} role="alert">
          {error}
        </p>
      )}
      <div className={styles['row']}>
        <button
          type="submit"
          className={styles['item']}
          disabled={busy || !name.trim()}
          title={busy ? 'Saving…' : !name.trim() ? 'Type a name for the save' : undefined}
        >
          Save
        </button>
        <button type="button" className={styles['item']} onClick={() => setNaming(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}
