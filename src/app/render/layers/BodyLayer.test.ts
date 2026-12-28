import { Mesh, PointLight, Scene, Texture, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { generateRealSystem } from '../../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../../generation/scenarios/scenario';
import type { BodySystem } from '../../../model/system/body';
import {
  binarySystem,
  circularSystem,
  ringedSystem,
  testWorlds,
} from '../../../model/system/testSystem';
import { BodyTextures, type LoadTexture } from '../bodyTextures';
import type { SurfaceDetail } from '../../store/settings';
import { surfaceSpec } from '../../store/surfaceJob';
import type { RequestSurface } from '../../store/surfaces';
import { levelFor, MOST_LARGEST, SurfaceTextures } from '../surfaceTextures';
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
  const layer = new BodyLayer(
    new Scene(),
    frame,
    system,
    new BodyTextures(load, 1),
    new SurfaceTextures(1),
  );
  /** Shows every sphere, at `px` disc radius. */
  const show = (px: number) => {
    frame.sphereShown.fill(1);
    frame.discPx.fill(px);
    layer.update(frame, { surfaceDetail: 'standard' });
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
    const layer = new BodyLayer(
      scene,
      frame,
      system,
      new BodyTextures(load, 1),
      new SurfaceTextures(1),
    );
    frame.sphereShown.fill(1);
    frame.discPx.fill(50);
    layer.update(frame, { surfaceDetail: 'standard' });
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
    layer.update(frame, { surfaceDetail: 'standard' });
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

describe("BodyLayer: generated worlds' own maps (S16d-24)", () => {
  /** A system whose planet, moon and outer planet are generated worlds of these kinds. */
  function systemOf(worlds: Record<string, keyof ReturnType<typeof testWorlds>>): BodySystem {
    // Not `moon`, which is the real one's ID and has a map of its own.
    const json = JSON.stringify(circularSystem());
    const system = JSON.parse(json.replaceAll('"moon"', `"${ICE}"`)) as BodySystem;
    const bodies = { ...system.bodies };
    for (const [id, name] of Object.entries(worlds)) {
      bodies[id] = { ...bodies[id]!, world: testWorlds()[name] };
    }
    return { ...system, bodies };
  }
  const ROCK = 'planet';
  const ICE = 'gen-moon';
  const OTHER = 'outer';

  /** `answer` false: requests wait, in `asked`. */
  function setUpWorlds(answer = true) {
    const base = systemOf({ [ROCK]: 'callisto', [ICE]: 'callisto', [OTHER]: 'callisto' });
    const { vaporising } = testWorlds();
    const system: BodySystem = {
      ...base,
      bodies: {
        ...base.bodies,
        [ROCK]: { ...base.bodies[ROCK]!, world: { ...vaporising, surface: 'cratered' } },
      },
    };
    const frame = createMapFrame(system);
    updateFrameBodies(frame, system, 0, 0);
    frame.camera.width = 800;
    frame.camera.height = 600;
    frame.screenX.fill(400);
    frame.screenY.fill(300);
    frame.depth.fill(1);
    const urls: string[] = [];
    const load: LoadTexture = (url, onLoad) => {
      urls.push(url);
      onLoad(new Texture());
    };
    const asked: { name: string; size: () => number; ready: () => void; drop: () => void }[] = [];
    let cancelled = 0;
    const request: RequestSurface = (input, level, r) => {
      const spec = surfaceSpec(level);
      const ready = () =>
        r.onReady({ key: input.id, level, ...spec, color: new Uint8ClampedArray(4) });
      asked.push({
        name: `${input.id}:${level}`,
        size: () => r.size(),
        ready,
        drop: () => r.onDropped?.(),
      });
      if (answer) ready();
      return () => void cancelled++;
    };
    const surfaces = new SurfaceTextures(1, request);
    const scene = new Scene();
    const layer = new BodyLayer(scene, frame, system, new BodyTextures(load, 1), surfaces);
    /** One frame with these bodies' discs, px in radius; the others too small to see. */
    const show = (px: Record<string, number>, surfaceDetail: SurfaceDetail = 'standard') => {
      frame.sphereShown.fill(0);
      frame.discPx.fill(0);
      for (const [id, r] of Object.entries(px)) {
        frame.sphereShown[frame.indexOf[id]!] = 1;
        frame.discPx[frame.indexOf[id]!] = r;
      }
      layer.update(frame, { surfaceDetail });
    };
    const material = (id: string) => {
      const mesh = scene.getObjectByName(id) as Mesh<never, MeshLambertMaterial>;
      return mesh.material;
    };
    /** Texture sizes freed so far. */
    const freed: number[] = [];
    const watch = (id: string) => {
      const map = material(id).map!;
      const { width } = map.image as { width: number };
      map.addEventListener('dispose', () => freed.push(width));
    };
    const names = () => asked.map((a) => a.name);
    const count = () => cancelled;
    return { frame, layer, surfaces, urls, asked, names, show, material, freed, watch, count };
  }

  it('each level is for a size of disc, and High for the last', () => {
    expect([5, 6, 47, 48, 499, 500].map((px) => levelFor(px, 'high'))).toEqual([
      null,
      0,
      0,
      1,
      1,
      2,
    ]);
    expect(levelFor(2000, 'standard')).toBe(1);
    expect(levelFor(2000, 'generic')).toBeNull();
  });

  it('asks for a level at a time as the disc grows, and frees the texture each replaces', () => {
    const { names, show, material, freed, watch, layer } = setUpWorlds();
    show({ [ROCK]: 2 });
    expect(names()).toEqual([]);
    show({ [ROCK]: 3 });
    expect(names()).toEqual([`${ROCK}:0`]);
    expect(material(ROCK).map!.image).toMatchObject({ width: 128 });
    expect(layer.debug(ROCK)).toMatchObject({ textured: true, generic: null, color: '#ffffff' });
    watch(ROCK);
    show({ [ROCK]: 24 });
    expect(names()).toEqual([`${ROCK}:0`, `${ROCK}:1`]);
    expect(material(ROCK).map!.image).toMatchObject({ width: 1024 });
    expect(freed).toEqual([128]);
    watch(ROCK);
    show({ [ROCK]: 400 });
    expect(names()).toHaveLength(2);
    show({ [ROCK]: 250 }, 'high');
    expect(names().at(-1)).toBe(`${ROCK}:2`);
    expect(freed).toEqual([128, 1024]);
    // It keeps what it has as it shrinks, but not past the setting.
    show({ [ROCK]: 10 }, 'high');
    expect(names()).toHaveLength(3);
    watch(ROCK);
    show({ [ROCK]: 250 });
    expect(material(ROCK).map!.image).toMatchObject({ width: 1024 });
    expect(freed).toEqual([128, 1024, 2048]);
    layer.dispose();
  });

  it('frees every map with the renderer', () => {
    const { show, watch, freed, surfaces, layer } = setUpWorlds();
    show({ [ROCK]: 100, [ICE]: 5 });
    show({ [ROCK]: 100, [ICE]: 5 });
    watch(ROCK);
    watch(ICE);
    expect(surfaces.count()).toEqual({ 0: 1, 1: 1, 2: 0 });
    layer.dispose();
    surfaces.dispose();
    expect(freed.sort()).toEqual([1024, 128]);
    expect(surfaces.count()).toEqual({ 0: 0, 1: 0, 2: 0 });
  });

  it('asks once while a map is being made, again if it was dropped, and says when it is seen', () => {
    const { show, names, asked, frame, material, layer } = setUpWorlds(false);
    show({ [ROCK]: 100 });
    show({ [ROCK]: 120 });
    expect(names()).toEqual([`${ROCK}:0`]);
    expect(asked[0]!.size()).toBe(240);
    // Off the canvas, behind the camera, or not drawn: out of view.
    frame.screenX[frame.indexOf[ROCK]!] = 1000;
    show({ [ROCK]: 120 });
    expect(asked[0]!.size()).toBe(0);
    frame.screenX[frame.indexOf[ROCK]!] = 900;
    show({ [ROCK]: 120 });
    expect(asked[0]!.size()).toBe(240);
    show({});
    expect(asked[0]!.size()).toBe(0);
    asked[0]!.drop();
    show({ [ROCK]: 120 });
    expect(names()).toEqual([`${ROCK}:0`, `${ROCK}:0`]);
    // Flat until the first comes.
    expect(material(ROCK).map).toBeNull();
    expect(layer.debug(ROCK)!.color).not.toBe('#ffffff');
    asked[1]!.ready();
    expect(material(ROCK).map).not.toBeNull();
  });

  it('only the two last seen that close wear the largest', () => {
    const { show, surfaces, material, names } = setUpWorlds();
    const width = (id: string) => (material(id).map!.image as { width: number }).width;
    const settle = (px: Record<string, number>) => {
      for (let k = 0; k < 4; k++) show(px, 'high');
    };
    settle({ [ROCK]: 300 });
    settle({ [ICE]: 300 });
    settle({ [OTHER]: 300 });
    expect(surfaces.count()).toEqual({ 0: 0, 1: 1, 2: MOST_LARGEST });
    expect([width(ROCK), width(ICE), width(OTHER)]).toEqual([1024, 2048, 2048]);
    // All three at once: two of them, and nothing is swapped back and forth.
    const all = { [ROCK]: 300, [ICE]: 300, [OTHER]: 300 };
    settle(all);
    expect(surfaces.count()).toEqual({ 0: 0, 1: 1, 2: MOST_LARGEST });
    const asked = names().length;
    settle(all);
    expect(names()).toHaveLength(asked);
  });

  it('on Generic nothing is asked for, and changing the setting changes the map', () => {
    const { show, names, urls, surfaces, layer, count } = setUpWorlds();
    show({ [ICE]: 100 }, 'generic');
    show({ [ICE]: 100 }, 'generic');
    expect(names()).toEqual([]);
    expect(urls).toContain('textures/generic/old-ice.webp');
    const before = layer.debug(ICE)!;
    expect(before).toMatchObject({ textured: true, generic: 'old-ice' });
    show({ [ICE]: 100 });
    show({ [ICE]: 100 });
    expect(layer.debug(ICE)).toMatchObject({ textured: true, generic: null, color: '#ffffff' });
    show({ [ICE]: 100 }, 'generic');
    expect(layer.debug(ICE)).toMatchObject({ generic: 'old-ice', color: before.color });
    expect(surfaces.count()).toEqual({ 0: 0, 1: 0, 2: 0 });
    // Changed while a map is being made, the request is taken back.
    const slow = setUpWorlds(false);
    slow.show({ [ICE]: 100 });
    slow.show({ [ICE]: 100 }, 'generic');
    expect(slow.count()).toBe(1);
    slow.asked[0]!.ready();
    expect(slow.layer.debug(ICE)!.generic).toBe('old-ice');
    expect(count()).toBe(0);
  });

  it('a kind not drawn yet, or a body without a world, keeps its generic map', () => {
    const system = systemOf({ [ICE]: 'titan' });
    const frame = createMapFrame(system);
    updateFrameBodies(frame, system, 0, 0);
    const asked: string[] = [];
    const layer = new BodyLayer(
      new Scene(),
      frame,
      system,
      new BodyTextures((_url, onLoad) => onLoad(new Texture()), 1),
      new SurfaceTextures(1, (input) => (asked.push(input.id), () => {})),
    );
    frame.sphereShown.fill(1);
    frame.discPx.fill(50);
    layer.update(frame, { surfaceDetail: 'high' });
    expect(asked).toEqual([]);
    expect(layer.debug(ICE)).toMatchObject({ textured: true, generic: 'icy' });
    expect(layer.debug(ROCK)).toMatchObject({ textured: true });
    expect(layer.debug(ROCK)!.generic).not.toBeNull();
    expect(layer.skin(ICE)).toBeNull();
  });
});
