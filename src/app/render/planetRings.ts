import {
  Color,
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  SRGBColorSpace,
  Vector3,
  type Quaternion,
  type Texture,
  type Vector3Like,
} from 'three';
import { createRng, range, type Rng } from '../../foundation/math/rng';
import type { RingComposition, Rings } from '../../model/system/body';

export type RingMesh = Mesh<RingGeometry, MeshBasicMaterial>;

/**
 * Rings scatter light, so they stay bright at low Sun angles and seen from the far side: this much
 * of their colour shows whatever the light.
 */
const OWN_LIGHT = new Color(0x8c8c8c);

/**
 * A planet's rings (S8b-6 in planning/archive/sprint-8b.md): a flat annulus in the planet's equatorial
 * plane, built in units of the planet's radius so it can be a child of the planet's sphere (it
 * then moves, turns, hides and dims with it). Its UVs are remapped so u runs from the inner to the
 * outer edge, sampling a 1D radial strip with alpha.
 */
export function createRingMesh(innerRatio: number, outerRatio: number): RingMesh {
  const geometry = new RingGeometry(innerRatio, outerRatio, 256, 1);
  // RingGeometry lies in xy; the sphere's equator is its xz plane (its pole is +y).
  geometry.rotateX(-Math.PI / 2);
  const pos = geometry.attributes['position']!;
  const uv = geometry.attributes['uv']!;
  const v = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    uv.setXY(i, (Math.hypot(v.x, v.z) - innerRatio) / (outerRatio - innerRatio), 0.5);
  }
  uv.needsUpdate = true;
  // Unlit: a flat sheet lit from far off has one brightness all over (`lightRings`), so working it
  // out for every pixel would only cost time.
  const material = new MeshBasicMaterial({
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    // It is flat, so one pass shows the same as three's back and front passes, for half the cost.
    forceSinglePass: true,
  });
  const mesh: RingMesh = new Mesh(geometry, material);
  mesh.name = 'rings';
  // Hidden until its strip has loaded.
  mesh.visible = false;
  return mesh;
}

/** Draws the rings with this strip: its colour and its alpha. */
export function showRingStrip(mesh: RingMesh, strip: Texture): void {
  mesh.material.map = strip;
  mesh.material.needsUpdate = true;
  mesh.visible = true;
}

/** A light as `lightRings` reads it: its place, relative to the scene's origin, and its colour. */
export interface RingLight {
  position: Vector3;
  color: Color;
  intensity: number;
}

const pole = new Vector3();
const toward = new Vector3();

/**
 * Lights bright rings as three's Lambert term would, once for the whole sheet (S16b-65 in
 * planning/sprint-16b.md): the side the camera is on, by each light's angle to it, plus the ambient
 * light and the rings' own. `planet` is the sphere the rings are a child of, placed and turned.
 */
export function lightRings(
  mesh: RingMesh,
  planet: { position: Vector3; quaternion: Quaternion },
  camera: Vector3Like,
  ambient: number,
  lights: readonly RingLight[],
): void {
  pole.set(0, 1, 0).applyQuaternion(planet.quaternion);
  if (toward.copy(camera).sub(planet.position).dot(pole) < 0) pole.negate();
  const { color } = mesh.material;
  color.setRGB(ambient, ambient, ambient);
  for (const light of lights) {
    const facing = toward.copy(light.position).sub(planet.position).normalize().dot(pole);
    const share = Math.max(facing, 0) * light.intensity;
    color.r += light.color.r * share;
    color.g += light.color.g * share;
    color.b += light.color.b * share;
  }
  color.multiplyScalar(1 / Math.PI).add(OWN_LIGHT);
}

/**
 * How much more than evenly a ring's particle sends back at a phase angle, rad. A matt ball's (Lambert); or, for the lumps of ice and rock of
 * bright rings, which shine back where the light came from far more than a matt ball does, (π − α)^3.09, as Callisto does (Dones et al. 1993,
 * as given by Salo and French 2010, arXiv:1007.0349, with the albedo that goes with it: `RING_ALBEDO`).
 */
