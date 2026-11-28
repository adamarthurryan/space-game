import { describe, expect, it } from 'vitest';
import { vec3 } from '../math/vec3';
import { apoapsis, elementsFromState } from '../orbital/elements';
import { bodyStateIn } from '../sim/body';
import { setTarget } from '../sim/target';
import { MOON_A, MU_PLANET, MU_STAR, OUTER_A, PLANET_A, PLANET_RADIUS } from '../sim/testSystem';
import { segmentStateAt } from '../sim/trajectory';
import { phaseAngle } from '../sim/target';
import { draftNodeId, pathWith } from './context';
import { ejection, hohmann } from './hohmann';
import { hohmannToTarget } from './transfer';
import { applyResult, circular, dvOf, orbitAfter, planningWorld } from './testKit';

const R1 = PLANET_RADIUS + 300;

describe('Hohmann to target, same parent (S7-15)', () => {
  it('LEO → the moon: Hohmann Δv at the phase window, and the path enters the moon’s SOI', () => {
    const w = planningWorld([circular(300)], 2);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    const r = hohmannToTarget(w, 'ship-1', { capture: true });
    if (!r.ok) throw new Error(r.error);
    const h = hohmann(MU_PLANET, R1, MOON_A);
    expect(Math.abs(dvOf(r) - h.dv1)).toBeLessThan(1e-6);
    // At departure, the moon is where the ship arrives half a transfer later.
    const dep = r.nodes[0]!;
    const s = pathWith(w, 'ship-1', [])[0]!;
    const ship = segmentStateAt(w.system, s, dep.t);
    const moon = bodyStateIn(w.system, 'moon', 'planet', dep.t + h.tof);
    const opposite = vec3(-ship.r.x, -ship.r.y, -ship.r.z);
    expect(Math.abs(phaseAngle(opposite, moon.r, vec3(0, 0, 1)))).toBeLessThan(1e-6);
    const path = pathWith(w, 'ship-1', [dep]);
    expect(path.some((x) => x.endEvent === 'soi-enter' && x.endTargetId === 'moon')).toBe(true);
    // Aimed at the moon's centre, the path hits it: no capture, and the readout says so.
    expect(r.nodes).toHaveLength(1);
    expect(r.info.warnings.join(' ')).toMatch(/hits Moon/);
  });

  it('a ship target in a higher circular orbit: both burns match the Hohmann Δvs', () => {
    const w = planningWorld([
      circular(300),
      {
        ...circular(35_786),
        r: vec3(0, PLANET_RADIUS + 35_786, 0),
        v: vec3(-Math.sqrt(MU_PLANET / (PLANET_RADIUS + 35_786)), 0, 0),
      },
    ]);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    const r = hohmannToTarget(w, 'ship-1', { capture: true });
    if (!r.ok) throw new Error(r.error);
    const h = hohmann(MU_PLANET, R1, PLANET_RADIUS + 35_786);
    expect(r.nodes).toHaveLength(2);
    expect(Math.abs(dvOf(r, 0) - h.dv1)).toBeLessThan(1e-6);
    expect(Math.abs(dvOf(r, 1) - h.dv2)).toBeLessThan(1e-4);
    expect(Math.abs(r.nodes[1]!.t - r.nodes[0]!.t - h.tof)).toBeLessThan(1);
    const segs = applyResult(w, 'ship-1', r);
    expect(orbitAfter(w, segs, 1).e).toBeLessThan(1e-4);
    const off = hohmannToTarget(planningWorldWithTarget(), 'ship-1', { capture: false });
    expect(off.ok && off.nodes.length).toBe(1);
  });
});

function planningWorldWithTarget() {
  const w = planningWorld([circular(300), circular(5000)]);
  setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
  return w;
}

describe('Hohmann to target, ejection (S7-15)', () => {
  it('LEO → the outer planet: heliocentric Hohmann, the ejection Δv, and the apoapsis reached', () => {
    const w = planningWorld([circular(300)], 0, 1.2);
    setTarget(w, 'ship-1', { kind: 'body', id: 'outer' });
    const r = hohmannToTarget(w, 'ship-1', { capture: true });
    if (!r.ok) throw new Error(r.error);
    const h = hohmann(MU_STAR, PLANET_A, OUTER_A);
    const ej = ejection(MU_PLANET, R1, h.dv1, w.system.bodies['planet']!.soiRadius!);
    const vInf = r.info.readouts.find((x) => x.key === 'v∞')!.value;
    expect(Math.abs(vInf - h.dv1)).toBeLessThan(1e-6);
    expect(Math.abs(dvOf(r) - ej.dv)).toBeLessThan(0.05);
    const path = pathWith(w, 'ship-1', [r.nodes[0]!]);
    const i = path.findIndex((s) => s.endEvent === 'maneuver' && s.endNodeId === draftNodeId(0));
    const helio = path.slice(i + 1).find((s) => s.parentId === 'star')!;
    const el = elementsFromState(MU_STAR, { r: helio.r0, v: helio.v0 });
    expect(Math.abs(apoapsis(el) / OUTER_A - 1)).toBeLessThan(1e-3);
    // Coplanar and circular, the transfer meets the outer planet, and the capture is planned.
    expect(path.some((x) => x.endEvent === 'soi-enter' && x.endTargetId === 'outer')).toBe(true);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Capture']);
    const segs = applyResult(w, 'ship-1', r);
    const captured = orbitAfter(w, segs, 1);
    expect(captured.parentId).toBe('outer');
    expect(captured.e).toBeLessThan(1e-6);
  });

  it('refuses the parent, a target two levels away, an eccentric parking orbit', () => {
    const w = planningWorld([circular(300), { ...circular(300), v: vec3(0, 9, 0) }]);
    setTarget(w, 'ship-1', { kind: 'body', id: 'planet' });
    expect(hohmannToTarget(w, 'ship-1', { capture: true })).toEqual({
      ok: false,
      error: 'Planet is the body you orbit',
    });
    setTarget(w, 'ship-2', { kind: 'body', id: 'moon' });
    expect(hohmannToTarget(w, 'ship-2', { capture: true })).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^Circularise first/),
    });
    const w2 = planningWorld([
      { parentId: 'moon', t: 0, r: vec3(2000, 0, 0), v: vec3(0, Math.sqrt(4902.8 / 2000), 0) },
    ]);
    setTarget(w2, 'ship-1', { kind: 'body', id: 'outer' });
    expect(hohmannToTarget(w2, 'ship-1', { capture: true })).toMatchObject({
      ok: false,
      error: 'Target a body orbiting Moon, or orbiting Planet alongside Moon',
    });
  });

  it('warns when the planes differ', () => {
    const w = planningWorld([circular(300, 0.1), circular(5000)]);
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    const r = hohmannToTarget(w, 'ship-1', { capture: false });
    expect(r.ok && r.info.warnings.join(' ')).toMatch(/Planes differ by 5\.73°/);
  });
});
