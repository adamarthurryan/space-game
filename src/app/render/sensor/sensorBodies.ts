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
  type Color,
  type WebGLRenderer,
} from 'three';
import { dot, norm, scale, sub, type Vec3 } from '../../../foundation/math/vec3';
import {
  BAND_RANGES,
  hides,
  pixelAngleOf,
  pointFlux,
  SENSOR_GRID,
  sunlight,
  thermalRadiance,
  type Bands,
  type View,
} from '../../../model/sensing';
import type { Body, BodyId, BodySystem } from '../../../model/system/body';
import type { SurfaceDetail } from '../../store/settings';
import { bodyStyle, meanReflectance, RINGS_BY_ID } from '../bodyStyle';
import type { BodyTextures } from '../bodyTextures';
import { BodyLayer, type BodyMesh } from '../layers/BodyLayer';
import { createMapFrame, updateFrameBodies, type MapFrame } from '../mapFrame';
import { drawnReach, SHAPE_FROM_PX } from '../minorBody';
import { ringLight, ringShare, stripAlpha } from '../planetRings';
import { MAP_LIFT } from '../starMaterial';
import type { SurfaceTextures } from '../surfaceTextures';
import { AROUND, AROUND_OF, aroundSize } from './halo';
import { HeatBodies, starsHeat } from './heatBodies';
import { inPicture, lookAt, placeIn, type Placed, type SensorFrame } from './sensorFrame';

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

/** A body too small to show a disc, where it is in the picture. */
export interface SeenPoint {
  id: BodyId;
  x: number;
  y: number;
  /** W/m² at the telescope in each band. */
  flux: Bands;
  star: boolean;
}

/** What was made of a body in this picture, for the debug handle. */
export type Seen = { id: BodyId; as: 'disc' | 'point' | 'hidden' } & Omit<Placed, 'depth'>;

/** A scene to draw: the discs are in the layer. */
export interface SensorView {
  frame: SensorFrame;
  points: SeenPoint[];
  seen: Seen[];
  /** How many of the picture's units a W/m²/sr is. */
  unit: number;
  /** Whether any disc is off the picture, all of it or a part, near enough to shed light into it (`AROUND`). */
  beyond: boolean;
  /**
   * W/m²/sr in each band of a star that shows a disc, in the picture or beside it: more than the picture can hold (`STAR_OVER`). Null without one.
   */
  star: Bands | null;
  /** W/m²/sr in each band: no lit ground or star shown as a disc is brighter than this. */
  brightest: Bands;
}

