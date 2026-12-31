import { Mesh, PointLight, Scene, Texture, Vector3, type MeshLambertMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { generateRealSystem } from '../../../generation/scenarios/realSystem';
import { SANDBOX_EPOCH_JD } from '../../../generation/scenarios/scenario';
import type { BodySystem, WorldFacts } from '../../../model/system/body';
import {
  binarySystem,
  circularSystem,
  ringedSystem,
  testWorlds,
} from '../../../model/system/testSystem';
import { BodyTextures, type LoadTexture } from '../bodyTextures';
import type { SurfaceDetail } from '../../store/settings';
import { surfaceSpec } from '../../store/surfaceJob';
import { skyOf, type CloudMap } from '../../../model/surface/clouds';
import { litAt, type RequestSurface } from '../../store/surfaces';
import { ownTint, PLAIN_GREY } from '../bodyStyle';
import { levelFor, MOST_LARGEST, SurfaceTextures } from '../surfaceTextures';
import { createMapFrame, updateFrameBodies } from '../mapFrame';
import { BodyLayer, bodySphere, COMPANION_FILL, companionIntensity } from './BodyLayer';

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
    layer.update(frame, { surfaceDetail: 'standard', bareGround: false });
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

  it('draws a minor body without a map plain grey, in its own shape, however large its disc', () => {
    const { layer, urls, show } = setUp();
    show(1);
    expect(layer.debug('kerbal')).toMatchObject({ shaped: false, color: PLAIN_GREY });
    show(10);
    show(400);
    expect(urls.filter((u) => u.includes('generic'))).toEqual([]);
    for (const id of ['kerbal', 'bennu', 'vesta', 'ceres'])
      expect(layer.debug(id)).toMatchObject({
        shaped: true,
        textured: false,
        generic: null,
        color: PLAIN_GREY,
      });
    // Those with maps of their own keep them, on a ball.
    for (const id of ['phobos', 'moon'])
      expect(layer.debug(id)).toMatchObject({ shaped: false, textured: true });
    expect(layer.debug('earth')!.atmosphere).toBe(true);
    expect(layer.debug('moon')!.atmosphere).toBeNull();
    expect(layer.debug('saturn')!.rings).toBe(true);
  });
});

