/**
 * The performance budgets (S10-19 in planning/archive/sprint-10.md, test 15): `npm run perf`, not part of
 * `npm test`. The stress scene (S10-17) runs headless at ×10⁷ for 2 sim years in 1/60 s frames,
 * going back to ×10⁷ after every drop to ×1, and must meet:
 *
 * - `advanceWorld`: median ≤ 4 ms, p95 ≤ 12 ms, max ≤ 50 ms per frame;
 * - `rebuildDerived` (a load): ≤ 1.5 s;
 * - one active-ship node edit (its trajectory and the pair with its target, as a gizmo drag):
 *   median ≤ 4 ms;
 * - a planning tool's preview with its finite-burn correction (sprint 11, S11-20): Hohmann to the
 *   Moon with capture, from a Starship and from a Heavy Tanker: median ≤ 50 ms.
 *
 * It prints the time per sim area (each event type's handlers, and the one-off rebuilds) and the
 * per-frame counters. Wall-clock timing is the point here, so the determinism rule is lifted.
 *
 * In `game/` rather than `sim/`, as the plan has it, because it builds the scene from `scenarios/`.
 */

/* eslint-disable no-restricted-properties */

import { describe, expect, it } from 'vitest';
import { presetOrbit } from '../../generation/scenarios/sandboxShips';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { createStressWorld } from '../../generation/scenarios/stressScenario';
import { scheduleAllAlarms } from '../../model/sim/alarms';
import { emptyDerived, refreshShipDerived, type EventHandler } from '../../model/sim/events';
import { rebuildProximity } from '../../model/sim/proximity';
import { upcomingEvents } from '../../model/sim/upcoming';
import { advanceWorld, rebuildDerived, type World } from '../../model/sim/world';
import {
  addNode,
  editNode,
  endNodeDrag,
  previewTool,
  setTarget,
  setWarpIndex,
  spawnShip,
} from './actions';
import { simRegistry } from './saveKit';

const YEAR = 365.25 * 86_400;
const FRAME = 1 / 60;
const MAX_WARP = 7;

const BUDGET = {
  frame: { median: 4, p95: 12, max: 50 },
  rebuild: 1500,
  edit: 4,
  toolPreview: 50,
};

interface PerfSummary {
  median: number;
  p95: number;
  max: number;
}

/** Median, p95 (nearest rank) and max, as render/perfStats.ts's `summarise` (game can't import it). */
function summarise(values: readonly number[]): PerfSummary {
  if (values.length === 0) return { median: 0, p95: 0, max: 0 };
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  const median = s.length % 2 === 1 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
  const p95 = s[Math.min(s.length - 1, Math.max(0, Math.ceil(0.95 * s.length) - 1))]!;
  return { median, p95, max: s[s.length - 1]! };
}

const fmt = (x: number) => x.toFixed(2).padStart(9);
const row = (name: string, s: PerfSummary, extra = '') =>
  `${name.padEnd(28)}${fmt(s.median)}${fmt(s.p95)}${fmt(s.max)}${extra}`;
const header = `${''.padEnd(28)}${'median'.padStart(9)}${'p95'.padStart(9)}${'max'.padStart(9)}`;

function time(f: () => void): number {
  const t0 = performance.now();
  f();
  return performance.now() - t0;
}

/** The sim's registry with each handler timed into `areas` by event type. */
function timedRegistry(areas: Map<string, number[]>) {
  const reg = simRegistry();
  for (const [type, list] of Object.entries(reg.handlers)) {
    reg.handlers[type as keyof typeof reg.handlers] = list.map((h): EventHandler => {
      return (world, e) => {
        const t0 = performance.now();
        const out = h(world, e);
        const ms = performance.now() - t0;
        const a = areas.get(type) ?? [];
        a.push(ms);
        areas.set(type, a);
        return out;
      };
    });
  }
  return reg;
}

