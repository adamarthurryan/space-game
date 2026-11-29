"""Converts the downloaded maps into public/textures (sprint 8b, S8b-2). Run with python3 -I."""
import sys, os
from PIL import Image, ImageOps, ImageStat

src, out = sys.argv[1], sys.argv[2]
os.makedirs(f'{out}/bodies', exist_ok=True)
os.makedirs(f'{out}/generic', exist_ok=True)
Q = 80

def save(im, path, w, q=Q):
    im = im.convert('RGB') if im.mode not in ('RGB', 'L') else im
    if im.size[0] > w:
        im = im.resize((w, w // 2), Image.LANCZOS)
    im.save(f'{out}/{path}', 'WEBP', quality=q, method=6)

def fill_black(im, thresh=12):
    """Unimaged areas (pure black) take the mean colour of the imaged ones."""
    im = im.convert('RGB')
    mask = im.convert('L').point(lambda v: 255 if v > thresh else 0)
    mean = tuple(int(c) for c in ImageStat.Stat(im, mask).mean)
    flat = Image.new('RGB', im.size, mean)
    return Image.composite(im, flat, mask)

def tint(im, hexc, k=0.5):
    """Blends a near-grey map towards its body's colour, keeping brightness."""
    r, g, b = (int(hexc[i:i + 2], 16) for i in (1, 3, 5))
    m = max(r, g, b)
    grey = im.convert('L')
    coloured = Image.merge('RGB', [grey.point(lambda v, c=c: v * c / m) for c in (r, g, b)])
    return Image.blend(im.convert('RGB'), coloured, k)

def generic(im, spread=30):
    """Greyscale with mean 190 and standard deviation `spread`: tinted by the body (S8b-8)."""
    g = im.convert('L')
    st = ImageStat.Stat(g)
    mean, sd = st.mean[0], max(st.stddev[0], 1)
    return g.point(lambda v: max(0, min(255, 190 + (v - mean) * spread / sd)))

sss = lambda n: Image.open(f'{src}/sss/{n}.jpg')
nasa = lambda n: Image.open(f'{src}/nasa/{n}.jpg')

# Solar System Scope (CC BY 4.0).
save(sss('8k_earth_daymap'), 'bodies/earth.webp', 4096)
save(sss('8k_moon'), 'bodies/moon.webp', 4096)
for body, name in [('sun', '2k_sun'), ('mercury', '2k_mercury'), ('venus', '2k_venus_atmosphere'),
                   ('mars', '2k_mars'), ('jupiter', '2k_jupiter'), ('saturn', '2k_saturn'),
                   ('uranus', '2k_uranus'), ('neptune', '2k_neptune')]:
    save(sss(name), f'bodies/{body}.webp', 2048)
save(sss('2k_earth_nightmap'), 'bodies/earth-night.webp', 1024)
save(sss('2k_earth_clouds').convert('L'), 'bodies/earth-clouds.webp', 1024)
ring = Image.open(f'{src}/sss/2k_saturn_ring_alpha.png').resize((1024, 64), Image.LANCZOS)
ring.save(f'{out}/bodies/saturn-rings.png', optimize=True)

# NASA 3D Resources (no copyright).
TINTS = {'europa': '#cdbfa6', 'ganymede': '#a99f92', 'callisto': '#7d7268'}
MAJOR = {'io': 'Jupiter - Io (A)', 'europa': 'Jupiter - Europa', 'ganymede': 'Jupiter - Ganymede',
         'callisto': 'Jupiter - Callisto', 'titan': 'Saturn - Titan', 'triton': 'Neptune - Triton',
         'pluto': 'Pluto', 'charon': 'Pluto - Charon'}
SMALL = {'phobos': 'Mars - Phobos', 'deimos': 'Mars - Deimos', 'mimas': 'Saturn - Mimas',
         'enceladus': 'Saturn - Enceladus', 'tethys': 'Saturn - Tethys', 'dione': 'Saturn - Dione',
         'rhea': 'Saturn - Rhea', 'iapetus': 'Saturn - Iapetus', 'miranda': 'Uranus - Miranda',
         'ariel': 'Uranus - Ariel', 'umbriel': 'Uranus - Umbriel', 'titania': 'Uranus - Titania',
         'oberon': 'Uranus - Oberon'}
UNIMAGED_BLACK = {'triton', 'miranda', 'ariel', 'umbriel', 'titania', 'oberon'}
for body, name in {**MAJOR, **SMALL}.items():
    im = nasa(name).convert('RGB')
    if body in UNIMAGED_BLACK:
        im = fill_black(im)
    if body in TINTS:
        im = tint(im, TINTS[body])
    save(im, f'bodies/{body}.webp', 1024 if body in MAJOR else 512)

# Generic looks (S8b-8), from Solar System Scope's fictional dwarf planets and the giants.
for kind, name, spread in [('rocky', '2k_makemake_fictional', 30),
                           ('cratered', '2k_ceres_fictional', 30), ('icy', '2k_eris_fictional', 22),
                           ('gas-giant', '2k_jupiter', 28), ('ice-giant', '2k_neptune', 10)]:
    save(generic(sss(name), spread), f'generic/{kind}.webp', 1024)
