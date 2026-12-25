import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  ancestors,
  getBody,
  type BodyClass,
  type BodyId,
  type BodySystem,
} from '../../../model/system/body';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { useVisible } from '../filters/useVisible';
import styles from './SystemTree.module.css';
import { openContextMenuAt } from '../layout/contextItems';

/** The row grouping the Sun's asteroids (S8-22); keyed in `expanded` like a body. */
export const ASTEROID_GROUP = '@asteroids';

const isGroupedAsteroid = (sys: BodySystem, id: BodyId) => {
  const b = sys.bodies[id];
  return !!b && b.class === 'asteroid' && b.parentId === sys.rootId;
};

/**
 * A row's children that the Filters panel leaves visible. The root's asteroids sit under the
 * Asteroids group row, sorted by semi-major axis (the order of childIds), after its other
 * children.
 */
function shownChildren(sys: BodySystem, id: BodyId, visible: ReadonlySet<BodyId> | null): BodyId[] {
  const shown = (c: BodyId) => !visible || visible.has(c);
  if (id === ASTEROID_GROUP) {
    return getBody(sys, sys.rootId).childIds.filter((c) => isGroupedAsteroid(sys, c) && shown(c));
  }
  const kids = getBody(sys, id).childIds.filter((c) => shown(c));
  if (id !== sys.rootId) return kids;
  const rest = kids.filter((c) => !isGroupedAsteroid(sys, c));
  return rest.length < kids.length ? [...rest, ASTEROID_GROUP] : rest;
}

/** The row above a row in the tree. */
const parentRow = (sys: BodySystem, id: BodyId): BodyId | null =>
  id === ASTEROID_GROUP
    ? sys.rootId
    : isGroupedAsteroid(sys, id)
      ? ASTEROID_GROUP
      : getBody(sys, id).parentId;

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
 */
export function SystemTree() {
  const system = useWorld((s) => s.world.system);
  const expanded = useView((s) => s.expanded);
  const selected = useView((s) => s.selected);
  const { select, focusOn, setExpanded, toggleExpanded, expand } = useView.getState();
  const visible = useVisible()?.bodies ?? null;
  const searching = useView((s) => s.filters.search.trim() !== '');
  const rows = useMemo(
    () => visibleRows(system, expanded, visible, searching),
    [system, expanded, visible, searching],
  );
  const [active, setActive] = useState<BodyId>(system.rootId);
  const items = useRef(new Map<BodyId, HTMLLIElement>());
  const selectedId = selected?.kind === 'body' ? selected.id : null;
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
      if (isGroupedAsteroid(system, selectedId)) expand([ASTEROID_GROUP]);
    }
  }, [selectedId, system, expand]);
  useEffect(() => {
    if (selectedId) items.current.get(selectedId)?.scrollIntoView?.({ block: 'nearest' });
  }, [selectedId, rows]);

  const moveTo = (id: BodyId) => {
    setActive(id);
    if (id !== ASTEROID_GROUP) select({ kind: 'body', id });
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
      case 'Enter':
        if (current === ASTEROID_GROUP) toggleExpanded(current);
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
    if (id === ASTEROID_GROUP) {
      return (
        <li
          key={id}
          ref={ref}
          role="treeitem"
          aria-label={`Asteroids (${children.length})`}
          aria-level={level}
          aria-expanded={isExpanded}
          tabIndex={id === current ? 0 : -1}
          className={styles['item']}
          data-group="asteroids"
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
              {GLYPH.asteroid}
            </span>
            <span className={styles['name']}>Asteroids</span>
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
            select({ kind: 'body', id });
          }}
          onDoubleClick={() => {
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