describe('the stress scene meets the sim budgets (S10-19)', () => {
  const report: string[] = [];
  let built: World;

  it('loads: rebuildDerived ≤ 1.5 s', () => {
    const t0 = performance.now();
    built = createStressWorld();
    report.push(`createStressWorld: ${(performance.now() - t0).toFixed(0)} ms`);
    // A load, as fromSave does it, three times; and its parts.
    const loads = [0, 1, 2].map(() => time(() => rebuildDerived(built)));
    const w = built;
    const traj = time(() => {
      w.derived = emptyDerived();
      for (const id of Object.keys(w.ships)) refreshShipDerived(w, id, { proximity: 'none' });
    });
    const prox = time(() => rebuildProximity(w));
    const alarms = time(() => scheduleAllAlarms(w));
    const upcoming = time(() => {
      for (const id of Object.keys(w.ships)) upcomingEvents(w, id);
    });
    const p = w.derived.proximity;
    report.push(
      '',
      `rebuildDerived (load), ms: ${loads.map((x) => x.toFixed(0)).join(', ')}`,
      `  trajectories ${traj.toFixed(0)}, proximity ${prox.toFixed(0)} (${Object.keys(p.pairs).length} pairs kept, ` +
        `${p.stats.pairSearches} searched, ${p.stats.searched} windows sieved), ` +
        `alarms ${alarms.toFixed(0)}, upcomingEvents (all ships) ${upcoming.toFixed(0)}`,
    );
    expect(Math.min(...loads)).toBeLessThanOrEqual(BUDGET.rebuild);
  });

  it('a node edit on the active ship (a gizmo drag): median ≤ 4 ms', () => {
    const w = createStressWorld();
    // A pair follower: it targets its leader, so the drag searches that pair.
    const ship = Object.values(w.ships).find(
      (s) => s.target?.kind === 'ship' && s.plan.length === 0,
    )!;
    const node = addNode(w, ship.id, {
      t: w.clock.t + 3600,
      dv: { prograde: 0.001, normal: 0, radial: 0 },
    });
    if (!node.ok) throw new Error(node.error);
    const edits: number[] = [];
    for (let k = 0; k < 60; k++) {
      const dv = { prograde: 0.001 + k * 1e-4, normal: (k % 7) * 1e-5, radial: 0 };
      edits.push(time(() => editNode(w, ship.id, node.value, { dv }, { drag: true })));
    }
    const end = time(() => endNodeDrag(w, ship.id));
    const s = summarise(edits);
    report.push(
      '',
      header,
      row('node edit (drag), ms', s),
      `node drag end (all of the ship's pairs): ${end.toFixed(1)} ms`,
    );
    expect(s.median).toBeLessThanOrEqual(BUDGET.edit);
  });

  it('a Hohmann to the Moon with capture, previewed and corrected: median ≤ 50 ms', () => {
    const cases = [
      ['Starship', 'starship', 'leo-lunar-plane'],
      ['Heavy Tanker', 'heavy-tanker', 'heavy-tanker'],
    ] as const;
    const params = { tool: 'hohmann', capture: true, periapsis: 300 } as const;
    report.push('', header);
    for (const [name, designId, preset] of cases) {
      const w = createSandboxWorld();
      const r = spawnShip(w, { designId, orbit: presetOrbit(w.system, preset, w.clock.t) });
      if (!r.ok) throw new Error(r.error);
      setTarget(w, r.value, { kind: 'body', id: 'moon' });
      const first = previewTool(w, r.value, params);
      if (!first.ok) throw new Error(first.error);
      const runs = Array.from({ length: 20 }, () => time(() => previewTool(w, r.value, params)));
      const s = summarise(runs);
      report.push(row(`Hohmann, ${name}, ms`, s));
      expect(s.median).toBeLessThanOrEqual(BUDGET.toolPreview);
    }
  });

  it('2 sim years at ×10⁷: advanceWorld median ≤ 4 ms, p95 ≤ 12 ms, max ≤ 50 ms', () => {
    const w = createStressWorld();
    const areas = new Map<string, number[]>();
    const reg = timedRegistry(areas);
    const frames: number[] = [];
    const counters: Record<string, number[]> = {
      events: [],
      'trajectory recomputes': [],
      'trajectory cache hits': [],
      'pair searches': [],
      'alarm schedules': [],
    };
    const d = () => w.derived;
    setWarpIndex(w, MAX_WARP);
    let drops = 0;
    while (w.clock.t < 2 * YEAR) {
      const before = {
        misses: d().cacheStats.misses,
        hits: d().cacheStats.hits,
        pairs: d().proximity.stats.pairSearches,
        alarms: d().alarmStats.schedules,
      };
      const t0 = performance.now();
      const r = advanceWorld(w, FRAME, reg);
      frames.push(performance.now() - t0);
      counters['events']!.push(r.events);
      counters['trajectory recomputes']!.push(d().cacheStats.misses - before.misses);
      counters['trajectory cache hits']!.push(d().cacheStats.hits - before.hits);
      counters['pair searches']!.push(d().proximity.stats.pairSearches - before.pairs);
      counters['alarm schedules']!.push(d().alarmStats.schedules - before.alarms);
      if (r.dropped) {
        drops++;
        setWarpIndex(w, MAX_WARP);
      }
    }
    const s = summarise(frames);
    const total = frames.reduce((a, b) => a + b, 0);
    report.push(
      '',
      `${frames.length} frames (${drops} drops to ×1), ${(total / 1000).toFixed(2)} s of sim work`,
      header,
      row('advanceWorld, ms', s),
      '',
      'time per sim area (handlers by event type), ms:',
      `${''.padEnd(28)}${'count'.padStart(9)}${'total'.padStart(9)}${'median'.padStart(9)}${'max'.padStart(9)}`,
    );
    for (const [type, list] of [...areas].sort()) {
      const sum = list.reduce((a, b) => a + b, 0);
      const a = summarise(list);
      report.push(
        `${type.padEnd(28)}${String(list.length).padStart(9)}${fmt(sum)}${fmt(a.median)}${fmt(a.max)}`,
      );
    }
    report.push('', 'per-frame counters:', header);
    for (const [name, list] of Object.entries(counters)) {
      const sum = list.reduce((a, b) => a + b, 0);
      report.push(row(name, summarise(list), `   total ${sum}`));
    }
    console.log(['', 'Stress scene (S10-19)', ...report].join('\n'));
    expect(s.median).toBeLessThanOrEqual(BUDGET.frame.median);
    expect(s.p95).toBeLessThanOrEqual(BUDGET.frame.p95);
    expect(s.max).toBeLessThanOrEqual(BUDGET.frame.max);
  });
});
