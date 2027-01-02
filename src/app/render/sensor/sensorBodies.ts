import {
  AddEquation,
  CustomBlending,
  GLSL3,
  HalfFloatType,
  Mesh,
  MeshLambertMaterial,
  NearestFilter,
  OneFactor,
  OneMinusSrcAlphaFactor,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  Vector3,
  WebGLRenderTarget,
  type Vector4,
  type Color,
  type WebGLRenderer,
} from 'three';
import {
  fallsOn,
  hiddenOver,
  hiddenShare,
  mostHidden,
  shadowAt,
  type Ball,
} from '../../../foundation/math/shadows';
import { addScaled, dot, norm, scale, sub, type Vec3 } from '../../../foundation/math/vec3';
import {
  BAND_RANGES,
  hides,
  hidesAll,
  momentsOf,
  pixelAngleOf,
  pointFlux,
  SENSOR_GRID,
  sunlight,
  thermalRadiance,
  turnPixels,
  type Bands,
  type View,
} from '../../../model/sensing';
import type { Body, BodyId, BodySystem } from '../../../model/system/body';
import { bodyOrientation } from '../../../model/system/orientation';
import type { SurfaceDetail } from '../../store/settings';
import { bodyStyle, meanReflectance, RINGS_BY_ID } from '../bodyStyle';
import type { BodyTextures } from '../bodyTextures';
import { BodyLayer, type BodyMesh } from '../layers/BodyLayer';
import { createMapFrame, updateFrameBodies, type MapFrame } from '../mapFrame';
import { drawnReach, SHAPE_FROM_PX } from '../minorBody';
import { ringLight, ringShare, stripAlpha } from '../planetRings';
import { MOST_CASTERS } from '../shadows';
import { MAP_LIFT } from '../starMaterial';
import type { SurfaceTextures } from '../surfaceTextures';
import { AROUND, AROUND_OF, aroundSize } from './halo';
import { HeatBodies, starsHeat } from './heatBodies';
import { PointCovers, type Cover } from './pointCovers';
import {
  angleBetweenBases,
  inPicture,
  lookAt,
  placeIn,
  seenTurned,
  type Placed,
  type SensorFrame,
} from './sensorFrame';

/**
 * What the picture's numbers are: the brightest lit ground in view is about this, as float16s hold 65,504 at the most, and
 * down to a 10¹⁰th of this.
 */
const BRIGHT = 4096;
/** What is brighter than anything a float16 holds (a star beside its planets) is drawn as this. */
const TOO_BRIGHT = 60_000;
/** …and what is over this is a star, in the picture's units: its map makes it uneven, and no lit ground comes near. */
export const STAR_OVER = 2 * BRIGHT;
/** Body radii: from farther away than this a body is drawn as from here, through a narrower view, so that float32s on the GPU can tell its hills. */
const NEAR_ENOUGH = 500;
/** The mean light of the Sun's map, which every star wears, once it is greyed (`desaturateMap`): measured. */
const STAR_MAP_MEAN = 0.361 * MAP_LIFT;

/**
 * At how many moments of an exposure a body that moves is drawn at the most: so many that they cost as much as this many whole pictures
 * (the plan's 8 moments), so a small disc gets more of them than one that fills the view; and never more than `MOST_MOMENTS`. Both are for the time it
 * takes, and a smear that would need more shows its steps.
 */
const MOST_PICTURES = 8;
const MOST_MOMENTS = 256;
/** The most pixels that any map is round its equator (the real Earth's). Ground that turns by less than one of them, however large, looks the same but for a shift of less than that. */
const MAP_ACROSS = 4096;
/**
 * Into how many straight parts a body's way through an exposure is taken. An hour is the longest, and a moon at 2.46 radii of a world as dense as the
 * Earth, and itself, where a nearer one would be pulled apart (Roche's limit; Schlichting & Chang 2011), goes some 66° in it: each part then misses its arc by 0.3% of the orbit's radius.
 */
const PARTS = 8;

/** What hides less of a star than this from everywhere on a body casts no shadow on it: Venus before the Sun, as the Earth has it, hides 0.001. */
const LEAST_HIDDEN = 1.5e-3;
/** km: planets smaller than this shade nothing but their own moons and rings. */
const SHADING_PLANET = 1000;

/** Where a picture is taken from: a place by a body, km. */
export interface Stand {
  body: BodyId;
  r: Vec3;
}

/** The time that light is gathered for (sprint 16e's step 14), up to the picture's own. */
export interface Shutter {
  seconds: number;
  /** Where the ship is at a time. The telescope points at its target all the while (S16e-19). */
  from: (t: number) => Stand;
  /** Pixels: how far a thing may go between two moments (`momentsOf`). */
  step: number;
}

/** A point of a trail; `lit` is how much of its light it has there over what it has on the mean: less in a shadow. */
interface TrailPoint {
  x: number;
  y: number;
  lit: number;
}

/** A body too small to show a disc, where it is in the picture. */
export interface SeenPoint {
  id: BodyId;
  x: number;
  y: number;
  /** W/m² at the telescope in each band. */
  flux: Bands;
  star: boolean;
  /** Its radius, pixels. */
  disc: number;
  /** Pixels that it goes in the exposure; and, if it is smeared, where it is at evenly spread moments of it, each with an even share of its light: `hidden` ones are left out. */
  moved: number;
  trail: { of: number; at: TrailPoint[] } | null;
}

/** What was made of a body in this picture, for the debug handle. */
export type Seen = {
  id: BodyId;
  as: 'disc' | 'point' | 'hidden';
  /** Pixels that it, or its ground, moves in the exposure, and at how many moments of it it was drawn. */
  moved: number;
  moments: number;
  /** Of a disc: what was taken to stand in its stars' light, the largest first. */
  shadedBy: BodyId[];
  /** Of its stars' light, the share that reaches it. */
  lit: number;
} & Omit<Placed, 'depth'>;

/** A scene to draw: the discs are in the layer. */
export interface SensorView {
  frame: SensorFrame;
  points: SeenPoint[];
  /** What the points hide of the discs behind them. */
  covers: Cover[];
  seen: Seen[];
  /** How many of the picture's units a W/m²/sr is. */
  unit: number;
  /** Whether any disc is off the picture, all of it or a part, near enough to shed light into it (`AROUND`). */
  beyond: boolean;
  /**
   * W/m²/sr in each band of a star that shows a disc, in the picture or beside it: more than the picture can hold (`STAR_OVER`). Null without one.
   */
  star: Bands | null;
  /** W/m²/sr in each band: no lit ground or star shown as a disc is brighter than this… */
  brightest: Bands;
  /** …and no ground than this. */
  ground: Bands;
  /** What `unit` is when the picture is to hold the ground, and not a star (`look`'s `forStar`). */
  groundUnit: number;
}