const sum = (a: Bands, b: Bands): Bands => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a: Bands, k: number): Bands => [a[0] * k, a[1] * k, a[2] * k];
const most = (a: Bands, b: Bands): Bands => [
  Math.max(a[0], b[0]),
  Math.max(a[1], b[1]),
  Math.max(a[2], b[2]),
];
const DARK: Bands = [0, 0, 0];
const setColour = (c: Color, [r, g, b]: Bands, k: number): void => {
  const held = (x: number) => Math.min(TOO_BRIGHT, x * k);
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
 * Left out: shadows that bodies cast on each other (eclipses), and light from a third world. A world's brightest neighbour, its planet or
 * the brightest of its moons, does shed light on it (`shine`).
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
  /** One body at a time, smoothed at its edges, with how much of what is behind it it hides. */
  private readonly one = single();
  /** The same for the picture's surroundings, which are drawn small. */
  private readonly oneAround = single();
  private readonly laid: { scene: Scene; camera: OrthographicCamera; material: RawShaderMaterial };
  /** Made when a thermal picture is first wanted. */
  private heat: HeatBodies | null = null;
  /** …and whether the one that `look` last made is one, and its time. */
  private thermal = false;
  private t = 0;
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
    const material = new RawShaderMaterial({
      glslVersion: GLSL3,
      uniforms: { uOne: { value: this.one.texture } },
      vertexShader:
        'in vec3 position;\nvoid main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `precision highp float;
uniform highp sampler2D uOne;
layout( location = 0 ) out highp vec4 outColor;
void main() { outColor = texelFetch( uOne, ivec2( gl_FragCoord.xy ), 0 ); }`,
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

  /** W/m² in each band at body `to`, from the lit ball of body `from`. */
  private shed(from: number, to: number): Bands {
    const here = this.at[to]!;
    return this.flux(from, here);
  }
  /** W/m² in each band at a place, from a body as a point. */
  private flux(i: number, from: Vec3): Bands {
    if (this.thermal) return this.warmthFrom(i, from);
    const { radius, star } = this.body(i);
    const at = this.at[i]!;
    const distance = norm(sub(at, from));
    if (star) return times(surfaceOf(star.temperature), Math.PI * (radius / distance) ** 2);
    const { rings } = this.body(i);
    let all = DARK;
    this.stars.forEach((s, k) => {
      const light = this.lights[i]![k]!;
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

  /**
   * Works out a picture from a place at a time: which bodies show a disc, which are points and which are behind another, each one's light, and
   * asks for the maps it needs. `thermal`: by the heat they give off (`HeatBodies`), in the first band, and no light of their stars.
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
  ): SensorView {
    const { frame, layer, system } = this;
    this.thermal = thermal;
    this.t = t;
    if (thermal) this.heat ??= new HeatBodies(system);
    updateFrameBodies(frame, system, t);
    const { world, order, indexOf } = frame;
    const from = 3 * indexOf[parent]!;
    frame.origin = {
      x: world[from]! + ship.x,
      y: world[from + 1]! + ship.y,
      z: world[from + 2]! + ship.z,
    };
    // Taken from the parent, as positions from the star lose the metres.
    this.at = order.map((_, i) => ({
      x: world[3 * i]! - world[from]! - ship.x,
      y: world[3 * i + 1]! - world[from + 1]! - ship.y,
      z: world[3 * i + 2]! - world[from + 2]! - ship.z,
    }));
    this.lights = order.map((_, i) =>
      this.stars.map((s) =>
        s === i ? DARK : sunlight(this.body(s).star!, norm(sub(this.at[s]!, this.at[i]!))),
      ),
    );
    const looks = lookAt(this.at[indexOf[target]!]!, view, width);
    const placed = this.at.map((at, i) => placeIn(looks, at, this.body(i).radius));
    const reaches = order.map((_, i) => this.reachOf(i));
    const discs = order
      .map((_, i) => i)
      .filter((i) => {
        const p = placed[i]!;
        return (
          p.disc >= SHAPE_FROM_PX &&
          inPicture(looks, p, (p.disc * reaches[i]!) / this.body(i).radius + AROUND)
        );
      });
    const inside = (i: number) =>
      inPicture(looks, placed[i]!, (placed[i]!.disc * reaches[i]!) / this.body(i).radius);

    frame.camera.width = width;
    frame.camera.height = SENSOR_GRID;
    layer.eyes = order.map((_, i) => {
      const { depth } = placed[i]!;
      return scale(looks.forward, depth - nearer(depth, this.body(i).radius));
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
    layer.update(frame, { surfaceDetail: detail, bareGround: false });
    for (const { mesh } of layer.bodies) mesh.visible = false;
    this.discs = discs
      .map((i) => ({ i, placed: placed[i]!, reach: reaches[i]!, inside: inside(i) }))
      .sort((a, b) => b.placed.distance - a.placed.distance);

    const points: SeenPoint[] = [];
    const seen: Seen[] = [];
    order.forEach((id, i) => {
      const { x, y, distance, disc } = placed[i]!;
      const note = (as: Seen['as']) => seen.push({ id, as, x, y, distance, disc });
      const at = this.at[i]!;
      const hidden = discs.some((k) => k !== i && hides(this.at[k]!, this.body(k).radius, at));
      if (discs.includes(i)) return inside(i) && note(hidden ? 'hidden' : 'disc');
      if (disc >= SHAPE_FROM_PX || !inPicture(looks, placed[i]!, AROUND)) return;
      note(hidden ? 'hidden' : 'point');
      if (!hidden) points.push({ id, x, y, flux: this.flux(i, HERE), star: !!this.body(i).star });
    });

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
    const isStar = !!system.bodies[target]!.star;
    let reference = isStar ? stars : ground;
    for (const p of points)
      if (p.star === isStar) reference = most(reference, times(p.flux, 1 / sky));
    const top = Math.max(...reference) || Math.max(...stars) || 1;
    return {
      frame: looks,
      points,
      seen,
      unit: BRIGHT / top,
      beyond: this.discs.some(({ placed: p, reach, i }) => {
        const r = (p.disc * reach) / this.body(i).radius;
        // Nearer than its middle's plane, it may be anywhere.
        return !(
          p.depth > 0 &&
          p.x - r >= 0 &&
          p.x + r <= width &&
          p.y - r >= 0 &&
          p.y + r <= SENSOR_GRID
        );
      }),
      star: Math.max(...stars) > 0 ? stars : null,
      brightest: most(ground, stars),
    };
  }
  private discs: { i: number; placed: Placed; reach: number; inside: boolean }[] = [];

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
    { frame, unit }: SensorView,
    discs: typeof this.discs,
    to: WebGLRenderTarget,
    one: WebGLRenderTarget,
    at: { scale: number; x: number; y: number },
  ): void {
    const { layer, camera } = this;
    const { width, height } = to;
    renderer.setRenderTarget(to);
    renderer.clear();
    if (one.width !== to.width || one.height !== to.height) one.setSize(to.width, to.height);
    const { forward, right, up } = frame;
    const focal = frame.focal * at.scale;
    // Where the line of sight is, from the middle, in halves of the size.
    const aside = (2 * (at.x + (frame.width / 2) * at.scale)) / width - 1;
    const above = (2 * (at.y + (SENSOR_GRID / 2) * at.scale)) / height - 1;
    camera.matrixAutoUpdate = false;
    for (const { i, placed: full, reach } of discs) {
      const placed: Placed = {
        ...full,
        x: at.x + full.x * at.scale,
        y: at.y + full.y * at.scale,
        disc: full.disc * at.scale,
      };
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
      else this.light(i, unit);
      const box = boxOf(placed, (placed.disc * reach) / radius, width, height);
      one.scissor.set(...box);
      b.mesh.visible = !this.thermal;
      renderer.setRenderTarget(one);
      renderer.clear();
      renderer.render(this.thermal ? this.heat!.scene : this.scene, camera);
      b.mesh.visible = false;
      to.scissorTest = true;
      to.scissor.set(...box);
      renderer.setRenderTarget(to);
      renderer.render(this.laid.scene, this.laid.camera);
      to.scissorTest = false;
      to.scissor.set(0, 0, to.width, to.height);
    }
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
    if (b.air) setColour(b.air.material.uniforms['uStarlight']!.value as Color, lights[0]!, unit);
    b.aurora?.setUnit(unit);
    if (rings && b.rings) {
      let all = DARK;
      this.stars.forEach((s, k) => {
        all = sum(all, times(lights[k]!, this.ringLight(b, at[s]!, HERE)[0] / Math.PI));
      });
      const { by } = ringLight(rings, b.body.id in RINGS_BY_ID);
      const own = all.map((v, k) => v * by[k]!) as unknown as Bands;
      setColour(b.rings.material.color, own, unit / stripAlpha(rings));
    }
  }

  dispose(): void {
    this.heat?.dispose();
    this.layer.dispose();
    this.one.dispose();
    this.oneAround.dispose();
    this.laid.material.dispose();
    (this.laid.scene.children[0] as Mesh).geometry.dispose();
  }
}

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
function boxOf(
  { x, y, depth }: Placed,
  reach: number,
  width: number,
  height: number,
): [number, number, number, number] {
  // A view from close by stretches what is off its middle.
  const r = 1.3 * reach + 4;
  if (!(depth > 0 && r < 4 * height)) return [0, 0, width, height];
  const from = (v: number, end: number) => Math.min(end, Math.max(0, Math.floor(v)));
  const [x0, x1] = [from(x - r, width), from(x + r, width)];
  const [y0, y1] = [from(y - r, height), from(y + r, height)];
  return [x0, y0, x1 - x0, y1 - y0];
}
