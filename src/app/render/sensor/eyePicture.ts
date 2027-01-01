import {
  FloatType,
  HalfFloatType,
  Matrix3,
  NearestFilter,
  WebGLRenderTarget,
  type Vector3,
  type WebGLRenderer,
} from 'three';
import {
  adapt,
  adaptWhite,
  BRIGHTEST,
  BURNT_OUT,
  conditionOf,
  dimBlur,
  EFFICACY,
  EYE_GLARE,
  EYE_PIXEL,
  FROM_THE_CABIN,
  GAZE_OF,
  gazeOf,
  luminanceOf,
  NIGHT_EFFICACY,
  responseScale,
  seenLuminance,
  SENSOR_GRID,
  type Bands,
  type EyeState,
  type Levels,
} from '../../../model/sensing';
import type { EyeReading } from '../../store/useSensors';
import type { SensorHalo } from './halo';
import { mostLight, type SensorPasses } from './sensorPasses';

/** What comes to the eyepiece. */
export interface EyeLight {
  /** Light per band, as the telescope leaves it, in units of which `unit` are a W/m²/sr. */
  light: WebGLRenderTarget;
  unit: number;
  /** A star in sight that is more than `light` can hold: its light, W/m²/sr. */
  star: Bands | null;
  /** …and if it shows a disc, the scene before the optics, which has it as anything over `over`: then what sheds the glare. */
  disc: { scene: WebGLRenderTarget; over: number } | null;
  /** `eyepieceBrightness` of the view. */
  dimming: number;
}

/** In `light`, what is over this is a star. */
const STAR = 40_000;
/** What a float16 holds, with some room. */
const HELD = 60_000;
/** Pixels: less blur than this is not worth drawing. */
const LEAST_BLUR = 0.4;
/** Seconds: long enough to be used to anything. */
const SETTLED = 1000;

/**
 * What an eye at the eyepiece sees (sprint 16e's step 12; `model/sensing/eye.ts`, `glare.ts`): the picture's light with the eye's own glare, shown
 * by what the eye is used to. It gets used to it in real seconds, whatever the game's speed, also while the picture rests between two
 * drawings: then only the last step is drawn again, `show`, which costs little.
 */
export class EyePicture {
  private readonly passes: SensorPasses;
  private readonly renderer: WebGLRenderer;
  private readonly halo: SensorHalo;
  /** The light at the back of the eye; the same as blurred as the dark makes it; and a small copy to read back. */
  private readonly retina = target(HalfFloatType);
  private readonly blurred = target(HalfFloatType);
  private readonly small = target(FloatType);
  private readonly straight = new Matrix3();
  private state: EyeState = FROM_THE_CABIN;
  /** What it looks at, W/m²/sr per band at the eye. */
  private gaze: Bands = [0, 0, 0];
  /** cd/m² of one of the retina's units in each band. */
  private each: Bands = [1, 1, 1];
  /** …and to the rods. */
  private byNight: Bands = [1, 1, 1];
  private at: number | null = null;
  /** The state last shown, and the blur last drawn, pixels; null if the picture has changed since. */
  private shown: EyeState | null = null;
  private blur: number | null = null;
  /** How often it has been shown. */
  private views = 0;

  constructor(renderer: WebGLRenderer, passes: SensorPasses, halo: SensorHalo) {
    this.renderer = renderer;
    this.passes = passes;
    this.halo = halo;
  }

  setSize(width: number): void {
    for (const t of [this.retina, this.blurred]) t.setSize(width, SENSOR_GRID);
    this.small.setSize(Math.floor(width / GAZE_OF), SENSOR_GRID / GAZE_OF);
    this.shown = null;
  }

  /** Another eye, or the same one back from the ship. */
  reset(): void {
    this.state = FROM_THE_CABIN;
    this.gaze = [0, 0, 0];
    this.at = null;
    this.shown = null;
  }

  /** Time passes, to `now` in ms, in the view as it last was. */
  wait(now: number): void {
    const seconds = this.at === null ? 0 : Math.max(0, now - this.at) / 1000;
    this.at = now;
    this.state = adaptWhite(
      adapt(this.state, seenLuminance(this.gaze), seconds),
      this.gaze,
      seconds,
    );
  }
  /** Used to the view at once. */
  settle(): void {
    this.state = adaptWhite(
      adapt(this.state, seenLuminance(this.gaze), SETTLED),
      this.gaze,
      SETTLED,
    );
  }

