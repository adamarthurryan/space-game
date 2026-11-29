import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { calendarFromJd, jdFromSimTime } from '../../math/time';
import {
  ALARM_EVENT_TYPES,
  BODY_EVENT_TYPES,
  type AlarmAction,
  type AlarmEventType,
  type AlarmTrigger,
} from '../../sim/alarms';
import { bodyOrder } from '../../sim/body';
import { useView, type AlarmFormState } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { formatDate } from '../format';
import { parseDate, parseDuration } from '../parse';
import styles from './AlarmForm.module.css';
import { EVENT_TYPE_NAMES, formatLead, scopeText } from './alarmText';

/** The When choices: an event type, this node (a plan item), or a time (global only). */
type When = AlarmEventType | 'plan-item' | 'time';

interface Fields {
  when: When;
  targetId: string;
  once: boolean;
  lead: string;
  at: string;
  action: AlarmAction;
}

function initialFields(f: AlarmFormState, epochJd: number, now: number): Fields {
  const t = f.trigger;
  const date = (s: number) => formatDate(calendarFromJd(jdFromSimTime(epochJd, s)));
  return {
    when:
      t?.kind === 'event-type'
        ? t.type
        : t?.kind === 'plan-item'
          ? 'plan-item'
          : t
            ? 'time'
            : 'node',
    targetId: t?.kind === 'event-type' ? (t.targetId ?? '') : '',
    once: t?.kind === 'event-type' ? !!t.once : false,
    lead: formatLead(f.leadTime ?? 600),
    at: date(t?.kind === 'time' ? t.t : now + 86_400),
    action: 'pause',
  };
}

/**
 * The alarm form (S6-21 in planning/sprint-6.md), from `useView.alarmForm`: When, Body, Only the
 * next one, Lead time and Then, for a scope fixed by where it was opened; or an existing alarm,
 * to edit. Errors from the action are shown inline.
 */
export function AlarmForm() {
  const form = useView((s) => s.alarmForm);
  if (!form) return null;
  return <AlarmFormPanel key={JSON.stringify(form)} form={form} />;
}

