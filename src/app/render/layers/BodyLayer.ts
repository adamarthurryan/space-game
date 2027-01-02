import {
  AmbientLight,
  BufferAttribute,
  type BufferGeometry,
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  Quaternion,
  type ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Material,
  type Scene,
  type Texture,
} from 'three';
import type { Vec3 } from '../../../foundation/math/vec3';
import { getBody, type Body, type BodySystem } from '../../../model/system/body';
import { bodyOrientation } from '../../../model/system/orientation';
import { surfaceInputOf, type SurfaceInput } from '../../../model/surface/input';
import { skyOf, type Sky } from '../../../model/surface/clouds';
import { glowLook } from '../../../model/surface/heat';
import { familyOf } from '../../../model/surface/layers';
import { makeupOf, type Makeup } from '../../../model/surface/makeup';
import { eyeWhite } from '../../../model/surface/paint';
import { auroraOf, daylight } from '../../../model/surface/aurora';
import type { SurfaceDetail } from '../../store/settings';
import { requestEarthWind } from '../../store/surfaces';
import {
  CLOUD_TOPS,
  createOverhead,
  lightBody,
  setCover,
  setWind,
  type Overhead,
} from '../bodyLight';
import { createClouds, meanOfDeck, type GeneratedClouds } from '../cloudMaterial';
import {
  atmosphereStyle,
  bodyLight,
  bodyStyle,
  drawnAir,
  genericTexture,
  groundShare,
  hazeOf,
  limbStyle,
  ownTint,
  RINGS_BY_ID,
  starLight,
  twilightOf,
  type BodyTwilight,
} from '../bodyStyle';
import { CITY_LIGHTS, STARLIGHT } from '../exposure';
import { SLOPE_CODE } from '../../../model/surface/slopes';
import { createHazeShell, lightRealClouds } from '../haze';
import { lightClouds } from '../twilight';
import { AURORA_PX, auroraPhase, AuroraRings } from '../auroraMaterial';
import { createAtmosphereShell, restyleAtmosphere } from '../atmosphereMaterial';
import { Shadows } from '../shadows';
import { desaturateMap } from '../starMaterial';
import { addNightLights, cloudDrift, createCloudShell } from '../earthMaterial';
import {
  createRingMesh,
  createRingStrip,
  lightRings,
  showRingStrip,
  type RingMesh,
} from '../planetRings';
import { wantsTexture, type BodyTextures } from '../bodyTextures';
import type { MapFrame } from '../mapFrame';
import { drawnShape, isShaped, SHAPE_FROM_PX, shapeGeometry } from '../minorBody';
import { setObjectPositionAt } from '../precision';
import type { MapLayer, ViewSnapshot } from '../stages';
import { addGlow, removeGlow } from '../glowMaterial';
import { SLOPE_SCALE, windTexture, type Skin, type SurfaceTextures } from '../surfaceTextures';

/** Light from the Sun, with no distance decay (S2-6). */
const SUN_INTENSITY = STARLIGHT;
/** No light but the stars': a night side is black (sprint 16d; it was 0.12, which the film curve showed as grey). */
const AMBIENT_INTENSITY = 0;
/**
 * A companion star's light (S16b-4 in planning/sprint-16b.md), as a share of the main star's: this,
 * times its luminosity over the main star's to `COMPANION_FILL_POWER`. In truth it would be about a
 * millionth; this only just shows a second day side on a black night (sprint 16d; it was 0.25).
 */
export const COMPANION_FILL = 0.02;
export const COMPANION_FILL_POWER = 0.25;

/** The intensity of a companion's light (S16b-4): never over `COMPANION_FILL` of the main star's. */
export const companionIntensity = (luminosity: number, mainLuminosity: number): number =>
  SUN_INTENSITY * COMPANION_FILL * Math.min(luminosity / mainLuminosity, 1) ** COMPANION_FILL_POWER;

/**
 * A unit sphere with its tangents: at each vertex the way its map's u grows, east. With them the slopes of a
 * world's normal map (S16d-22) turn the light by just what they say. Without, three.js works the two directions out
 * from the map's coordinates and keeps their unequal lengths: half the slope to the east at the equator,
 * and next to none to the north at a pole. `fine` times as many facets each way.
 */