describe('BodyLayer: aurorae (sprint 16d, step 9b)', () => {
  /** The real system seen from ten radii off a body, a disc this wide, the camera on the night side. */
  const drawn = (
    id: string,
    px: number,
    change: { detail?: SurfaceDetail; bareGround?: boolean } = {},
  ) => {
    const system = systemWithFictionalMoon();
    const frame = createMapFrame(system);
    updateFrameBodies(frame, system, 0, 0);
    const load: LoadTexture = (_url, onLoad) => onLoad(new Texture());
    const layer = new BodyLayer(
      new Scene(),
      frame,
      system,
      new BodyTextures(load, 1),
      new SurfaceTextures(1),
    );
    const i = frame.indexOf[id]!;
    frame.sphereShown.fill(1);
    frame.discPx.fill(px / 2);
    frame.depth.fill(1);
    frame.camera.width = frame.camera.height = 800;
    const [x, y, z] = [0, 1, 2].map((k) => frame.world[3 * i + k]!) as [number, number, number];
    const out = (10 * system.bodies[id]!.radius) / Math.hypot(x, y, z);
    frame.camera.position = { x: x * (1 + out), y: y * (1 + out), z: z * (1 + out) };
    layer.update(frame, {
      surfaceDetail: change.detail ?? 'high',
      bareGround: change.bareGround ?? false,
    });
    const { aurorae } = layer.debug(id)!;
    layer.dispose();
    return aurorae && aurorae.length;
  };

  it('draws them on the night side of a planet with field and air, up close only', () => {
    expect(drawn('earth', 400)).toBeGreaterThan(0);
    expect(drawn('jupiter', 400)).toBeGreaterThan(0);
    // Never worked out for a small disc, or on Generic; none on Mars.
    expect(drawn('earth', 20)).toBeNull();
    expect(drawn('earth', 400, { detail: 'generic' })).toBeNull();
    expect(drawn('mars', 400)).toBeNull();
    // Hiding clouds and air is for generated worlds.
    expect(drawn('earth', 400, { bareGround: true })).toBeGreaterThan(0);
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
    layer.update(frame, { surfaceDetail: 'standard', bareGround: false });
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
    layer.update(frame, { surfaceDetail: 'standard', bareGround: false });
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
  function setUpWorlds(answer = true, rock: Partial<WorldFacts> = {}) {
    const base = systemOf({ [ROCK]: 'callisto', [ICE]: 'callisto', [OTHER]: 'callisto' });
    const { vaporising } = testWorlds();
    const system: BodySystem = {
      ...base,
      bodies: {
        ...base.bodies,
        [ROCK]: { ...base.bodies[ROCK]!, world: { ...vaporising, surface: 'cratered', ...rock } },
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
      const lit = litAt(input, level, r.lit ?? false);
      const sky: CloudMap = {
        ...skyOf(input)!,
        cover: new Uint8Array(2 * spec.width * spec.height),
        glow: null,
      };
      const slopes = lit ? new Uint8Array(2) : null;
      const ready = () =>
        r.onReady({
          key: input.id,
          level,
          lit,
          ...spec,
          color: new Uint8ClampedArray(4),
          slopes,
          glow: null,
          clouds: r.clouds ? sky : null,
          wind: null,
        });
      asked.push({
        name: `${input.id}:${level}${lit ? ' lit' : ''}${r.clouds ? ' clouds' : ''}`,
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
    const show = (
      px: Record<string, number>,
      surfaceDetail: SurfaceDetail = 'standard',
      clouds = true,
    ) => {
      frame.sphereShown.fill(0);
      frame.discPx.fill(0);
      for (const [id, r] of Object.entries(px)) {
        frame.sphereShown[frame.indexOf[id]!] = 1;
        frame.discPx[frame.indexOf[id]!] = r;
      }
      layer.update(frame, { surfaceDetail, bareGround: !clouds });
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
    // On High, the same size with its slopes, then the next.
    show({ [ROCK]: 250 }, 'high');
    expect(names().at(-1)).toBe(`${ROCK}:1 lit`);
    expect(freed).toEqual([128, 1024]);
    watch(ROCK);
    show({ [ROCK]: 250 }, 'high');
    expect(names().at(-1)).toBe(`${ROCK}:2 lit`);
    expect(freed.splice(2)).toEqual([1024]);
    // It keeps what it has as it shrinks, but not past the setting.
    show({ [ROCK]: 10 }, 'high');
    expect(names()).toHaveLength(4);
    watch(ROCK);
    show({ [ROCK]: 250 });
    expect(material(ROCK).map!.image).toMatchObject({ width: 1024 });
    expect(freed).toEqual([128, 1024, 2048]);
    layer.dispose();
  });

  it('wears its slopes on High alone, and frees them too (S16d-22)', () => {
    const { show, material, surfaces, layer } = setUpWorlds();
    let freed = 0;
    const slopes = () => {
      const map = material(ROCK).normalMap;
      map?.addEventListener('dispose', () => freed++);
      return map && (map.image as { width: number }).width;
    };
    const mb = () => surfaces.bytes() / 2 ** 20;
    // The least size has none.
    show({ [ROCK]: 3 }, 'high');
    expect(slopes()).toBeNull();
    show({ [ROCK]: 24 }, 'high');
    expect(slopes()).toBe(1024);
    expect(mb()).toBeCloseTo(4, 5);
    show({ [ROCK]: 250 }, 'high');
    expect([slopes(), freed]).toEqual([2048, 1]);
    expect(mb()).toBeCloseTo(16, 5);
    // A change of setting takes it off.
    show({ [ROCK]: 250 }, 'standard');
    expect([slopes(), freed]).toEqual([null, 2]);
    expect(mb()).toBeCloseTo(8 / 3, 5);
    show({ [ROCK]: 250 }, 'high');
    expect([slopes(), freed]).toEqual([1024, 2]);
    show({ [ROCK]: 250 }, 'generic');
    expect([slopes(), freed, surfaces.bytes()]).toEqual([null, 3, 0]);
    show({ [ROCK]: 24 }, 'high');
    show({ [ROCK]: 24 }, 'high');
    expect([slopes(), freed]).toEqual([1024, 3]);
    layer.dispose();
    surfaces.dispose();
    expect([freed, surfaces.bytes()]).toEqual([4, 0]);
  });

  it('the sphere’s tangents are the ways its map grows: east, and north across it', () => {
    const sphere = bodySphere();
    const at = (name: string, k: number) =>
      new Vector3().fromBufferAttribute(sphere.getAttribute(name) as never, k);
    const uv = sphere.getAttribute('uv');
    const columns = 65;
    // Every vertex between the poles, against its neighbours on the map.
    for (let row = 1; row < 32; row++) {
      for (let c = 1; c < 64; c++) {
        const k = row * columns + c;
        const east = at('position', k + 1)
          .sub(at('position', k - 1))
          .normalize();
        const north = at('position', k - columns).sub(at('position', k + columns));
        expect(uv.getX(k + 1)).toBeGreaterThan(uv.getX(k - 1));
        expect(uv.getY(k - columns)).toBeGreaterThan(uv.getY(k + columns));
        const tangent = at('tangent', k);
        expect(tangent.distanceTo(east)).toBeLessThan(1e-6);
        // As three.js works it out in the shader, the last part being 1.
        const up = at('normal', k).cross(tangent);
        expect(up.distanceTo(north.normalize())).toBeLessThan(1e-6);
      }
    }
    expect(sphere.getAttribute('tangent').getW(100)).toBe(1);
  });

  it('is flat in the colour of the map to come, its own or the generic one', () => {
    const { show, layer } = setUpWorlds(false);
    const color = () => layer.debug(ICE)!.color;
    show({ [ICE]: 2 }, 'generic');
    const generic = color();
    show({ [ICE]: 2 }, 'high');
    const own = color();
    expect(own).not.toBe(generic);
    expect(own).toBe(ownTint(layer.skin(ICE)!.input));
    show({ [ICE]: 20 }, 'high');
    expect(color()).toBe(own);
    show({ [ICE]: 2 }, 'generic');
    expect(color()).toBe(generic);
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

  describe('clouds (S16d-3, sprint 16d’s step 9a)', () => {
    const air = (pressure: number): Partial<WorldFacts> => ({
      surface: 'desert',
      atmosphere: {
        pressure,
        main: 'carbon-dioxide',
        gases: { 'carbon-dioxide': pressure },
        oxygen: false,
      },
    });
    const near = { [ROCK]: 100 };

    it('a closed deck’s ground isn’t asked for until hiding the clouds uncovers it', () => {
      const { show, names, layer, surfaces, material } = setUpWorlds(true, air(200));
      show(near);
      show(near);
      expect(names()).toEqual([`${ROCK}:0 clouds`, `${ROCK}:1 clouds`]);
      expect(layer.skin(ROCK)).toMatchObject({ skin: { worn: null } });
      // Nothing is drawn under it, so nothing behind it shows through; next frame, as the first map comes in this one.
      show(near);
      expect(layer.skin(ROCK)).toMatchObject({ cloudsShown: true, groundShown: false });
      show(near, 'standard', false);
      show(near, 'standard', false);
      expect(names().slice(2)).toEqual([`${ROCK}:0`, `${ROCK}:1`]);
      expect(layer.skin(ROCK)).toMatchObject({ cloudsShown: false, groundShown: true });
      // Put back: both are kept, and nothing is made again.
      show(near);
      expect(layer.skin(ROCK)).toMatchObject({ cloudsShown: true, groundShown: false });
      expect(names()).toHaveLength(4);
      expect([surfaces.count(), surfaces.count(true)]).toEqual([
        { 0: 0, 1: 1, 2: 0 },
        { 0: 0, 1: 1, 2: 0 },
      ]);
      // On Generic both go, and the old look comes back.
      show(near, 'generic');
      expect(surfaces.bytes()).toBe(0);
      expect(layer.skin(ROCK)).toMatchObject({ clouds: null, groundShown: true });
      expect(material(ROCK).visible).toBe(true);
    });

    it('broken cloud leaves the ground in sight, and is asked for first', () => {
      const { show, names, layer } = setUpWorlds(true, air(10));
      show(near);
      expect(names()).toEqual([`${ROCK}:0 clouds`, `${ROCK}:0`]);
      show(near);
      expect(layer.skin(ROCK)).toMatchObject({ cloudsShown: true, groundShown: true });
    });

    it('none in no air', () => {
      const { show, names, layer } = setUpWorlds();
      show(near);
      expect(names()).toEqual([`${ROCK}:0`]);
      expect(layer.skin(ROCK)).toMatchObject({ sky: null, clouds: null });
    });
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

  it('an unknown kind, or a body without a world, keeps its generic map', () => {
    const { titan } = testWorlds();
    const base = systemOf({ [ICE]: 'titan' });
    const unknown = { ...titan, surface: 'unheard-of' as never };
    const system = {
      ...base,
      bodies: { ...base.bodies, [ICE]: { ...base.bodies[ICE]!, world: unknown } },
    };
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
    layer.update(frame, { surfaceDetail: 'high', bareGround: false });
    expect(asked).toEqual([]);
    expect(layer.debug(ICE)).toMatchObject({ textured: true, generic: 'cratered' });
    expect(layer.debug(ROCK)).toMatchObject({ textured: true });
    expect(layer.debug(ROCK)!.generic).not.toBeNull();
    expect(layer.skin(ICE)).toBeNull();
  });
});
