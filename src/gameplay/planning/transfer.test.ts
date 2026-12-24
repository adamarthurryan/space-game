import { describe, expect, it } from 'vitest';
import { vec3 } from '../../foundation/math/vec3';
import { apoapsis, elementsFromState } from '../../foundation/orbital/elements';
import { bodyStateIn } from '../../model/system/body';
import { setTarget } from '../../model/sim/target';
import {
  MOON_A,
  MOON_RADIUS,
  MU_MOON,
  MU_OUTER,
  MU_PLANET,
  MU_STAR,
  OUTER_A,
  OUTER_RADIUS,
  PLANET_A,
  PLANET_RADIUS,
} from '../../model/system/testSystem';
import { afterBurnIndex, segmentStart, segmentStateAt } from '../../model/sim/trajectory';
import { phaseAngle } from '../../model/sim/target';
import { draftNodeId, encounterSegment, pathWith } from './context';
import { ejection, hohmann } from './hohmann';
import { hohmannToTarget, returnFromMoon } from './transfer';
import { applyResult, circular, dvOf, orbitAfter, planningWorld } from './testKit';

const R1 = PLANET_RADIUS + 300;

describe('Hohmann to target, same parent (S7-15)', () => {
  it('LEO → the moon: Hohmann Δv at the phase window, and the path enters the moon’s SOI', () => {
    const w = planningWorld([circular(300)], 2);
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    const r = hohmannToTarget(w, 'ship-1', { capture: true });
    if (!r.ok) throw new Error(r.error);
    const h = hohmann(MU_PLANET, R1, MOON_A);
    // Aimed for the arrival periapsis (S8-14), the burn differs from the ideal by a few m/s.
    expect(Math.abs(dvOf(r) - h.dv1)).toBeLessThan(0.01);
    // At departure, the moon is where the ship arrives half a transfer later.
    const dep = r.nodes[0]!;
    const s = pathWith(w, 'ship-1', [])[0]!;
    const ship = segmentStateAt(w.system, s, dep.t);
    const moon = bodyStateIn(w.system, 'moon', 'planet', dep.t + h.tof);
    const opposite = vec3(-ship.r.x, -ship.r.y, -ship.r.z);
    expect(Math.abs(phaseAngle(opposite, moon.r, vec3(0, 0, 1)))).toBeLessThan(1e-6);
    const path = pathWith(w, 'ship-1', [dep]);
    expect(path.some((x) => x.endEvent === 'soi-enter' && x.endTargetId === 'moon')).toBe(true);
    // Aimed for a 300 km periapsis (the default), prograde: the capture is added there.
    const inside = encounterSegment(path, 'moon')!;
    const el = elementsFromState(MU_MOON, segmentStart(inside));
    expect(Math.abs(el.p / (1 + el.e) - MOON_RADIUS - 300)).toBeLessThan(10);
    expect(el.i).toBeLessThan(Math.PI / 2);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Capture']);
    expect(r.info.warnings).toEqual([]);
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
    const i = afterBurnIndex(path, draftNodeId(0));
    const helio = path.slice(i).find((s) => s.parentId === 'star')!;
    const el = elementsFromState(MU_STAR, segmentStart(helio));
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

describe('Hohmann to target, arrival periapsis (S8-14)', () => {
  it('ejection to the outer planet: the encounter periapsis asked for, at the same departure', () => {
    const at = (periapsis: number) => {
      const w = planningWorld([circular(300)], 0, 1.2);
      setTarget(w, 'ship-1', { kind: 'body', id: 'outer' });
      const r = hohmannToTarget(w, 'ship-1', { capture: true, periapsis });
      if (!r.ok) throw new Error(r.error);
      const inside = encounterSegment(pathWith(w, 'ship-1', [r.nodes[0]!]), 'outer')!;
      const el = elementsFromState(MU_OUTER, segmentStart(inside));
      return { r, pe: el.p / (1 + el.e) - OUTER_RADIUS };
    };
    const a = at(300);
    const b = at(1000);
    expect(Math.abs(a.pe - 300)).toBeLessThan(10);
    expect(Math.abs(b.pe - 1000)).toBeLessThan(10);
    expect(b.r.nodes[0]!.t).toBe(a.r.nodes[0]!.t);
    expect(Math.abs(dvOf(a.r) - dvOf(b.r))).toBeLessThan(0.02);
    expect(a.r.nodes.map((n) => n.label)).toEqual(['Departure', 'Capture']);
  });
});

describe('Return from moon (S8-13)', () => {
  it('from low lunar orbit to a 300 km Earth periapsis, and the capture there', () => {
    const w = planningWorld([circular(100, 0, 'moon', MU_MOON, MOON_RADIUS)], 2);
    const r = returnFromMoon(w, 'ship-1', { periapsis: 300, capture: true });
    if (!r.ok) throw new Error(r.error);
    // The analytic ejection: v∞ = v_moon − v_apo of the 300 km × Moon transfer.
    const rT = PLANET_RADIUS + 300;
    const vApo = Math.sqrt(MU_PLANET * (2 / MOON_A - 2 / (MOON_A + rT)));
    const vInf = Math.sqrt(MU_PLANET / MOON_A) - vApo;
    const ej = ejection(MU_MOON, MOON_RADIUS + 100, vInf, w.system.bodies['moon']!.soiRadius!);
    expect(Math.abs(dvOf(r) - ej.dv)).toBeLessThan(0.03);
    const pe = r.info.readouts.find((x) => x.key === 'Periapsis reached')!.value;
    expect(Math.abs(pe - 300)).toBeLessThan(1);
    expect(r.nodes.map((n) => n.label)).toEqual(['Departure', 'Capture']);
    const segs = applyResult(w, 'ship-1', r);
    const end = orbitAfter(w, segs, 1);
    expect(end.parentId).toBe('planet');
    expect(end.e).toBeLessThan(1e-4);
    expect(end.p / rT).toBeCloseTo(1, 3);
  });

  it('refused around a planet, and off a near-circular orbit', () => {
    const w = planningWorld([circular(300)]);
    expect(returnFromMoon(w, 'ship-1', { periapsis: 300, capture: false })).toMatchObject({
      ok: false,
      error: 'Return from moon needs an orbit around a moon',
    });
    const ecc = planningWorld(
      [{ ...circular(100, 0, 'moon', MU_MOON, MOON_RADIUS), v: vec3(0, 1.9, 0) }],
      2,
    );
    expect(returnFromMoon(ecc, 'ship-1', { periapsis: 300, capture: false }).ok).toBe(false);
  });
});
