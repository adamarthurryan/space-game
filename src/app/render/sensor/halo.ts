import { HalfFloatType, NearestFilter, WebGLRenderTarget, type Matrix3, type Vector3 } from 'three';
import {
  haloLevels,
  levelWidth,
  SENSOR_GRID,
  type Bands,
  type Levels,
} from '../../../model/sensing';
import type { Wings } from './pointSource';
import { mostLight, type SensorPasses } from './sensorPasses';

/** Pixels: how far off the picture light can still reach into it. What is farther sheds none: a choice, the picture's own height. */
export const AROUND = SENSOR_GRID;
/** The picture and what is around it are drawn together in copies of this fraction of its size and smaller. */
export const AROUND_OF = 8;
/** How many copies there are, each half the size of the one before: the last is a 64th of the picture's. */
const COPIES = 6;
/** …of which this one is the first with the surroundings. */
const WIDE = 3;
/** A narrowest bell curve with less than this of the light stays with the blur: in the whole picture's size it costs as much as that. */
const WORTH = 1e-4;

/** What the halo is made from. */
export interface HaloLight {
  /** Light per band, as it falls on the telescope. */
  scene: WebGLRenderTarget;
  /** The picture with its surroundings, in the size of `aroundSize`; null if nothing in them is lit. */
  around: WebGLRenderTarget | null;
  /** From bands to the picture's channels. */
  mix: Matrix3;
  /** A star's true light in the scene's units, if one is in sight: the scene has it as anything over `over`. */
  star: { light: Bands; over: number } | null;
  /** The most that the halo may be anywhere (`mostLight`), if it is added to what may hold a star. */
  most?: number;
}

/**
 * The halo of what shows a disc (sprint 16e's step 11b; `model/sensing/halo.ts`): the light that the telescope spreads far from where it
 * belongs, in true proportion, whatever the exposure makes of it. It is a sum of bell curves, each twice as wide as the one before, and each
 * is drawn in a copy of the picture so small that it is a few pixels wide there. Points have theirs in closed form (`pointSource.ts`).
 *
 * The copies' own softness is part of each curve's width: a copy made by 1, 3, 3, 1 eighths has a variance of a quarter of one of its pixels,
 * and enlarging it again straight between pixels adds as much.
 */
export class SensorHalo {
  /** By size: the light, half of a blur, and the halo so far. None is as large as the picture. */
  private readonly copies = Array.from({ length: COPIES }, () => ({
    light: target(),
    half: target(),
    halo: target(),
  }));

  setSize(width: number): void {
    const wide = aroundSize(width);
    this.copies.forEach((c, k) => {
      const of = 2 ** (k + 1);
      const shrunk = AROUND_OF / of;
      const size: [number, number] =
        k + 1 < WIDE
          ? [Math.ceil(width / of), SENSOR_GRID / of]
          : [wide.width * shrunk, wide.height * shrunk];
      for (const t of Object.values(c)) t.setSize(...size);
    });
  }

  /**
   * Adds the halo to a picture that has the scene blurred but for what the halo takes. `wings` are each channel's, in pixels, and `half` is a
   * picture to work in, of the same size. Call `core` first, for what the blur is to keep.
   */
  draw(
    passes: SensorPasses,
    light: HaloLight,
    wings: Wings,
    half: WebGLRenderTarget,
    to: WebGLRenderTarget,
  ): void {
    this.drawLevels(
      passes,
      light,
      wings.map((w) => haloLevels(w)),
      half,
      to,
    );
  }

