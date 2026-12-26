import { PointLight, Scene, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { generateRealSystem } from '../../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../../generation/scenarios/scenario';
import type { BodySystem } from '../../../model/system/body';
import { binarySystem, ringedSystem } from '../../../model/system/testSystem';
import { BodyTextures, type LoadTexture } from '../bodyTextures';
import { createMapFrame, updateFrameBodies } from '../mapFrame';
import { BodyLayer, COMPANION_FILL, companionIntensity } from './BodyLayer';

/** The real system with Deimos renamed, so it has no map of its own (a fictional body). */
function systemWithFictionalMoon(): BodySystem {
  const json = JSON.stringify(generateRealSystem(SANDBOX_EPOCH_JD));
  return JSON.parse(json.replaceAll('"deimos"', '"kerbal"')) as BodySystem;
}

function setUp() {
  const system = systemWithFictionalMoon();
  const frame = createMapFrame(system);
  updateFrameBodies(frame, system, 0, 0);
  const urls: string[] = [];
  const load: LoadTexture = (url, onLoad) => {
    urls.push(url);
    onLoad(new Texture());
  };
  const layer = new BodyLayer(new Scene(), frame, system, new BodyTextures(load, 1));
  /** Shows every sphere, at `px` disc radius. */
  const show = (px: number) => {
    frame.sphereShown.fill(1);
    frame.discPx.fill(px);
    layer.update(frame);
  };
  return { layer, urls, show };
}

describe('BodyLayer textures (S8b-3, S8b-8)', () => {
  it("asks for the Sun's map at once, and others only when big enough", () => {
    const { urls, show } = setUp();
    expect(urls).toEqual(['textures/bodies/sun.webp']);
    show(2);
    expect(urls).toHaveLength(1);
    show(3);
    expect(urls).toContain('textures/bodies/earth.webp');
    expect(urls).toContain('textures/bodies/saturn-rings.png');
    expect(urls).toContain('textures/bodies/earth-clouds.webp');
    // Each URL once, even when asked again.
    show(10);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it('gives a body without a map its generic look, tinted (S8b-8)', () => {
    const { layer, urls, show } = setUp();
    show(10);
    // Deimos's density (~1 440 kg/m³) is below ICY_DENSITY.
    expect(urls).toContain('textures/generic/icy.webp');
    const kerbal = layer.debug('kerbal')!;
    expect(kerbal.textured).toBe(true);
    expect(layer.debug('earth')!.atmosphere).toBe(true);
    expect(layer.debug('moon')!.atmosphere).toBeNull();
    expect(layer.debug('saturn')!.rings).toBe(true);
  });
});

describe('BodyLayer: companions and rings (S16b-4, S16b-27)', () => {
  const layerOf = (system: BodySystem) => {
    const frame = createMapFrame(system);
    updateFrameBodies(frame, system, 0, 0);
    const scene = new Scene();
    const load: LoadTexture = (_url, onLoad) => onLoad(new Texture());
    const layer = new BodyLayer(scene, frame, system, new BodyTextures(load, 1));
    frame.sphereShown.fill(1);
    frame.discPx.fill(50);
    layer.update(frame);
    const lights: PointLight[] = [];
    scene.traverse((o) => o instanceof PointLight && lights.push(o));
    return { frame, layer, lights };
  };

  it('adds one dim light per companion star, moving with it', () => {
    expect(layerOf(systemWithFictionalMoon()).lights).toHaveLength(1);
    const { frame, layer, lights } = layerOf(binarySystem());
    expect(lights).toHaveLength(2);
    const [main, fill] = lights as [PointLight, PointLight];
    expect(fill.intensity).toBeCloseTo(main.intensity * COMPANION_FILL * 0.03 ** 0.25);
    const at = () => fill.position.toArray();
    const before = at();
    expect(before[0]).toBeCloseTo(frame.world[3 * frame.indexOf['companion']!]!, -2);
    updateFrameBodies(frame, binarySystem(), 1e9, 1e9);
    layer.update(frame);
    expect(at()).not.toEqual(before);
  });

  it('never lets a companion outshine its share', () => {
    expect(companionIntensity(5, 1)).toBe(companionIntensity(1, 1));
  });

  it("draws rings from the model, and Saturn's on its own map", () => {
    const real = layerOf(systemWithFictionalMoon()).layer;
    for (const id of ['jupiter', 'saturn', 'uranus', 'neptune'])
      expect(real.debug(id)!.rings).toBe(true);
    expect(real.debug('earth')!.rings).toBeNull();
    expect(layerOf(ringedSystem()).layer.debug('giant')!.rings).toBe(true);
  });
});
