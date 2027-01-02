import {
  ClampToEdgeWrapping,
  DataTexture,
  FloatType,
  FrontSide,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  Quaternion,
  RedFormat,
  RepeatWrapping,
  RGBAFormat,
  RGFormat,
  Scene,
  ShaderMaterial,
  Vector3,
  type MeshLambertMaterial,
  type Texture,
} from 'three';
import type { Vec3 } from '../../../foundation/math/vec3';
import {
  allSunlight,
  HEAT_RANGE,
  HEAT_STEPS,
  HOURS,
  KELVIN_TABLE,
  KELVINS,
  RADIANCE_LOGS,
  RADIANCE_TABLE,
  radianceAt,
  STEFAN,
  sunwardOf,
  thermalRadiance,
  towardsEdge,
  warmthAt,
  warmthOf,
  type Sunward,
  type Warmth,
} from '../../../model/sensing';
import { halfOf, kelvinOf, type HeatMap } from '../../../model/surface/heat';
import type { BodySystem } from '../../../model/system/body';
import { starOf } from '../../../model/surface/input';
import { WATER_BLUE } from '../bodyLight';
import { realBond, RINGS_BY_ID } from '../bodyStyle';
import type { BodyMesh } from '../layers/BodyLayer';
import { ringLight } from '../planetRings';

/**
 * `radianceAt` and `kelvinAt` of `model/sensing/heatScale.ts`, and `towardsEdge` of its `warmth.ts`, by the same tables, which
 * `heatTables` makes: change both together (`test/smoke/shaders.mjs` compares them).
 */
export const HEAT = /* glsl */ `
uniform highp sampler2D uRadiances;
uniform highp sampler2D uKelvins;
float fromTable( const in highp sampler2D table, const in float x ) {
  float at = clamp( x, 0.0, 1.0 ) * ${(HEAT_STEPS - 1).toFixed(1)};
  int k = min( int( at ), ${HEAT_STEPS - 2} );
  return mix( texelFetch( table, ivec2( k, 0 ), 0 ).r, texelFetch( table, ivec2( k + 1, 0 ), 0 ).r, at - float( k ) );
}
float radianceAt( const in float kelvin ) {
  return exp( fromTable( uRadiances, ( log( kelvin ) - ${Math.log(KELVINS[0]).toFixed(7)} ) / ${Math.log(KELVINS[1] / KELVINS[0]).toFixed(7)} ) );
}
float kelvinAt( const in float radiance ) {
  if ( ! ( radiance > 0.0 ) ) return ${KELVINS[0].toFixed(1)};
  return exp( fromTable( uKelvins, ( log( radiance ) - ( ${RADIANCE_LOGS[0].toFixed(5)} ) ) / ${(RADIANCE_LOGS[1] - RADIANCE_LOGS[0]).toFixed(5)} ) );
}
float towardsEdge( const in float cosine ) {
  return pow( 0.75 * ( cosine + 0.6666667 ), 0.25 );
}
`;

const line = (values: Float32Array): DataTexture => {
  const t = new DataTexture(values, values.length, 1, RedFormat, FloatType);
  t.needsUpdate = true;
  return t;
};
/** The tables that `HEAT` reads, as its uniforms. Free both textures. */
export const heatTables = () => ({
  uRadiances: { value: line(RADIANCE_TABLE) },
  uKelvins: { value: line(KELVIN_TABLE) },
});

/** How a body's map tells where its water is: `bodyLight.ts` reads it so too. */
const WATER = { none: 0, alpha: 1, colour: 2 } as const;

const VERTEX = /* glsl */ `
varying vec2 vPlace;
varying vec3 vUp;
varying vec3 vOut;
varying vec3 vEye;
void main() {
  vPlace = uv;
  vUp = normal;
  vec4 seen = modelViewMatrix * vec4( position, 1.0 );
  vOut = normalMatrix * normal;
  vEye = - seen.xyz;
  gl_Position = projectionMatrix * seen;
}`;