export function bodySphere(fine = 1): SphereGeometry {
  const sphere = new SphereGeometry(1, 64 * fine, 32 * fine);
  const uv = sphere.getAttribute('uv');
  const tangents = new Float32Array(4 * uv.count);
  for (let k = 0; k < uv.count; k++) {
    const around = 2 * Math.PI * uv.getX(k);
    // Its place is (−cos, y, sin) of this angle; the last part says that v grows along normal × tangent.
    tangents.set([Math.sin(around), 0, Math.cos(around), 1], 4 * k);
  }
  sphere.setAttribute('tangent', new BufferAttribute(tangents, 4));
  return sphere;
}

/** How much finer the spheres of the sensors view are: a telescope looks closer, and a limb shouldn't show its corners. */
const FINER = 4;

/** One body's sphere. */
export interface BodyMesh {
  body: Body;
  mesh: Mesh<BufferGeometry, MeshLambertMaterial | MeshBasicMaterial>;
  /** A minor body, whose sphere takes a shape of its own when its disc is large enough (`minorBody.ts`). */
  shaped: boolean;
  /** The texture has been asked for (S8b-3). */
  requested: boolean;
  /**
   * What its own surface is made from (sprint 16d); null for a body that has none or whose kind has no
   * family, which wears its image or a generic map.
   */
  surface: SurfaceInput | null;
  /** …and what that is made of. */
  makeup: Makeup | undefined;
  /** The flat sphere's colour under no map: `bodyStyle`'s for a generic one, and its own map's mean. */
  tint: { generic: string; own: string };
  /** Its own map, unless Settings → Graphics → Surface detail is Low. */
  skin: Skin | null;
  /** What is in its sky (`skyOf`), and with its own map on, the clouds it wears (sprint 16d's step 9a). */
  sky: Sky | null;
  cover: { skin: Skin; shell: GeneratedClouds } | null;
  /** What passes over its ground: wind, shadows and air. */
  overhead: Overhead;
  /** Its air past the edge of day; null without air. */
  twilight: BodyTwilight | null;
  air?: Mesh<SphereGeometry, ShaderMaterial>;
  /** Its aurorae (sprint 16d's step 9b): null for a body without, undefined until its disc is first large enough. */
  aurora?: AuroraRings | null;
  /** Earth's cloud shell (S8b-7), a child of the sphere, made with the texture request. */
  clouds?: Mesh;
  /** Its bright rings, lit each frame (S16b-65); faint ones glow alike from every side. */
  litRings?: RingMesh;
  /** Its rings, bright or faint. */
  rings?: RingMesh;
  /** W/m²/sr of a 1 in its glow's map, or of the Earth's lights (real units alone). */
  emits: number;
  /** The strip its rings are drawn with, when made here (S16b-27). */
  ringStrip?: Texture;
}

/** A made-up body with air and nothing said of it: as thin a shell of it as the Earth's (`airHeight`). */
const ANY_AIR = 850;

/** Whether any of a body's disc is on the canvas. */
function inView(frame: MapFrame, i: number): boolean {
  const r = frame.discPx[i]!;
  const x = frame.screenX[i]!;
  const y = frame.screenY[i]!;
  const { width, height } = frame.camera;
  return frame.depth[i]! < Infinity && x > -r && x < width + r && y > -r && y < height + r;
}

const back = new Quaternion();
const starHere = new Vector3();
const eyeHere = new Vector3();
const POLE = new Vector3(0, 1, 0);
const basis = new Matrix4();
const bx = new Vector3();
const by = new Vector3();
const bz = new Vector3();

