import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { createMapFrame, syncFrameShips, type MapFrame } from './mapFrame';
import { pick, pickPath, pickShipsAt } from './picking';
import { appendPathPiece } from './pathScreen';

const { system } = createSandboxWorld();

/** A synthetic frame: every body off screen, except those placed. */
function frame(): MapFrame {
  const f = createMapFrame(system);
  f.screenX.fill(-1e4);
  f.screenY.fill(-1e4);
  f.depth.fill(Infinity);
  return f;
}

function place(
  f: MapFrame,
  id: string,
  x: number,
  y: number,
  opts: { depth?: number; disc?: number; marker?: boolean } = {},
) {
  const i = f.indexOf[id]!;
  f.screenX[i] = x;
  f.screenY[i] = y;
  f.depth[i] = opts.depth ?? 1e6;
  f.discPx[i] = opts.disc ?? 0;
  f.sphereShown[i] = (opts.disc ?? 0) >= 0.5 ? 1 : 0;
  f.markerShown[i] = opts.marker ? 1 : 0;
}

describe('pick', () => {
  it('picks the nearer of two discs under the cursor', () => {
    const f = frame();
    place(f, 'jupiter', 100, 100, { depth: 2e6, disc: 50 });
    place(f, 'io', 110, 100, { depth: 1e6, disc: 20 });
    expect(pick(f, 105, 100)).toEqual({ kind: 'body', id: 'io' });
    expect(pick(f, 140, 100)).toEqual({ kind: 'body', id: 'jupiter' });
  });

  it('picks a body by its label, far from its marker', () => {
    const f = frame();
    place(f, 'mars', 100, 100, { marker: true });
    f.labels = [{ ref: { kind: 'body', id: 'mars' }, rect: { x: 106, y: 94, w: 40, h: 12 } }];
    expect(pick(f, 140, 100)).toEqual({ kind: 'body', id: 'mars' });
  });

  it('picks a marker within 8 px, and nothing at 9 px', () => {
    const f = frame();
    place(f, 'mars', 100, 100, { marker: true });
    expect(pick(f, 107, 100)).toEqual({ kind: 'body', id: 'mars' });
    expect(pick(f, 109, 100)).toBeNull();
  });

  it('picks the nearest of two markers', () => {
    const f = frame();
    place(f, 'mars', 100, 100, { marker: true });
    place(f, 'venus', 106, 100, { marker: true });
    expect(pick(f, 104, 100)).toEqual({ kind: 'body', id: 'venus' });
  });

  it('never picks a body behind the camera', () => {
    const f = frame();
    place(f, 'saturn', 100, 100, { disc: 30, marker: true });
    f.depth[f.indexOf['saturn']!] = Infinity;
    f.markerShown[f.indexOf['saturn']!] = 0;
    expect(pick(f, 100, 100)).toBeNull();
  });

  /** One ship at (x, y) and `depth`, with its marker shown. */
  function withShip(f: MapFrame, x: number, y: number, depth: number) {
    const world = createSandboxWorld();
    for (const id of ['ship-2', 'ship-3']) world.ships[id]!.status = 'destroyed';
    syncFrameShips(f, world);
    f.ships.screenX[0] = x;
    f.ships.screenY[0] = y;
    f.ships.depth[0] = depth;
    f.ships.markerShown[0] = 1;
  }

  it("picks a ship in front of its parent's disc before the disc", () => {
    const f = frame();
    place(f, 'earth', 100, 100, { depth: 2e4, disc: 60 });
    withShip(f, 110, 100, 1.5e4);
    expect(pick(f, 112, 100)).toEqual({ kind: 'ship', id: 'ship-1' });
    expect(pick(f, 140, 100)).toEqual({ kind: 'body', id: 'earth' });
  });

  it('picks a ship dimmed behind a nearer disc over the body (S12-14)', () => {
    const f = frame();
    place(f, 'earth', 100, 100, { depth: 2e4, disc: 60 });
    withShip(f, 110, 100, 2.5e4);
    expect(pick(f, 114, 100)).toEqual({ kind: 'ship', id: 'ship-1' });
    expect(pick(f, 125, 100)).toEqual({ kind: 'body', id: 'earth' });
  });

  it("doesn't pick a ship merged into its parent: its label part does (S5b-16)", () => {
    const f = frame();
    place(f, 'earth', 100, 100, { marker: true });
    withShip(f, 102, 100, 1e6);
    f.ships.markerShown[0] = 0;
    f.ships.merged[0] = 1;
    expect(pick(f, 102, 100)).toEqual({ kind: 'body', id: 'earth' });
  });
});

