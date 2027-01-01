import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  ancestors,
  getBody,
  type BodyClass,
  type BodyId,
  type BodySystem,
} from '../../../model/system/body';
import { targetOf, useSensors } from '../../store/useSensors';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { useVisible } from '../filters/useVisible';
import styles from './SystemTree.module.css';
import { openContextMenuAt } from '../layout/contextItems';

/**
 * The rows grouping the star's asteroids (S8-22) and comets (S14-25 in planning/sprint-14.md), in
 * display order. Their IDs are keyed in `expanded` like a body's.
 */
interface TreeGroup {
  id: string;
  class: BodyClass;
  label: string;
}
const GROUPS: readonly TreeGroup[] = [
  { id: '@asteroids', class: 'asteroid', label: 'Asteroids' },
  { id: '@comets', class: 'comet', label: 'Comets' },
];

/** The group a row is, if it is one. */
const groupById = (id: string) => GROUPS.find((g) => g.id === id);

/** The group a body's row is in: only bodies orbiting the root are grouped. */
const groupOf = (sys: BodySystem, id: BodyId) => {
  const b = sys.bodies[id];
  return b && b.parentId === sys.rootId ? GROUPS.find((g) => g.class === b.class) : undefined;
};

/**
 * A row's children that the Filters panel leaves visible. The root's asteroids and comets sit
 * under their group rows, sorted by semi-major axis (the order of childIds), after its other
 * children; a group with no body to show has no row.
 */
function shownChildren(sys: BodySystem, id: BodyId, visible: ReadonlySet<BodyId> | null): BodyId[] {
  const shown = (c: BodyId) => !visible || visible.has(c);
  const group = groupById(id);
  if (group) {
    return getBody(sys, sys.rootId).childIds.filter((c) => groupOf(sys, c) === group && shown(c));
  }
  const kids = getBody(sys, id).childIds.filter((c) => shown(c));
  if (id !== sys.rootId) return kids;
  const used = new Set(kids.map((c) => groupOf(sys, c)));
  return [
    ...kids.filter((c) => !groupOf(sys, c)),
    ...GROUPS.filter((g) => used.has(g)).map((g) => g.id),
  ];
}

/** The row above a row in the tree. */
const parentRow = (sys: BodySystem, id: BodyId): BodyId | null =>
  groupById(id) ? sys.rootId : (groupOf(sys, id)?.id ?? getBody(sys, id).parentId);

const GLYPH: Record<BodyClass, string> = {
  star: '☉',
  planet: '●',
  'dwarf-planet': '◐',
  moon: '○',
  asteroid: '·',
  comet: '☄',
};

/**
 * The bodies whose rows are visible, in display order: expanded ones' children, only those the
 * Filters panel leaves visible (S6-28); while searching, every visible body is expanded.
 */
function visibleRows(
  sys: BodySystem,
  expanded: Record<BodyId, boolean>,
  visible: ReadonlySet<BodyId> | null,
  searching: boolean,
): BodyId[] {
  const out: BodyId[] = [];
  const visit = (id: BodyId) => {
    out.push(id);
    if (expanded[id] || searching) for (const c of shownChildren(sys, id, visible)) visit(c);
  };
  visit(sys.rootId);
  return out;
}

/**
 * The System tab (S2-13): an ARIA tree of the bodies, nested by parent. Click selects,
 * double-click or Enter focuses; Up/Down move (and select), Right/Left expand and collapse or
 * move to the child or parent.
 *
 * In the sensors view (S16e-11 in planning/sprint-16e.md) a click, Enter or Space makes a body the target of that view's ship, whose row is
 * the one marked, and the map's selection and focus stay as they are. Up/Down only move there, as each new target starts its zoom again.
 */