/**
 * The body layer: one sphere of true radius per body (S2-6), or a minor body's own shape (`minorBody.ts`), and the Sun's light, positioned
 * relative to the scene origin every frame. A sphere under 0.5 px is hidden (S2-7). Built for
 * one body system; the renderer is rebuilt when the system changes.
 *
 * Each sphere starts flat in its surface tint, and takes its map once its disc is big enough
 * (S8b-3, S8b-4): a generated world its own, in sizes that follow its disc (S16d-24 in
 * planning/sprint-16d.md); it is turned to its body-fixed frame at the map's time (S8b-5). The Sun is
 * unlit, and its map is requested at once.
 *
 * The sensors view has one of its own with `real` on (sprint 16e): the same spheres, maps and shaders, whose numbers are then light in real
 * units, without what the map draws in for looks. Each world's own light is set by `sensor/sensorBodies.ts`, which draws them one at a time.
 */
export class BodyLayer implements MapLayer {
  private readonly group = new Group();
  private readonly geometry: SphereGeometry;
  /** In `frame.order`. */
  readonly bodies: BodyMesh[];
  private readonly real: boolean;
  /** In real units: what stands in the stars' light (sprint 16e's step 14e). None on the map. */
  readonly shadows: Shadows | null;
  private readonly light = new PointLight(0xffffff, SUN_INTENSITY, 0, 0);
  private readonly sunIndex: number;
  /** A light per companion star, at body `index`, moving with it (S16b-4). */
  readonly fills: { index: number; light: PointLight }[] = [];
  /** The main star's light and the companions'. */
  readonly lights: PointLight[];
  /** In real units: where each body's own camera stands (`sensor/sensorBodies.ts`), by its index. */
  eyes: readonly (Vec3 | undefined)[] = [];
  /** In real units: the light that another world sheds on the one drawn. */
  readonly shine = new PointLight(0x000000, 1, 0, 0);
  private readonly textures: BodyTextures;
  private readonly surfaces: SurfaceTextures;
  /** Settings → Graphics → Surface detail, as last drawn. */
  private detail: SurfaceDetail = 'low';

  /** The wind over the real Earth's seas. */
  private wind: Texture | null = null;
  private disposed = false;

  private readonly scene: Scene;
  private readonly system: BodySystem;
  /** How far the aurorae's curtains have moved on, and when they last did: the game's clock (s) and the player's (ms). */
  private phase = 0;
  private lastT = 0;
  private lastSeen = 0;

  constructor(
    scene: Scene,
    frame: MapFrame,
    system: BodySystem,
    textures: BodyTextures,
    surfaces: SurfaceTextures,
    real = false,
  ) {
    this.real = real;
    const stars = frame.order.filter((id) => getBody(system, id).star).length;
    this.shadows = real ? new Shadows(stars) : null;
    this.geometry = bodySphere(real ? FINER : 1);
    this.scene = scene;
    this.system = system;
    this.textures = textures;
    this.surfaces = surfaces;
    this.group.name = 'bodies';
    this.group.add(new AmbientLight(0xffffff, AMBIENT_INTENSITY), this.light);
    this.bodies = frame.order.map((id) => {
      const body = getBody(system, id);
      const { tint, texture } = bodyStyle(body).surface;
      const input = texture ? null : surfaceInputOf(system, id);
      const surface = input && familyOf(input.world) ? input : null;
      const makeup = surface ? makeupOf(surface) : undefined;
      const sky = surface && skyOf(surface);
      const own =
        sky?.opaque === true
          ? `#${new Color().setRGB(...sky.color).getHexString()}`
          : ((surface && ownTint(surface)) ?? tint);
      const overhead = createOverhead(body.radius);
      const twilight = twilightOf(system, body, sky, makeup);
      const material =
        body.class === 'star'
          ? new MeshBasicMaterial({ color: tint, toneMapped: false })
          : new MeshLambertMaterial({ color: tint });
      if (material instanceof MeshLambertMaterial)
        lightBody(
          material,
          {
            ...bodyLight(body, !!texture || !!surface, makeup, real),
            white: makeup && !real ? eyeWhite(makeup) : null,
            twilight: twilight?.ground ?? null,
          },
          overhead,
        );
      if (!body.star) this.shadows?.onGround(material);
      const mesh = new Mesh<BufferGeometry, MeshLambertMaterial | MeshBasicMaterial>(
        this.geometry,
        material,
      );
      mesh.scale.setScalar(body.radius);
      mesh.name = id;
      this.group.add(mesh);
      return {
        body,
        mesh,
        shaped: isShaped(body),
        requested: false,
        surface,
        makeup,
        tint: { generic: tint, own },
        skin: null,
        sky,
        cover: null,
        overhead,
        twilight,
        emits: 0,
      };
    });
    if (real) for (const b of this.bodies) this.darken(b);
    this.sunIndex = frame.indexOf[system.rootId] ?? 0;
    // A cooler star's light is warmer (S13-29); the Sun's is white.
    const star = system.bodies[system.rootId]?.star;
    if (star) this.light.color = new Color(starLight(star.temperature));
    for (const { body } of this.bodies) {
      if (!body.star || body.parentId === null) continue;
      const intensity = companionIntensity(body.star.luminosity, star?.luminosity ?? 1);
      const light = new PointLight(starLight(body.star.temperature), intensity, 0, 0);
      this.group.add(light);
      this.fills.push({ index: frame.indexOf[body.id]!, light });
    }
    this.lights = [this.light, ...this.fills.map((f) => f.light)];
    if (real) this.group.add(this.shine);
    // The Sun is nearly always seen close up at some point, and its map is small (S8b-3).
    const sun = this.bodies[this.sunIndex];
    if (sun) this.requestTexture(sun, 'low');
    scene.add(this.group);
  }

