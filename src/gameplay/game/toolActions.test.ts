import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { vec3 } from '../../foundation/math/vec3';
import { NEEDS_TARGET, runTool, TOOL_IDS } from '../planning/tools';
import type { ToolParams } from '../planning/types';
import { getBody } from '../../model/system/body';
import { MAX_NODES } from '../../model/sim/maneuver';
import { addNode, applyTool, previewTool, setTarget, spawnShip } from './actions';

function leoWorld(alt = 300) {
  const w = createSandboxWorld();
  const earth = getBody(w.system, 'earth');
  const r = earth.radius + alt;
  const s = spawnShip(w, {
    designId: 'starship',
    orbit: {
      parentId: 'earth',
      t: w.clock.t,
      r: vec3(r, 0, 0),
      v: vec3(0, Math.sqrt(earth.mu / r), 0),
    },
  });
  if (!s.ok) throw new Error(s.error);
  return { w, id: s.value };
}

const PARAMS: Record<string, ToolParams> = {
  'change-pe': { tool: 'change-pe', altitude: 200, when: { after: 600 } },
  'change-ap': { tool: 'change-ap', altitude: 2000, when: { after: 600 } },
  circularise: { tool: 'circularise', when: { after: 600 } },
  'change-inclination': { tool: 'change-inclination', inclination: 0.2, when: 'soonest-node' },
  'change-lan': { tool: 'change-lan', lan: 1 },
  'match-planes': { tool: 'match-planes', at: 'soonest' },
  hohmann: { tool: 'hohmann', capture: false, periapsis: 300 },
  'bi-elliptic': {
    tool: 'bi-elliptic',
    altitude: 4500,
    apoapsis: 12_000,
    when: { after: 600 },
    circularise: true,
  },
  'return-from-moon': { tool: 'return-from-moon', periapsis: 300, capture: false },
  porkchop: {
    tool: 'porkchop',
    depFrom: 3600,
    depTo: 3600 + 30 * 86_400,
    tofMin: 86_400,
    tofMax: 6 * 86_400,
    capture: true,
    periapsis: 300,
    pick: { tDep: 7200, tArr: 7200 + 4 * 86_400 },
  },
  'match-velocity': { tool: 'match-velocity', approach: 'next', lead: 0 },
  'fine-tune': { tool: 'fine-tune', approach: 'next', distance: 0.2, when: { after: 600 } },
  'intercept-target': {
    tool: 'intercept-target',
    depWithin: 86_400,
    tofMin: 1000,
    tofMax: 8000,
    capture: true,
  },
  intercept: {
    tool: 'intercept',
    tDep: 7200,
    tArr: 7200 + 4 * 86_400,
    revs: 0,
    branch: 'left',
    capture: true,
    periapsis: 100,
  },
};

const RENDEZVOUS: string[] = ['match-velocity', 'fine-tune', 'intercept-target'];

describe('runTool (S7-11)', () => {
  it('dispatches every tool; tools are deterministic and never change the world', () => {
    const { w, id } = leoWorld();
    setTarget(w, id, { kind: 'body', id: 'moon' });
    const before = JSON.stringify(w);
    for (const tool of TOOL_IDS) {
      const a = runTool(w, id, PARAMS[tool]!);
      const b = runTool(w, id, PARAMS[tool]!);
      expect(a).toEqual(b);
      // The ecliptic LEO has a LAN against Earth's equator, so every tool works, except Return
      // from moon, which needs an orbit around a moon, and the rendezvous tools, which need a
      // ship or a minor body as the target (S9-16).
      expect([tool, a.ok ? 'ok' : a.error]).toEqual([
        tool,
        tool === 'return-from-moon'
          ? 'Return from moon needs an orbit around a moon'
          : RENDEZVOUS.includes(tool)
            ? 'Rendezvous tools need a ship or a minor body as the target'
            : 'ok',
      ]);
    }
    expect(JSON.stringify(w)).toBe(before);
    expect(TOOL_IDS.filter((t) => NEEDS_TARGET[t])).toEqual([
      'match-planes',
      'hohmann',
      'intercept',
      'porkchop',
      ...RENDEZVOUS,
    ]);
  });

  it('every tool refuses a destroyed ship', () => {
    const { w, id } = leoWorld();
    w.ships[id]!.status = 'destroyed';
    for (const tool of TOOL_IDS) expect(runTool(w, id, PARAMS[tool]!).ok).toBe(false);
  });
});

describe('previewTool and applyTool (S7-20)', () => {
  it('adds the tool’s nodes with fresh IDs, in time order', () => {
    const { w, id } = leoWorld();
    setTarget(w, id, { kind: 'body', id: 'mars' });
    const r = applyTool(w, id, { tool: 'hohmann', capture: true, periapsis: 300 });
    if (!r.ok) throw new Error(r.error);
    expect(r.value.length).toBeGreaterThanOrEqual(1);
    expect(w.ships[id]!.plan.map((n) => n.id)).toEqual(r.value);
    expect(r.value.every((x) => /^node-\d+$/.test(x))).toBe(true);
  });

  it('refuses past MAX_NODES without changing the plan', () => {
    const { w, id } = leoWorld();
    for (let i = 0; i < MAX_NODES; i++) addNode(w, id, { t: w.clock.t + 1e5 + i * 100 });
    const plan = JSON.stringify(w.ships[id]!.plan);
    const r = applyTool(w, id, { tool: 'circularise', when: { after: 600 } });
    expect(r).toEqual({ ok: false, error: `A plan may have at most ${MAX_NODES} nodes` });
    expect(JSON.stringify(w.ships[id]!.plan)).toBe(plan);
    expect(previewTool(w, id, { tool: 'circularise', when: { after: 600 } }).ok).toBe(false);
  });

  it('reruns the tool against the current world', () => {
    const { w, id } = leoWorld();
    setTarget(w, id, { kind: 'body', id: 'moon' });
    const p: ToolParams = { tool: 'hohmann', capture: false, periapsis: 300 };
    const first = previewTool(w, id, p);
    if (!first.ok) throw new Error(first.error);
    // Move the clock past the first window: the applied node is at a later one.
    w.clock.t = first.nodes[0]!.t + 10;
    const r = applyTool(w, id, p);
    if (!r.ok) throw new Error(r.error);
    expect(w.ships[id]!.plan[0]!.t).toBeGreaterThan(first.nodes[0]!.t);
  });
});
