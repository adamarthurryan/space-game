import { NoColorSpace, SRGBColorSpace, Texture } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BodyTextures, TEXTURE_LOAD_PX, wantsTexture, type LoadTexture } from './bodyTextures';

/** A loader that holds each request until the test settles it. */
function fakeLoader() {
  const calls: { url: string; ok(): void; fail(): void }[] = [];
  const load: LoadTexture = (url, onLoad, onError) =>
    calls.push({ url, ok: () => onLoad(new Texture()), fail: onError });
  return { calls, load };
}

describe('body textures (S8b-3)', () => {
  it('wants a texture from a disc 6 px across', () => {
    expect(TEXTURE_LOAD_PX).toBe(6);
    expect(wantsTexture(2.9)).toBe(false);
    expect(wantsTexture(3)).toBe(true);
  });

  it('requests a URL once, and hands the loaded texture to every waiter', () => {
    const { calls, load } = fakeLoader();
    const tex = new BodyTextures(load, 16);
    const a = vi.fn();
    const b = vi.fn();
    tex.request('textures/bodies/earth.webp', a);
    tex.request('textures/bodies/earth.webp', b);
    expect(calls).toHaveLength(1);
    expect(tex.states()).toEqual({ 'textures/bodies/earth.webp': 'pending' });
    calls[0]!.ok();
    expect(a).toHaveBeenCalledOnce();
    expect(b).toHaveBeenCalledOnce();
    const t = a.mock.calls[0]![0] as Texture;
    expect(t.colorSpace).toBe(SRGBColorSpace);
    expect(t.anisotropy).toBe(8);
    const c = vi.fn();
    tex.request('textures/bodies/earth.webp', c);
    expect(c).toHaveBeenCalledWith(t);
    expect(calls).toHaveLength(1);
  });

  it('reads a picture of an amount as it is, with no curve undone', () => {
    const { calls, load } = fakeLoader();
    const tex = new BodyTextures(load, 1);
    const a = vi.fn();
    tex.request('textures/bodies/earth-clouds.webp', a, true);
    calls[0]!.ok();
    expect((a.mock.calls[0]![0] as Texture).colorSpace).toBe(NoColorSpace);
  });

  it('logs a failure once and never retries it', () => {
    const { calls, load } = fakeLoader();
    const tex = new BodyTextures(load, 1);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = vi.fn();
    tex.request('textures/bodies/x.webp', a);
    calls[0]!.fail();
    tex.request('textures/bodies/x.webp', a);
    expect(calls).toHaveLength(1);
    expect(a).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
    expect(tex.states()['textures/bodies/x.webp']).toBe('failed');
    warn.mockRestore();
  });
});
