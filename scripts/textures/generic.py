"""Makes the procedural generic maps of public/textures/generic (sprint 15, S15-34). Run with
python3 -I scripts/textures/generic.py public/textures (needs numpy, and Pillow with WebP).

Each map is 1024x512, equirectangular, east longitudes with 0 at the centre, like the others. The
noise is sampled on the unit sphere (3D value noise), so every map is seamless in longitude and
unpinched at the poles. Fixed seeds: the same output on every run.

- greyscale, mean 190 (like convert.py's `generic`), tinted by the body: desert, volcanic, banded;
  old ice (sprint 16c), darker, mean 160;
- in colour, drawn under a near-white tint: ocean, continental, lava.
"""
import os
import sys

import numpy as np
from PIL import Image

W, H = 1024, 512
Q = 80
out = sys.argv[1]
os.makedirs(f'{out}/generic', exist_ok=True)

# Points on the unit sphere, one per pixel centre.
lon = (np.arange(W) + 0.5) / W * 2 * np.pi - np.pi
lat = np.pi / 2 - (np.arange(H) + 0.5) / H * np.pi
LON, LAT = np.meshgrid(lon, lat)
P = np.stack([np.cos(LAT) * np.cos(LON), np.cos(LAT) * np.sin(LON), np.sin(LAT)], axis=-1)


def lattice(seed):
    """A hashed lattice of values in [0, 1): a 256-entry permutation and value table."""
    rng = np.random.default_rng(seed)
    perm = rng.permutation(256)
    return np.concatenate([perm, perm]), rng.random(256)


def value_noise(p, seed):
    """3D value noise in [0, 1], smoothstepped trilinear."""
    perm, vals = lattice(seed)
    i = np.floor(p).astype(np.int64)
    f = p - i
    u = f * f * (3 - 2 * f)
    i &= 255

    def v(dx, dy, dz):
        h = perm[perm[perm[(i[..., 0] + dx) & 255] + ((i[..., 1] + dy) & 255)] + ((i[..., 2] + dz) & 255)]
        return vals[h]

    x00 = v(0, 0, 0) + (v(1, 0, 0) - v(0, 0, 0)) * u[..., 0]
    x10 = v(0, 1, 0) + (v(1, 1, 0) - v(0, 1, 0)) * u[..., 0]
    x01 = v(0, 0, 1) + (v(1, 0, 1) - v(0, 0, 1)) * u[..., 0]
    x11 = v(0, 1, 1) + (v(1, 1, 1) - v(0, 1, 1)) * u[..., 0]
    y0 = x00 + (x10 - x00) * u[..., 1]
    y1 = x01 + (x11 - x01) * u[..., 1]
    return y0 + (y1 - y0) * u[..., 2]


def fbm(p, freq, octaves, seed, gain=0.5):
    """Fractal sum of value noise, normalised to about [0, 1]."""
    total, amp, norm = 0.0, 1.0, 0.0
    for k in range(octaves):
        total = total + amp * value_noise(p * freq * 2**k + 17.3 * k, seed + k)
        norm += amp
        amp *= gain
    return total / norm


def ridged(p, freq, octaves, seed):
    """Ridged noise: sharp crests where the fbm crosses its middle, in [0, 1]."""
    return 1 - np.abs(2 * fbm(p, freq, octaves, seed) - 1)


def warp(p, amount, freq, seed):
    """Moves the sample points by a noise field, for flowing shapes."""
    d = np.stack([fbm(p, freq, 3, seed + 100 * k) - 0.5 for k in range(3)], axis=-1)
    return p + amount * d


def norm01(x):
    lo, hi = np.percentile(x, 0.5), np.percentile(x, 99.5)
    return np.clip((x - lo) / (hi - lo), 0, 1)


def grey(x, spread, mean=190):
    """Greyscale with mean 190 and standard deviation `spread`, as convert.py's `generic`."""
    g = mean + (x - x.mean()) * spread / max(x.std(), 1e-6)
    return Image.fromarray(np.clip(g, 0, 255).astype(np.uint8), 'L')


def ramp(x, stops):
    """Colours at x by linear blends between (position, '#rrggbb') stops."""
    pos = np.array([s[0] for s in stops])
    rgb = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], float)
    return np.stack([np.interp(x, pos, rgb[:, k]) for k in range(3)], axis=-1)


def colour(rgb):
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB')


def save(im, name):
    im.convert('RGB').save(f'{out}/generic/{name}.webp', 'WEBP', quality=Q, method=6)


def craters(seed, count, rmin, rmax):
    """Bowl-shaped dips with raised rims, at random places on the sphere, in about [-1, 0.3]."""
    rng = np.random.default_rng(seed)
    field = np.zeros(P.shape[:2])
    for _ in range(count):
        c = rng.normal(size=3)
        c /= np.linalg.norm(c)
        r = rmin * (rmax / rmin) ** rng.random()
        d = np.arccos(np.clip(P @ c, -1, 1)) / r
        field += np.where(d < 1, d * d - 1, 0.3 * np.exp(-((d - 1) / 0.25) ** 2))
    return field


