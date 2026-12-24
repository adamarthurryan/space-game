import { Scene, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { generateRealSystem } from '../../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../../generation/scenarios/scenario';
import type { BodySystem } from '../../../model/system/body';
import { BodyTextures, type LoadTexture } from '../bodyTextures';
import { createMapFrame, updateFrameBodies } from '../mapFrame';
import { BodyLayer } from './BodyLayer';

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
