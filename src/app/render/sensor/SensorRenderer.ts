import {
  FloatType,
  HalfFloatType,
  Matrix3,
  NearestFilter,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { FILTERS, type Filter, type Sensor } from '../../../foundation/content/telescopes';
import { propagate } from '../../../foundation/orbital/propagate';
import {
  AUTO_FILL,
  autoExposure,
  autoScale,
  autoStretchOf,
  balanceOf,
  blurPixels,
  BRIGHTEST,
  cameraOf,
  BY_CHANCE,
  COUNTED_FROM,
  EFFICACY,
  electrons,
  eyepieceBrightness,
  FIRST_LOOK,
  firstLook,
  gathered,
  goesBy,
  haloOf,
  histogramOf,
  inPixels,
  inSubframes,
  kelvinAt,
  lasts,
  lightTime,
  luminanceOf,
  magnificationOf,
  noiseOfMean,
  pauseAfter,
  pixelAngleOf,
  pixelsIn,
  pointShare,
  repeats,
  roomIn,
  SENSOR_GRID,
  sharpness,
  sliceOf,
  standsOut,
  unwanted,
  wavelengthOf,
  worthOf,
  type AutoEnd,
  type Bands,
  type Depth,
  type Exposure,
  type HeatReading,
  type Histogram,
  type InView,
  type Stack,
} from '../../../model/sensing';
import { shipPointAt, type World } from '../../../model/sim/world';
import { useSettings } from '../../store/settings';
import {
  chosenOf,
  sensorShipOf,
  drawnView,
  settingsOf,
  targetOf,
  useSensors,
  viewOf,
  type SensorReading,
  type SensorsState,
  type Taking,
} from '../../store/useSensors';
import { useWorld } from '../../store/useWorld';
import { BodyTextures, browserLoader } from '../bodyTextures';
import { exposedAtOnce, registerDebug } from '../debugHandle';
import { createGlowDrawer, reallyGlows } from '../glowMaterial';
import { SurfaceTextures } from '../surfaceTextures';
import { EyePicture } from './eyePicture';
import { coreOf, SensorHalo } from './halo';
import { PointSources, type PointLightSource } from './pointSource';
import { meets, partOf, type Part } from './sensorFrame';
import { SensorBodies, STAR_OVER, type SensorView, type Shutter } from './sensorBodies';
import { BRIGHTEST_OF, mostLight, SAMPLE_OF, SensorPasses } from './sensorPasses';

/** ms between two pictures of something that doesn't change, and between two measurements of one that does. */
const REST_MS = 250;
/** ms: a picture that takes longer than this (a software renderer's) is followed by a rest as long, so that the panel still answers. */
const SLOW_MS = 50;
/** Electrons: a point's light is drawn out to where a real pixel holds less than this, a tenth of the read noise. */
const FAINT = 0.3;
/** …and for the eye, of the light of the brightest pixel: far less than a screen can show beside it. */
const FAINT_TO_EYE = 1e-5;
/** The picture's units: a star brighter than this doesn't fit in its float16s. */
const HELD = 60_000;
/** How wide the picture may be, over its height. */
const WIDEST = 4;

/** What is on the screen, as it was counted. */
interface Counted {
  seen: SensorView;
  /** Electrons of a W/m²/sr through each filter in a subframe; those of `unwanted`; and the most that is counted. */
  each: Bands;
  lost: number;
  room: number;
  /** Of the filter that has the least. */
  depth: Depth;
  stack: Stack;
}

/** An exposure that is under way. */
interface Run {
  stack: Stack;
  /** Seconds of game time: when it began, and up to when its light is in `sums`. */
  began: number;
  until: number;
  slices: number;
}

/**
 * The sensors view's picture (sprint 16e): what the chosen telescope's CCD counts of its target now, and on the screen what is made of that; or what an
 * eye at its eyepiece sees (`EyePicture`).
 * A renderer of its own, with its own canvas, which runs only while that view shows; the map's runs the clock meanwhile.
 *
 * Every picture is `SENSOR_GRID` pixels high, whatever the screen's density. What is counted is counted by the camera's own pixels (`Camera.pixel`, sprint 16e's
 * step 14b): where one of the picture's covers many, it shows their mean, and where one is wider, it is seen as such. A
 * small copy is read back four times a second, and at once when what is looked at or how is changed, for the automatic exposure and
 * stretch and the histogram.
 *
 * **Exposures take game time** (step 14d; `model/sensing/stack.ts` has the rules, and `expose` here is all that the clock has to do with them). One begins when what is
 * looked at or how is changed: a first picture is drawn, which the automatic exposure is measured from, once for all of it, and which shows a first look.
 * If that is all of the exposure, it is done. Else each further picture adds the light of the time since the one before (`advance`). What is on the screen gives way only
 * to what has as much light, so it is never empty and never grows worse by itself.
 */
export class SensorRenderer {
  private readonly renderer = new WebGLRenderer({ antialias: false });
  private readonly system: World['system'];
  private readonly textures: BodyTextures;
  private readonly glow: ReturnType<typeof createGlowDrawer>;
  private readonly surfaces: SurfaceTextures;
  private readonly bodies: SensorBodies;
  private readonly passes: SensorPasses;
  private readonly points = new PointSources();
  private readonly halo = new SensorHalo();
  private readonly eye: EyePicture;
  private readonly lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly host: HTMLElement;
  private readonly resize: ResizeObserver;
  /** Light per band; the same half blurred, and by channel; what each pixel counted; and the two small copies. */
  private readonly scene = target(HalfFloatType);
  /** …and that of what is around the picture, smaller. */
  private readonly around = target(HalfFloatType);
  private readonly half = target(HalfFloatType);
  private readonly light = target(HalfFloatType);
  /** The light over each real pixel, where those are wider than the picture's: no memory on the GPU until then. */
  private readonly binned = target(HalfFloatType);
  private readonly counts = target(HalfFloatType);
  /** Electrons gathered so far by an exposure that takes time, and the same before its last slice: no memory on the GPU until then. */
  private sums = [target(FloatType), target(FloatType)] as [WebGLRenderTarget, WebGLRenderTarget];
  private readonly brightest = target(FloatType);
  private readonly sample = target(FloatType);
  private readonly mix = new Matrix3();
  private width = 1;
  private raf = 0;
  private key: readonly unknown[] = [];
  /** How many maps had come when the last picture was drawn. */
  private worn = 0;
  private drawnAt = -Infinity;
  /** ms: the last frame, drawn or not. */
  private framedAt = performance.now();
  /** ms that the last picture held the browser up; null until the frame after it. */
  private took: number | null = 0;
  private measuredAt = -Infinity;
  private toldAt = -Infinity;
  /** What the panel has yet to be told. */
  private untold: { reading?: SensorReading; taking?: Taking } | null = null;
  /** W/m²/sr in each channel: the picture's brightest pixel. */
  private brightestLight: Bands = [0, 0, 0];
  /** Of the automatic exposure as last measured: what ended it, what it left to burn out, and the light that white goes by, if that isn't the picture's. */
  private auto: {
    end: AutoEnd;
    burns: 'star' | 'lava' | null;
    by: readonly number[] | null;
  } | null = null;
  /** Whether the picture is to hold the light of a star beside lit ground, which it can only where the exposure is as short as that asks for. */
  private forStar = false;
  /** What the exposures are of, as last measured: kept between two measurements of the same thing. */
  private plan: Stack | null = null;
  private run: Run | null = null;
  /** When the exposure on the screen ended; null while there is none that did. */
  private ended: number | null = null;
  private counted: Counted | null = null;
  private many = 1;
  private reading: SensorReading | null = null;
  /** How what is counted is shown: a change of it needs no new exposure. */
  private showing: readonly unknown[] = [];
  /** How many of the picture's units a W/m²/sr was when `brightest` was drawn. */
  private measuredUnit = 1;
  private last: { view: SensorView; points: PointLightSource[]; pointsDrawn: number } | null = null;
  /** Pictures drawn: each has its own grain. */
  private pictures = 0;
  private held: number | null = null;
  /** Seconds: what the automatic exposure last came to, which the next picture is smeared by; 0 when what is looked at has changed. */
  private automatic = 0;
  private seed = 0;

  constructor(host: HTMLElement) {
    this.host = host;
    this.system = useWorld.getState().world.system;
    const { renderer } = this;
    renderer.autoClear = false;
    renderer.setClearColor(0x000000, 0);
    const anisotropy = renderer.capabilities.getMaxAnisotropy();
    this.textures = new BodyTextures(browserLoader(), anisotropy);
    this.glow = createGlowDrawer(renderer, true);
    this.surfaces = new SurfaceTextures(anisotropy, this.glow.draw, undefined, (_, heat) =>
      reallyGlows(heat),
    );
    this.bodies = new SensorBodies(this.system, this.textures, this.surfaces);
    this.passes = new SensorPasses(renderer);
    this.eye = new EyePicture(renderer, this.passes, this.halo);
    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    host.appendChild(canvas);
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(host);
    this.fit();
    registerDebug('sensorPicture', {
      state: () => this.debug(),
      pixel: (x, y) => this.pixel(x, y),
      sum: (x, y, half) => this.sumAbout(x, y, half),
      hold: (seed) => {
        this.held = seed;
        this.key = [];
      },
      shadows: (on) => {
        this.bodies.shadowed = on;
        this.key = [];
      },
    });
  }

  private fit(): void {
    const { clientWidth, clientHeight } = this.host;
    if (clientWidth === 0 || clientHeight === 0) return;
    const width = Math.round(SENSOR_GRID * Math.min(WIDEST, clientWidth / clientHeight));
    if (width === this.width) return;
    this.width = width;
    this.renderer.setSize(width, SENSOR_GRID, false);
    for (const t of [this.scene, this.half, this.light, this.binned, this.counts])
      t.setSize(width, SENSOR_GRID);
    useSensors.getState().setAspect(width / SENSOR_GRID);
    this.halo.setSize(width);
    this.eye.setSize(width);
    const small = (t: WebGLRenderTarget, of: number) =>
      t.setSize(Math.floor(width / of), SENSOR_GRID / of);
    small(this.brightest, BRIGHTEST_OF);
    small(this.sample, SAMPLE_OF);
    this.key = [];
  }

  start(): void {
    const next = () => {
      this.raf = requestAnimationFrame(next);
      this.frame();
    };
    next();
  }

  private frame(): void {
    const { world } = useWorld.getState();
    // A load or a new game: the view makes another renderer for it.
    if (world.system !== this.system) return;
    const now = performance.now();
    this.ease(now);
    const state = useSensors.getState();
    const ship = sensorShipOf(state, world);
    const aim = targetOf(state);
    if (ship === null || aim === null) return;
    const { look, showing } = this.asked(state, ship, aim);
    this.took ??= now - this.drawnAt;
    if (state.sensor !== 'eye') {
      this.expose(state, world, look, showing, now);
      this.tell(now);
      return;
    }
    if (this.key[3] !== 'eye' && this.key.length > 0) this.eye.reset();
    this.run = null;
    this.eye.wait(now);
    const key = [...look, world.clock.t];
    const other = !same(look, this.key.slice(0, -1));
    const since = now - this.drawnAt;
    const rest = restAfter(this.took);
    const drawn = other || since >= (same(key, this.key) ? Math.max(REST_MS, rest) : rest);
    if (drawn) {
      const measure = other || now - this.measuredAt >= REST_MS;
      if (!this.drawEye(state, world, measure)) return;
      if (measure) this.measuredAt = now;
      this.drew(key, now);
    }
    // What the eye makes of it goes on changing while the picture rests.
    this.showEye(now);
  }

  private drew(key: readonly unknown[], now: number): void {
    this.key = key;
    this.worn = this.maps().worn;
    this.drawnAt = now;
    this.took = null;
  }

  /**
   * The clock's part in a counted picture: whether, in this frame, an exposure begins, goes on by the game time that has passed, or stands as it is. All else knows only of
   * stretches of time that it is given.
   */
  private expose(
    state: SensorsState,
    world: World,
    look: readonly unknown[],
    showing: readonly unknown[],
    now: number,
  ): void {
    const { t } = world.clock;
    const since = now - this.drawnAt;
    const rested = since >= restAfter(this.took ?? 0);
    const other = !same(look, this.key);
    // A map that has come shows the world as it really is: what was gathered without it is no good.
    const better = this.maps().worn !== this.worn && rested && since >= REST_MS;
    const camera = cameraOf(...sensorOf(state))!;
    const next =
      this.ended !== null &&
      this.plan !== null &&
      rested &&
      t > this.ended &&
      t >= this.ended + pauseAfter(this.plan, camera) &&
      repeats(settingsOf(state).repeat, this.plan, camera.shortest);
    if (other || better || (!this.run && next)) {
      // While a view eases from one zoom to the next, the last exposure is near enough to smear by.
      if (other && !state.gliding) {
        this.automatic = 0;
        this.plan = null;
      }
      const measure = other || better || !this.plan || now - this.measuredAt >= REST_MS;
      if (!this.begin(state, world, measure, !other && !better)) return;
      if (measure) this.measuredAt = now;
      this.drew(look, now);
      this.showing = showing;
    } else if (this.run && t > this.run.until && rested) {
      if (!this.advance(state, world, this.run, t, now)) return;
      this.drawnAt = now;
      this.took = null;
      this.showing = showing;
    } else if (!same(showing, this.showing) && this.counted) {
      this.develop(state, this.counted, true);
      this.showing = showing;
    }
  }

  /** `look` is what is looked at and how: another one is another exposure. `showing` is how what was counted is shown. */
  private asked(state: SensorsState, ship: string, aim: string) {
    const settings = settingsOf(state);
    const view = drawnView(state);
    const look = [
      ship,
      aim,
      state.telescope,
      state.sensor,
      settings.filter,
      view.field,
      ...view.offset,
      settings.exposure,
      settings.subframe,
      settings.exposure === 'auto' ? viewOf(state).region : null,
      useSensors.getState().asked,
      this.width,
      this.held,
    ];
    return { look, showing: [settings.stretch, settings.balance, settings.scale] };
  }

  /** How many maps its bodies wear, and how many more they wait for. */
  private maps(): { worn: number; awaited: number } {
    const states = Object.values(this.textures.states());
    return {
      worn: this.surfaces.arrived + states.filter((s) => s === 'loaded').length,
      awaited: this.surfaces.awaited() + states.filter((s) => s === 'pending').length,
    };
  }

  /** Whether the last picture is of what is set now, with all the maps it asked for (the smoke checks wait for that). */
  private settled(): boolean {
    const state = useSensors.getState();
    const { world } = useWorld.getState();
    const [ship, aim] = [sensorShipOf(state, world), targetOf(state)];
    if (state.gliding || ship === null || aim === null) return false;
    const { look, showing } = this.asked(state, ship, aim);
    const { worn, awaited } = this.maps();
    const { t } = world.clock;
    const upToNow =
      state.sensor === 'eye'
        ? same([...look, t], this.key)
        : same(look, this.key) &&
          same(showing, this.showing) &&
          (this.run === null || this.run.until === t);
    return upToNow && awaited === 0 && worn === this.worn;
  }

  /** A step of the way to the view that was chosen, in real time; the whole of it at once for those who asked for less motion. */
  private ease(now: number): void {
    const { gliding, stepGlide } = useSensors.getState();
    // The first step is as long as a frame, however long nothing moved.
    if (gliding) stepGlide(this.lessMotion.matches ? Infinity : (now - this.framedAt) / 1000);
    this.framedAt = now;
  }

  private showEye(now: number): void {
    // For those who asked for less motion, no burnt-out or black view: the eye is used to the light at once.
    if (this.lessMotion.matches) this.eye.settle();
    if (this.eye.changed()) this.eye.show(this.half);
    const { eye: told, setEye } = useSensors.getState();
    const { light, condition } = this.eye.reading();
    if (told !== null) {
      const same = told.condition === condition && Math.abs(told.light - light) <= 0.02 * light;
      if (same || now - this.toldAt < REST_MS) return;
    }
    this.toldAt = now;
    setEye({ light, condition });
  }

  /** What is looked through, and what follows from it: the same for all pictures of an exposure. */
  private through(state: SensorsState) {
    const { telescope, sensor } = chosenOf(state);
    const settings = settingsOf(state);
    const view = drawnView(state);
    const pixel = pixelAngleOf(view);
    /** rad: a real one of the camera's. */
    const real = cameraOf(telescope, sensor)?.pixel ?? pixel;
    /** How many of those are in one of the picture's, or how wide one is in the picture's. */
    const [many, wide] = [pixelsIn(pixel, real), Math.max(1, real / pixel)];
    const atEyepiece = sensor.id === 'eye';
    const thermal = sensor.id === 'thermal';
    /** The eye sees all three bands at once. */
    const colour = atEyepiece || settings.filter === 'colour';
    const filters: Filter[] = colour
      ? [FILTERS.red, FILTERS.green, FILTERS.blue]
      : [FILTERS[settings.filter], FILTERS[settings.filter], FILTERS[settings.filter]];
    const used = filters.slice(0, colour ? 3 : 1);
    const waves = filters.map((f) => wavelengthOf(sensor, f));
    /** The picture's channels: three in colour, and else all that the filter lets through in the first. */
    const channels = ([r, g, b]: Bands): Bands => {
      if (colour) return [r, g, b];
      const [x, y, z] = filters[0]!.bands;
      return [r * x + g * y + b * z, 0, 0];
    };
    /** Pixels: how wide the sharpest filter's blur is. */
    const blur = Math.min(
      ...waves.slice(0, used.length).map((w) => blurPixels(telescope, w, view)),
    );
    const wings = waves.map((w) => inPixels(haloOf(telescope, w), pixel));
    const finest = waves.map((w) => sharpness(telescope.aperture, w) / pixel) as [
      number,
      number,
      number,
    ];
    /** What the middle of a point comes to, over pixels `over` of the picture's wide. */
    const peak = (flux: Bands, over = 1): Bands => {
      const [a, b, c] = channels(flux);
      const of = (light: number, k: 0 | 1 | 2) =>
        (light / (over * pixel) ** 2) *
        pointShare(0, 0, finest[k] / over, inPixels(wings[k]!, over));
      return [of(a, 0), of(b, 1), of(c, 2)];
    };
    /** Electrons of a W/m²/sr through each filter. */
    const per = (exposure: Exposure) =>
      filters.map((f) => electrons(1, telescope, sensor, real, exposure, f)) as unknown as Bands;
    return { telescope, sensor, settings, view, pixel, real, many, wide, atEyepiece, thermal, colour, filters, used, waves, channels, blur, wings, finest, peak, per, target: targetOf(state)! }; // prettier-ignore
  }

  /**
   * The light of a stretch of game time that ends at `t`, as the optics leave it, in `light`, and its points, which `addPoints` then puts there. Null if there is nowhere
   * to look from.
   */
  private gather(at: Through, world: World, t: number, seconds: number) {
    const { telescope, view, pixel, colour, thermal, filters, waves, channels, blur, wings, finest } = at; // prettier-ignore
    const ship = shipPointAt(world, sensorShipOf(useSensors.getState(), world)!, t);
    if (!ship) return null;
    const shutterOf = (seconds: number): Shutter => ({
      seconds,
      from: this.standing(world, ship, t),
      step: Math.max(1, blur),
    });
    // What moves meanwhile (S16e-19): the eye has no exposure.
    const shutter = at.atEyepiece ? null : shutterOf(seconds);

    const detail = useSettings.getState().graphics.surfaceDetail;
    const seen = this.bodies.look(
      t,
      ship.state.r,
      ship.parentId,
      at.target,
      view,
      this.width,
      detail,
      thermal,
      shutter,
      this.forStar && !at.atEyepiece,
    );
    this.bodies.draw(this.renderer, seen, this.scene);

    if (seen.beyond) this.bodies.drawAround(this.renderer, seen, this.around);

    // The optics: the blur, and the halo that it is short of.
    const mix = this.mix;
    const [x, y, z] = filters[0]!.bands;
    if (colour) mix.identity();
    // Of heat the second has what isn't a star's or lava's (`HeatBodies`).
    else if (thermal) mix.set(1, 0, 0, 0, 1, 0, 0, 0, 0);
    else mix.set(x, y, z, 0, 0, 0, 0, 0, 0);
    const u = this.passes.uniforms('optics');
    const keep = u['uKeep']!.value as Vector3;
    (u['uMix']!.value as Matrix3).copy(mix);
    (u['uBlur']!.value as Vector3).set(
      ...(waves.map((w) => blurPixels(telescope, w, view)) as [number, number, number]),
    );
    const most = mostLight(!!seen.star && Math.max(...seen.star) * seen.unit > HELD);
    u['uMost']!.value = most;
    keep.set(1, 1, 1);
    u['uWay']!.value = [1, 0];
    this.passes.draw('optics', this.scene.texture, this.half);
    (u['uMix']!.value as Matrix3).identity();
    keep.set(...coreOf(wings));
    u['uWay']!.value = [0, 1];
    this.passes.draw('optics', this.half.texture, this.light);
    this.halo.draw(
      this.passes,
      {
        scene: this.scene,
        around: seen.beyond ? this.around : null,
        mix,
        star: seen.star && { light: times(seen.star, seen.unit), over: STAR_OVER },
        most,
      },
      wings,
      this.half,
      this.light,
    );

    // The points, and the brightest pixel that they or a star make, which the picture itself may not hold.
    const inside = seen.points.filter(
      (p) => p.x >= 0 && p.x < this.width && p.y >= 0 && p.y < SENSOR_GRID,
    );
    /** Of a point's peak, what is left where it is smeared: a Gaussian's along its trail. */
    const left = (moved: number, over = 1) =>
      Math.min(1, (Math.sqrt(2 * Math.PI) * Math.max(blur, 0.4 * over)) / moved);
    const points = seen.points.flatMap(({ x: px, y: py, flux, trail, star }) => {
      const [a, b, c] = times(channels(flux), seen.unit / pixel ** 2 / (trail?.of ?? 1));
      const light: Bands = [a, thermal && !star ? a : b, c];
      if (!trail) return [{ x: px, y: py, light }];
      return trail.at.map(({ x, y, lit }) => ({ x, y, light: times(light, lit) }));
    });
    /** A trail's points lie over each other: each is drawn to where it is fainter still. */
    const overlap = seen.points.some((p) => p.trail) ? 3 : 1;
    /** `faint`: the light a pixel needn't show of them. */
    const addPoints = (faint: number) => {
      const pointsDrawn = this.points.draw(
        this.renderer,
        this.light,
        points,
        finest,
        faint / overlap,
        wings,
      );
      this.last = { view: seen, points, pointsDrawn };
    };
    return { seen, inside, points, left, addPoints, shutterOf };
  }

  /** What an eye at the eyepiece sees now. False if there is nowhere to look from. */
  private drawEye(state: SensorsState, world: World, measure: boolean): boolean {
    const at = this.through(state);
    const { telescope, view, channels, peak } = at;
    const pass = this.gather(at, world, world.clock.t, 0);
    if (!pass) return false;
    const { seen, inside, addPoints } = pass;
    const bright = inside.filter((p) => p.star).map((p) => peak(p.flux));
    const star = seen.star ?? bright.sort((a, b) => luminanceOf(b) - luminanceOf(a))[0];
    const dimming = eyepieceBrightness(telescope.aperture, magnificationOf(view));
    // W/m²/sr. Nothing counts for more than the brightest the eye gets used to, or a star would take its planets away.
    const most = Math.min(
      Math.max(...highest([channels(seen.brightest), ...inside.map((p) => peak(p.flux))])),
      BRIGHTEST / EFFICACY[1] / dimming,
    );
    addPoints(FAINT_TO_EYE * seen.unit * most);
    this.eye.look(
      {
        light: this.light,
        unit: seen.unit,
        star: star && Math.max(...star) * seen.unit > HELD ? star : null,
        disc: seen.star && { scene: this.scene, over: STAR_OVER },
        dimming,
      },
      this.half,
      measure,
    );
    this.seed = this.pictures++;
    return true;
  }

  /** The points of a stretch of an exposure, down to where nobody could tell them in all of it, and then the light over each real pixel. */
  private finish({ per, many, wide }: Through, pass: Gathered, stack: Stack): WebGLRenderTarget {
    const { exposure, subframes } = stack;
    const faint = FAINT / Math.sqrt(many * subframes) / Math.max(...per(exposure));
    pass.addPoints(faint * pass.seen.unit);
    return wide > 1 ? this.bin(wide) : this.light;
  }

  /**
   * Begins an exposure: a picture of now, from which the automatic one is measured, and which shows the first look, or all of it if it is no longer than that. `repeat`: it
   * follows a finished one of the same, which stays on the screen meanwhile. `again`: once more, now that it is known for how long. False if there is nowhere to look from.
   */
  private begin(
    state: SensorsState,
    world: World,
    measure: boolean,
    repeat: boolean,
    again = false,
  ): boolean {
    const at = this.through(state);
    const { telescope, sensor, settings, channels, used, peak, per, many } = at;
    const { t } = world.clock;
    const { shortest } = cameraOf(telescope, sensor)!;
    const atOnce = exposedAtOnce();
    const auto = settings.exposure === 'auto';
    const filters = used.length;
    const longest = atOnce ? Infinity : Math.max(shortest, FIRST_LOOK / filters);
    const exposed =
      settings.exposure === 'auto'
        ? this.automatic
        : Math.min(settings.exposure.seconds, longest) * filters;
    const pass = this.gather(at, world, t, exposed);
    if (!pass) return false;
    const { seen, inside, shutterOf } = pass;
    const taking = { telescope, sensor, filters: used, many };
    const starlit = !!this.system.bodies[at.target]!.star;
    /** How the points are drawn goes by an exposure, before the picture says for how long that is. */
    const guessed = (): Stack => {
      if (this.plan && (!auto || exposed > 0)) return this.plan;
      const top = highest([
        channels(starlit ? seen.brightest : seen.ground),
        ...inside.filter((p) => starlit || !p.star).map((p) => peak(p.flux)),
      ]);
      // Lit ground is seldom all white: leave room for a longer exposure than the brightest it could be asks for.
      const light = times(top, 1 / 20).slice(0, filters);
      const by =
        settings.exposure === 'auto'
          ? autoExposure({ real: light, shown: light }, taking)
          : inSubframes(settings.exposure, light, taking, settings.subframe);
      return { ...by, filters };
    };
    const guess = guessed();
    const taken = this.finish(at, pass, guess);
    if (measure || !this.plan) this.plan = this.measure(state, at, pass, taken, taking, starlit);
    const stack = this.plan;
    const { exposure } = stack;
    const look: Depth = atOnce
      ? { subframes: stack.subframes, reads: stack.subframes }
      : firstLook(stack, shortest);
    const seconds = look.subframes * exposure.seconds * filters;
    if (measure && !again) {
      // A star beside lit ground is past what the picture holds: unless what it holds would be full, it has to go by the star's light.
      const held = mostLight(true) / seen.groundUnit;
      const forStar =
        !starlit &&
        (seen.star !== null || inside.some((p) => p.star)) &&
        per(exposure).some((n, k) => k < filters && n * held < sensor.fullWell);
      const redraw = forStar !== this.forStar;
      this.forStar = forStar;
      const first = auto && this.automatic === 0;
      if (auto) this.automatic = seconds;
      // The first picture of a view was drawn without knowing for how long: seldom is that long enough for it to be drawn again, for its smear or its points.
      const fainter = pass.points.length > 0 && lightTime(stack) > 3 * lightTime(guess);
      if (redraw || (first && (fainter || this.bodies.wouldSmear(shutterOf(seconds)))))
        return this.begin(state, world, true, repeat, true);
    }
    if (auto) this.automatic = seconds;

    const done = look.subframes >= stack.subframes;
    this.run = done ? null : { stack, began: t, until: t, slices: 0 };
    if (!done) for (const sum of this.sums) this.wipe(sum);
    if (!repeat || done) {
      const counted = this.countsOf(at, seen, stack, look);
      const { each, lost, room } = counted;
      const c = this.passes.uniforms('counts');
      (c['uEach']!.value as Vector3).set(...times(each, 1 / seen.unit));
      // The mean of its subframes, or what a part of one would be as a whole.
      c['uRest']!.value = lost + (sensor.readNoise ** 2 * look.reads) / look.subframes;
      c['uMany']!.value = many * look.subframes;
      c['uRoom']!.value = room;
      c['uWide']!.value = at.wide;
      c['uWell']!.value = sensor.fullWell;
      c['uSeed']!.value = this.seed = this.held ?? this.pictures;
      this.passes.draw('counts', taken.texture, this.counts);
      this.develop(state, counted, measure || !this.reading);
    }
    this.pictures++;
    this.ended = done ? t : null;
    this.untold = {
      ...this.untold,
      taking: { stack, began: done ? t - lasts(stack) : t, ended: this.ended },
    };
    return true;
  }

  /** Adds the light of the game time since the last picture to an exposure, up to its end, and shows what it has as soon as that is no less than what is on the screen. */
  private advance(state: SensorsState, world: World, run: Run, t: number, now: number): boolean {
    const at = this.through(state);
    const { stack, began, until } = run;
    const end = began + lasts(stack);
    // A time this far into the game is rounded to some 10 ns.
    const to = t >= end - 1e-6 ? end : t;
    const pass = this.gather(at, world, to, to - until);
    if (!pass) return false;
    const taken = this.finish(at, pass, stack);
    const { seen } = pass;
    // To the last second, whatever a large time's rounding makes of it.
    const ran = to === end ? lasts(stack) : to - began;
    const counted = this.countsOf(at, seen, stack, { subframes: Infinity, reads: 0 });
    const ks = [0, 1, 2].map((k) => (k < stack.filters ? k : 0));
    const slices = ks.map((k) => sliceOf(stack, k, until - began, ran));
    const u = this.passes.uniforms('add');
    const set = (name: string, v: readonly number[]) =>
      (u[name]!.value as Vector3).set(v[0]!, v[1]!, v[2]!);
    const [sum, next] = this.sums;
    u['uSum']!.value = sum.texture;
    set('uEach', times(counted.each, 1 / seen.unit));
    set('uPart', slices.map((s) => s.from)); // prettier-ignore
    set('uTo', slices.map((s) => s.to)); // prettier-ignore
    set('uWhole', slices.map((s) => s.whole)); // prettier-ignore
    set('uBegun', slices.map((s) => s.begun)); // prettier-ignore
    set('uRest', slices.map((s) => counted.lost * worthOf(s) + s.reads * at.sensor.readNoise ** 2)); // prettier-ignore
    u['uMany']!.value = at.many;
    u['uRoom']!.value = counted.room;
    u['uWide']!.value = at.wide;
    u['uSeed']!.value = this.seed = this.held === null ? this.pictures : this.held + 1 + run.slices;
    this.passes.draw('add', taken.texture, next);
    this.sums = [next, sum];
    this.pictures++;
    run.until = to;
    run.slices++;

    const depths = ks.map((k) => gathered(stack, k, ran));
    counted.depth = depths.reduce((a, b) => (b.subframes < a.subframes ? b : a));
    const done = to === end;
    const light = (c: Counted) => c.depth.subframes * c.stack.exposure.seconds;
    if (done || !this.counted || light(counted) >= light(this.counted)) {
      const { fullWell } = at.sensor;
      const m = this.passes.uniforms('mean');
      (m['uShare']!.value as Vector3).set(
        ...(depths.map((d) => 1 / d.subframes / fullWell) as [number, number, number]),
      );
      m['uFull']!.value = counted.room / fullWell;
      this.passes.draw('mean', next.texture, this.counts);
      const measure = done || now - this.measuredAt >= REST_MS;
      if (measure) this.measuredAt = now;
      this.develop(state, counted, measure);
    }
    if (done) {
      this.run = null;
      this.ended = end;
      this.untold = { ...this.untold, taking: { stack, began, ended: end } };
    }
    return true;
  }

  /** What a stack's subframes count, for what is then made of the picture. */
  private countsOf(at: Through, seen: SensorView, stack: Stack, depth: Depth): Counted {
    const { telescope, sensor, filters, per } = at;
    const lost = unwanted(telescope, sensor, stack.exposure, filters[0]!);
    return { seen, each: per(stack.exposure), lost, room: roomIn(sensor, lost), depth, stack };
  }

  /** Tells the panel what there is to tell: at most some times a second, as exposures that are done at once may follow each other in every frame. */
  private tell(now: number): void {
    if (!this.untold) return;
    if (useSensors.getState().reading !== null && now - this.toldAt < REST_MS) return;
    useSensors.setState(this.untold);
    this.untold = null;
    this.toldAt = now;
  }

  private wipe(sum: WebGLRenderTarget): void {
    if (sum.width !== this.width || sum.height !== SENSOR_GRID)
      sum.setSize(this.width, SENSOR_GRID);
    this.renderer.setRenderTarget(sum);
    this.renderer.clear();
  }

  /** Works out an exposure by the light of the picture that begins it, by the rules of `model/sensing/auto.ts`, and what the automatic stretch goes by. */
  private measure(
    state: SensorsState,
    at: Through,
    { seen, inside, left, shutterOf }: Gathered,
    taken: WebGLRenderTarget,
    taking: Parameters<typeof standsOut>[1],
    starlit: boolean,
  ): Stack {
    const { settings, view, thermal, channels, used, peak, pixel, real, many, wide } = at;
    const auto = settings.exposure === 'auto';
    /** What is left of a point's middle in a real pixel, and no brighter than the body's own surface would be, if it is wider than that. */
    const realPeak = ({ flux, moved, disc }: (typeof inside)[number]): Bands => {
      const over = real / pixel;
      // The middle of a matt ball in full light is half as bright again as all of it on average.
      const most = 1.5 / (Math.PI * (disc * pixel) ** 2);
      const whole = channels(flux);
      return times(peak(flux, over), left(moved, over)).map((v, k) =>
        Math.min(v, most * whole[k]!),
      ) as unknown as Bands;
    };
    const whole: Part = { left: 0, right: this.width, low: 0, high: SENSOR_GRID };
    const { region } = viewOf(state);
    const part = auto && region ? partOf(region, view, this.width) : null;
    this.passes.draw('brightest', taken.texture, this.brightest);
    this.measuredUnit = seen.unit;
    const squares = this.read(this.brightest);
    const isStar = (id: string) => !!this.system.bodies[id]!.star;
    const inPart = (part: Part): InView & { starry: boolean } => {
      const discs = seen.seen.filter((s) => s.as === 'disc' && meets(part, s));
      const suns = discs.filter((s) => isStar(s.id));
      const balls = discs.filter((s) => !isStar(s.id));
      const points = inside.filter((p) => meets(part, { ...p, disc: 1 }));
      const starry = suns.length > 0 || points.some((p) => p.star);
      const lights = this.lightIn(squares, part, suns, balls);
      const drawn = times(lights.all, 1 / seen.unit);
      // Beside a star, by the worlds alone. Its glare lies over them, so for no more than lit ground can be; or where the glare is more than that over most of
      // them, for what half of them has, as all would else be white.
      const ground = starry ? channels(seen.ground) : null;
      const onBalls = times(lights.onBalls, 1 / seen.unit);
      const middling = times(lights.middling, 1 / seen.unit);
      const rest: Bands = thermal
        ? times([lights.rest, 0, 0], 1 / seen.unit)
        : ground
          ? (onBalls.map((v, k) =>
              Math.min(v, Math.max(ground[k]!, middling[k]!)),
            ) as unknown as Bands)
          : drawn;
      const shownPeak = (p: (typeof inside)[number]) =>
        times(peak(p.flux, wide), left(p.moved, wide));
      const pointStars = points.filter((p) => p.star);
      // One that is drawn in the picture's own pixels is brighter in real ones that are finer.
      const fine = many > 1 ? points : pointStars;
      const beside = points.filter((p) => !p.star);
      const sun = suns.length > 0 ? [channels(seen.star ?? [0, 0, 0])] : [];
      const of = (lights: Bands[]) => highest(lights).slice(0, used.length);
      return {
        all: {
          real: of([drawn, ...sun, ...fine.map(realPeak)]),
          shown: of([drawn, ...sun, ...pointStars.map(shownPeak)]),
        },
        rest: {
          real: of([rest, ...(many > 1 || starry ? beside.map(realPeak) : [])]),
          shown: of([rest, ...(starry ? beside.map(shownPeak) : [])]),
        },
        stars: lights.starShare,
        lava: thermal ? lights.lavaShare : 0,
        // Marked with no world's disc beside it, it is what was meant.
        forStar: starlit || (part !== whole && starry && balls.length === 0),
        starry,
      };
    };
    const all = inPart(whole);
    const [r = 0, g = 0, b = 0] = all.all.shown;
    this.brightestLight = [r, g, b];
    const looked = part ? inPart(part) : all;
    const light = goesBy(looked, (l) => standsOut(l, taking));
    const filters = used.length;
    if (settings.exposure !== 'auto') {
      this.auto = null;
      return { ...inSubframes(settings.exposure, light.real, taking, settings.subframe), filters };
    }
    // The target's own way, if it is there; else that of what is.
    const there = seen.seen.filter(
      (s) => s.as !== 'hidden' && meets(part ?? whole, { ...s, disc: Math.max(1, s.disc) }),
    );
    const target = there.filter((s) => s.id === at.target);
    const ids = (target.length > 0 ? target : there).map((s) => s.id);
    const { exposure, subframes, end } = autoExposure(
      light,
      taking,
      (seconds) => this.bodies.wouldGo(shutterOf(seconds), ids) / wide,
      settings.subframe,
    );
    const over = light === looked.rest && looked.all.real[0]! > light.real[0]! / AUTO_FILL;
    const burns = over ? (looked.starry ? 'star' : 'lava') : null;
    this.auto = { end, burns, by: part || burns ? light.shown : null };
    return { exposure, subframes, filters };
  }

  /** Makes a picture of what was counted, on the screen; with `measure`, its histogram and the automatic stretch and scale are worked out anew. */
  private develop(state: SensorsState, counted: Counted, measure: boolean): void {
    this.counted = counted;
    const { seen, each, lost, room, depth, stack } = counted;
    const { sensor } = chosenOf(state);
    const settings = settingsOf(state);
    const thermal = sensor.id === 'thermal';
    const colour = settings.filter === 'colour';
    const view = drawnView(state);
    const many = pixelsIn(pixelAngleOf(view), cameraOf(...sensorOf(state))!.pixel);
    this.many = many;
    const noise = (n: number) => noiseOfMean(n, sensor, lost, depth, many);
    /** Electrons: what is under this can't be told from the grain. */
    const least = COUNTED_FROM * noise(0);
    if (measure || !this.reading) {
      this.passes.draw('sample', this.counts.texture, this.sample);
      const histograms = this.histograms(sensor.fullWell, room, colour, this.brightestLight, each);
      const balance = this.balance(sensor, colour, settings.balance, histograms);
      // White is at the brightest of what the exposure goes by: what is left to burn out is white too.
      const by = this.auto?.by;
      const shownBy = histograms.map((h, k) => {
        if (!by) return h;
        const n = by[k]! * each[k]!;
        return { ...h, most: Math.min(h.most, n + 3 * noise(n)) };
      });
      this.reading = {
        exposure: stack.exposure,
        stack,
        ...(this.auto ? { auto: { end: this.auto.end, burns: this.auto.burns } } : {}),
        stretch:
          settings.stretch === 'auto'
            ? autoStretchOf(shownBy, balance, noise(0))
            : settings.stretch,
        histograms,
        ...(thermal ? { heat: this.heat(seen, targetOf(state)!, each[0], least, room) } : {}),
      };
      this.untold = { ...this.untold, reading: this.reading };
    }
    const { histograms, stretch, heat } = this.reading;
    if (heat) {
      const h = this.passes.uniforms('heat');
      const { from, to } = settings.scale === 'auto' ? heat : settings.scale;
      h['uWell']!.value = sensor.fullWell;
      h['uEach']!.value = each[0];
      h['uLeast']!.value = least;
      (h['uScale']!.value as Vector2).set(from, to);
      this.passes.draw('heat', this.counts.texture, null);
      return;
    }
    const s = this.passes.uniforms('shown');
    (s['uBalance']!.value as Vector3).set(
      ...this.balance(sensor, colour, settings.balance, histograms),
    );
    s['uColour']!.value = colour;
    s['uWell']!.value = sensor.fullWell;
    this.passes.setStretch(stretch);
    this.passes.draw('shown', this.counts.texture, null);
  }

  /**
   * Where the ship is during a stretch of time that ends at `at`, when it is where `now` says: on its way, so its own motion smears too (since look 2 of sprint 16e). The telescope keeps its
   * target in the middle meanwhile, and what a ship that goes by sees is the target turning and its surroundings passing. Its path may begin in the middle
   * of the exposure, with its launch, its undocking or its last burn: before that it is taken to have come as it goes now.
   */
  private standing(world: World, now: ShipPoint, at: number): Shutter['from'] {
    const id = sensorShipOf(useSensors.getState(), world)!;
    const body = now.parentId;
    const state = { r: { ...now.state.r }, v: { ...now.state.v } };
    return (t) => {
      const p = shipPointAt(world, id, t);
      return p
        ? { body: p.parentId, r: { ...p.state.r } }
        : { body, r: propagate(this.system.bodies[body]!.mu, state, t - at).r };
    };
  }

  /**
   * The temperatures of what `sample` has of the target, or of the whole picture if that shows no disc: `each` is how many electrons a W/m²/sr
   * comes to, `least` the electrons that can't be told from the grain, and `room` the most that are counted.
   */
  private heat(
    seen: SensorView,
    target: string,
    each: number,
    least: number,
    room: number,
  ): HeatReading {
    const { fullWell } = chosenOf(useSensors.getState()).sensor;
    const unit = this.measuredUnit;
    const disc = seen.seen.find((s) => s.id === target && s.as === 'disc');
    const pixels = this.read(this.sample);
    const { width } = this.sample;
    const squares = this.read(this.brightest);
    const across = this.brightest.width;
    /** The fewest and the most electrons of what stands out from the grain, or null. */
    const ends = (inside: (x: number, y: number, by: number) => boolean) => {
      let [low, high, looked, over] = [Infinity, 0, 0, 0];
      for (let i = 0; 4 * i < pixels.length; i++) {
        const at = (k: number) => SAMPLE_OF * k + SAMPLE_OF / 2 + 0.5;
        if (!inside(at(i % width), at(Math.floor(i / width)), 0)) continue;
        looked++;
        const n = pixels[4 * i]! * fullWell;
        if (n < least) continue;
        over++;
        low = Math.min(low, n);
        high = Math.max(high, n);
      }
      // Lava can lie between the pixels looked at: no square of the brightest is missed.
      let brightest = 0;
      for (let i = 0; 4 * i < squares.length; i++) {
        const middle = (k: number) => BRIGHTEST_OF * (k + 0.5);
        if (!inside(middle(i % across), middle(Math.floor(i / across)), BRIGHTEST_OF)) continue;
        brightest = Math.max(brightest, Math.min(room, (squares[4 * i]! / unit) * each));
      }
      // Some pixels of every picture are over it by their grain alone.
      if (over <= BY_CHANCE * looked && brightest < least) return null;
      high = Math.max(high, brightest);
      return [Math.min(low, high), high] as const;
    };
    // The blur mixes its edge with the sky.
    const edge = (r: number) => Math.max(0, r - Math.max(3, 0.02 * r));
    const found =
      (disc && ends((x, y, by) => Math.hypot(x - disc.x, y - disc.y) < edge(disc.disc) - by)) ||
      ends(() => true);
    const kelvin = (n: number) => kelvinAt(n / each);
    const [coldest, hottest] = found ? [kelvin(found[0]), kelvin(found[1])] : [null, null];
    const scale = found ? autoScale(coldest!, hottest!) : { from: kelvin(least), to: kelvin(room) };
    return { ...scale, coldest, hottest, least: kelvin(least), most: kelvin(room) };
  }

  /**
   * The most light in a part of the picture, in its units, by the squares of `brightest`: all of it, what of heat isn't a star's or lava's, and that on
   * `balls` alone, with what half of their squares have at the most; and the share of it that `suns` cover, and of the balls that lava does.
   */
  private lightIn(
    squares: Float32Array,
    part: Part,
    suns: SensorView['seen'],
    balls: SensorView['seen'],
  ) {
    const { width, height } = this.brightest;
    const all: [number, number, number] = [0, 0, 0];
    const balled: [number[], number[], number[]] = [[], [], []];
    let [rest, looked, sunny, molten] = [0, 0, 0, 0];
    for (let j = 0; j < height; j++)
      for (let i = 0; i < width; i++) {
        const square: Part = {
          left: BRIGHTEST_OF * i,
          right: BRIGHTEST_OF * (i + 1),
          low: BRIGHTEST_OF * j,
          high: BRIGHTEST_OF * (j + 1),
        };
        if (
          square.right <= part.left ||
          square.left >= part.right ||
          square.high <= part.low ||
          square.low >= part.high
        )
          continue;
        looked++;
        const at = 4 * (j * width + i);
        const ball = balls.some((d) => meets(square, d));
        // A star's disc beside lit ground is past what a float16 holds, and then infinite.
        for (const k of [0, 1, 2] as const) {
          const v = Math.min(65_504, squares[at + k]!);
          all[k] = Math.max(all[k], v);
          if (ball) balled[k].push(v);
        }
        const [light, ground] = [squares[at]!, squares[at + 1]!];
        rest = Math.max(rest, Math.min(65_504, ground));
        if (ball) {
          if (light > 2 * ground) molten++;
        } else if (suns.some((d) => meets(square, d))) sunny++;
      }
    const sorted = balled.map((v) => v.sort((a, b) => a - b));
    const at = (share: number) =>
      sorted.map((v) => v[Math.floor(share * (v.length - 1))] ?? 0) as unknown as Bands;
    return {
      all,
      rest,
      onBalls: at(1),
      middling: at(0.5),
      starShare: sunny / Math.max(1, looked),
      lavaShare: molten / Math.max(1, balled[0].length),
    };
  }

  /** The light of each real pixel, `wide` of the picture's wide. */
  private bin(wide: number): WebGLRenderTarget {
    const u = this.passes.uniforms('bin');
    u['uWide']!.value = wide;
    u['uWay']!.value = [1, 0];
    this.passes.draw('bin', this.light.texture, this.half);
    u['uWay']!.value = [0, 1];
    this.passes.draw('bin', this.half.texture, this.binned);
    return this.binned;
  }

  private balance(
    sensor: Sensor,
    colour: boolean,
    balance: Parameters<typeof balanceOf>[0],
    histograms: readonly Histogram[],
  ): Bands {
    const star = this.system.bodies[this.system.rootId]!.star;
    return colour && star ? balanceOf(balance, star, sensor, histograms) : [1, 1, 1];
  }

  private histograms(
    fullWell: number,
    room: number,
    colour: boolean,
    brightest: Bands,
    each: Bands,
  ): Histogram[] {
    const pixels = this.read(this.sample);
    return (colour ? [0, 1, 2] : [0]).map((k) => {
      const values = new Float32Array(pixels.length / 4);
      for (let i = 0; i < values.length; i++) values[i] = pixels[4 * i + k]! * fullWell;
      const h = histogramOf(values, room);
      // A point can lie between the pixels looked at.
      return { ...h, most: Math.max(h.most, Math.min(room, brightest[k]! * each[k]!)) };
    });
  }

  private read(from: WebGLRenderTarget): Float32Array {
    const { width, height } = from;
    const out = new Float32Array(4 * width * height);
    this.renderer.readRenderTargetPixels(from, 0, 0, width, height, out);
    return out;
  }

  private debug() {
    const { last } = this;
    return {
      pictures: this.pictures,
      settled: this.settled(),
      width: this.width,
      height: SENSOR_GRID,
      seed: this.seed,
      points: last?.pointsDrawn ?? 0,
      seen: last?.view.seen ?? [],
      unit: last?.view.unit ?? 0,
      reading: this.reading,
      /** Seconds that the exposure under way has run, in how many pictures; null without one. */
      run: this.run && { ran: this.run.until - this.run.began, slices: this.run.slices },
      ended: this.ended,
      /** How many of the camera's pixels one of the picture's is the mean of. */
      many: this.many,
      memory: { ...this.renderer.info.memory },
      programs: this.renderer.info.programs?.length ?? 0,
      eye: useSensors.getState().sensor === 'eye' ? this.eye.debug() : null,
    };
  }

  /** What one pixel of the last picture holds at each step, from its left and bottom edges: W/m²/sr by band, then by channel, then electrons. */
  private pixel(x: number, y: number) {
    const unit = this.last?.view.unit ?? 1;
    const well = chosenOf(useSensors.getState()).sensor.fullWell;
    const one = (from: WebGLRenderTarget, k: number) => {
      const out = new Uint16Array(4);
      this.renderer.readRenderTargetPixels(from, Math.floor(x), Math.floor(y), 1, 1, out);
      return Array.from(out.subarray(0, 3), (h) => fromHalf(h) * k);
    };
    const light = { scene: one(this.scene, 1 / unit), light: one(this.light, 1 / unit) };
    /** What the screen shows, drawn again and read before the browser clears it. */
    const shown = (show: () => void) => {
      show();
      const bytes = new Uint8Array(4);
      const gl = this.renderer.getContext();
      gl.readPixels(Math.floor(x), Math.floor(y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return Array.from(bytes.subarray(0, 3));
    };
    const { sensor } = useSensors.getState();
    if (sensor !== 'eye') {
      const counted = { ...light, electrons: one(this.counts, well) };
      if (sensor !== 'thermal') return counted;
      return {
        ...counted,
        shown: shown(() => this.passes.draw('heat', this.counts.texture, null)),
      };
    }
    // At the eyepiece: cd/m² with the eye's glare.
    const luminance = this.eye.luminance(one(this.eye.picture, 1) as unknown as Bands);
    return { ...light, luminance, shown: shown(() => this.eye.show(this.half)) };
  }

  private sumAbout(x: number, y: number, half: number): Bands {
    const side = 2 * half + 1;
    const out = new Uint16Array(4 * side * side);
    const [left, low] = [Math.floor(x) - half, Math.floor(y) - half];
    this.renderer.readRenderTargetPixels(this.light, left, low, side, side, out);
    const sums: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < out.length; i += 4)
      for (const k of [0, 1, 2] as const) sums[k] += fromHalf(out[i + k]!);
    return times(sums, 1 / (this.last?.view.unit ?? 1));
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    registerDebug('sensorPicture', null);
    this.resize.disconnect();
    this.bodies.dispose();
    this.points.dispose();
    this.halo.dispose();
    this.eye.dispose();
    this.passes.dispose();
    this.textures.dispose();
    this.surfaces.dispose();
    this.glow.dispose();
    for (const t of [
      this.scene,
      this.around,
      this.half,
      this.light,
      this.binned,
      this.counts,
      ...this.sums,
      this.brightest,
      this.sample,
    ])
      t.dispose();
    this.renderer.dispose();
    // A browser keeps a few contexts at most, and frees one only when it likes.
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}

type Through = ReturnType<SensorRenderer['through']>;
type Gathered = NonNullable<ReturnType<SensorRenderer['gather']>>;
const same = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((v, k) => v === b[k]);
const sensorOf = (state: SensorsState) => {
  const { telescope, sensor } = chosenOf(state);
  return [telescope, sensor] as const;
};
type ShipPoint = NonNullable<ReturnType<typeof shipPointAt>>;
/** ms from one picture to the next while only the clock moves, and at the least while nothing does. */
const restAfter = (took: number): number => (took > SLOW_MS ? 2 * took : 0);

const target = (type: typeof HalfFloatType | typeof FloatType): WebGLRenderTarget =>
  new WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
const times = ([a, b, c]: Bands, k: number): Bands => [a * k, b * k, c * k];
const highest = (lights: readonly Bands[]): Bands =>
  [0, 1, 2].map((k) => Math.max(0, ...lights.map((l) => l[k]!))) as unknown as Bands;
/** A float16's value. */
function fromHalf(h: number): number {
  const sign = h & 0x8000 ? -1 : 1;
  const exponent = (h >> 10) & 31;
  const part = h & 1023;
  if (exponent === 0) return sign * part * 2 ** -24;
  if (exponent === 31) return part ? NaN : sign * Infinity;
  return sign * (1 + part / 1024) * 2 ** (exponent - 15);
}
