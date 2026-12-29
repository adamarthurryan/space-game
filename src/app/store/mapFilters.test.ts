import { describe, expect, it } from 'vitest';
import { assignShip, createFleet, setTarget } from '../../gameplay/game/actions';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import {
  DEFAULT_FILTERS,
  filtersActive,
  matchesSearch,
  visibleSet,
  type Keep,
  type MapFilters,
} from './mapFilters';

const w = createSandboxWorld();
const keep: Keep = { focus: { kind: 'body', id: 'sun' }, selected: null, activeShipId: null, t: 0 };
const f = (over: Partial<MapFilters>): MapFilters => ({ ...DEFAULT_FILTERS, ...over });
const all = Object.keys(w.system.bodies);

describe('map filters (S6-26, S6-28)', () => {
  it('matches names ignoring case', () => {
    expect(matchesSearch('Ganymede', 'GANY')).toBe(true);
    expect(matchesSearch('Mars', ' ')).toBe(true);
    expect(matchesSearch('Mars', 'io')).toBe(false);
  });

  it('shows everything by default', () => {
    const v = visibleSet(w, DEFAULT_FILTERS, keep);
    expect(v.bodies.size).toBe(all.length);
    expect([...v.ships]).toEqual(['ship-1', 'ship-2', 'ship-3']);
    expect(filtersActive(DEFAULT_FILTERS)).toBe(false);
    expect(filtersActive(f({ search: 'x' }))).toBe(true);
  });

  it('shows clouds unless they are turned off (S16d-3)', () => {
    expect(DEFAULT_FILTERS.layers.clouds).toBe(true);
    expect(filtersActive(f({ layers: { ...DEFAULT_FILTERS.layers, clouds: false } }))).toBe(true);
  });

  it('hides a body class, but keeps the focus and its ancestors', () => {
    const v = visibleSet(w, f({ hidden: { moon: true } }), keep);
    expect(v.bodies.has('moon')).toBe(false);
    expect(v.bodies.has('earth')).toBe(true);
    const kept = visibleSet(w, f({ hidden: { moon: true, planet: true } }), {
      ...keep,
      focus: { kind: 'body', id: 'moon' },
    });
    expect(kept.bodies.has('moon') && kept.bodies.has('earth') && kept.bodies.has('sun')).toBe(
      true,
    );
    expect(kept.bodies.has('mars')).toBe(false);
  });

  it('hides ships, or one fleet, but keeps the active and selected ships', () => {
    const w2 = createSandboxWorld();
    createFleet(w2, 'A');
    assignShip(w2, 'ship-2', 'fleet-1');
    expect([...visibleSet(w2, f({ hidden: { 'fleet-1': true } }), keep).ships]).toEqual([
      'ship-1',
      'ship-3',
    ]);
    expect([...visibleSet(w2, f({ hidden: { unassigned: true } }), keep).ships]).toEqual([
      'ship-2',
    ]);
    const v = visibleSet(w2, f({ hidden: { ships: true } }), {
      ...keep,
      activeShipId: 'ship-1',
      selected: { kind: 'node', shipId: 'ship-3', id: 'n' },
    });
    expect([...v.ships].sort()).toEqual(['ship-1', 'ship-3']);
  });

  it('keeps the active ship’s target (S7-7)', () => {
    const w2 = createSandboxWorld();
    setTarget(w2, 'ship-1', { kind: 'body', id: 'mars' });
    const v = visibleSet(w2, f({ search: 'kestrel' }), { ...keep, activeShipId: 'ship-1' });
    expect(v.bodies.has('mars')).toBe(true);
    setTarget(w2, 'ship-1', { kind: 'ship', id: 'ship-3' });
    const v2 = visibleSet(w2, f({ hidden: { ships: true } }), { ...keep, activeShipId: 'ship-1' });
    expect(v2.ships.has('ship-3')).toBe(true);
  });

  it('a search keeps matches, their ancestors and the bodies matched ships orbit', () => {
    const v = visibleSet(w, f({ search: 'io' }), keep);
    expect(v.bodies.has('io') && v.bodies.has('jupiter') && v.bodies.has('sun')).toBe(true);
    expect(v.bodies.has('mars')).toBe(false);
    expect(v.ships.size).toBe(0);
    const s = visibleSet(w, f({ search: 'heron' }), keep);
    expect([...s.ships]).toEqual(['ship-3']);
    expect(s.bodies.has('moon') && s.bodies.has('earth')).toBe(true);
    expect(s.bodies.has('mars')).toBe(false);
  });
});