  /** The same for each channel's bell curves, as the eye's glare has them (`EYE_GLARE`). */
  drawLevels(
    passes: SensorPasses,
    { scene, around, mix, star, most = mostLight(false) }: HaloLight,
    split: readonly Levels[],
    half: WebGLRenderTarget,
    to: WebGLRenderTarget,
  ): void {
    const share = (level: number) => split.map((s) => s.levels[level]!) as unknown as Bands;

    if (ownNarrowest(split)) {
      const o = passes.uniforms('optics');
      o['uMost']!.value = most;
      (o['uBlur']!.value as Vector3).setScalar(levelWidth(0));
      (o['uMix']!.value as Matrix3).copy(mix);
      (o['uKeep']!.value as Vector3).set(1, 1, 1);
      o['uWay']!.value = [1, 0];
      passes.draw('optics', scene.texture, half);
      (o['uMix']!.value as Matrix3).identity();
      (o['uKeep']!.value as Vector3).set(...share(0));
      o['uWay']!.value = [0, 1];
      passes.draw('optics', half.texture, to, true);
    }

    // The smaller copies, where a star has all its light: dimmed, so that a float16 holds it.
    const unit = star ? Math.min(1, STAR / Math.max(...star.light)) : 1;
    const s = passes.uniforms('shrink');
    (s['uStar']!.value as Vector3).set(...(star?.light ?? [0, 0, 0]));
    (s['uAroundMix']!.value as Matrix3).copy(mix);
    s['uAroundUnit']!.value = unit;
    s['uAround']!.value = (around ?? scene).texture;
    s['uHasAround']!.value = around !== null;
    this.copies.forEach(({ light }, k) => {
      const first = k === 0;
      const wide = k + 1 === WIDE;
      const own = s['uMix']!.value as Matrix3;
      if (first) own.copy(mix);
      else own.identity();
      s['uUnit']!.value = first ? unit : 1;
      s['uOver']!.value = star && (first || wide) ? star.over : 1e30;
      s['uWide']!.value = wide;
      const offset = wide ? (2 * AROUND) / AROUND_OF : 0;
      s['uOffset']!.value = [offset, offset];
      passes.draw('shrink', first ? scene.texture : this.copies[k - 1]!.light.texture, light);
    });

    // From the widest curve to the narrowest, each copy's halo enlarged into the next.
    const g = passes.uniforms('spread');
    const e = passes.uniforms('enlarge');
    let begun = false;
    for (let level = split[0]!.levels.length - 1; level >= 1; level--) {
      const k = Math.min(level, COPIES) - 1;
      const copy = this.copies[k]!;
      const of = 2 ** (k + 1);
      const narrower = level < COPIES;
      if (narrower) {
        const offset = k + 2 === WIDE ? AROUND / AROUND_OF : 0;
        e['uOffset']!.value = [offset, offset];
        (e['uShare']!.value as Vector3).set(1, 1, 1);
        passes.draw('enlarge', this.copies[k + 1]!.halo.texture, copy.halo);
      }
      // Its own softness, twice (see above).
      const soft = 0.5 * (1 - 1 / of ** 2);
      g['uWidth']!.value = Math.sqrt((levelWidth(level) / of) ** 2 - soft);
      g['uDark']!.value = k + 1 >= WIDE;
      g['uWay']!.value = [1, 0];
      (g['uShare']!.value as Vector3).set(1, 1, 1);
      passes.draw('spread', copy.light.texture, copy.half);
      g['uWay']!.value = [0, 1];
      (g['uShare']!.value as Vector3).set(...share(level));
      passes.draw('spread', copy.half.texture, copy.halo, begun);
      begun = true;
    }
    (e['uShare']!.value as Vector3).setScalar(1 / unit);
    e['uOffset']!.value = [0, 0];
    e['uMost']!.value = most;
    passes.draw('enlarge', this.copies[0]!.halo.texture, to, true);
    e['uMost']!.value = mostLight(false);
  }

  dispose(): void {
    for (const c of this.copies) for (const t of Object.values(c)) t.dispose();
  }
}

/** What the blur keeps of each channel's light, beside the halo that `SensorHalo.draw` adds. */
export const coreOf = (wings: Wings): Bands =>
  wings.map((w) => {
    const { core, levels } = haloLevels(w);
    return ownNarrowest(wings.map((v) => haloLevels(v))) ? core : core + levels[0]!;
  }) as unknown as Bands;

/** Whether the narrowest curve is drawn by itself. */
const ownNarrowest = (split: readonly Levels[]): boolean =>
  split.some(({ levels }) => levels[0]! > WORTH);

/** The picture with its surroundings, in pixels of an 8th: where its smallest copies' pixels are whole. */
export const aroundSize = (width: number) => {
  const whole = 2 ** (COPIES - WIDE);
  return {
    width: whole * Math.ceil((width + 2 * AROUND) / AROUND_OF / whole),
    height: (SENSOR_GRID + 2 * AROUND) / AROUND_OF,
  };
};

/** The brightest that a star is in the small copies. */
const STAR = 30_000;

const target = (): WebGLRenderTarget =>
  new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    depthBuffer: false,
    minFilter: NearestFilter,
    magFilter: NearestFilter,
  });
