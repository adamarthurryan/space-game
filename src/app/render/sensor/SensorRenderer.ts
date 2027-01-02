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
  haloOf,
  histogramOf,
  inPixels,
  kelvinAt,
  luminanceOf,
  magnificationOf,
  noiseOf,
  pixelAngleOf,
  pixelsIn,
  pointShare,
  roomIn,
  SENSOR_GRID,
  sharpness,
  unwanted,
  wavelengthOf,
  type Bands,
  type Exposure,
  type HeatReading,
  type Histogram,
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
  type SensorReading,
  type SensorsState,
} from '../../store/useSensors';
import { useWorld } from '../../store/useWorld';
import { BodyTextures, browserLoader } from '../bodyTextures';
import { registerDebug } from '../debugHandle';
import { createGlowDrawer, reallyGlows } from '../glowMaterial';
import { SurfaceTextures } from '../surfaceTextures';
import { EyePicture } from './eyePicture';
import { coreOf, SensorHalo } from './halo';
import { PointSources, type PointLightSource } from './pointSource';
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

/** What the last picture came to. */
interface Measured {
  /** Electrons of one of the picture's units in each channel, by the exposure used. */
  each: Bands;
  reading: SensorReading;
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
  /** W/m²/sr in each channel: the picture's brightest pixel, and the brightest real one. */
  private brightestLight: Bands = [0, 0, 0];
  private brightestReal: Bands = [0, 0, 0];
  private measured: Measured | null = null;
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
    const atEyepiece = state.sensor === 'eye';
    if (atEyepiece) {
      if (this.key[3] !== 'eye' && this.key.length > 0) this.eye.reset();
      this.eye.wait(now);
    }
    const { look, key } = this.asked(state, ship, aim, world.clock.t);
    const changed = (upTo: number) =>
      key.length !== this.key.length || key.slice(0, upTo).some((v, k) => v !== this.key[k]);
    this.took ??= now - this.drawnAt;
    const since = now - this.drawnAt;
    const other = changed(look.length);
    const rest = restAfter(this.took);
    // While a view eases from one zoom to the next, the last exposure is near enough to smear by.
    if (other && !state.gliding) this.automatic = 0;
    if (!other && since < (changed(key.length) ? rest : Math.max(REST_MS, rest))) {
      // What the eye makes of it goes on changing while the picture rests.
      if (atEyepiece) this.showEye(now);
      return;
    }
    const measure = other || now - this.measuredAt >= REST_MS;
    if (!this.draw(world, measure)) return;
    if (atEyepiece) this.showEye(now);
    this.key = key;
    this.worn = this.maps().worn;
    this.drawnAt = now;
    this.took = null;
    if (measure) this.measuredAt = now;
  }

  /** What a picture shows: `look` is what is looked at and how, and `key` the time too. */
  private asked(state: SensorsState, ship: string, aim: string, t: number) {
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
      settings.stretch,
      settings.balance,
      settings.scale,
      this.width,
      this.held,
    ];
    return { look, key: [...look, t] };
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
    const { key } = this.asked(state, ship, aim, world.clock.t);
    const { worn, awaited } = this.maps();
    const same = key.length === this.key.length && key.every((v, k) => v === this.key[k]);
    return same && awaited === 0 && worn === this.worn;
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

  /** One picture. False if there is nowhere to look from. */
  private draw(world: World, measure: boolean): boolean {
    const state = useSensors.getState();
    const { telescope, sensor } = chosenOf(state);
    const t = world.clock.t;
    const ship = shipPointAt(world, sensorShipOf(state, world)!, t);
    if (!ship) return false;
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
    const waves = filters.map((f) => wavelengthOf(sensor, f));
    /** The picture's channels: three in colour, and else all that the filter lets through in the first. */
    const channels = ([r, g, b]: Bands): Bands => {
      if (colour) return [r, g, b];
      const [x, y, z] = filters[0]!.bands;
      return [r * x + g * y + b * z, 0, 0];
    };

    // What moves while the sensor counts (S16e-19): the eye has no exposure.
    const auto = settings.exposure === 'auto';
    const exposed = settings.exposure === 'auto' ? this.automatic : settings.exposure.seconds;
    const blur = Math.min(
      ...waves.slice(0, colour ? 3 : 1).map((w) => blurPixels(telescope, w, view)),
    );
    const shutterOf = (seconds: number): Shutter => ({
      seconds,
      from: this.standing(world, ship),
      step: Math.max(1, blur),
    });
    const shutter = atEyepiece ? null : shutterOf(exposed);

    const detail = useSettings.getState().graphics.surfaceDetail;
    const seen = this.bodies.look(
      t,
      ship.state.r,
      ship.parentId,
      targetOf(state)!,
      view,
      this.width,
      detail,
      thermal,
      shutter,
    );
    this.bodies.draw(this.renderer, seen, this.scene);

    if (seen.beyond) this.bodies.drawAround(this.renderer, seen, this.around);

    // The optics: the blur, and the halo that it is short of.
    const mix = this.mix;
    const [x, y, z] = filters[0]!.bands;
    if (colour) mix.identity();
    else mix.set(x, y, z, 0, 0, 0, 0, 0, 0);
    const wings = waves.map((w) => inPixels(haloOf(telescope, w), pixel));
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
    const inside = seen.points.filter(
      (p) => p.x >= 0 && p.x < this.width && p.y >= 0 && p.y < SENSOR_GRID,
    );
    /** Of a point's peak, what is left where it is smeared: a Gaussian's along its trail. */
    const left = (moved: number, over = 1) =>
      Math.min(1, (Math.sqrt(2 * Math.PI) * Math.max(blur, 0.4 * over)) / moved);
    /** …of a real pixel's, and no brighter than the body's own surface would be, if it is wider than that. */
    const realPeak = ({ flux, moved, disc }: (typeof inside)[number]): Bands => {
      const over = real / pixel;
      // The middle of a matt ball in full light is half as bright again as all of it on average.
      const most = 1.5 / (Math.PI * (disc * pixel) ** 2);
      const whole = channels(flux);
      return times(peak(flux, over), left(moved, over)).map((v, k) =>
        Math.min(v, most * whole[k]!),
      ) as unknown as Bands;
    };
    const tops = [channels(seen.brightest), ...inside.map((p) => peak(p.flux))];
    const points = seen.points.flatMap(({ x: px, y: py, flux, trail }) => {
      const light = channels(flux).map(
        (f) => ((f / pixel ** 2) * seen.unit) / (trail?.of ?? 1),
      ) as unknown as Bands;
      return (trail?.at ?? [{ x: px, y: py }]).map((at) => ({ ...at, light }));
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
    if (atEyepiece) {
      const bright = inside.filter((p) => p.star).map((p) => peak(p.flux));
      const star = seen.star ?? bright.sort((a, b) => luminanceOf(b) - luminanceOf(a))[0];
      const dimming = eyepieceBrightness(telescope.aperture, magnificationOf(view));
      // W/m²/sr. Nothing counts for more than the brightest the eye gets used to, or a star would take its planets away.
      const most = Math.min(Math.max(...highest(tops)), BRIGHTEST / EFFICACY[1] / dimming);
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
    const expose = (light: Bands): Exposure => {
      if (settings.exposure !== 'auto') return settings.exposure;
      const used = colour ? 3 : 1;
      return autoExposure(light.slice(0, used), telescope, sensor, filters.slice(0, used));
    };
    const per = (exposure: Exposure) =>
      filters.map((f) =>
        electrons(1 / seen.unit, telescope, sensor, real, exposure, f),
      ) as unknown as Bands;
    // Lit ground is seldom all white: leave room for a longer exposure than the brightest it could be asks for.
    const guess = expose(times(highest(tops), 1 / 20));
    addPoints(FAINT / Math.sqrt(many) / Math.max(...per(guess)));

    const taken = wide > 1 ? this.bin(wide) : this.light;

    if (measure || !this.measured) {
      this.passes.draw('brightest', taken.texture, this.brightest);
      const drawn = times(mostOf(this.read(this.brightest)), 1 / seen.unit);
      const stars = seen.seen
        .filter((s) => s.as === 'disc' && this.system.bodies[s.id]!.star)
        .map(() => channels(seen.brightest));
      const pointStars = inside.filter((p) => p.star);
      this.brightestLight = highest([
        drawn,
        ...stars,
        ...pointStars.map((p) => times(peak(p.flux, wide), left(p.moved, wide))),
      ]);
      // One that is drawn in the picture's own pixels is brighter in real ones that are finer.
      const points = many > 1 ? inside : pointStars;
      this.brightestReal = highest([drawn, ...stars, ...points.map(realPeak)]);
    }
    const exposure = expose(this.brightestReal);
    if (auto) {
      const first = this.automatic === 0;
      this.automatic = exposure.seconds;
      // The first picture of a view was drawn without knowing for how long: seldom is that long enough for it to be drawn again.
      if (first && this.bodies.wouldSmear(shutterOf(exposure.seconds)))
        return this.draw(world, measure);
    }
    const each = per(exposure);
    if (this.held !== null) this.seed = this.held;
    else this.seed = this.pictures;
    this.pictures++;
    const c = this.passes.uniforms('counts');
    const lost = unwanted(telescope, sensor, exposure, filters[0]!);
    const room = roomIn(sensor, lost);
    (c['uEach']!.value as Vector3).set(...each);
    c['uRest']!.value = noiseOf(0, sensor, lost) ** 2;
    c['uMany']!.value = many;
    c['uRoom']!.value = room;
    c['uWide']!.value = wide;
    c['uWell']!.value = sensor.fullWell;
    c['uSeed']!.value = this.seed;
    this.passes.draw('counts', taken.texture, this.counts);
    /** Electrons: what is under this can't be told from the grain. */
    const least = COUNTED_FROM * noiseOf(0, sensor, lost, many);

    if (measure || !this.measured) {
      this.passes.draw('sample', this.counts.texture, this.sample);
      const histograms = this.histograms(
        sensor.fullWell,
        room,
        colour,
        times(this.brightestLight, seen.unit),
        each,
      );
      const balance = this.balance(sensor, colour, settings.balance, histograms);
      const stretch =
        settings.stretch === 'auto' ? autoStretchOf(histograms, balance) : settings.stretch;
      const heat = thermal
        ? {
            heat: this.heat(seen, targetOf(state)!, each[0] * seen.unit, least, room),
          }
        : {};
      this.measured = { each, reading: { exposure, stretch, histograms, ...heat } };
      const now = performance.now();
      if (state.reading === null || now - this.toldAt >= REST_MS) {
        this.toldAt = now;
        useSensors.getState().setReading(this.measured.reading);
      }
    }
    const { histograms, stretch, heat } = this.measured.reading;
    if (heat) {
      const h = this.passes.uniforms('heat');
      const { from, to } = settings.scale === 'auto' ? heat : settings.scale;
      h['uWell']!.value = sensor.fullWell;
      h['uEach']!.value = each[0] * seen.unit;
      h['uLeast']!.value = least;
      (h['uScale']!.value as Vector2).set(from, to);
      this.passes.draw('heat', this.counts.texture, null);
      return true;
    }
    const s = this.passes.uniforms('shown');
    (s['uBalance']!.value as Vector3).set(
      ...this.balance(sensor, colour, settings.balance, histograms),
    );
    s['uColour']!.value = colour;
    s['uWell']!.value = sensor.fullWell;
    this.passes.setStretch(settings.stretch === 'auto' ? stretch : settings.stretch);
    this.passes.draw('shown', this.counts.texture, null);
    return true;
  }

  /**
   * Where the ship is during an exposure that ends now: on its way, so its own motion smears too (since look 2 of sprint 16e). The telescope keeps its
   * target in the middle meanwhile, and what a ship that goes by sees is the target turning and its surroundings passing. Its path may begin in the middle
   * of the exposure, with its launch, its undocking or its last burn: before that it is taken to have come as it goes now.
   */
  private standing(world: World, now: ShipPoint): Shutter['from'] {
    const id = sensorShipOf(useSensors.getState(), world)!;
    const body = now.parentId;
    const state = { r: { ...now.state.r }, v: { ...now.state.v } };
    return (t) => {
      const p = shipPointAt(world, id, t);
      return p
        ? { body: p.parentId, r: { ...p.state.r } }
        : { body, r: propagate(this.system.bodies[body]!.mu, state, t - world.clock.t).r };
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
        brightest = Math.max(brightest, Math.min(room, (squares[4 * i]! / seen.unit) * each));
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
    const { last, measured } = this;
    return {
      pictures: this.pictures,
      settled: this.settled(),
      width: this.width,
      height: SENSOR_GRID,
      seed: this.seed,
      points: last?.pointsDrawn ?? 0,
      seen: last?.view.seen ?? [],
      unit: last?.view.unit ?? 0,
      reading: measured?.reading ?? null,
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
function mostOf(pixels: Float32Array): Bands {
  // A star's disc beside lit ground is past what a float16 holds, and then infinite.
  const top: [number, number, number] = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4)
    for (const k of [0, 1, 2] as const) top[k] = Math.max(top[k], Math.min(65_504, pixels[i + k]!));
  return top;
}
/** A float16's value. */
function fromHalf(h: number): number {
  const sign = h & 0x8000 ? -1 : 1;
  const exponent = (h >> 10) & 31;
  const part = h & 1023;
  if (exponent === 0) return sign * part * 2 ** -24;
  if (exponent === 31) return part ? NaN : sign * Infinity;
  return sign * (1 + part / 1024) * 2 ** (exponent - 15);
}
