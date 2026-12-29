import { NoColorSpace, SRGBColorSpace, TextureLoader, type Texture } from 'three';

/**
 * Lazy texture loading for bodies (S8b-3 in planning/archive/sprint-8b.md): a map is requested the first
 * time its body's disc is at least TEXTURE_LOAD_PX across, at most once, and never unloaded.
 */

/** Disc diameter, CSS px, at which a body's texture is requested. */
export const TEXTURE_LOAD_PX = 6;

/** Whether a disc of this projected radius (px, `frame.discPx`) needs its texture. */
export const wantsTexture = (discRadiusPx: number): boolean => 2 * discRadiusPx >= TEXTURE_LOAD_PX;

/** Loads one URL: calls `onLoad` or `onError` once. Injected, so tests need no network. */
export type LoadTexture = (url: string, onLoad: (t: Texture) => void, onError: () => void) => void;

/** The default loader: three's TextureLoader, with the app's base URL in front. */
export function browserLoader(): LoadTexture {
  const loader = new TextureLoader();
  const base = import.meta.env.BASE_URL;
  return (url, onLoad, onError) => loader.load(`${base}${url}`, onLoad, undefined, onError);
}

type Entry =
  | { state: 'pending'; waiting: ((t: Texture) => void)[] }
  | { state: 'loaded'; texture: Texture }
  | { state: 'failed' };

export class BodyTextures {
  private readonly entries = new Map<string, Entry>();
  private readonly load: LoadTexture;
  private readonly anisotropy: number;

  constructor(load: LoadTexture, anisotropy: number) {
    this.load = load;
    this.anisotropy = Math.min(8, Math.max(1, anisotropy));
  }

  /**
   * Requests `url` (once) and calls `onReady` when it has loaded, at once if it already has.
   * A failure is logged once and `onReady` is never called, so the flat sphere stays.
   *
   * `amount` is for a picture that says how much of something there is (the Earth's clouds), not a colour: read as
   * one, the GPU would undo sRGB's curve and make a half into a fifth.
   */
  request(url: string, onReady: (t: Texture) => void, amount = false): void {
    const e = this.entries.get(url);
    if (e?.state === 'loaded') onReady(e.texture);
    else if (e?.state === 'pending') e.waiting.push(onReady);
    else if (!e) {
      const pending: Entry = { state: 'pending', waiting: [onReady] };
      this.entries.set(url, pending);
      this.load(
        url,
        (texture) => {
          texture.colorSpace = amount ? NoColorSpace : SRGBColorSpace;
          texture.anisotropy = this.anisotropy;
          this.entries.set(url, { state: 'loaded', texture });
          for (const f of pending.waiting) f(texture);
        },
        () => {
          this.entries.set(url, { state: 'failed' });
          console.warn(`Body texture failed to load: ${url}`);
        },
      );
    }
  }

  /** URLs and their states, for tests and the debug handle. */
  states(): Record<string, Entry['state']> {
    return Object.fromEntries([...this.entries].map(([url, e]) => [url, e.state]));
  }

  dispose(): void {
    for (const e of this.entries.values()) if (e.state === 'loaded') e.texture.dispose();
    this.entries.clear();
  }
}