const FRAGMENT = /* glsl */ `
${HEAT}
uniform sampler2D uWarmth;
uniform float uNoon;
uniform int uWater;
uniform sampler2D uMap;
uniform bool uCovered;
uniform bool uClosed;
uniform sampler2D uCover;
uniform float uDrift;
uniform bool uMelts;
uniform sampler2D uMelt;
uniform float uMeltMost;
uniform float uUnit;
varying vec2 vPlace;
varying vec3 vUp;
varying vec3 vOut;
varying vec3 vEye;
void main() {
  vec3 up = normalize( vUp );
  float cosine = clamp( dot( normalize( vOut ), normalize( vEye ) ), 0.0, 1.0 );
  // A sphere's own axes: +Y is its north, and +Z 90° west.
  float hour = atan( - up.z, up.x ) - uNoon;
  float latitude = asin( clamp( up.y, -1.0, 1.0 ) );
  vec3 kelvin = textureLod( uWarmth, vec2( hour / 6.283185307 + 0.5, latitude / 3.141592654 + 0.5 ), 0.0 ).rgb;
  float light;
  float ground;
  if ( uClosed ) light = ground = radianceAt( kelvin.b * towardsEdge( cosine ) );
  else {
    float water = 0.0;
    if ( uWater == ${WATER.alpha} ) water = 1.0 - texture2D( uMap, vPlace ).a;
    if ( uWater == ${WATER.colour} ) {
      vec3 c = texture2D( uMap, vPlace ).rgb;
      water = smoothstep( ${WATER_BLUE[0].toFixed(3)}, ${WATER_BLUE[1].toFixed(3)}, c.b / max( c.r + c.g + c.b, 1e-4 ) );
    }
    light = mix( radianceAt( kelvin.r ), radianceAt( kelvin.g ), water );
    ground = light;
    if ( uMelts ) {
      vec2 melt = texture2D( uMelt, vPlace ).rg;
      ground *= 1.0 - melt.r;
      light = ground + melt.g * uMeltMost;
    }
    if ( uCovered ) {
      // As the map's clouds hide what is under them (\`cloudMaterial.ts\`).
      float hidden = texture2D( uCover, vPlace - vec2( uDrift, 0.0 ) ).g;
      hidden = 1.0 - pow( 1.0 - min( hidden, 0.999 ), 0.5 + 0.5 / max( cosine, 0.3 ) );
      light = mix( light, radianceAt( kelvin.b ), hidden );
      ground = mix( ground, radianceAt( kelvin.b ), hidden );
    }
  }
  gl_FragColor = vec4( min( vec2( light, ground ) * uUnit, 60000.0 ), 0.0, 1.0 );
}`;

/** Something all of one light, W/m²/sr: a star, or rings, through their strip's alpha. */
const EVEN_FRAGMENT = /* glsl */ `
uniform float uLight;
uniform bool uStrip;
uniform sampler2D uMap;
varying vec2 vPlace;
void main() {
  gl_FragColor = vec4( uLight, uStrip ? uLight : 0.0, 0.0, uStrip ? texture2D( uMap, vPlace ).a : 1.0 );
}`;

/** Something measured again only once its star has moved by this much (rad) north or south, or its light by this share. */
const STAR_MOVED = 0.01;
const LIGHT_CHANGED = 0.01;

interface Kept {
  warmth: Warmth;
  sun: Sunward;
  bond: number;
  texture: DataTexture | null;
}
interface Melt {
  heat: HeatMap;
  /** Its share of each pixel, and its radiance times that, over `most`; null if none of the ground is molten. */
  texture: DataTexture | null;
  /** W/m²/sr. */
  most: number;
}

/**
 * Every body in a thermal camera's light (sprint 16e's step 13): the spheres and maps of `BodyLayer`, worn by a material that gives off heat and
 * nothing else. Its own scene, in which one body at a time is put, as `SensorBodies` draws them. How hot each is comes from `warmthOf`, as
 * a table by latitude and hour.
 *
 * The light is in the picture's first channel, and in the second all of it but the stars' and lava's, for the automatic exposure (step 14c). Sunlight that a body sends back is left out: it is fainter than the heat of all that is over some
 * 70 K, and what is colder than that no telescope here sees in this band.
 */