describe('pick: nodes (S4-13)', () => {
  it('picks a node glyph before the ship marker beside it', () => {
    const f = frame();
    const w = createSandboxWorld();
    syncFrameShips(f, w);
    const k = f.ships.indexOf['ship-1']!;
    f.ships.screenX[k] = 200;
    f.ships.screenY[k] = 200;
    f.ships.depth[k] = 1e4;
    f.ships.markerShown[k] = 1;
    f.nodes = [{ shipId: 'ship-1', nodeId: 'node-1', x: 205, y: 200, occluded: false }];
    expect(pick(f, 203, 200)).toEqual({ kind: 'node', shipId: 'ship-1', id: 'node-1' });
    f.nodes = [];
    expect(pick(f, 203, 200)).toEqual({ kind: 'ship', id: 'ship-1' });
  });

  it('picks the nearest of two nodes, and none out of reach', () => {
    const f = frame();
    f.nodes = [
      { shipId: 'a', nodeId: 'n1', x: 100, y: 100, occluded: false },
      { shipId: 'a', nodeId: 'n2', x: 106, y: 100, occluded: false },
    ];
    expect(pick(f, 104, 100)).toEqual({ kind: 'node', shipId: 'a', id: 'n2' });
    expect(pick(f, 130, 100)).toBeNull();
  });
});

describe('pickShipsAt (S12-14)', () => {
  function threeShips(f: MapFrame) {
    syncFrameShips(f, createSandboxWorld());
    const fs = f.ships;
    [
      [100, 100],
      [104, 100],
      [300, 300],
    ].forEach(([x, y], k) => {
      fs.screenX[k] = x!;
      fs.screenY[k] = y!;
      fs.depth[k] = 1e4;
      fs.markerShown[k] = 1;
    });
    return fs.ids;
  }

  it('lists the drawn ships within reach, nearest first, dimmed ones too', () => {
    const f = frame();
    const ids = threeShips(f);
    place(f, 'earth', 100, 100, { depth: 5e3, disc: 40 });
    expect(pickShipsAt(f, 103, 100)).toEqual([ids[1], ids[0]]);
    expect(pickShipsAt(f, 300, 302)).toEqual([ids[2]]);
    expect(pickShipsAt(f, 200, 200)).toEqual([]);
  });

  it('lists every ship of a merged label on its "+N"', () => {
    const f = frame();
    const ids = threeShips(f);
    f.labels = [
      { ref: { kind: 'body', id: 'earth' }, rect: { x: 0, y: 0, w: 40, h: 12 } },
      { ref: { kind: 'body', id: 'earth' }, rect: { x: 50, y: 0, w: 20, h: 12 }, ships: [...ids] },
    ];
    expect(pickShipsAt(f, 60, 6)).toEqual(ids);
    expect(pick(f, 60, 6)).toEqual({ kind: 'body', id: 'earth' });
  });
});

describe('pickPath (S12-15)', () => {
  it("finds the nearest ship's segment, and none outside the radius", () => {
    const f = frame();
    const ps = f.pathScreen;
    appendPathPiece(ps, 'a', new Float32Array([0, 0, 100, 0]), 2);
    appendPathPiece(ps, 'b', new Float32Array([0, 10, 100, 10]), 2);
    expect(pickPath(f, 50, 3)).toBe('a');
    expect(pickPath(f, 50, 7)).toBe('b');
    expect(pickPath(f, 50, 19)).toBeNull();
    expect(pickPath(f, 50, 17)).toBe('b');
  });

  it("doesn't join two pieces of a ship, or cross a point behind the camera", () => {
    const f = frame();
    const ps = f.pathScreen;
    appendPathPiece(ps, 'a', new Float32Array([0, 0, 10, 0]), 2);
    appendPathPiece(ps, 'a', new Float32Array([90, 0, 100, 0]), 2);
    appendPathPiece(ps, 'c', new Float32Array([0, 50, NaN, NaN, 100, 50]), 3);
    expect(pickPath(f, 50, 0)).toBeNull();
    expect(pickPath(f, 95, 2)).toBe('a');
    expect(pickPath(f, 50, 50)).toBeNull();
  });
});