const sentBack = (phase: number, lumps: boolean): number =>
  lumps
    ? LUMPS * (Math.PI - phase) ** LUMPS_POWER
    : (8 / (3 * Math.PI)) * (Math.sin(phase) + (Math.PI - phase) * Math.cos(phase));
const LUMPS_POWER = 3.09;
/** What makes its mean over all ways 1, worked out by adding up. */
const LUMPS = 5.2762 / Math.PI ** LUMPS_POWER;

/**
 * The share that a flat sheet of many particles gives back of its star's light, over white ground square to it, to an eye on its lit side
 * (`lit`) or through to one on the other: light scattered once (Chandrasekhar 1960, *Radiative Transfer*, as for Saturn's rings in
 * arXiv:1310.2966), by matt balls or by `lumps` (`sentBack`), for particles that lose none. `depth` is its optical depth, `toStar` and `toEye`
 * the cosines from its pole (over 0), `phase` the angle between the two (rad). Left out, both for Saturn's B ring from Salo and French 2010:
 * light scattered more often (some 15% in red and 5% in near ultraviolet, at the most), and that lumps lie close together and hide each
 * other's shadows from an eye with the star behind it. So at 814 nm and 6° from there ours has 0.80 of the light Hubble measured from 4.5°
 * high, and 0.61 from 26°.
 */
export function ringShare(
  depth: number,
  toStar: number,
  toEye: number,
  lit: boolean,
  phase: number,
  lumps = false,
): number {
  const s = Math.max(toStar, 1e-4);
  const e = Math.max(toEye, 1e-4);
  const way = lit
    ? (s / (s + e)) * (1 - Math.exp(-depth * (1 / s + 1 / e)))
    : Math.abs(s - e) < 1e-4
      ? (depth / e) * Math.exp(-depth / e)
      : (s / (s - e)) * (Math.exp(-depth / s) - Math.exp(-depth / e));
  return (sentBack(phase, lumps) / 4) * way;
}
/** How much of what is behind them a strip hides on the mean (`ringStripPixels`), which `ringShare` is then shared out by. */
export const stripAlpha = ({ kind, opticalDepth }: Rings): number =>
  kind === 'faint' ? faintAlpha(opticalDepth) : 1 - Math.exp(-2 * opticalDepth);

/** Texels across a strip made here. */
export const STRIP_TEXELS = 512;

/** What the rings are made of, in colour (0 to 255): pale ice, dark rock, dull reddish dust. */
const RING_RGB: Readonly<Record<RingComposition, readonly [number, number, number]>> = {
  ice: [226, 216, 196],
  rock: [142, 124, 108],
  dust: [168, 138, 116],
};

/** A faint ring's alpha at an optical depth of 10⁻⁶ and under, and at 10⁻² and over. */
export const FAINT_ALPHA = { least: 0.025, most: 0.09 } as const;

/** …and the share of light that it sends back, linear, as a strip is on the mean. */
export function ringTint({ composition, kind }: Rings): readonly [number, number, number] {
  const [r, g, b] = RING_RGB[composition];
  const {
    r: red,
    g: green,
    b: blue,
  } = new Color().setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
  // A bright one's shade runs from 0.78 to 1, before sRGB's curve.
  const shade = kind === 'bright' ? 0.89 ** 2.2 : 1;
  return [red * shade, green * shade, blue * shade];
}

/**
 * The share of light that the particles of Saturn's B ring send back in all, by band: 0.21, 0.4 and 0.57 at 336, 555 and 814 nm (Salo and
 * French 2010, as above), read off between those at the bands' middles, 642, 535 and 455 nm.
 */
const RING_ALBEDO = [0.457, 0.383, 0.313] as const;
/**
 * What Saturn's own strip has on the mean there, 100,000 to 117,500 km out, linear: measured. It is how bright the rings looked in a
 * picture, and not this.
 */
const SATURNS_STRIP = [0.213, 0.181, 0.16] as const;
/** …and over the whole of it. */
const SATURNS_MEAN = [0.139, 0.12, 0.114] as const;

/**
 * In real units (sprint 16e): what a strip's colours are multiplied by, and what it then sends back on the mean. `own` is for Saturn, which
 * has a strip of its own. Ice made here is as bright as Saturn's B ring; rock and dust are as their colours are, and faint rings too.
 */
