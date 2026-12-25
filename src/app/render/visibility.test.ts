/**
 * The Filters panel on the map (S6-26 to S6-28 in planning/archive/sprint-6.md): hidden bodies and
 * ships aren't drawn or picked, and SOI rings follow their toggle and size.
 */
import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { vec3 } from '../../foundation/math/vec3';
import { createMapFrame, frameWorldInto, syncFrameShips } from './mapFrame';
import { pick } from './picking';
import { projectFrame, setFrameCamera } from './projection';
import { soiRings, SOI_MIN_PX } from './soiRings';
import { bodiesStage, shipsStage } from './stages';

/** The sandbox at t = 0, looking down on Earth from `height` km. */
function view(height: number) {
  const world = createSandboxWorld();
  const f = createMapFrame(world.system);
  bodiesStage(f, world, 0);
  shipsStage(f, world);
  frameWorldInto(f, f.indexOf['earth']!, f.origin);
  setFrameCamera(
    f,
    { offset: vec3(0, 0, height), forward: vec3(0, 0, -1), up: vec3(0, 1, 0) },
    (50 * Math.PI) / 180,
    800,
    600,
  );
  return { world, f };
}

describe('hidden bodies and ships (S6-28)', () => {
  it('a hidden body has no sphere, marker or disc, and is not picked', () => {
    const { world, f } = view(2e6);
    projectFrame(f, world.system);
    const m = f.indexOf['moon']!;
    expect(f.markerShown[m]).toBe(1);
    const x = f.screenX[m]!;
    const y = f.screenY[m]!;
    expect(pick(f, x, y)).toEqual({ kind: 'body', id: 'moon' });
    f.bodyHidden[m] = 1;
    projectFrame(f, world.system);
    expect([f.markerShown[m], f.sphereShown[m], f.discPx[m]]).toEqual([0, 0, 0]);
    expect(pick(f, x, y)).not.toEqual({ kind: 'body', id: 'moon' });
  });

  it('a hidden ship leaves the drawn set', () => {
    const { world, f } = view(2e6);
    expect(f.ships.ids).toContain('ship-2');
    f.shipHidden = new Set(['ship-2']);
    expect(syncFrameShips(f, world)).toBe(true);
    expect(f.ships.ids).not.toContain('ship-2');
  });
});

describe('SOI rings (S6-27)', () => {
  it("rings Earth's and the Moon's SOI near Earth, not hidden bodies", () => {
    const { world, f } = view(3e6);
    const near = soiRings(f, world.system).map((r) => f.order[r.index]);
    expect(near).toEqual(expect.arrayContaining(['earth', 'moon']));
    expect(near).not.toContain('sun');
    f.bodyHidden[f.indexOf['moon']!] = 1;
    expect(soiRings(f, world.system).map((r) => f.order[r.index])).not.toContain('moon');
  });

  it(`hides rings under ${SOI_MIN_PX} px across`, () => {
    const { world, f } = view(1e11);
    expect(soiRings(f, world.system).map((r) => f.order[r.index])).not.toContain('moon');
  });
});
