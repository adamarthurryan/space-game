/**
 * The halo: the little light that a telescope spreads far from where it belongs (sprint 16e's step 11b, asked for by the user). It is always
 * there, in proportion to the light, so it shows only round what is over-exposed, or beside what is far fainter. Two parts: the wings of
 * diffraction, and what the optics scatter (`Scatter` in `foundation/content/telescopes.ts`).
 *
 * Left out: struts and a mirror's hole (spikes), and light thrown about inside a camera behind mirrors. What the eye adds is the eye's (step
 * 12).
 */

import type { Telescope } from '../../foundation/content/telescopes';
import { sharpness } from './optics';

/**
 * One part of a halo. Its light in a steradian goes as (1 + (θ / shoulder)²)^(−slope / 2): even in the middle, and falling by the
 * power `slope` of the angle far out.
 */
export interface Wing {
  /** The share of a point's whole light that is in it. */
  share: number;
  /** rad, or pixels. */
  shoulder: number;
  /** Over 2, or its light had no end. */
  slope: number;
}

/**
 * The wings of diffraction at a round opening. Far out its rings' mean is λ ÷ (π³ D θ³) of the light in a steradian (from Airy's (2 J₁(x) /
 * x)², whose far rings average 4 ÷ π x³; Hasan and Burrows 1995 have the same third power). Even within the first dark ring, that leaves 2 ÷
 * (1.22 π²) = 0.166 of the light to them; really 0.162 is outside that ring (Born and Wolf). The rest is the middle, which the blur draws
 * (`blurPixels`).
 */
const DIFFRACTED: Omit<Wing, 'shoulder'> = { share: 2 / (1.22 * Math.PI ** 2), slope: 3 };

/**
 * Metres: dust sends its light aside by a wavelength over this. Specks of 10 to 500 µm in radius, whose number falls by the power 4.5 of it,
 * each as a round disc of its size does (Hasan and Burrows 1995, 5.3): all of those added up, at all angles, are a wing of slope 3 with this
 * to some 33%, and to a factor of 1.8 at worst, from 6″ to 3°. In the middle they give the 1.35 × 10⁻⁹ ÷ λ² of the light a square arcsecond
 * that the paper has.
 */
const DUST_SPREADS = 164e-6;

/** What a telescope's optics scatter at a wavelength, metres: by their roughness, and by dust; or both in one as measured, and nothing. */
export function scatterOf(
  { scatter }: Telescope,
  wavelength: number,
): readonly [rough: Wing, dust: Wing] {
  const { slope } = scatter;
  if (scatter.by === 'measured') {
    const { peak, shoulder } = scatter;
    const all = { share: (2 * Math.PI * peak * shoulder ** 2) / (slope - 2), shoulder, slope };
    return [all, { ...all, share: 0 }];
  }
  // A ripple of a length sends light aside by the wavelength over it, and all of them (4π × roughness ÷ wavelength)² of it (Hasan and Burrows 1995,
  // their 11 to 15, of which this is the whole). Nearer than the longest ripples send it nothing was measured: even there.
  const rough = {
    share: 1 - Math.exp(-(((4 * Math.PI * scatter.rms) / wavelength) ** 2)),
    shoulder: wavelength / scatter.ripples,
    slope,
  };
  // As much again is stopped by it, and lost to every pixel alike.
  return [rough, { share: scatter.dust, shoulder: wavelength / DUST_SPREADS, slope: 3 }];
}

/** What a picture's light is spread by: the rings' mean, and the two that are scattered. */
export type Halo = readonly [diffracted: Wing, rough: Wing, dust: Wing];

/** A telescope's whole halo at a wavelength, metres: diffraction's wings, and what is scattered. Angles are rad. */
export function haloOf(telescope: Telescope, wavelength: number): Halo {
  const [rough, dust] = scatterOf(telescope, wavelength);
  return [
    {
      ...DIFFRACTED,
      share: DIFFRACTED.share * (1 - rough.share - dust.share),
      shoulder: sharpness(telescope.aperture, wavelength),
    },
    rough,
    dust,
  ];
}

