import {
  DataTexture,
  DoubleSide,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  RingGeometry,
  SRGBColorSpace,
  Vector3,
  type Texture,
} from 'three';
import { createRng, range, type Rng } from '../../foundation/math/rng';
import type { RingComposition, Rings } from '../../model/system/body';

type RingMaterial = MeshLambertMaterial | MeshBasicMaterial;
export type RingMesh = Mesh<RingGeometry, RingMaterial>;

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
  // Rings scatter light, so they stay bright at low Sun angles and seen from the far side: an
  // emissive copy of the strip (set with the map) under the Lambert term.
  const material = new MeshLambertMaterial({
    emissive: 0x8c8c8c,
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    // It is flat, so one pass shows the same as three's back and front passes, for half the cost.
    forceSinglePass: true,
  });
  const mesh = new Mesh<RingGeometry, RingMaterial>(geometry, material);
  mesh.name = 'rings';
  // Hidden until its strip has loaded.
  mesh.visible = false;
  return mesh;
}

/** Draws the rings with this strip: its colour, its alpha and its own faint light. */
export function showRingStrip(mesh: RingMesh, strip: Texture): void {
  mesh.material.map = strip;
  if (mesh.material instanceof MeshLambertMaterial) mesh.material.emissiveMap = strip;
  mesh.material.needsUpdate = true;
  mesh.visible = true;
}

/**
 * Faint rings (S16b-27): the same mesh, unlit. Most giants have them and up close they cover much of
 * the view, so they are kept cheap; dust this thin glows about alike from every side.
 */
export function createFaintRingMesh(innerRatio: number, outerRatio: number): RingMesh {
  const mesh = createRingMesh(innerRatio, outerRatio);
  mesh.material.dispose();
  mesh.material = new MeshBasicMaterial({
    transparent: true,
    side: DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
  });
  return mesh;
}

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

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);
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
  const depthShare = clamp01((Math.log10(rings.opticalDepth) + 6) / 4);
  const faint = FAINT_ALPHA.least + (FAINT_ALPHA.most - FAINT_ALPHA.least) * depthShare;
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
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  // A faint sheet has nothing fine to keep sharp.
  if (rings.kind === 'bright') texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