  /**
   * Asks for the body's maps, and makes its extras: Earth's night lights and clouds (S8b-7),
   * rings (S8b-6) and the atmosphere shell (S8b-20), all children of the sphere.
   */
  private requestTexture(b: BodyMesh, detail: SurfaceDetail): void {
    b.requested = true;
    const { texture, mapColor, night, clouds, plain, ...style } = bodyStyle(b.body).surface;
    // In real units a star's colour is its heat's: its map says only where it is brighter.
    const desaturate = this.real && b.body.star ? 1 : style.desaturate;
    const m = b.mesh.material;
    if (texture) {
      this.textures.request(texture, (t: Texture) => {
        m.map = t;
        // A borrowed map is greyed and tinted (S13-29); a body's own is drawn as it is.
        m.color = mapColor ? new Color().setRGB(...mapColor) : new Color(0xffffff);
        if (desaturate) desaturateMap(m, desaturate);
        this.darken(b);
        m.needsUpdate = true;
      });
    } else if (b.body.class !== 'star' && !plain) {
      if (b.surface && detail !== 'low') this.wearOwn(b, b.surface);
      else this.wearGeneric(b);
    }
    if (night && m instanceof MeshLambertMaterial) {
      this.textures.request(night, (t) => {
        addNightLights(m, t);
        b.emits = CITY_LIGHTS;
      });
    }
    if (clouds) {
      const shell = createCloudShell(this.geometry);
      if (b.twilight) lightClouds(shell.material, b.twilight.clouds);
      this.shadows?.onGround(shell.material);
      b.mesh.add(shell);
      b.clouds = shell;
      // How much is hidden, not a colour.
      this.textures.request(
        clouds,
        (t) => {
          shell.material.alphaMap = t;
          shell.material.needsUpdate = true;
          shell.visible = true;
        },
        true,
      );
    }
    this.addRings(b);
    this.putAir(b);
    // The real Earth's sea is as rough as its winds blow (sprint 16d's step 9a).
    if (b.body.id === 'earth')
      this.earthWind((wind) => {
        this.wind?.dispose();
        this.wind = windTexture(wind);
        setWind(b.overhead, this.wind);
      });
  }

  /** Its shell of air, in place of any it had. */
  private putAir(b: BodyMesh): void {
    if (b.air) {
      b.mesh.remove(b.air);
      b.air.material.dispose();
      delete b.air;
    }
    const haze = this.hazeOf(b);
    const atmosphere = this.atmosphereOf(b);
    if (haze)
      b.air = createHazeShell(
        this.geometry,
        haze.limb,
        [...this.lights, this.shine],
        this.shadows!,
      );
    else if (atmosphere)
      b.air = createAtmosphereShell(
        this.geometry,
        atmosphere,
        b.twilight?.limb ?? ANY_AIR,
        () => this.light.position,
        this.shadows,
      );
    if (b.air) b.mesh.add(b.air);
  }
  /** In real units, a generated world's air under its own map. */
  private hazeOf = (b: BodyMesh) =>
    this.real && b.surface && b.twilight && this.detail !== 'low'
      ? hazeOf(b.body, b.sky, b.makeup, b.twilight)
      : null;