# Ocean: deep water with a few islands (about 4% land) and shallows round them.
h = fbm(warp(P, 0.5, 1.5, 1), 2.2, 7, 2)
sea = np.percentile(h, 96)
depth = norm01(np.minimum(h, sea))
land = norm01(np.maximum(h - sea, 0))
water = ramp(depth, [(0, '#0a2350'), (0.75, '#123a74'), (0.95, '#1f5d98'), (1, '#3f86b4')])
ground = ramp(land, [(0, '#c9b98e'), (0.15, '#7d7454'), (0.6, '#6a5f4a'), (1, '#a39a8a')])
save(colour(np.where((h > sea)[..., None], ground, water)), 'ocean')

# Continental: oceans and land (about 35% land), barren land so it fits a world with or without
# life, lighter highlands.
h = fbm(warp(P, 0.6, 1.2, 11), 1.6, 8, 12)
sea = np.percentile(h, 65)
depth = norm01(np.minimum(h, sea))
land = norm01(np.maximum(h - sea, 0)) + 0.15 * (fbm(P, 12, 4, 13) - 0.5)
water = ramp(depth, [(0, '#0c2856'), (0.8, '#16437e'), (0.97, '#2a6ea4'), (1, '#4b92b8')])
ground = ramp(np.clip(land, 0, 1), [(0, '#9c8c68'), (0.1, '#7f7155'), (0.45, '#8a7558'),
                                    (0.75, '#a18e74'), (1, '#c9bfae')])
save(colour(np.where((h > sea)[..., None], ground, water)), 'continental')

# Desert: wide basins, dune fields (warped stripes), ridges and a few old craters.
basins = fbm(P, 1.8, 5, 21)
q = warp(P, 0.6, 3.0, 22)
dunes = ridged(q * np.array([1.0, 1.0, 6.0]), 18.0, 2, 27)
dune_mask = np.clip((fbm(P, 2.5, 3, 23) - 0.5) * 4, 0, 1)
ridges = ridged(P, 3.0, 5, 24)
x = 1.0 * basins + 0.2 * dunes * dune_mask + 0.3 * ridges ** 3 + 0.08 * craters(25, 40, 0.02, 0.12)
x += 0.12 * fbm(P, 24, 3, 26)
save(grey(x, 30), 'desert')

# Volcanic: dark flows over lighter ash, calderas with bright rims, fine texture.
flows = fbm(warp(P, 0.9, 2.2, 31), 3.0, 6, 32)
streaks = ridged(warp(P, 0.4, 4.0, 33), 5.0, 4, 34)
calderas = craters(35, 25, 0.015, 0.07)
x = -1.0 * np.clip((flows - 0.5) * 3, 0, 1) + 0.3 * streaks + 0.4 * calderas + 0.25 * fbm(P, 20, 3, 36)
save(grey(x, 35), 'volcanic')

# Lava: a dark, cracked crust over glowing rock, with molten lakes.
crust = fbm(P, 6.0, 5, 41)
cracks = ridged(warp(P, 0.3, 3.0, 42), 4.0, 5, 43)
lakes = np.clip((fbm(warp(P, 0.5, 1.5, 44), 1.8, 5, 45) - 0.62) * 8, 0, 1)
glow = np.clip(np.maximum((cracks - 0.91) * 12, lakes), 0, 1)
rock = ramp(crust, [(0, '#121010'), (0.5, '#2a2422'), (1, '#4a403a')])
hot = ramp(glow, [(0, '#3a1a0e'), (0.3, '#a8300e'), (0.7, '#f06a18'), (1, '#ffc25a')])
save(colour(rock * (1 - glow[..., None]) + hot * glow[..., None]), 'lava')

# Banded: soft zones and belts with eddies, for sub-Neptunes, Hycean worlds and cloud decks.
q = warp(P, 0.25, 2.5, 51)
latq = np.arcsin(np.clip(q[..., 2], -1, 1))
bands = np.sin(latq * 9 + 1.3 * np.sin(latq * 3.7)) + 0.5 * np.sin(latq * 23 + 0.7)
x = bands + 0.8 * fbm(warp(P, 0.15, 6, 52), 5.0, 4, 53)
save(grey(x, 18), 'banded')

# Old ice (sprint 16c, S16c-4): dark, dirty ice saturated with craters, as on Callisto, with bright
# clean ice thrown out of the few young ones, and one old ringed basin. Darker than the others.
rng = np.random.default_rng(66)
pits = np.tanh(1.5 * craters(62, 500, 0.01, 0.08)) + 0.8 * np.tanh(2 * craters(63, 1500, 0.003, 0.012))
x = 0.6 * fbm(P, 2.0, 6, 61) + 0.12 * pits
for _ in range(24):
    c = rng.normal(size=3)
    c /= np.linalg.norm(c)
    r = 0.003 * (0.015 / 0.003) ** rng.random()
    d = np.arccos(np.clip(P @ c, -1, 1)) / r
    x += 0.35 * np.exp(-(d / 1.2) ** 2) + 0.08 * np.exp(-d / 3)
c = np.array([0.3, -0.8, 0.5])
d = np.arccos(np.clip(P @ (c / np.linalg.norm(c)), -1, 1))
x += 0.04 * np.cos(d * 60) * np.exp(-d / 0.25) * (d < 0.5)
x += 0.08 * fbm(P, 30, 3, 64)
save(grey(x, 30, 160), 'old-ice')
