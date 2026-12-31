/**
 * The maps generated worlds wear on the map (S16d-24 in planning/sprint-16d.md): which size each one's
 * disc wants, asked for through `store/surfaces.ts`, and the textures made from them. Owned by the
 * renderer, so a new system frees them all.
 *
 * A world goes up a level at a time as its disc grows, and doesn't come down again as it shrinks; but
 * only two wear the largest, those last seen that close. On High the two larger levels come with their slopes, as
 * a normal map (S16d-22). Its clouds are a skin of their own, in the same sizes, and count apart.
 */

import {
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RedFormat,
  RepeatWrapping,
  RGFormat,
  SRGBColorSpace,
} from 'three';
import { CLOUD_GLOW } from '../../model/surface/clouds';
import type { SurfaceInput } from '../../model/surface/input';
import { GRID } from '../../model/surface/weather';
import type { SurfaceDetail } from '../store/settings';
import {
  litAt,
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
/** The most worlds that wear level 2 at once: 17 MB each on the GPU, with slopes and mipmaps, and 11 more for a glow. */
export const MOST_LARGEST = 2;

/** The level a disc this wide (px) wants, or null for none yet. */
export function levelFor(diameterPx: number, detail: SurfaceDetail): SurfaceLevel | null {
  if (detail === 'generic' || diameterPx < SURFACE_PX[0]) return null;
  if (diameterPx < SURFACE_PX[1]) return 0;
  return detail === 'high' && diameterPx >= SURFACE_PX[2] ? 2 : 1;
}

/**
 * The textures of one map, all of its size, by the material's slot each goes in; null for one that this map
 * hasn't. They are made, worn, counted and freed together, so another is an entry here and in `texturesOf`, and its slot in `BodyLayer`.
 */
export interface SkinTextures {
  /** Colour, and in its alpha 1 less the share of open water, for the glint (`bodyLight.ts`). */
  readonly map: DataTexture;
  /** The ground's slopes (S16d-22). */
  readonly normalMap: DataTexture | null;
  /** What hot ground shines by itself (sprint 16d's step 7). */
  readonly emissiveMap: DataTexture | null;
  /** The wind over its seas, which roughens them (step 9a). */
  readonly wind: DataTexture | null;
}

const texturesOf = (map: SurfaceMap, anisotropy: number): SkinTextures => ({
  // Clouds have two bytes a pixel, how thick and how much they hide, and a small glow from below.
  map: map.clouds
    ? dressed(new DataTexture(map.clouds.cover, map.width, map.height, RGFormat), anisotropy)
    : surfaceTexture(map, anisotropy),
  normalMap: slopesTexture(map, anisotropy),
  emissiveMap: map.clouds
    ? map.clouds.glow && colourTexture(map.clouds.glow, CLOUD_GLOW, anisotropy)
    : map.glow && colourTexture(map.glow, map, anisotropy),
  wind: map.wind && windTexture(map.wind),
});

const each = (textures: SkinTextures): DataTexture[] =>
  Object.values(textures).filter((t: DataTexture | null) => t !== null);

type PutMap = (textures: SkinTextures, map: SurfaceMap) => void;

/** `windMap`'s bytes, for `bodyLight.ts`. */
export const windTexture = (wind: Uint8Array<ArrayBuffer>): DataTexture =>
  dressed(new DataTexture(wind, GRID.width, GRID.height, RedFormat), 1);

/** One world's own map, as it is worn. */
export interface Skin {
  readonly input: SurfaceInput;
  /** Its clouds', not its ground's. */
  readonly clouds: boolean;
  /** Puts a map's textures on the sphere. */
  readonly put: PutMap;
  /** Null until the first map comes. */
  worn: {
    level: SurfaceLevel;
    map: SurfaceMap;
    textures: SkinTextures;
  } | null;
  /** The map asked for and not come yet, and how to take that back. */
  asked: { level: SurfaceLevel; lit: boolean; cancel: () => void } | null;
  /** The disc's diameter, px, and the frame it was last seen in. */
  px: number;
  seen: number;
  /** The frame it was last seen wanting level 2. */
  seenLarge: number;
}

export const surfaceTexture = (map: SurfaceMap, anisotropy: number): DataTexture =>
  colourTexture(map.color, map, anisotropy);

function colourTexture(
  pixels: SurfaceMap['color'],
  { width, height }: Pick<SurfaceMap, 'width' | 'height'>,
  anisotropy: number,
): DataTexture {
  const t = new DataTexture(pixels, width, height);
  t.colorSpace = SRGBColorSpace;
  return dressed(t, anisotropy);
}

/** Two bytes a pixel, half a colour map's: three.js finds the third part of the normal from the two. */
export function slopesTexture(map: SurfaceMap, anisotropy: number): DataTexture | null {
  if (!map.slopes) return null;
  return dressed(new DataTexture(map.slopes, map.width, map.height, RGFormat), anisotropy);
}

function dressed(t: DataTexture, anisotropy: number): DataTexture {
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

const litOf = ({ input, clouds }: Skin, level: SurfaceLevel, wanted: boolean): boolean =>
  !clouds && litAt(input, level, wanted);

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
  add(input: SurfaceInput, put: PutMap, clouds = false): Skin {
    const skin: Skin = {
      input,
      clouds,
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
    if (skin.worn) for (const t of each(skin.worn.textures)) t.dispose();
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
    const high = detail === 'high';
    const { worn } = skin;
    if (worn?.level === 2 && !high) {
      this.ask(skin, 1, high);
      return;
    }
    // The setting has changed: the same size, with slopes or without.
    if (worn && worn.map.lit !== litOf(skin, worn.level, high)) {
      this.ask(skin, worn.level, high);
      return;
    }
    let want = levelFor(diameterPx, detail);
    if (want === null) return;
    if (want === 2) {
      skin.seenLarge = this.frame;
      if (worn?.level !== 2 && !this.roomForLargest(skin)) want = 1;
    }
    const level = worn?.level ?? -1;
    if (want > level) this.ask(skin, (level + 1) as SurfaceLevel, high);
  }

  /** Whether another may wear the largest map: not while enough others do that are seen that close now. */
  private roomForLargest(skin: Skin): boolean {
    let others = 0;
    for (const s of this.skins) {
      const has = s.worn?.level === 2 || s.asked?.level === 2;
      if (s !== skin && s.clouds === skin.clouds && has && s.seenLarge >= this.frame - 1) others++;
    }
    return others < MOST_LARGEST;
  }

  private ask(skin: Skin, level: SurfaceLevel, wanted: boolean): void {
    const lit = litOf(skin, level, wanted);
    if (skin.asked?.level === level && skin.asked.lit === lit) return;
    skin.asked?.cancel();
    const mine = { level, lit, cancel: () => {} };
    skin.asked = mine;
    mine.cancel = this.request(skin.input, level, {
      lit,
      ...(skin.clouds && { clouds: true }),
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
    const before = skin.worn;
    const textures = texturesOf(map, this.anisotropy);
    skin.worn = { level: map.level, map, textures };
    skin.put(textures, map);
    if (before) for (const t of each(before.textures)) t.dispose();
    if (map.level !== 2) return;
    // The one seen that close longest ago gives its largest map up.
    const large = [...this.skins].filter((s) => s.worn?.level === 2 && s.clouds === skin.clouds);
    if (large.length <= MOST_LARGEST) return;
    large.sort((a, b) => a.seenLarge - b.seenLarge);
    this.shrink(large[0]!);
  }

  /** Back to level 1, whether or not it is in view: the map is kept, so it comes at once. */
  private shrink(skin: Skin): void {
    skin.seen = this.frame;
    this.ask(skin, 1, skin.worn!.map.lit);
  }

  /** How many worlds wear a ground of their own, or clouds, by level (the debug handle, tests). */
  count(clouds = false): Record<SurfaceLevel, number> {
    const n = { 0: 0, 1: 0, 2: 0 };
    for (const s of this.skins) if (s.worn && s.clouds === clouds) n[s.worn.level]++;
    return n;
  }

  /** Bytes of these textures on the GPU: four a pixel in colour or glow, two for slopes or clouds, one for wind, and a third more for mipmaps. */
  bytes(): number {
    let sum = 0;
    for (const { worn } of this.skins) {
      if (!worn) continue;
      for (const t of each(worn.textures)) {
        const { width, height } = t.image as { width: number; height: number };
        const each = t.format === RGFormat ? 2 : t.format === RedFormat ? 1 : 4;
        sum += (width * height * each * 4) / 3;
      }
    }
    return Math.round(sum);
  }

  dispose(): void {
    for (const s of [...this.skins]) this.remove(s);
  }
}