  private atmosphereOf(b: BodyMesh) {
    if (b.surface && this.detail !== 'low' && drawnAir(b.body))
      return limbStyle(b.body, b.sky, b.makeup);
    return atmosphereStyle(b.body, this.detail === 'low' ? b.tint.generic : b.tint.own);
  }

  /** In real units: its map as dark as its ground is (`groundShare`). Called when its colour was set anew. */
  private darken(b: BodyMesh): void {
    if (this.real && !b.body.star && !b.skin?.worn)
      b.mesh.material.color.multiplyScalar(groundShare(b.body, this.ownsMap(b)));
  }
  private ownsMap = (b: BodyMesh): boolean =>
    !!bodyStyle(b.body).surface.texture || (!!b.surface && this.detail !== 'low');

  private earthWind(put: (wind: Uint8Array<ArrayBuffer>) => void): void {
    requestEarthWind((wind) => void (this.disposed || put(wind)));
  }

  /** No map of its own: the generic look, by the body's class or its world's facts (S8b-8, S15-34). */
  private wearGeneric(b: BodyMesh): void {
    const { mapColor, generic } = bodyStyle(b.body).surface;
    const m = b.mesh.material;
    if (m instanceof MeshLambertMaterial)
      lightBody(
        m,
        {
          ...bodyLight(b.body, false, undefined, this.real),
          twilight: b.twilight?.ground ?? null,
        },
        b.overhead,
      );
    this.takeCloudsOff(b);
    if (b.skin) {
      setWind(b.overhead, null);
      m.map = null;
      if (m instanceof MeshLambertMaterial) {
        m.normalMap = null;
        if (m.emissiveMap) removeGlow(m);
      }
      m.color.set(b.tint.generic);
      m.needsUpdate = true;
      this.surfaces.remove(b.skin);
      b.skin = null;
      this.darken(b);
    }
    this.textures.request(genericTexture(generic), (t: Texture) => {
      if (b.skin) return;
      m.map = t;
      // Tinted by the material's colour; a generic map in colour by its near-white `mapColor`.
      if (mapColor) {
        m.color = new Color().setRGB(...mapColor);
        this.darken(b);
      }
      m.needsUpdate = true;
    });
  }

  /** A generated world's own maps (sprint 16d): until the first comes, it stays as it is. */
  private wearOwn(b: BodyMesh, input: SurfaceInput): void {
    const m = b.mesh.material;
    if (m instanceof MeshLambertMaterial)
      lightBody(
        m,
        {
          ...bodyLight(b.body, true, b.makeup, this.real),
          white: this.real ? null : eyeWhite(b.makeup!),
          twilight: b.twilight?.ground ?? null,
        },
        b.overhead,
      );
    b.skin = this.surfaces.add(input, ({ map, normalMap, emissiveMap, wind }) => {
      if (!(m instanceof MeshLambertMaterial)) return;
      // Only a first map, or the first with slopes, changes the shader.
      if (!m.map || !m.normalMap !== !normalMap) m.needsUpdate = true;
      m.map = map;
      m.normalMap = normalMap;
      m.normalScale.setScalar(this.real ? 1 / SLOPE_CODE : SLOPE_SCALE);
      if (emissiveMap && this.real) {
        // As it is, whatever shines on it.
        if (!m.emissiveMap) m.needsUpdate = true;
        m.emissive = new Color(0xffffff);
        b.emits = emissiveMap.userData['unit'] as number;
      } else if (emissiveMap && !m.emissiveMap) addGlow(m, glowLook(input));
      else if (!emissiveMap && m.emissiveMap) removeGlow(m);
      m.emissiveMap = emissiveMap;
      m.color.set(0xffffff);
      setWind(b.overhead, wind);
    });
    if (b.sky) this.wearClouds(b, input);
  }