export function SystemTree() {
  const system = useWorld((s) => s.world.system);
  const expanded = useView((s) => s.expanded);
  const mapSelected = useView((s) => s.selected);
  const sensors = useView((s) => s.mainView === 'sensors');
  const sensorTarget = useSensors(targetOf);
  const { select, focusOn, setExpanded, toggleExpanded, expand } = useView.getState();
  const visible = useVisible()?.bodies ?? null;
  const searching = useView((s) => s.filters.search.trim() !== '');
  const rows = useMemo(
    () => visibleRows(system, expanded, visible, searching),
    [system, expanded, visible, searching],
  );
  const [active, setActive] = useState<BodyId>(system.rootId);
  const items = useRef(new Map<BodyId, HTMLLIElement>());
  const selectedId = sensors ? sensorTarget : mapSelected?.kind === 'body' ? mapSelected.id : null;
  /** Selects a body, in the view shown. */
  const choose = (id: BodyId) =>
    sensors ? useSensors.getState().setTarget(id) : select({ kind: 'body', id });
  const current = rows.includes(active) ? active : (selectedId ?? system.rootId);

  // A new selection (from the map or the tree) becomes the tree's active row.
  const [lastSelected, setLastSelected] = useState(selectedId);
  if (selectedId !== lastSelected) {
    setLastSelected(selectedId);
    if (selectedId) setActive(selectedId);
  }
  // …and is revealed: its ancestors expand, and its row scrolls into view.
  useEffect(() => {
    if (selectedId && system.bodies[selectedId]) {
      expand(ancestors(system, selectedId));
      const group = groupOf(system, selectedId);
      if (group) expand([group.id]);
    }
  }, [selectedId, system, expand]);
  useEffect(() => {
    if (selectedId) items.current.get(selectedId)?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedId, rows]);

  const moveTo = (id: BodyId) => {
    setActive(id);
    if (!groupById(id) && !sensors) choose(id);
    items.current.get(id)?.focus();
  };

  function onKeyDown(e: KeyboardEvent) {
    const i = rows.indexOf(current);
    const parent = parentRow(system, current);
    const children = shownChildren(system, current, visible);
    const hasChildren = children.length > 0;
    switch (e.key) {
      case 'ArrowDown':
        if (i < rows.length - 1) moveTo(rows[i + 1]!);
        break;
      case 'ArrowUp':
        if (i > 0) moveTo(rows[i - 1]!);
        break;
      case 'ArrowRight':
        if (hasChildren && !expanded[current]) setExpanded(current, true);
        else if (hasChildren) moveTo(children[0]!);
        break;
      case 'ArrowLeft':
        if (hasChildren && expanded[current]) setExpanded(current, false);
        else if (parent !== null) moveTo(parent);
        break;
      case ' ':
      case 'Enter':
        if (e.key === ' ' && !sensors) return;
        if (groupById(current)) toggleExpanded(current);
        else if (sensors) choose(current);
        else focusOn({ kind: 'body', id: current });
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
  }

  const renderItem = (id: BodyId, level: number) => {
    const children = shownChildren(system, id, visible);
    const hasChildren = children.length > 0;
    const isExpanded = hasChildren && (!!expanded[id] || searching);
    const ref = (el: HTMLLIElement | null) => {
      if (el) items.current.set(id, el);
      else items.current.delete(id);
    };
    const group = groupById(id);
    if (group) {
      return (
        <li
          key={id}
          ref={ref}
          role="treeitem"
          aria-label={`${group.label} (${children.length})`}
          aria-level={level}
          aria-expanded={isExpanded}
          tabIndex={id === current ? 0 : -1}
          className={styles['item']}
          data-group={group.label.toLowerCase()}
        >
          <div
            className={styles['row']}
            onClick={() => {
              setActive(id);
              toggleExpanded(id);
            }}
          >
            <span className={styles['twisty']} aria-hidden="true">
              {isExpanded ? '▾' : '▸'}
            </span>
            <span className={styles['glyph']} aria-hidden="true">
              {GLYPH[group.class]}
            </span>
            <span className={styles['name']}>{group.label}</span>
            <span className={styles['minor']}>{children.length}</span>
          </div>
          {isExpanded && (
            <ul role="group" className={styles['group']}>
              {children.map((c) => renderItem(c, level + 1))}
            </ul>
          )}
        </li>
      );
    }
    const body = getBody(system, id);
    return (
      <li
        key={id}
        ref={ref}
        role="treeitem"
        aria-label={body.name}
        aria-level={level}
        aria-selected={id === selectedId}
        aria-expanded={hasChildren ? isExpanded : undefined}
        tabIndex={id === current ? 0 : -1}
        className={styles['item']}
        data-body={id}
      >
        <div
          className={styles['row']}
          onClick={() => {
            setActive(id);
            choose(id);
          }}
          onDoubleClick={() => {
            if (sensors) return;
            focusOn({ kind: 'body', id });
            // A double-click shows the Selection tab (S12-4).
            useView.getState().setInspectorTab('selection');
          }}
          onContextMenu={(e) => openContextMenuAt(e, { kind: 'body', id })}
        >
          <span
            className={styles['twisty']}
            aria-hidden="true"
            onClick={(e) => {
              if (!hasChildren) return;
              e.stopPropagation();
              toggleExpanded(id);
            }}
          >
            {hasChildren ? (isExpanded ? '▾' : '▸') : ''}
          </span>
          <span className={styles['glyph']} aria-hidden="true" title={body.class}>
            {GLYPH[body.class]}
          </span>
          <span className={styles['name']}>{body.name}</span>
          {sensors && id === selectedId && (
            <span className={styles['target']} aria-hidden="true" title="The telescope's target">
              ◎
            </span>
          )}
          {!body.major && <span className={styles['minor']}>minor</span>}
        </div>
        {isExpanded && (
          <ul role="group" className={styles['group']}>
            {children.map((c) => renderItem(c, level + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <ul role="tree" aria-label="System" className={styles['tree']} onKeyDown={onKeyDown}>
      {renderItem(system.rootId, 1)}
    </ul>
  );
}
