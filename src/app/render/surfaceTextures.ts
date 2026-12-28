/**
 * The maps generated worlds wear on the map (S16d-24 in planning/sprint-16d.md): which size each one's
 * disc wants, asked for through `store/surfaces.ts`, and the textures made from them. Owned by the
 * renderer, so a new system frees them all.
 *
 * A world goes up a level at a time as its disc grows, and doesn't come down again as it shrinks; but
 * only two wear the largest, those last seen that close.
 */

import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from 'three';
import type { SurfaceInput } from '../../model/surface/input';
import type { SurfaceDetail } from '../store/settings';
import {
  requestSurface,
  type RequestSurface,
  type SurfaceLevel,
  type SurfaceMap,
} from '../store/surfaces';
import { TEXTURE_LOAD_PX } from './bodyTextures';

/**
 * Disc diameters, CSS px, from which a world wears each level (S16d-24): about where the level below
 * would show less than a texel a pixel at the middle of the disc. To be set at look 1.
 */
export const SURFACE_PX: Readonly<Record<SurfaceLevel, number>> = {
  0: TEXTURE_LOAD_PX,
  1: 48,
  2: 500,
};
/** The most worlds that wear level 2 at once: 11 MB each on the GPU, with mipmaps. */
export const MOST_LARGEST = 2;

/** The level a disc this wide (px) wants, or null for none yet. */
export function levelFor(diameterPx: number, detail: SurfaceDetail): SurfaceLevel | null {
  if (detail === 'generic' || diameterPx < SURFACE_PX[0]) return null;
  if (diameterPx < SURFACE_PX[1]) return 0;
  return detail === 'high' && diameterPx >= SURFACE_PX[2] ? 2 : 1;
}

/** One world's own map, as it is worn. */
export interface Skin {
  readonly input: SurfaceInput;
  /** Puts a map on the sphere. */
  readonly put: (t: Texture) => void;
  /** Null until the first map comes. */
  worn: { level: SurfaceLevel; map: SurfaceMap; texture: DataTexture } | null;
  /** The level asked for and not come yet, and how to take that back. */
  asked: { level: SurfaceLevel; cancel: () => void } | null;
  /** The disc's diameter, px, and the frame it was last seen in. */
  px: number;
  seen: number;
  /** The frame it was last seen wanting level 2. */
  seenLarge: number;
}

export function surfaceTexture(map: SurfaceMap, anisotropy: number): DataTexture {
  const t = new DataTexture(map.color, map.width, map.height);
  t.colorSpace = SRGBColorSpace;
  // The map's first row is the north, as an image's top is.
  t.flipY = true;
  // Its east and west edges meet, so they blend across.
  t.wrapS = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.needsUpdate = true;
  return t;
}

export class SurfaceTextures {
  private readonly skins = new Set<Skin>();
  private readonly anisotropy: number;
  private readonly request: RequestSurface;
  private frame = 1;

  constructor(anisotropy: number, request: RequestSurface = requestSurface) {
    this.anisotropy = Math.min(8, Math.max(1, anisotropy));
    this.request = request;
  }

  /** A world that will wear its own map: `put` is called with each that comes. */
  add(input: SurfaceInput, put: (t: Texture) => void): Skin {
    const skin: Skin = {
      input,
      put,
      worn: null,
      asked: null,
      px: 0,
      seen: 0,
      seenLarge: 0,
    };
    this.skins.add(skin);
    return skin;
  }

  /** Takes a world's own map off, and frees it. The caller puts something else on the sphere first. */
  remove(skin: Skin): void {
    skin.asked?.cancel();
    skin.asked = null;
    skin.worn?.texture.dispose();
    skin.worn = null;
    this.skins.delete(skin);
  }

  /** A new frame: worlds are out of view until `see` says otherwise. */
  begin(): void {
    this.frame++;
  }

  /** The skin's world is in view, its disc this wide (px): asks for the next map it wants. */
  see(skin: Skin, diameterPx: number, detail: SurfaceDetail): void {
    skin.px = diameterPx;
    skin.seen = this.frame;
    if (skin.worn?.level === 2 && detail !== 'high') {
      this.ask(skin, 1);
      return;
    }
    let want = levelFor(diameterPx, detail);
    if (want === null) return;
    if (want === 2) {
      skin.seenLarge = this.frame;
      if (skin.worn?.level !== 2 && !this.roomForLargest(skin)) want = 1;
    }
    const worn = skin.worn?.level ?? -1;
    if (want > worn) this.ask(skin, (worn + 1) as SurfaceLevel);
  }

  /** Whether another may wear the largest map: not while enough others do that are seen that close now. */
  private roomForLargest(skin: Skin): boolean {
    let others = 0;
    for (const s of this.skins) {
      const has = s.worn?.level === 2 || s.asked?.level === 2;
      if (s !== skin && has && s.seenLarge >= this.frame - 1) others++;
    }
    return others < MOST_LARGEST;
  }

  private ask(skin: Skin, level: SurfaceLevel): void {
    if (skin.asked?.level === level) return;
    skin.asked?.cancel();
    const mine = { level, cancel: () => {} };
    skin.asked = mine;
    mine.cancel = this.request(skin.input, level, {
      size: () => (skin.seen === this.frame ? skin.px : 0),
      onReady: (map) => {
        if (skin.asked !== mine) return;
        skin.asked = null;
        this.wear(skin, map);
      },
      onDropped: () => {
        if (skin.asked === mine) skin.asked = null;
      },
    });
  }

  private wear(skin: Skin, map: SurfaceMap): void {
    const before = skin.worn?.texture;
    const texture = surfaceTexture(map, this.anisotropy);
    skin.worn = { level: map.level, map, texture };
    skin.put(texture);
    before?.dispose();
    if (map.level !== 2) return;
    // The one seen that close longest ago gives its largest map up.
    const large = [...this.skins].filter((s) => s.worn?.level === 2);
    if (large.length <= MOST_LARGEST) return;
    large.sort((a, b) => a.seenLarge - b.seenLarge);
    this.shrink(large[0]!);
  }

  /** Back to level 1, whether or not it is in view: the map is kept, so it comes at once. */
  private shrink(skin: Skin): void {
    skin.seen = this.frame;
    this.ask(skin, 1);
  }

  /** How many textures there are, by level (the debug handle, tests). */
  count(): Record<SurfaceLevel, number> {
    const n = { 0: 0, 1: 0, 2: 0 };
    for (const s of this.skins) if (s.worn) n[s.worn.level]++;
    return n;
  }

  dispose(): void {
    for (const s of [...this.skins]) this.remove(s);
  }
}