  /** Its own clouds, or its haze: a shell round the ground, in sizes that follow its disc as the ground's do. */
  private wearClouds(b: BodyMesh, input: SurfaceInput): void {
    const shell = createClouds(this.geometry);
    const haze = this.hazeOf(b);
    if (haze) {
      lightRealClouds(shell.mesh.material, b.twilight!.clouds, haze.clouds);
      // As high as they stand: the finer spheres there keep clear of each other so close.
      shell.mesh.scale.setScalar(1 + CLOUD_TOPS / b.body.radius);
    } else if (b.twilight) lightClouds(shell.mesh.material, b.twilight.clouds);
    this.shadows?.onGround(shell.mesh.material);
    b.mesh.add(shell.mesh);
    const skin = this.surfaces.add(
      input,
      ({ map, emissiveMap }, { clouds }) => {
        // What lights clouds from below is a look: through so much air next to nothing would come.
        shell.wear(map, this.real ? null : emissiveMap, clouds!, glowLook(input));
        const edge = haze?.limb.deck && (b.air?.material.uniforms['uDeckOf']?.value as Vector3);
        if (edge) edge.set(...meanOfDeck(clouds!));
        setCover(b.overhead, map);
      },
      true,
    );
    b.cover = { skin, shell };
  }

  private takeCloudsOff(b: BodyMesh): void {
    if (!b.cover) return;
    const { skin, shell } = b.cover;
    b.cover = null;
    setCover(b.overhead, null);
    b.overhead.uCoverOn.value = 0;
    b.mesh.material.visible = true;
    b.mesh.remove(shell.mesh);
    shell.mesh.material.dispose();
    this.surfaces.remove(skin);
  }

  /**
   * A generated world's sky this frame: with `bareGround` (Settings → Developer) neither clouds, haze nor air are drawn over it.
   * Returns whether its ground is wanted: not under a closed deck (S16d-3).
   */
  private showSky(b: BodyMesh, clouds: boolean, t: number): boolean {
    const own = b.skin !== null;
    const { overhead, cover, mesh } = b;
    overhead.uAirOn.value = clouds ? 1 : 0;
    if (b.air) b.air.visible = clouds || !own;
    // The star's direction in the sphere's own frame, for shadows and the clouds' relief.
    overhead.uStarHere.value
      .copy(this.light.position)
      .sub(mesh.position)
      .applyQuaternion(back.copy(mesh.quaternion).invert())
      .normalize();
    if (!cover) return true;
    const worn = cover.skin.worn !== null;
    cover.shell.mesh.visible = clouds && worn;
    overhead.uCoverOn.value = clouds && worn ? 1 : 0;
    // A bank under a sun that stands still stays under it.
    const drift = b.surface!.frame.dayside ? 0 : cloudDrift(t);
    cover.shell.mesh.rotation.set(0, drift, 0);
    overhead.uDrift.value = drift / (2 * Math.PI);
    cover.shell.star.copy(overhead.uStarHere.value).applyAxisAngle(POLE, -drift);
    const hidden = clouds && b.sky!.opaque;
    mesh.material.visible = !(hidden && worn);
    return !hidden;
  }

  /**
   * A body's aurorae this frame (sprint 16d's step 9b), made the first time they are to be seen. None on a small disc or one off the canvas,
   * nor with Surface detail on Low, for the slowest computers. On a generated world they go with its air, by `bareGround`.
   */
  private showAurora(b: BodyMesh, eye: Vec3, seen: boolean): void {
    if (!seen) {
      if (b.aurora) b.aurora.group.visible = false;
      return;
    }
    if (b.aurora === undefined) {
      const aurora = auroraOf(this.system, b.body.id);
      b.aurora =
        aurora &&
        new AuroraRings(aurora, {
          lux: daylight(this.system, b.body.id),
          twilight: b.twilight?.ground ?? null,
          real: this.real,
        });
      if (b.aurora) b.mesh.add(b.aurora.group);
    }
    if (!b.aurora) return;
    const { mesh, body } = b;
    const { x, y, z } = eye;
    back.copy(mesh.quaternion).invert();
    starHere.copy(this.light.position).sub(mesh.position).applyQuaternion(back).normalize();
    eyeHere.set(x, y, z).sub(mesh.position).applyQuaternion(back).divideScalar(body.radius);
    b.aurora.group.visible = true;
    b.aurora.update(starHere, eyeHere, this.phase);
  }