function AlarmFormPanel({ form }: { form: AlarmFormState }) {
  const world = useWorld((s) => s.world);
  const { closeAlarmForm } = useView.getState();
  const editing = form.editId ? world.alarms[form.editId] : undefined;
  const [fields, setFields] = useState<Fields>(() => {
    const f = initialFields(
      editing ? { ...form, trigger: editing.trigger, leadTime: editing.leadTime } : form,
      world.system.epochJd,
      world.clock.t,
    );
    if (editing) f.action = editing.action;
    return f;
  });
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLFormElement>(null);
  const [pos, setPos] = useState({ x: form.x, y: form.y });
  const set = (p: Partial<Fields>) => {
    setFields((f) => ({ ...f, ...p }));
    setError(null);
  };

  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (!r) return;
    setPos({
      x: Math.max(0, Math.min(form.x, window.innerWidth - r.width - 4)),
      y: Math.max(0, Math.min(form.y, window.innerHeight - r.height - 4)),
    });
  }, [form.x, form.y]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      closeAlarmForm();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [closeAlarmForm]);

  const scope = editing?.scope ?? form.scope;
  const nodeId =
    (editing?.trigger.kind === 'plan-item' && editing.trigger.itemId) ||
    (form.trigger?.kind === 'plan-item' && form.trigger.itemId) ||
    null;
  const isEvent = fields.when !== 'plan-item' && fields.when !== 'time';
  const hasBody = isEvent && BODY_EVENT_TYPES.has(fields.when as AlarmEventType);
  // A rendezvous alarm opened on one rendezvous keeps its object (S9-8).
  const initial = editing?.trigger ?? form.trigger;
  const withRef = initial?.kind === 'event-type' ? initial.withRef : undefined;
  const bodies = bodyOrder(world.system).filter((id) => world.system.bodies[id]!.major);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const leadTime = parseDuration(fields.lead);
    if (leadTime === null) return setError(`Can't read “${fields.lead}”`);
    let trigger: AlarmTrigger;
    if (fields.when === 'plan-item') {
      trigger = { kind: 'plan-item', itemId: nodeId ?? '' };
    } else if (fields.when === 'time') {
      const t = parseDate(fields.at, world.system.epochJd);
      if (t === null) return setError(`Can't read the date “${fields.at}”`);
      trigger = { kind: 'time', t };
    } else {
      trigger = { kind: 'event-type', type: fields.when };
      if (hasBody && fields.targetId) trigger.targetId = fields.targetId;
      if (fields.when === 'rendezvous' && withRef) trigger.withRef = { ...withRef };
      if (fields.once) trigger.once = true;
    }
    const acts = useWorld.getState();
    const r = editing
      ? acts.editAlarm(editing.id, { trigger, leadTime, action: fields.action })
      : acts.addAlarm({ scope, trigger, leadTime, action: fields.action });
    if (!r.ok) return setError(r.error);
    closeAlarmForm();
  }

  const scopeName = scopeText(world, {
    id: '',
    seq: 0,
    scope,
    trigger: { kind: 'time', t: 0 },
    leadTime: 0,
    action: 'pause',
    enabled: true,
    fired: {},
  });
  return (
    <form
      ref={ref}
      role="dialog"
      aria-label={editing ? 'Edit alarm' : 'Add alarm'}
      className={styles['form']}
      style={{ left: pos.x, top: pos.y }}
      onSubmit={onSubmit}
    >
      <h3 className={styles['title']}>
        {editing ? 'Edit alarm' : 'Add alarm'} · {scopeName}
      </h3>
      <label htmlFor="alarm-when">When</label>
      <select
        id="alarm-when"
        value={fields.when}
        onChange={(e) => set({ when: e.target.value as When })}
      >
        {nodeId && <option value="plan-item">This node</option>}
        {ALARM_EVENT_TYPES.map((t) => (
          <option key={t} value={t}>
            {EVENT_TYPE_NAMES[t]}
          </option>
        ))}
        {scope.kind === 'global' && <option value="time">At time</option>}
      </select>
      {hasBody && (
        <>
          <label htmlFor="alarm-body">Body</label>
          <select
            id="alarm-body"
            value={fields.targetId}
            onChange={(e) => set({ targetId: e.target.value })}
          >
            <option value="">Any</option>
            {bodies.map((id) => (
              <option key={id} value={id}>
                {world.system.bodies[id]!.name}
              </option>
            ))}
          </select>
        </>
      )}
      {isEvent && (
        <label className={styles['full']}>
          <input
            type="checkbox"
            checked={fields.once}
            onChange={(e) => set({ once: e.target.checked })}
          />{' '}
          Only the next one
        </label>
      )}
      {fields.when === 'time' && (
        <>
          <label htmlFor="alarm-at">At</label>
          <input id="alarm-at" value={fields.at} onChange={(e) => set({ at: e.target.value })} />
        </>
      )}
      <label htmlFor="alarm-lead">Lead time</label>
      <input id="alarm-lead" value={fields.lead} onChange={(e) => set({ lead: e.target.value })} />
      <span>Then</span>
      <span className={styles['radios']} role="radiogroup" aria-label="Then">
        <label>
          <input
            type="radio"
            name="alarm-action"
            checked={fields.action === 'pause'}
            onChange={() => set({ action: 'pause' })}
          />{' '}
          Pause
        </label>
        <label>
          <input
            type="radio"
            name="alarm-action"
            checked={fields.action === 'drop-warp'}
            onChange={() => set({ action: 'drop-warp' })}
          />{' '}
          Drop to ×1
        </label>
      </span>
      {error && (
        <p role="alert" className={styles['error']}>
          {error}
        </p>
      )}
      <div className={styles['buttons']}>
        <button type="button" onClick={closeAlarmForm}>
          Cancel
        </button>
        <button type="submit">{editing ? 'Save' : 'Add'}</button>
      </div>
    </form>
  );
}