/** A part of a picture: x, y, width, height. */
type Box = [number, number, number, number];

/** A disc to draw. */
interface Disc {
  i: number;
  /** At the picture's time. */
  placed: Placed;
  /** km. */
  reach: number;
  /** In the picture itself, at some time of the exposure. */
  inside: boolean;
  /** `Ways.told`. */
  told: number;
  /** All of it is behind another all the while: nothing of it is drawn. */
  behind: boolean;
  /** Where it was last drawn. */
  box: Box;
}

/** Where every body is at evenly spread times of an exposure (`PARTS`), from the ship and in the picture, and how many pixels each moves. */
interface Ways {
  at: Vec3[][];
  placed: (Placed & { near: boolean })[][];
  /** How it is turned to the ship (`seenTurned`); null for what is far from the picture. */
  turned: (readonly Vec3[] | null)[][];
  moved: number[];
  /** The same as its picture can tell: its ground's turning in the smallest parts of its map (`MAP_ACROSS`) once those are wider than a pixel. */
  told: number[];
  /** How many pixels the shadows on it move, or for blurred ones, how many parts of their blur. */
  swept: number[];
}

const sum = (a: Bands, b: Bands): Bands => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a: Bands, k: number): Bands => [a[0] * k, a[1] * k, a[2] * k];
const most = (a: Bands, b: Bands): Bands => [
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.max(a[2], b[2]),
];
const DARK: Bands = [0, 0, 0];
const setColour = (c: Color, [r, g, b]: Bands, k: number, most = TOO_BRIGHT): void => {
  const held = (x: number) => Math.min(most, x * k);
  c.setRGB(held(r), held(g), held(b));
};
/** The angle at `from` between two places. */
const angleAt = (from: Vec3, a: Vec3, b: Vec3): number => {
  const [u, v] = [sub(a, from), sub(b, from)];
  return Math.acos(Math.min(1, Math.max(-1, dot(u, v) / (norm(u) * norm(v)))));
};
const HERE: Vec3 = { x: 0, y: 0, z: 0 };

/**
 * Every body as a telescope's light has it (sprint 16e): W/m²/sr per band, times `SensorView.unit`. The spheres, maps and shaders are the map's, by a
 * `BodyLayer` with real units on; here each gets its own stars' true light, and its own camera, so that two bodies
 * far apart are each as sharp as one. They are drawn from the farthest to the nearest, each over what is behind it.
 *
 * **Smear** (step 14): a body that moves or turns by more than `SMEAR_FROM` in the exposure is drawn by itself at several moments of it, and their mean
 * is put over what is behind it, with the mean of what it hides. So what stands still is drawn once, and a small moon's long trail costs little.
 * The mean of two that move one before the other is right but for where both are smeared at once.
 *
 * **Shadows** (step 14e): each body is drawn with what may stand in its stars' light as it is then (`shade`, `../shadows.ts`), at each moment of a smear too. One too small for a
 * disc loses the mean over its ball (`litOf`), and takes away what it hides of a disc behind it (`covers`). In heat there are none yet.
 *
 * Left out: light from a third world. A world's brightest neighbour, its planet or the brightest of its moons, does shed light on it (`shine`): less if that is itself in a
 * shadow, and no matter what stands between the two.
 */
export class SensorBodies {
  private readonly system: BodySystem;
  private readonly frame: MapFrame;
  private readonly layer: BodyLayer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera();
  private readonly means: Bands[];
  /** The stars, by index, in the order of the layer's lights. */
  private readonly stars: number[];
  private readonly children: number[][];
  /** What may ever shade a body: the stars, the planets, and its own planet with all its moons. */
  private readonly shaders: number[][];
  private readonly covers = new PointCovers();
  /** Off for checks alone: then nothing shades or covers another. */
  shadowed = true;
  /** One body at a time, smoothed at its edges, with how much of what is behind it it hides. */
  private readonly one = single();
  /** The same for the picture's surroundings, which are drawn small. */
  private readonly oneAround = single();
  /** The mean of one body's moments; only as large as the picture once there is any smear. */
  private readonly mean = flat();
  private readonly laid: { scene: Scene; camera: OrthographicCamera; material: RawShaderMaterial };
  /** Made when a thermal picture is first wanted. */
  private heat: HeatBodies | null = null;
  /** …and whether the one that `look` last made is one, and its time. */
  private thermal = false;
  private t = 0;
  /** What `look` was last asked: each moment of the exposure is posed from it. */
  private asked!: {
    t: number;
    stand: Stand;
    target: BodyId;
    view: View;
    width: number;
    detail: SurfaceDetail;
    shutter: Shutter | null;
  };
  /** The time that the layer's bodies are posed at. */
  private posedAt = NaN;
  /** By `order`, this frame: where from the ship, and the light of each star there. */
  private at: Vec3[] = [];
  private lights: Bands[][] = [];