  /** The planet's rings (S16b-27): Saturn's on their own map, any others on a strip made here. */
  private addRings(b: BodyMesh): void {
    const { rings, radius, id } = b.body;
    if (!rings) return;
    const own = RINGS_BY_ID[id];
    if (own) {
      const mesh = createRingMesh(own.inner / radius, own.outer / radius);
      this.shadows?.onRings(mesh.material);
      b.mesh.add(mesh);
      b.litRings = b.rings = mesh;
      this.textures.request(own.texture, (t) => showRingStrip(mesh, t));
      return;
    }
    const mesh = createRingMesh(rings.inner / radius, rings.outer / radius);
    this.shadows?.onRings(mesh.material);
    b.mesh.add(mesh);
    b.rings = mesh;
    if (rings.kind === 'bright') b.litRings = mesh;
    b.ringStrip = createRingStrip(id, rings);
    showRingStrip(mesh, b.ringStrip);
  }

  /**
   * The setting has changed: on Generic every world's own maps go, those of worlds out of sight too, and the spheres that wear no map yet
   * take the colour of the one to come.
   */
  private retint(detail: SurfaceDetail): void {
    this.detail = detail;
    for (const b of this.bodies) {
      if (detail === 'low' && b.skin) this.wearGeneric(b);
      const { surface, mesh, tint } = b;
      if (b.air && this.real) this.putAir(b);
      else if (b.air) restyleAtmosphere(b.air, this.atmosphereOf(b)!);
      if (b.air) b.air.visible = true;
      if (!surface || mesh.material.map) continue;
      mesh.material.color.set(detail === 'low' ? tint.generic : tint.own);
      this.darken(b);
    }
  }