  /** Takes a new picture in. `measure`: whether to look again at how bright it is. `half` is a picture to work in, of the same size. */
  look(
    { light, unit, star, disc, dimming }: EyeLight,
    half: WebGLRenderTarget,
    measure: boolean,
  ): void {
    const { passes } = this;
    // A star is burnt out whatever the eye is used to: no more light of it than that, and units in which it fits.
    const much = star ? (1.2 * BURNT_OUT * BRIGHTEST) / (luminanceOf(star) * dimming) : 1;
    const held = star ? times(star, Math.min(1, much)) : null;
    const own = held ? Math.min(unit, HELD / Math.max(...held)) : unit;
    const e = passes.uniforms('enter');
    (e['uStar']!.value as Vector3).set(...(held ? times(held, unit) : ([0, 0, 0] as const)));
    e['uOver']!.value = held ? STAR : 1e30;
    e['uKeep']!.value = (EYE_GLARE.core * own) / unit;
    passes.draw('enter', light.texture, this.retina);
    const glare: Levels = {
      core: EYE_GLARE.core,
      levels: EYE_GLARE.levels.map((share) => (share * own) / unit),
    };
    // No light comes from beside the picture: the eyepiece ends about there.
    this.halo.drawLevels(
      passes,
      {
        scene: held && disc ? disc.scene : light,
        around: null,
        mix: this.straight,
        star: held && { light: times(held, unit), over: disc?.over ?? STAR },
      },
      [glare, glare, glare],
      half,
      this.retina,
    );
    this.each = times(EFFICACY, dimming / own);
    this.byNight = times(NIGHT_EFFICACY, dimming / own);
    this.shown = null;
    this.blur = null;
    if (!measure) return;
    passes.draw('pool', this.retina.texture, this.small);
    const { width, height } = this.small;
    const pixels = new Float32Array(4 * width * height);
    this.renderer.readRenderTargetPixels(this.small, 0, 0, width, height, pixels);
    this.gaze = times(gazeOf(pixels, width), dimming / own);
  }

  /** Whether the screen shows another picture than the eye would now see, by as much as anyone could tell. */
  changed(): boolean {
    const { shown, state } = this;
    return (
      shown === null ||
      Math.abs(Math.log(state.adapted / shown.adapted)) > 0.01 ||
      state.white.some((w, k) => Math.abs(w / shown.white[k]! - 1) > 0.004)
    );
  }

  /** Draws it on the screen. */
  show(half: WebGLRenderTarget): void {
    const { passes, state } = this;
    const blur = dimBlur(state.adapted) / EYE_PIXEL;
    const soft = blur > LEAST_BLUR;
    // Between two pictures it is drawn again only when it has changed by a tenth, as it costs the most.
    if (soft && (this.blur === null || Math.abs(Math.log(blur / this.blur)) > 0.1)) {
      const u = passes.uniforms('optics');
      u['uMost']!.value = mostLight(false);
      (u['uMix']!.value as Matrix3).identity();
      (u['uKeep']!.value as Vector3).set(1, 1, 1);
      (u['uBlur']!.value as Vector3).setScalar(blur);
      u['uWay']!.value = [1, 0];
      passes.draw('optics', this.retina.texture, half);
      u['uWay']!.value = [0, 1];
      passes.draw('optics', half.texture, this.blurred);
      this.blur = blur;
    }
    const u = passes.uniforms('seen');
    (u['uEach']!.value as Vector3).set(...this.each);
    (u['uNight']!.value as Vector3).set(...this.byNight);
    (u['uWhite']!.value as Vector3).set(...state.white);
    u['uAdapted']!.value = state.adapted;
    u['uScale']!.value = responseScale(state);
    passes.draw('seen', (soft ? this.blurred : this.retina).texture, null);
    this.shown = state;
    this.views++;
  }

  reading(): EyeReading {
    const light = seenLuminance(this.gaze);
    return { light, condition: conditionOf(this.state, light) };
  }

  debug() {
    const { state, gaze, blur, views } = this;
    return { ...state, ...this.reading(), gaze, blur, views };
  }
  /** cd/m² at some pixels' light, as the retina has it, by the eye's sight in good light. */
  luminance(light: Bands): number {
    return light.reduce((sum, l, k) => sum + l * this.each[k]!, 0);
  }
  get picture(): WebGLRenderTarget {
    return this.retina;
  }

  dispose(): void {
    for (const t of [this.retina, this.blurred, this.small]) t.dispose();
  }
}

const times = ([a, b, c]: Bands, k: number): Bands => [a * k, b * k, c * k];
const target = (type: typeof HalfFloatType | typeof FloatType): WebGLRenderTarget =>
  new WebGLRenderTarget(1, 1, {
    type,
    depthBuffer: false,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