  constructor(system: BodySystem, textures: BodyTextures, surfaces: SurfaceTextures) {
    this.system = system;
    this.frame = createMapFrame(system);
    this.layer = new BodyLayer(this.scene, this.frame, system, textures, surfaces, true);
    this.means = this.layer.bodies.map((b) =>
      meanReflectance(
        b.body,
        b.tint.own,
        !!b.surface || !!bodyStyle(b.body).surface.texture,
        b.sky,
        b.makeup,
      ),
    );
    const { indexOf, order } = this.frame;
    this.stars = [indexOf[system.rootId]!, ...this.layer.fills.map((f) => f.index)];
    this.children = order.map(() => []);
    order.forEach((id, i) => {
      const parent = system.bodies[id]!.parentId;
      if (parent !== null) this.children[indexOf[parent]!]!.push(i);
    });
    const planetOf = (i: number): number => {
      for (;;) {
        const { parentId } = this.body(i);
        if (parentId === null || this.body(indexOf[parentId]!).star) return i;
        i = indexOf[parentId]!;
      }
    };
    const planets = order.map((_, i) => planetOf(i));
    this.shaders = planets.map((mine, i) => {
      if (this.body(i).star) return [];
      return planets.flatMap((its, k) => {
        const { star, radius } = this.body(k);
        const may = star || its === mine || (its === k && radius >= SHADING_PLANET);
        return may && k !== i ? [k] : [];
      });
    });
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { uOne: { value: this.one.texture }, uShare: { value: 1 } },
      vertexShader:
        'in vec3 position;\nvoid main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `precision highp float;
uniform highp sampler2D uOne;
uniform float uShare;
layout( location = 0 ) out highp vec4 outColor;
void main() { outColor = uShare * texelFetch( uOne, ivec2( gl_FragCoord.xy ), 0 ); }`,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new Mesh(new PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    this.laid = {
      scene: new Scene().add(quad),
      camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1),
      material,
    };
  }

  private body = (i: number): Body => this.layer.bodies[i]!.body;

  private ball = (i: number, at: readonly Vec3[] = this.at): Ball => ({
    r: at[i]!,
    radius: this.body(i).radius,
  });

  /** The largest of what shades any of a body, out to its `reach`, from any of its stars: at the most as many as the shader takes. */
  private castersOf(i: number): number[] {
    if (!this.shadowed) return [];
    const reach = this.reachOf(i);
    const here = this.at[i]!;
    return this.shaders[i]!.filter((k) => {
      const other = this.ball(k);
      return this.stars.some((s) => {
        if (s === k) return false;
        const star = this.ball(s);
        const shadow = shadowAt(star, other, here);
        return (
          fallsOn(shadow, reach) &&
          mostHidden(star, other, Math.max(shadow.beyond - reach, 1)) >= LEAST_HIDDEN
        );
      });
    })
      .sort((a, b) => this.body(b).radius - this.body(a).radius)
      .slice(0, MOST_CASTERS);
  }

  /** The share of one star's light that others leave a body, on the mean over its ball. */
  private leftOf(i: number, s: number, at: readonly Vec3[] = this.at): number {
    let left = 1;
    if (!this.shadowed) return left;
    for (const k of this.shaders[i]!)
      if (k !== s) left *= 1 - hiddenOver(this.ball(s, at), this.ball(k, at), this.ball(i, at));
    return left;
  }
  /** …and of all its stars' together, by their green light. */
  private litOf(i: number, at: readonly Vec3[] = this.at): number {
    if (this.thermal || this.body(i).star) return 1;
    let [all, left] = [0, 0];
    this.stars.forEach((s, k) => {
      const light = this.lights[i]![k]![1];
      all += light;
      left += light * this.leftOf(i, s, at);
    });
    return all > 0 ? left / all : 1;
  }

  /**
   * How far the shadows on a body go in the picture while everything goes from one place to another: pixels, or for one whose edge is soft over more than a few
   * of them, quarters of that edge.
   */
  private sweepOf(i: number, from: readonly Vec3[], to: readonly Vec3[], { disc }: Placed): number {
    const { radius } = this.body(i);
    const reach = this.reachOf(i);
    const scaled = disc / radius;
    const sight = scale(to[i]!, 1 / norm(to[i]!));
    let most = 0;
    for (const s of this.stars)
      for (const k of this.shaders[i]!) {
        if (k === s) continue;
        const a = shadowAt(this.ball(s, from), this.ball(k, from), from[i]!);
        const b = shadowAt(this.ball(s, to), this.ball(k, to), to[i]!);
        if (!fallsOn(a, reach, b)) continue;
        if (mostHidden(this.ball(s, to), this.ball(k, to), Math.max(b.beyond - reach, 1)) < LEAST_HIDDEN) continue; // prettier-ignore
        const way = sub(b.aside, a.aside);
        const across = norm(addScaled(way, sight, -dot(way, sight)));
        // It crosses no more than all that there is.
        const gone = Math.min(across, 2 * reach) * scaled;
        most = Math.max(most, gone / Math.max(1, ((b.penumbra - b.umbra) * scaled) / 4));
      }
    return most;
  }

  /** W/m² in each band at body `to`, from the lit ball of body `from`. */
  private shed(from: number, to: number): Bands {
    const here = this.at[to]!;
    return this.flux(from, here);
  }
  /** W/m² in each band at a place, from a body as a point; `shaded`: with what it loses in others' shadows. */
  private flux(i: number, from: Vec3, shaded = true): Bands {
    if (this.thermal) return this.warmthFrom(i, from);
    const { radius, star } = this.body(i);
    const at = this.at[i]!;
    const distance = norm(sub(at, from));
    if (star) return times(surfaceOf(star.temperature), Math.PI * (radius / distance) ** 2);
    const { rings } = this.body(i);
    let all = DARK;
    this.stars.forEach((s, k) => {
      const light = times(this.lights[i]![k]!, shaded ? this.leftOf(i, s) : 1);
      const phase = angleAt(at, this.at[s]!, from);
      const body = { radius, reflectance: this.means[i]! };
      all = sum(all, pointFlux(body, light, phase, distance));
      if (!rings) return;
      const [sheet, toEye] = this.ringLight(this.layer.bodies[i]!, this.at[s]!, from);
      const tint = ringLight(rings, this.body(i).id in RINGS_BY_ID).mean;
      const area = (Math.PI * (rings.outer ** 2 - rings.inner ** 2) * toEye) / distance ** 2;
      all = sum(
        all,
        times(light.map((e, b) => e * tint[b]!) as unknown as Bands, (sheet * area) / Math.PI),
      );
    });
    return all;
  }

  /** The same of what it gives off, in the thermal sensor's band, which is the first. Rings are left out: they are far colder than what they go round. */
  private warmthFrom(i: number, from: Vec3): Bands {
    const { radius, star } = this.body(i);
    const way = sub(from, this.at[i]!);
    const light = star
      ? starsHeat(star.temperature)
      : this.heat!.mean(this.layer.bodies[i]!, this.means[i]!, this.t, way);
    return [light * Math.PI * (radius / norm(way)) ** 2, 0, 0];
  }

  /** What a planet's rings give back of a star's light (`ringShare`), and the cosine they are seen at. */
  private ringLight(
    { body, mesh }: BodyMesh,
    star: Vec3,
    eye: Vec3,
  ): [share: number, toEye: number] {
    const at = this.at[this.frame.indexOf[body.id]!]!;
    const p = pole.set(0, 1, 0).applyQuaternion(mesh.quaternion);
    const cosine = (to: Vec3) => {
      const way = sub(to, at);
      return dot(way, p) / norm(way);
    };
    const [s, e] = [cosine(star), cosine(eye)];
    const phase = angleAt(at, star, eye);
    const { opticalDepth, kind } = body.rings!;
    const share = ringShare(
      opticalDepth,
      Math.abs(s),
      Math.abs(e),
      s * e > 0,
      phase,
      kind === 'bright',
    );
    return [share, Math.abs(e)];
  }

  /** Puts every body where it is at a time, as seen from a place, and says how the telescope then looks. */
  private place(t: number, stand: Stand): SensorFrame {
    const { frame, system } = this;
    this.t = t;
    updateFrameBodies(frame, system, t);
    const { world, order, indexOf } = frame;
    const from = 3 * indexOf[stand.body]!;
    const { r } = stand;
    frame.origin = {
      x: world[from]! + r.x,
      y: world[from + 1]! + r.y,
      z: world[from + 2]! + r.z,
    };
    // Taken from the body it is by, as positions from the star lose the metres.
    this.at = order.map((_, i) => ({
      x: world[3 * i]! - world[from]! - r.x,
      y: world[3 * i + 1]! - world[from + 1]! - r.y,
      z: world[3 * i + 2]! - world[from + 2]! - r.z,
    }));
    const { target, view, width } = this.asked;
    return lookAt(this.at[indexOf[target]!]!, view, width);
  }

  /** Poses the layer's spheres for bodies placed in a picture: where each one's camera is, and which way it is turned. */
  private pose(
    looks: SensorFrame,
    placed: readonly (Placed | undefined)[],
    discs: readonly number[],
    moment: boolean,
  ): void {
    const { frame, layer } = this;
    frame.camera.width = looks.width;
    frame.camera.height = SENSOR_GRID;
    layer.eyes = placed.map((p, i) => {
      return p && scale(looks.forward, p.depth - nearer(p.depth, this.body(i).radius));
    });
    frame.sphereShown.fill(0);
    for (const i of discs) {
      const { x, y, disc } = placed[i]!;
      frame.sphereShown[i] = 1;
      frame.discPx[i] = Math.min(disc, 1e6);
      frame.screenX[i] = x;
      frame.screenY[i] = SENSOR_GRID - y;
      // Close by, its middle can be behind: what is asked of this is only whether it is seen.
      frame.depth[i] = 1;
    }
    layer.update(frame, { surfaceDetail: this.asked.detail, bareGround: false }, moment);
    for (const { mesh } of layer.bodies) mesh.visible = false;
    this.posedAt = this.t;
  }

  /** One body at a moment of the exposure: how the telescope looks then, and where it is in the picture. */
  private moment(t: number, i: number): { frame: SensorFrame; placed: Placed } {
    const looks = this.place(t, this.asked.shutter!.from(t));
    const placed: (Placed | undefined)[] = this.at.map(() => undefined);
    const p = (placed[i] = placeIn(looks, this.at[i]!, this.body(i).radius));
    this.pose(looks, placed, [i], true);
    return { frame: looks, placed: p };
  }
  /** All of them back at the picture's own time, if they aren't. */
  private backToNow(): void {
    const { t, stand } = this.asked;
    if (this.posedAt === t) return;
    const looks = this.place(t, stand);
    const placed = this.at.map((at, i) => placeIn(looks, at, this.body(i).radius));
    this.pose(
      looks,
      placed,
      this.discs.map((d) => d.i),
      true,
    );
  }

  /**
   * How far everything goes in the picture during an exposure that ends at the picture's time, by where it is at evenly spread times of it, the last being that
   * time: null if nothing in view or near it moves by more than `SMEAR_FROM`. Leaves the bodies placed elsewhere.
   */
  private follow(reaches: readonly number[], shutter: Shutter): Ways | null {
    const { t, stand, view } = this.asked;
    if (!(shutter.seconds > 0)) return null;
    const ways: Omit<Ways, 'moved' | 'told' | 'swept'> = { at: [], placed: [], turned: [] };
    const see = (k: number) => {
      const when = k === PARTS ? t : t - shutter.seconds * (1 - k / PARTS);
      const looks = this.place(when, k === PARTS ? stand : shutter.from(when));
      ways.at[k] = this.at;
      ways.placed[k] = this.at.map((at, i) => {
        const p = placeIn(looks, at, this.body(i).radius);
        return { ...p, near: inPicture(looks, p, this.across(p, i, reaches) + AROUND) };
      });
      ways.turned[k] = this.at.map((at, i) =>
        ways.placed[k]![i]!.near ? seenTurned(bodyOrientation(this.body(i), when), at) : null,
      );
    };
    const movedBy = (ks: readonly number[]): { px: number; told: number }[] =>
      this.at.map((_, i) => {
        const along = ks.map((k) => ways.placed[k]![i]!);
        if (!along.some((p) => p.near)) return { px: 0, told: 0 };
        const { radius } = this.body(i);
        const target = this.frame.indexOf[this.asked.target]!;
        let [moved, turn] = [0, 0];
        for (let n = 1; n < ks.length; n++) {
          const [a, b] = [along[n - 1]!, along[n]!];
          turn += angleBetweenBases(ways.turned[ks[n - 1]!]![i]!, ways.turned[ks[n]!]![i]!);
          if (!(a.depth > 0 && b.depth > 0 && a.disc < Infinity && b.disc < Infinity)) continue;
          // The target is where the telescope points, but for rounding.
          const way = i === target ? 0 : Math.hypot(b.x - a.x, b.y - a.y);
          moved += way + Math.abs(b.disc - a.disc);
        }
        const last = along.at(-1)!;
        if (last.disc < SHAPE_FROM_PX) return { px: moved, told: moved };
        const wide = 2 * Math.asin(Math.min(1, radius / last.distance));
        const ground = turnPixels(turn, view, wide);
        const part = this.layer.bodies[i]!.shaped ? 1 : (last.disc * 2 * Math.PI) / MAP_ACROSS;
        return { px: moved + ground, told: moved + ground / Math.max(1, part) };
      });
    const sweptBy = (ks: readonly number[]): number[] =>
      this.at.map((_, i) => {
        const shows = (k: number) => ways.placed[k]![i]!.near && ways.placed[k]![i]!.disc >= SHAPE_FROM_PX; // prettier-ignore
        if (this.thermal || !this.shadowed || !ks.some(shows)) return 0;
        let all = 0;
        for (let n = 1; n < ks.length; n++) {
          const [a, b] = [ks[n - 1]!, ks[n]!];
          all += this.sweepOf(i, ways.at[a]!, ways.at[b]!, ways.placed[b]![i]!);
        }
        return all;
      });
    see(0);
    see(PARTS);
    const still = (px: number) => momentsOf(px, 1, 2) === 1;
    if (movedBy([0, PARTS]).every(({ told }) => still(told)) && sweptBy([0, PARTS]).every(still))
      return null;
    const all = Array.from({ length: PARTS + 1 }, (_, k) => k);
    all.slice(1, -1).forEach(see);
    const moved = movedBy(all);
    return {
      ...ways,
      moved: moved.map((m) => m.px),
      told: moved.map((m) => m.told),
      swept: sweptBy(all),
    };
  }

  /** What `follow` says of another exposure of the picture that `look` last worked out. */
  private ifTaken(shutter: Shutter): Ways | null {
    this.posedAt = NaN;
    return this.follow(
      this.frame.order.map((_, i) => this.reachOf(i)),
      shutter,
    );
  }
  /** Whether anything would be smeared by an exposure of this long, in the picture that `look` last worked out. */
  wouldSmear = (shutter: Shutter): boolean => this.ifTaken(shutter) !== null;
  /** Pixels that some bodies would go in it at the most, as far as can be told: 0 if nothing goes over `SMEAR_FROM`, and for stars, which aren't smeared. */
  wouldGo(shutter: Shutter, ids: readonly BodyId[]): number {
    const told = this.ifTaken(shutter)?.told;
    const of = (id: BodyId) =>
      this.system.bodies[id]!.star ? 0 : (told?.[this.frame.indexOf[id]!] ?? 0);
    return Math.max(0, ...ids.map(of));
  }

  /** Pixels from the middle of a body to the end of all that is drawn of it. */
  private across = ({ disc }: Placed, i: number, reaches: readonly number[]): number =>
    (disc * reaches[i]!) / this.body(i).radius;

  /** Where a point is at evenly spread moments of the exposure, but for those at which a disc hides it. */
  private trailOf(i: number, ways: Ways, discs: readonly number[]): SeenPoint['trail'] {
    const moments = momentsOf(ways.moved[i]!, this.asked.shutter!.step, MOST_MOMENTS);
    if (moments === 1) return null;
    const at: TrailPoint[] = [];
    for (let n = 0; n < moments; n++) {
      const along = ((n + 0.5) / moments) * PARTS;
      const k = Math.floor(along);
      const [a, b] = [ways.placed[k]![i]!, ways.placed[k + 1]![i]!];
      if (!(a.depth > 0 && b.depth > 0)) continue;
      const between = (body: number): Vec3 => {
        const [u, v] = [ways.at[k]![body]!, ways.at[k + 1]![body]!];
        return addScaled(u, sub(v, u), along - k);
      };
      const here = between(i);
      if (discs.some((d) => d !== i && hides(between(d), this.body(d).radius, here))) continue;
      const mix = (u: number, v: number) => u + (v - u) * (along - k);
      const places = this.at.map((_, body) => body === i || this.shaders[i]!.includes(body) ? between(body) : HERE); // prettier-ignore
      at.push({ x: mix(a.x, b.x), y: mix(a.y, b.y), lit: this.litOf(i, places) });
    }
    const mean = at.reduce((sum, p) => sum + p.lit, 0) / (at.length || 1);
    return { of: moments, at: at.map((p) => ({ ...p, lit: mean > 0 ? p.lit / mean : 1 })) };
  }
  /** Of a point, the share of its stars' light that reaches it in an exposure, on the mean. */
  private litIn(i: number, ways: Ways | null): number {
    if (!ways) return this.litOf(i);
    return ways.at.slice(1).reduce((sum, at) => sum + this.litOf(i, at), 0) / PARTS;
  }

  /** Each point less what nearer ones hide of it: a planet before its star, as seen from far off. Two that leave a trail aren't looked at. */
  private beforeEachOther(points: readonly SeenPoint[]): SeenPoint[] {
    const { indexOf } = this.frame;
    return points.map((p) => {
      const at = this.at[indexOf[p.id]!]!;
      const far = norm(at);
      let left = 1;
      for (const q of points) {
        if (q === p || p.trail || q.trail) continue;
        if (Math.hypot(p.x - q.x, p.y - q.y) >= p.disc + q.disc) continue;
        const by = this.at[indexOf[q.id]!]!;
        if (norm(by) >= far) continue;
        // Their discs are in pixels, and so is how far they are apart.
        left *= 1 - hiddenShare(p.disc, q.disc, Math.hypot(p.x - q.x, p.y - q.y));
      }
      return left < 1 ? { ...p, flux: times(p.flux, left) } : p;
    });
  }

  /**
   * Works out a picture from a place at a time: which bodies show a disc, which are points and which are behind another, each one's light, and
   * asks for the maps it needs. `thermal`: by the heat they give off (`HeatBodies`), in the first band, and no light of their stars. `shutter`: the
   * exposure that ends then, for its smear; without one all is as it stands. Brightness and what hides what are as they are at its end. `forStar`: the
   * picture is to hold a star's true light, and not just more than any ground's.
   */
  look(
    t: number,
    ship: Vec3,
    parent: BodyId,
    target: BodyId,
    view: View,
    width: number,
    detail: SurfaceDetail,
    thermal = false,
    shutter: Shutter | null = null,
    forStar = false,
  ): SensorView {
    const { frame, layer, system } = this;
    const { order } = frame;
    this.thermal = thermal;
    if (thermal) this.heat ??= new HeatBodies(system);
    const stand = { body: parent, r: ship };
    this.asked = { t, stand, target, view, width, detail, shutter };
    const reaches = order.map((_, i) => this.reachOf(i));
    const ways = shutter && this.follow(reaches, shutter);
    const looks = this.place(t, stand);
    this.lights = order.map((_, i) =>
      this.stars.map((s) =>
        s === i ? DARK : sunlight(this.body(s).star!, norm(sub(this.at[s]!, this.at[i]!))),
      ),
    );
    const placed = this.at.map((at, i) => placeIn(looks, at, this.body(i).radius));
    /** Whether a body is in the picture, or this near it, at the end of the exposure or at any time of it. */
    const comes = (i: number, near: number) => {
      const there = (p: Placed, disc: boolean) =>
        inPicture(looks, p, (disc ? this.across(p, i, reaches) : 0) + near);
      const disc = placed[i]!.disc >= SHAPE_FROM_PX;
      return there(placed[i]!, disc) || (ways?.placed.some((at) => there(at[i]!, disc)) ?? false);
    };
    const discs = order
      .map((_, i) => i)
      .filter((i) => placed[i]!.disc >= SHAPE_FROM_PX && comes(i, AROUND));
    /** Stars stand still: theirs is a light that is known by being too bright (`STAR_OVER`), which the mean of several would not be. */
    const movedOf = (i: number, as: 'moved' | 'told' = 'moved') =>
      this.body(i).star ? 0 : (ways?.[as][i] ?? 0);
    /**
     * Whether another has all of a body behind it from the beginning of the exposure to its end: by a little less than a ball, as it is drawn of flat pieces. A star
     * is drawn where it stands at the end, so it is that alone that counts for one: a ship in a low orbit has it in sight at other times, and elsewhere.
     */
    const behind = (i: number) =>
      discs.some(
        (k) =>
          k !== i &&
          !layer.bodies[k]!.shaped &&
          [this.at, ...((!this.body(i).star && ways?.at) || [])].every((at) =>
            hidesAll(at[k]!, 0.99 * this.body(k).radius, at[i]!, reaches[i]!),
          ),
      );
    this.pose(looks, placed, discs, false);
    this.discs = discs
      .map((i) => ({
        i,
        placed: placed[i]!,
        reach: reaches[i]!,
        inside: comes(i, 0),
        told: movedOf(i, 'told') + (ways?.swept[i] ?? 0),
        behind: behind(i),
        box: [0, 0, 0, 0] as Box,
      }))
      .sort((a, b) => b.placed.distance - a.placed.distance);

    let points: SeenPoint[] = [];
    const covers: Cover[] = [];
    const seen: Seen[] = [];
    order.forEach((id, i) => {
      const { x, y, distance, disc } = placed[i]!;
      const note = (as: Seen['as'], moved: number, moments = 1) => {
        const casters = thermal || as !== 'disc' ? [] : this.castersOf(i);
        const shadedBy = casters.map((k) => order[k]!);
        seen.push({ id, as, x, y, distance, disc, moved, moments, shadedBy, lit: this.litOf(i) });
      };
      const at = this.at[i]!;
      const hidden = discs.some((k) => k !== i && hides(this.at[k]!, this.body(k).radius, at));
      if (discs.includes(i)) return comes(i, 0) && note(hidden ? 'hidden' : 'disc', movedOf(i));
      if (disc >= SHAPE_FROM_PX || !comes(i, AROUND)) return;
      const trail = ways && this.trailOf(i, ways, discs);
      const moved = ways?.moved[i] ?? 0;
      note(hidden ? 'hidden' : 'point', moved, trail?.of);
      if (trail ? trail.at.length === 0 : hidden) return;
      const star = !!this.body(i).star;
      const flux = thermal || star ? this.flux(i, HERE) : times(this.flux(i, HERE, false), this.litIn(i, ways)); // prettier-ignore
      points.push({ id, x, y, flux, star, disc, moved, trail });
      // In heat not yet: nothing in its picture is to change before shadows cool the ground there too.
      if (thermal || !this.shadowed) return;
      for (const p of trail?.at ?? [{ x, y }])
        covers.push({ x: p.x, y: p.y, disc, share: 1 / (trail?.of ?? 1) });
    });
    if (!thermal && this.shadowed) points = this.beforeEachOther(points);

    // The light there is to hold: the target's own when it is a star, else the lit ground's.
    let ground = DARK;
    let stars = DARK;
    for (const { i } of this.discs) {
      const { star } = this.body(i);
      if (star)
        stars = most(
          stars,
          thermal ? [starsHeat(star.temperature), 0, 0] : surfaceOf(star.temperature),
        );
      else if (thermal)
        ground = most(ground, [this.heat!.brightest(layer.bodies[i]!, this.means[i]!, t), 0, 0]);
      else ground = most(ground, times(this.lights[i]!.reduce(sum, DARK), 1 / Math.PI));
    }
    const sky = pixelAngleOf(view) ** 2;
    const unitFor = (isStar: boolean) => {
      let reference = isStar ? stars : ground;
      for (const p of points)
        if (p.star === isStar) reference = most(reference, times(p.flux, 1 / sky));
      return BRIGHT / (Math.max(...reference) || Math.max(...stars) || 1);
    };
    return {
      frame: looks,
      points,
      covers,
      seen,
      unit: unitFor(forStar || !!system.bodies[target]!.star),
      groundUnit: unitFor(false),
      beyond: this.discs.some(({ placed: now, i }) => {
        const within = (p: Placed) => {
          const r = this.across(p, i, reaches);
          // Nearer than its middle's plane, it may be anywhere.
          return (
            p.depth > 0 &&
            p.x - r >= 0 &&
            p.x + r <= width &&
            p.y - r >= 0 &&
            p.y + r <= SENSOR_GRID
          );
        };
        return !(within(now) && (ways?.placed.every((at) => within(at[i]!)) ?? true));
      }),
      star: Math.max(...stars) > 0 ? stars : null,
      brightest: most(ground, stars),
      ground,
    };
  }
  private discs: Disc[] = [];

  /** km: how far from its middle anything drawn of a body is. */
  private reachOf(i: number): number {
    const body = this.body(i);
    return Math.max(
      1.02 * drawnReach(body),
      1.1 * (body.radius + body.atmosphereHeight),
      // Over the deepest air shell, and the highest aurora.
      body.atmosphereHeight > 0 ? 1.3 * body.radius : 0,
      body.rings?.outer ?? 0,
    );
  }

  /** Draws what `look` found into a picture of the grid's size, which it clears first. */
  draw(renderer: WebGLRenderer, view: SensorView, to: WebGLRenderTarget): void {
    const inside = this.discs.filter((d) => d.inside);
    this.lay(renderer, view, inside, to, this.one, { scale: 1, x: 0, y: 0 });
    if (inside.length > 0) this.covers.draw(renderer, to, view.covers);
  }

  /**
   * The same with what is around it, out to `AROUND` pixels, an 8th as large (`aroundSize`): what the halo of things off the picture is made
   * from. In the picture itself it isn't used, so it holds only what goes past its edges.
   */
  drawAround(renderer: WebGLRenderer, view: SensorView, to: WebGLRenderTarget): void {
    const { width, height } = aroundSize(view.frame.width);
    if (to.width !== width || to.height !== height) to.setSize(width, height);
    const at = { scale: 1 / AROUND_OF, x: AROUND / AROUND_OF, y: AROUND / AROUND_OF };
    this.lay(renderer, view, this.discs, to, this.oneAround, at);
  }

  /** Draws discs over one another, by a picture's frame made smaller by `at.scale` and moved by `at.x` and `at.y` of its pixels. */
  private lay(
    renderer: WebGLRenderer,
    view: SensorView,
    discs: readonly Disc[],
    to: WebGLRenderTarget,
    one: WebGLRenderTarget,
    at: { scale: number; x: number; y: number },
  ): void {
    const { width, height } = to;
    renderer.setRenderTarget(to);
    renderer.clear();
    const fit = (t: WebGLRenderTarget) => {
      if (t.width !== width || t.height !== height) t.setSize(width, height);
    };
    fit(one);
    const { t, shutter } = this.asked;
    for (const d of discs) {
      if (d.behind) continue;
      // How many of its moments cost a picture.
      const [, , w, h] = boxOf(...this.scaled(d.placed, d, at), width, height);
      const most = Math.min(
        MOST_MOMENTS,
        Math.floor((MOST_PICTURES * width * height) / (w * h || 1)),
      );
      const moments = shutter
        ? momentsOf(d.told * at.scale, Math.max(1, shutter.step * at.scale), most)
        : 1;
      if (one === this.one) {
        const noted = view.seen.find((s) => s.id === this.body(d.i).id);
        if (noted) noted.moments = moments;
      }
      if (moments === 1) {
        this.backToNow();
        this.drawOne(renderer, view.frame, view.unit, d, d.placed, one, at);
        this.put(renderer, one, to, d.box, 1, OneMinusSrcAlphaFactor);
        continue;
      }
      const { mean } = this;
      fit(mean);
      renderer.setRenderTarget(mean);
      renderer.clear();
      if (this.heat) this.heat.sharing = true;
      const all: Box = [width, height, 0, 0];
      for (let k = 0; k < moments; k++) {
        const then = this.moment(t - shutter!.seconds * (1 - (k + 0.5) / moments), d.i);
        const [, reach] = this.scaled(then.placed, d, { scale: 1, x: 0, y: 0 });
        if (!inPicture(then.frame, then.placed, reach + AROUND)) continue;
        this.drawOne(renderer, then.frame, view.unit, d, then.placed, one, at);
        const [x, y, w, h] = d.box;
        if (w * h === 0) continue;
        this.put(renderer, one, mean, d.box, 1 / moments, OneFactor);
        all[0] = Math.min(all[0], x);
        all[1] = Math.min(all[1], y);
        all[2] = Math.max(all[2], x + w);
        all[3] = Math.max(all[3], y + h);
      }
      if (this.heat) this.heat.sharing = false;
      const [x0, y0, x1, y1] = all;
      if (x1 > x0)
        this.put(renderer, mean, to, [x0, y0, x1 - x0, y1 - y0], 1, OneMinusSrcAlphaFactor);
    }
  }

  /** Where a body is in a picture made smaller and moved, and how far what is drawn of it reaches there, pixels. */
  private scaled(
    p: Placed,
    { i, reach }: Disc,
    at: { scale: number; x: number; y: number },
  ): [Placed, number] {
    const placed = {
      ...p,
      x: at.x + p.x * at.scale,
      y: at.y + p.y * at.scale,
      disc: p.disc * at.scale,
    };
    return [placed, (placed.disc * reach) / this.body(i).radius];
  }

  /** Puts a part of one picture over or onto another, `share` of its light. */
  private put(
    renderer: WebGLRenderer,
    from: WebGLRenderTarget,
    to: WebGLRenderTarget,
    box: Box,
    share: number,
    behind: typeof OneFactor | typeof OneMinusSrcAlphaFactor,
  ): void {
    const { material, scene, camera } = this.laid;
    material.uniforms['uOne']!.value = from.texture;
    material.uniforms['uShare']!.value = share;
    material.blendDst = behind;
    to.scissorTest = true;
    to.scissor.set(...box);
    renderer.setRenderTarget(to);
    renderer.render(scene, camera);
    to.scissorTest = false;
    to.scissor.set(0, 0, to.width, to.height);
  }

  /** Draws one body by itself, as the layer has it posed, and says which part of the picture it is in (`Disc.box`). */
  private drawOne(
    renderer: WebGLRenderer,
    frame: SensorFrame,
    unit: number,
    d: Disc,
    full: Placed,
    one: WebGLRenderTarget,
    at: { scale: number; x: number; y: number },
  ): void {
    const { layer, camera } = this;
    const { width, height } = one;
    const { forward, right, up } = frame;
    const focal = frame.focal * at.scale;
    // Where the line of sight is, from the middle, in halves of the size.
    const aside = (2 * (at.x + (frame.width / 2) * at.scale)) / width - 1;
    const above = (2 * (at.y + (SENSOR_GRID / 2) * at.scale)) / height - 1;
    camera.matrixAutoUpdate = false;
    const { i, reach } = d;
    const [placed, over] = this.scaled(full, d, at);
    const b = layer.bodies[i]!;
    const { radius } = b.body;
    const depth = nearer(placed.depth, radius);
    const eye = layer.eyes[i]!;
    camera.matrix.set(
      right.x,
      up.x,
      -forward.x,
      eye.x,
      right.y,
      up.y,
      -forward.y,
      eye.y,
      right.z,
      up.z,
      -forward.z,
      eye.z,
      0,
      0,
      0,
      1,
    );
    camera.matrixWorldNeedsUpdate = true;
    const longer = depth / placed.depth;
    const f = focal * (longer > 0 && longer < 1 ? longer : 1);
    // Nothing is nearer than its ground, whatever else of it may be.
    const near = Math.max(
      depth - reach,
      depth < placed.depth ? 0 : 0.3 * (placed.distance - radius),
      1e-4 * radius,
    );
    const far = Math.max(depth, 0) + reach;
    camera.projectionMatrix.set(
      (2 * f) / width,
      0,
      -aside,
      0,
      0,
      (2 * f) / height,
      -above,
      0,
      0,
      0,
      -(far + near) / (far - near),
      (-2 * far * near) / (far - near),
      0,
      0,
      -1,
      0,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();

    if (this.thermal) this.heat!.put(b, this.means[i]!, this.t, unit);
    else {
      this.light(i, unit);
      this.shade(i, frame, eye, placed.depth / focal);
    }
    d.box = boxOf(placed, over, width, height);
    one.scissor.set(...d.box);
    b.mesh.visible = !this.thermal;
    renderer.setRenderTarget(one);
    renderer.clear();
    renderer.render(this.thermal ? this.heat!.scene : this.scene, camera);
    b.mesh.visible = false;
  }

  /** Sets every light and every glow for the body about to be drawn. */
  private light(i: number, unit: number): void {
    const { layer, at } = this;
    const b = layer.bodies[i]!;
    const { material } = b.mesh;
    const { star, rings, parentId } = b.body;
    if (star) {
      setColour(
        material.color,
        surfaceOf(star.temperature),
        unit / (material.map ? STAR_MAP_MEAN : 1),
        // Its map goes up to `MAP_LIFT`: past what a float16 holds it would be infinite, and nothing after that a number.
        TOO_BRIGHT / MAP_LIFT,
      );
      return;
    }
    const lights = this.lights[i]!;
    layer.lights.forEach((light, k) => {
      light.intensity = 1;
      setColour(light.color, lights[k]!, unit);
    });
    const parent = parentId === null ? -1 : this.frame.indexOf[parentId]!;
    const near = [parent, ...this.children[i]!].filter((k) => k >= 0 && !this.body(k).star);
    let best = DARK;
    layer.shine.position.set(0, 0, 0);
    for (const k of near) {
      const light = this.shed(k, i);
      if (light[1] <= best[1]) continue;
      best = light;
      const { x, y, z } = at[k]!;
      layer.shine.position.set(x, y, z);
    }
    setColour(layer.shine.color, best, unit);
    if (material instanceof MeshLambertMaterial && material.emissiveMap)
      material.emissive.setScalar(Math.min(TOO_BRIGHT, b.emits * unit));
    // A generated world's (`createHazeShell`) goes by the lights themselves.
    const starlight = b.air?.material.uniforms['uStarlight'];
    if (starlight) setColour(starlight.value as Color, lights[0]!, unit);
    b.aurora?.setUnit(unit);
    if (rings && b.rings) {
      const { by } = ringLight(rings, b.body.id in RINGS_BY_ID);
      this.stars.forEach((s, k) => {
        const share = this.ringLight(b, at[s]!, HERE)[0] / Math.PI;
        const own = lights[k]!.map((v, c) => v * share * by[c]!) as unknown as Bands;
        setColour(layer.shadows!.uniforms.uRingLit.value[k]!, own, unit / stripAlpha(rings));
      });
      b.rings.material.color.setRGB(1, 1, 1);
    }
  }

  /** Says what stands in the light of the body about to be drawn, as all of them are at the moment drawn. `pixel`: km, how large one is there. */
  private shade(i: number, { right, up, forward }: SensorFrame, eye: Vec3, pixel: number): void {
    const u = this.layer.shadows!.uniforms;
    const b = this.layer.bodies[i]!;
    /** In the camera's frame: worked out here, as a shader's numbers would lose the kilometres. */
    const put = (to: Vector4, k: number) => {
      const r = sub(this.at[k]!, eye);
      to.set(dot(r, right), dot(r, up), -dot(r, forward), this.body(k).radius);
    };
    this.stars.forEach((s, k) => put(u.uStarBalls.value[k]!, s));
    put(u.uOwnBall.value, i);
    if (!this.shadowed) u.uOwnBall.value.w = 0;
    const casters = this.castersOf(i);
    casters.forEach((k, n) => put(u.uCasters.value[n]!, k));
    u.uCasting.value = casters.length;
    const { rings } = b.body;
    const strip = rings?.kind === 'bright' && b.rings?.visible ? b.rings.material.map : null;
    u.uRingStrip.value = strip;
    // Faint ones take no light to speak of, and are drawn thicker than they are.
    u.uRingSpan.value.set(0, 0, 0, 0);
    if (!rings || !strip || !this.shadowed) return;
    const p = pole.set(0, 1, 0).applyQuaternion(b.mesh.quaternion);
    u.uRingPole.value.set(dot(p, right), dot(p, up), -dot(p, forward));
    const { inner, outer } = RINGS_BY_ID[b.body.id] ?? rings;
    u.uRingSpan.value.set(inner, outer, (strip.image as { width: number }).width, pixel);
  }

  dispose(): void {
    this.covers.dispose();
    this.heat?.dispose();
    this.layer.dispose();
    this.one.dispose();
    this.oneAround.dispose();
    this.mean.dispose();
    this.laid.material.dispose();
    (this.laid.scene.children[0] as Mesh).geometry.dispose();
  }
}

const flat = (): WebGLRenderTarget =>
  new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthBuffer: false,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
const single = (): WebGLRenderTarget => {
  const t = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 4,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
  t.scissorTest = true;
  return t;
};
const pole = new Vector3();
/** How far away a body is drawn from, along the line of sight. */
const nearer = (depth: number, radius: number): number => Math.min(depth, NEAR_ENOUGH * radius);

/** W/m²/sr in each band of a star's own surface. Worked out once for each. */
function surfaceOf(temperature: number): Bands {
  let light = surfaces.get(temperature);
  if (!light) {
    const [r, g, b] = BAND_RANGES;
    light = [
      thermalRadiance(temperature, r),
      thermalRadiance(temperature, g),
      thermalRadiance(temperature, b),
    ];
    surfaces.set(temperature, light);
  }
  return light;
}
const surfaces = new Map<number, Bands>();

/** The pixels that a body can be in, within the picture: x, y, width, height. */
function boxOf({ x, y, depth }: Placed, reach: number, width: number, height: number): Box {
  // A view from close by stretches what is off its middle.
  const r = 1.3 * reach + 4;
  if (!(depth > 0 && r < 4 * height)) return [0, 0, width, height];
  const from = (v: number, end: number) => Math.min(end, Math.max(0, Math.floor(v)));
  const [x0, x1] = [from(x - r, width), from(x + r, width)];
  const [y0, y1] = [from(y - r, height), from(y + r, height)];
  return [x0, y0, x1 - x0, y1 - y0];
}
