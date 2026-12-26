// @vitest-environment jsdom
import { Scene, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { vec3 } from '../../../foundation/math/vec3';
import { AU_KM } from '../../../foundation/math/units';
import { generateRealSystem } from '../../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../../generation/scenarios/scenario';
import { DEFAULT_LAYERS } from '../../store/mapFilters';
import { createMapFrame, updateFrameBodies } from '../mapFrame';
import { updateBeltCandidates } from '../overlays/beltLabels';
import { createLabelRegistry } from '../overlays/labelLayout';
import { setFrameCamera } from '../projection';
import type { ViewSnapshot } from '../stages';
import { BeltLayer } from './BeltLayer';

const system = generateRealSystem(SANDBOX_EPOCH_JD);
const view = (belts: boolean) => ({ layers: { ...DEFAULT_LAYERS, belts } }) as ViewSnapshot;

function setUp(au: number) {
  const frame = createMapFrame(system);
  updateFrameBodies(frame, system, 0, 0);
  setFrameCamera(
    frame,
    { offset: vec3(0, 0, au * AU_KM), forward: vec3(0, 0, -1), up: vec3(0, 1, 0) },
    (50 * Math.PI) / 180,
    1000,
    800,
  );
  const scene = new Scene();
  const layer = new BeltLayer(scene, system);
  const mesh = (id: string) => scene.getObjectByName(`belt:${id}`) as Mesh;
  return { frame, scene, layer, mesh };
}

describe('BeltLayer (S16b-26)', () => {
  it('draws the real belts at their size, first and with no depth test', () => {
    const { frame, layer, mesh } = setUp(12);
    layer.update(frame, view(true));
    const main = mesh('main-belt');
    expect(main.visible).toBe(true);
    expect(main.scale.x / AU_KM).toBeCloseTo(3.3);
    expect(main.renderOrder).toBeLessThan(0);
    expect(main.material).toMatchObject({ transparent: false, depthTest: false });
  });

  it('draws nothing with the layer off, or close to a planet', () => {
    const { frame, layer, mesh } = setUp(12);
    layer.update(frame, view(false));
    expect(mesh('main-belt').visible).toBe(false);
    expect([...frame.beltShown]).toEqual([0, 0]);
    const near = setUp(0.02);
    near.layer.update(near.frame, view(true));
    expect(near.mesh('main-belt').visible).toBe(false);
  });

  it('names a belt while its band shows, unless labels are off', () => {
    const { frame, layer } = setUp(12);
    layer.update(frame, view(true));
    const reg = createLabelRegistry(frame);
    reg.beltSpans = system.belts!.map(() => document.createElement('span'));
    updateBeltCandidates(reg, frame, system, true);
    expect(reg.beltCandidates.map((c) => c.hidden)).toEqual([false, true]);
    updateBeltCandidates(reg, frame, system, false);
    expect(reg.beltCandidates.every((c) => c.hidden)).toBe(true);
  });

  it('removes its meshes', () => {
    const { layer, scene } = setUp(12);
    layer.dispose();
    expect(scene.children).toHaveLength(0);
  });
});
