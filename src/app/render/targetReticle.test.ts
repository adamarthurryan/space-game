import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../generation/scenarios/scenario';
import { setTarget } from '../../gameplay/game/actions';
import { createMapFrame, syncFrameShips } from './mapFrame';
import { RETICLE_PX, reticlePlacement } from './targetReticle';

function setup() {
  const w = createSandboxWorld();
  const f = createMapFrame(w.system);
  syncFrameShips(f, w);
  f.camera.width = 800;
  f.camera.height = 600;
  const moon = f.indexOf['moon']!;
  f.screenX[moon] = 100;
  f.screenY[moon] = 200;
  f.depth[moon] = 1e5;
  f.discPx[moon] = 30;
  return { w, f, moon };
}

describe('reticlePlacement (S7-7)', () => {
  it('encloses the target’s disc, at least RETICLE_PX across', () => {
    const { w, f, moon } = setup();
    expect(reticlePlacement(f, w, 'ship-1')).toBeNull();
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    expect(reticlePlacement(f, w, null)).toBeNull();
    expect(reticlePlacement(f, w, 'ship-1')).toEqual({ x: 100, y: 200, size: 66 });
    f.discPx[moon] = 1;
    expect(reticlePlacement(f, w, 'ship-1')!.size).toBe(RETICLE_PX);
  });

  it('hides behind the camera, off screen, or when the body is hidden', () => {
    const { w, f, moon } = setup();
    setTarget(w, 'ship-1', { kind: 'body', id: 'moon' });
    f.depth[moon] = Infinity;
    expect(reticlePlacement(f, w, 'ship-1')).toBeNull();
    f.depth[moon] = 1e5;
    f.screenX[moon] = -500;
    expect(reticlePlacement(f, w, 'ship-1')).toBeNull();
    f.screenX[moon] = 100;
    f.bodyHidden[moon] = 1;
    expect(reticlePlacement(f, w, 'ship-1')).toBeNull();
  });

  it('marks a ship target', () => {
    const { w, f } = setup();
    setTarget(w, 'ship-1', { kind: 'ship', id: 'ship-2' });
    const k = f.ships.indexOf['ship-2']!;
    f.ships.screenX[k] = 50;
    f.ships.screenY[k] = 60;
    f.ships.depth[k] = 10;
    expect(reticlePlacement(f, w, 'ship-1')).toEqual({ x: 50, y: 60, size: RETICLE_PX });
  });
});