/** The same with its shoulders in pixels, of `pixel` rad. */
export function inPixels([diffracted, rough, dust]: Halo, pixel: number): Halo {
  const small = (wing: Wing): Wing => ({ ...wing, shoulder: wing.shoulder / pixel });
  return [small(diffracted), small(rough), small(dust)];
}

/** The share of a point's light in a wing at some distance from it, over a unit of area (in the shoulder's unit, squared). */
export function wingAt({ share, shoulder, slope }: Wing, distance: number): number {
  const middle = (share * (slope - 2)) / (2 * Math.PI * shoulder ** 2);
  return middle * (1 + (distance / shoulder) ** 2) ** (-slope / 2);
}
/** …and the share of a point's light farther from it than that. */
export const wingBeyond = ({ share, shoulder, slope }: Wing, distance: number): number =>
  share * (1 + (distance / shoulder) ** 2) ** (1 - slope / 2);

// Drawing it. A wing is a sum of bell curves, each twice as wide as the one before, and a wide bell curve can be drawn in a small copy of the
// picture (`app/render/sensor/halo.ts`).

/** Pixels: the width (standard deviation) of the narrowest of them. What is narrower still stays with the blur. */
export const NARROWEST = 1.5;
/** How many are drawn: the widest is `NARROWEST` × 2¹², 6,144 pixels, six times the picture's height. It stands for all the wider too. */
export const HALO_LEVELS = 13;
/** The width of each, pixels. */
export const levelWidth = (level: number): number => NARROWEST * 2 ** level;

/** Γ, to 1 part in 10⁹ (Stirling's series, Abramowitz and Stegun 1964, 6.1.37, from 8 up, and 6.1.15 down from there). */
function gamma(x: number): number {
  let under = 1;
  for (; x < 8; x++) under *= x;
  const series = 1 + 1 / (12 * x) + 1 / (288 * x ** 2) - 139 / (51_840 * x ** 3);
  return (Math.sqrt((2 * Math.PI) / x) * (x / Math.E) ** x * series) / under;
}

/**
 * The share of a point's light in the bell curve of one level, of light that goes as peak × (1 + r²/a²)^(−s) a square pixel, with the shoulder `a`
 * in pixels and s half the slope. That is the integral of e^(−u r²) × peak × (u a²)^s e^(−u a²) ÷ Γ(s) over ln u (Γ's own definition), so bell
 * curves an octave apart add up to it, to 2% for these slopes.
 */
export function levelOf(peak: number, shoulder: number, slope: number, level: number): number {
  const u = shoulder ** 2 / (2 * levelWidth(level) ** 2);
  const s = slope / 2;
  return (peak * Math.PI * shoulder ** 2 * 2 * Math.LN2 * u ** (s - 1) * Math.exp(-u)) / gamma(s);
}
/** …for a wing in pixels. */
export const levelShare = (wing: Wing, level: number): number =>
  levelOf(wingAt(wing, 0), wing.shoulder, wing.slope, level);

/** What is drawn of light that is spread: the share that stays where it is, and that of each bell curve. */
export interface Levels {
  core: number;
  levels: readonly number[];
}

/** How a halo in pixels is drawn: each level's share, and what the blur keeps. */
export function haloLevels(wings: readonly Wing[]): Levels {
  const at = (level: number) => wings.reduce((sum, w) => sum + levelShare(w, level), 0);
  const levels = Array.from({ length: HALO_LEVELS }, (_, k) => at(k));
  let core = 1 - levels.reduce((a, b) => a + b);
  // Wider ones are as flat as the widest, over anything drawn: it takes as much as is as bright as they are. Nearly all their light falls farther off.
  for (let over = 1; over <= 80; over++) {
    const share = at(HALO_LEVELS - 1 + over);
    core -= share;
    levels[HALO_LEVELS - 1]! += share / 4 ** over;
  }
  return { core, levels };
}