  /**
   * `moment`: only another moment of the same picture (the sensors view's smear, sprint 16e): things are put where they are then, and no map is
   * asked for, nor do the aurorae's curtains move on.
   */
  update(
    frame: MapFrame,
    { surfaceDetail, bareGround }: Pick<ViewSnapshot, 'surfaceDetail' | 'bareGround'>,
    moment = false,
  ): void {
    const { world, origin } = frame;
    const clouds = !bareGround;
    if (!moment) {
      this.surfaces.begin();
      const seenAt = performance.now();
      this.phase = auroraPhase(this.phase, frame.t - this.lastT, (seenAt - this.lastSeen) / 1000);
      this.lastT = frame.t;
      this.lastSeen = seenAt;
    }
    if (surfaceDetail !== this.detail) this.retint(surfaceDetail);
    setObjectPositionAt(this.light, world, this.sunIndex, origin);
    for (const f of this.fills) setObjectPositionAt(f.light, world, f.index, origin);
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i]!;
      const mesh = b.mesh;
      mesh.visible = frame.sphereShown[i] === 1;
      if (!mesh.visible) continue;
      setObjectPositionAt(mesh, world, i, origin);
      const disc = frame.discPx[i]!;
      if (b.shaped) {
        mesh.visible = disc >= SHAPE_FROM_PX;
        if (!mesh.visible) continue;
        if (mesh.geometry === this.geometry) mesh.geometry = shapeGeometry(drawnShape(b.body)!);
      }
      if (!b.requested && wantsTexture(disc)) this.requestTexture(b, surfaceDetail);
      if (b.surface && b.requested) {
        // The setting may have changed.
        if (surfaceDetail === 'low') {
          if (b.skin) this.wearGeneric(b);
        } else if (!b.skin) this.wearOwn(b, b.surface);
      }
      const o = bodyOrientation(b.body, frame.t);
      basis.makeBasis(
        bx.set(o.x.x, o.x.y, o.x.z),
        by.set(o.y.x, o.y.y, o.y.z),
        bz.set(o.z.x, o.z.y, o.z.z),
      );
      mesh.quaternion.setFromRotationMatrix(basis);
      if (b.skin) {
        const ground = this.showSky(b, clouds, frame.t);
        if (!moment && inView(frame, i)) {
          // The clouds first: what is seen of a world from afar.
          if (b.cover && clouds) this.surfaces.see(b.cover.skin, 2 * disc);
          if (ground) this.surfaces.see(b.skin, 2 * disc);
        }
      }
      this.showAurora(
        b,
        this.eyes[i] ?? frame.camera.position,
        2 * disc >= AURORA_PX &&
          surfaceDetail !== 'low' &&
          (clouds || !b.surface) &&
          inView(frame, i),
      );
      b.clouds?.rotation.set(0, cloudDrift(frame.t), 0);
      if (b.litRings && !this.real)
        lightRings(b.litRings, mesh, frame.camera.position, AMBIENT_INTENSITY, this.lights);
    }
  }

  /** For the debug handle: each body's texture state and the orientation drawn (S8b smoke). */
  debug(id: string) {
    const b = this.bodies.find((x) => x.body.id === id);
    if (!b) return null;
    const child = (name: string) => b.mesh.children.find((c) => c.name === name);
    const surface = bodyStyle(b.body).surface;
    return {
      requested: b.requested,
      textured: b.mesh.material.map !== null,
      /** The material's colour: the tint, or white under a body's own map (S13-29). */
      color: `#${b.mesh.material.color.getHexString()}`,
      /** The light's colour, the star's (S13-29). */
      light: `#${this.light.color.getHexString()}`,
      /** The companion stars' lights (S16b-4). */
      fills: this.fills.map(({ index, light }) => ({
        id: this.bodies[index]!.body.id,
        color: `#${light.color.getHexString()}`,
        intensity: light.intensity,
        position: light.position.toArray(),
      })),
      quaternion: b.mesh.quaternion.toArray(),
      /** Each extra: absent, made, or shown (its map loaded). */
      rings: child('rings')?.visible ?? null,
      clouds: child('clouds')?.visible ?? null,
      atmosphere: child('atmosphere') ? true : null,
      /** The magnetic poles of the rings of its aurorae drawn now, none to two, as directions on the map; null for a body without, or not yet asked. */
      aurorae: b.aurora?.drawn() ?? null,
      /** The generic map it wears when it has none of its own (S8b-8, S15-34; sprint 16d). */
      generic: surface.texture || surface.plain || b.skin ? null : surface.generic,
      /** Whether it is drawn in a shape of its own, as a minor body. */
      shaped: b.mesh.geometry !== this.geometry,
      /** What its ground adds to Lambert's light: dust, open water (sprint 16d's step 8). */
      ground: Object.keys(b.mesh.material.defines ?? {}).filter((k) => /GROUND|WATER/.test(k)),
      /** The atmosphere shell's colour and haze, as styled (S15-35). */
      atmosphereStyle: this.atmosphereOf(b),
      nightLights:
        !b.skin &&
        b.mesh.material instanceof MeshLambertMaterial &&
        b.mesh.material.emissiveMap !== null,
    };
  }

  /** For the debug handle: a body's own surface, or null if it has none (sprint 16d). */
  skin(id: string) {
    const b = this.bodies.find((x) => x.body.id === id);
    if (!b?.surface) return null;
    const { cover, sky, surface: input, skin, mesh } = b;
    return {
      input,
      skin,
      sky,
      clouds: cover?.skin ?? null,
      cloudsShown: cover?.shell.mesh.visible ?? false,
      groundShown: mesh.material.visible,
    };
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.geometry.dispose();
    this.wind?.dispose();
    this.disposed = true;
    for (const b of this.bodies) {
      this.takeCloudsOff(b);
      b.aurora?.dispose();
      if (b.skin) this.surfaces.remove(b.skin);
      b.mesh.material.dispose();
      if (b.mesh.geometry !== this.geometry) b.mesh.geometry.dispose();
      b.ringStrip?.dispose();
      for (const c of b.mesh.children) {
        if (c instanceof Mesh) {
          (c.material as Material).dispose();
          if (c.geometry !== this.geometry) c.geometry.dispose();
        }
      }
    }
  }
}