export class HeatBodies {
  readonly scene = new Scene();
  private readonly system: BodySystem;
  private readonly tables = heatTables();
  private readonly kept = new Map<string, Kept>();
  /**
   * While the moments of one exposure are drawn (`SensorBodies`): all of them have the temperatures that were worked out for its end, by the hour and
   * the latitude, and only the hour goes on. In an hour, the longest exposure, a place's temperature at a given hour changes by next to nothing.
   */
  sharing = false;
  private readonly melts = new Map<string, Melt>();
  private readonly ground: ShaderMaterial;
  private readonly even: ShaderMaterial;
  private readonly rings: ShaderMaterial;
  private readonly ball = new Mesh();
  private readonly sheet = new Mesh();

  constructor(system: BodySystem) {
    this.system = system;
    this.ground = new ShaderMaterial({
      uniforms: {
        ...this.tables,
        uWarmth: { value: null },
        uNoon: { value: 0 },
        uWater: { value: WATER.none },
        uMap: { value: null },
        uCovered: { value: false },
        uClosed: { value: false },
        uCover: { value: null },
        uDrift: { value: 0 },
        uMelts: { value: false },
        uMelt: { value: null },
        uMeltMost: { value: 0 },
        uUnit: { value: 1 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: FrontSide,
    });
    const even = () =>
      new ShaderMaterial({
        uniforms: { uLight: { value: 0 }, uStrip: { value: false }, uMap: { value: null } },
        vertexShader:
          'varying vec2 vPlace;\nvoid main() { vPlace = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader: EVEN_FRAGMENT,
      });
    this.even = even();
    this.rings = even();
    for (const m of [this.ball, this.sheet]) {
      m.frustumCulled = false;
      this.scene.add(m);
    }
  }

  /** What a body's warmth is now, worked out anew only when its star has moved. */
  private of(b: BodyMesh, reflectance: readonly number[], t: number, disc: boolean): Kept {
    const { id } = b.body;
    const key = `${id}/${disc ? 'disc' : 'point'}`;
    const sun = sunwardOf(this.system, id, t);
    // How much of all its star's light it sends back is taken from what it sends back of the visible.
    const bond =
      realBond(id) ?? Math.min(0.95, (reflectance[0]! + reflectance[1]! + reflectance[2]!) / 3);
    const before = this.kept.get(key);
    if (before && this.sharing) {
      before.sun = { ...before.sun, longitude: sun.longitude };
      return before;
    }
    if (
      before &&
      Math.abs(before.sun.latitude - sun.latitude) < STAR_MOVED &&
      Math.abs(before.sun.distance / sun.distance - 1) < LIGHT_CHANGED / 2 &&
      Math.abs(before.bond - bond) < 1e-6 &&
      (Number.isFinite(sun.day) || Math.abs(before.sun.longitude - sun.longitude) < STAR_MOVED)
    ) {
      before.sun = { ...before.sun, longitude: sun.longitude };
      return before;
    }
    before?.texture?.dispose();
    const kept: Kept = {
      warmth: warmthOf(this.system, id, sun, bond, disc ? 'disc' : 'point'),
      sun,
      bond,
      texture: null,
    };
    this.kept.set(key, kept);
    return kept;
  }

  /** W/m²/sr: the brightest that any of a disc may be. */
  brightest(b: BodyMesh, reflectance: readonly number[], t: number): number {
    const melt = this.meltOf(b);
    return Math.max(
      radianceAt(this.of(b, reflectance, t, true).warmth.hottest),
      melt?.texture ? melt.most : 0,
    );
  }

  /**
   * W/m²/sr: the mean over the disc that a body shows from a place, by the ways to the viewer and the star in its own axes. Half the ground is taken for
   * water where there are seas, and clouds cover `closed` of it; melt is left out.
   */
  mean(b: BodyMesh, reflectance: readonly number[], t: number, toEye: Vec3): number {
    const { warmth, sun } = this.of(b, reflectance, t, false);
    const { body, sky } = b;
    back.copy(b.mesh.quaternion).invert();
    eye.set(toEye.x, toEye.y, toEye.z).applyQuaternion(back).normalize();
    aside.set(0, 1, 0).cross(eye);
    if (aside.lengthSq() < 1e-6) aside.set(1, 0, 0);
    aside.normalize();
    over.crossVectors(eye, aside);
    const water = this.waterOf(b) === WATER.none ? 0 : 0.5;
    const closed = body.id === 'earth' ? EARTHS_CLOUDS : (sky?.closed ?? 0);
    let sum = 0;
    const [rounds, turns] = [6, 16];
    for (let i = 0; i < rounds; i++) {
      // Even shares of the disc.
      const r = Math.sqrt((i + 0.5) / rounds);
      for (let k = 0; k < turns; k++) {
        const way = (2 * Math.PI * (k + 0.5 * (i % 2))) / turns;
        place
          .copy(eye)
          .multiplyScalar(Math.sqrt(1 - r * r))
          .addScaledVector(aside, r * Math.cos(way))
          .addScaledVector(over, r * Math.sin(way));
        const hour = Math.atan2(-place.z, place.x) - sun.longitude;
        const latitude = Math.asin(Math.min(1, Math.max(-1, place.y)));
        const at = (which: 0 | 1 | 2) => warmthAt(warmth, hour, latitude, which);
        if (warmth.closed) sum += radianceAt(at(2) * towardsEdge(Math.sqrt(1 - r * r)));
        else
          sum +=
            (1 - closed) * ((1 - water) * radianceAt(at(0)) + water * radianceAt(at(1))) +
            closed * radianceAt(at(2));
      }
    }
    return sum / (rounds * turns);
  }

  private waterOf({ body, skin }: BodyMesh): (typeof WATER)[keyof typeof WATER] {
    if (body.id === 'earth') return WATER.colour;
    return skin ? WATER.alpha : WATER.none;
  }

  private meltOf({ body, skin }: BodyMesh): Melt | null {
    const heat = skin?.worn?.map.heat;
    if (!heat) return null;
    const before = this.melts.get(body.id);
    if (before?.heat === heat) return before;
    before?.texture?.dispose();
    const made = meltOf(heat);
    this.melts.set(body.id, made);
    return made;
  }

  /** Puts a body in the scene, as `BodyLayer` has placed it. `unit` is the picture's units for 1 W/m²/sr. */
  put(b: BodyMesh, reflectance: readonly number[], t: number, unit: number): void {
    const { ball, sheet, ground } = this;
    const { star, rings, parentId, id } = b.body;
    for (const m of [ball, sheet]) {
      m.position.copy(b.mesh.position);
      m.quaternion.copy(b.mesh.quaternion);
      m.scale.copy(b.mesh.scale);
    }
    ball.geometry = b.mesh.geometry;
    sheet.visible = false;
    if (star) {
      ball.material = this.even;
      this.even.uniforms['uLight']!.value = Math.min(6e4, unit * starsHeat(star.temperature));
      return;
    }
    ball.material = ground;
    const kept = this.of(b, reflectance, t, true);
    const { warmth } = kept;
    if (!kept.texture) {
      const data = new Uint16Array(4 * warmth.rows * HOURS);
      for (let k = 0; k < data.length; k++)
        data[k] = halfOf(k % 4 === 3 ? 1 : warmth.kelvin[3 * Math.floor(k / 4) + (k % 4)]!);
      kept.texture = new DataTexture(data, HOURS, warmth.rows, RGBAFormat, HalfFloatType);
      kept.texture.wrapS = RepeatWrapping;
      kept.texture.wrapT = ClampToEdgeWrapping;
      kept.texture.magFilter = kept.texture.minFilter = LinearFilter;
      kept.texture.needsUpdate = true;
    }
    const u = ground.uniforms;
    const set = (name: string, value: unknown) => void (u[name]!.value = value);
    set('uWarmth', kept.texture);
    set('uNoon', kept.sun.longitude);
    const { map } = b.mesh.material;
    set('uWater', map && (id !== 'earth' ? b.skin?.worn : true) ? this.waterOf(b) : WATER.none);
    set('uMap', map);
    const cover = coverOf(b);
    set('uCovered', cover !== null);
    set('uCover', cover);
    set('uClosed', warmth.closed);
    set('uDrift', b.clouds ? b.clouds.rotation.y / (2 * Math.PI) : b.overhead.uDrift.value);
    const melt = this.meltOf(b);
    set('uMelts', !!melt?.texture);
    set('uMelt', melt?.texture ?? null);
    set('uMeltMost', melt?.most ?? 0);
    set('uUnit', unit);

    const strip = b.rings?.visible ? b.rings.material.map : null;
    if (!rings || !strip || !b.rings || parentId === null) return;
    // A particle that turns is at one heat all over, and as hot as its star's light makes it.
    const sent = ringLight(rings, id in RINGS_BY_ID).mean;
    const taken = 1 - (sent[0]! + sent[1]! + sent[2]!) / 3;
    const light = allSunlight(starOf(this.system, b.body).star!, kept.sun.distance);
    sheet.visible = true;
    sheet.geometry = b.rings.geometry;
    sheet.material = this.rings;
    const { uniforms } = this.rings;
    uniforms['uLight']!.value = unit * radianceAt(((taken * light) / (4 * STEFAN)) ** 0.25);
    uniforms['uStrip']!.value = true;
    uniforms['uMap']!.value = strip;
    this.rings.transparent = true;
    this.rings.depthWrite = false;
    this.rings.side = b.rings.material.side;
  }

  dispose(): void {
    for (const k of this.kept.values()) k.texture?.dispose();
    for (const m of this.melts.values()) m.texture?.dispose();
    for (const t of Object.values(this.tables)) t.value.dispose();
    for (const m of [this.ground, this.even, this.rings]) m.dispose();
  }
}

/** The share of the real Earth that clouds cover (Rossow & Schiffer 1999, Bull. Am. Meteorol. Soc. 80, 2261). */
const EARTHS_CLOUDS = 0.675;

/** W/m²/sr of a star, which is taken for a black body here too. */
export const starsHeat = (temperature: number): number => thermalRadiance(temperature, HEAT_RANGE);

const coverOf = (b: BodyMesh): Texture | null =>
  b.cover?.shell.mesh.material.map ??
  (b.clouds?.material as MeshLambertMaterial | undefined)?.alphaMap ??
  null;

/** A heat map's melt as light: mixed by its light and not by its heat, as what a pixel sees of several is their mean light. */
export function meltOf(heat: HeatMap): Melt {
  const { melt, molten, width, height } = heat;
  if (!melt || !molten) return { heat, texture: null, most: 0 };
  let most = 0;
  const glow = new Map<number, number>();
  for (const half of molten) {
    if (half === 0 || glow.has(half)) continue;
    const light = radianceAt(kelvinOf(half));
    glow.set(half, light);
    most = Math.max(most, light);
  }
  const data = new Uint16Array(2 * melt.length);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      if (!melt[at]) continue;
      // The map's first row is the north.
      const to = 2 * ((height - 1 - y) * width + x);
      const share = melt[at]! / 255;
      data[to] = halfOf(share);
      data[to + 1] = halfOf((share * glow.get(molten[at]!)!) / most);
    }
  const texture = new DataTexture(data, width, height, RGFormat, HalfFloatType);
  texture.wrapS = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return { heat, texture, most };
}

const back = new Quaternion();
const eye = new Vector3();
const aside = new Vector3();
const over = new Vector3();
const place = new Vector3();