export function ringLight(
  rings: Rings,
  own: boolean,
): { by: readonly number[]; mean: readonly number[] } {
  if (own) {
    const by = RING_ALBEDO.map((a, k) => a / SATURNS_STRIP[k]!);
    return { by, mean: SATURNS_MEAN.map((m, k) => m * by[k]!) };
  }
  const mean = ringTint(rings);
  if (rings.kind === 'faint' || rings.composition !== 'ice') return { by: [1, 1, 1], mean };
  return { by: RING_ALBEDO.map((a, k) => a / mean[k]!), mean: RING_ALBEDO };
}

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
const faintAlpha = (depth: number): number =>
  FAINT_ALPHA.least + (FAINT_ALPHA.most - FAINT_ALPHA.least) * clamp01((Math.log10(depth) + 6) / 4);
const smooth = (x: number) => clamp01(x) ** 2 * (3 - 2 * clamp01(x));

/** Smooth noise, 0 to 1, of `cells` random values across the strip. */
function noise(rng: Rng, cells: number): (x: number) => number {
  const values = Array.from({ length: cells + 1 }, () => range(rng, 0, 1));
  return (x) => {
    const k = Math.min(Math.floor(x * cells), cells - 1);
    return values[k]! + (values[k + 1]! - values[k]!) * smooth(x * cells - k);
  };
}

/**
 * A planet's ring strip, RGBA from the inner to the outer edge (S16b-27 in planning/sprint-16b.md).
 * Bright rings: broad bands, fine ringlets and one to three gaps, all from the planet's ID, so the
 * same planet always has the same rings, as opaque as their optical depth makes them. Faint rings:
 * one even sheet with soft edges, at an alpha by the logarithm of the depth, brighter than true (at
 * 10⁻⁵ nothing would show).
 */
export function ringStripPixels(id: string, rings: Rings): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(4 * STRIP_TEXELS);
  const rgb = RING_RGB[rings.composition];
  const rng = createRng(`rings of ${id}`);
  const bands = noise(rng, 7);
  const ringlets = noise(rng, 90);
  const shade = noise(rng, 24);
  const gaps = Array.from({ length: Math.floor(range(rng, 1, 4)) }, () => ({
    at: range(rng, 0.2, 0.92),
    half: range(rng, 0.004, 0.018),
    left: range(rng, 0, 0.15),
  }));
  const faint = faintAlpha(rings.opticalDepth);
  for (let i = 0; i < STRIP_TEXELS; i++) {
    const x = (i + 0.5) / STRIP_TEXELS;
    let alpha: number;
    let light = 1;
    if (rings.kind === 'faint') {
      alpha = faint * smooth(x / 0.2) * smooth((1 - x) / 0.2);
    } else {
      let depth = rings.opticalDepth * (0.12 + 1.9 * bands(x) ** 1.6) * (0.7 + 0.6 * ringlets(x));
      for (const g of gaps) {
        const inside = 1 - smooth((Math.abs(x - g.at) - g.half) / 0.004);
        depth *= 1 - inside * (1 - g.left);
      }
      alpha = (1 - Math.exp(-2 * depth)) * smooth(x / 0.03) * smooth((1 - x) / 0.012);
      light = 0.78 + 0.22 * shade(x);
    }
    for (let c = 0; c < 3; c++) out[4 * i + c] = Math.round(rgb[c]! * light);
    out[4 * i + 3] = Math.round(255 * alpha);
  }
  return out;
}

/** `ringStripPixels` as a texture. Dispose it with the rings. */
export function createRingStrip(id: string, rings: Rings): DataTexture {
  const texture = new DataTexture(ringStripPixels(id, rings), STRIP_TEXELS, 1);
  texture.colorSpace = SRGBColorSpace;
  texture.magFilter = LinearFilter;
  // A faint sheet has nothing fine to keep sharp or to shimmer: one plain sample does.
  texture.minFilter = LinearFilter;
  if (rings.kind === 'bright') {
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 4;
  }
  texture.needsUpdate = true;
  return texture;
}
