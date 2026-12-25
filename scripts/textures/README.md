# Body textures

The maps in `public/textures/` (sprint 8b, decisions S8b-1 and S8b-2 in `planning/archive/sprint-8b.md`) are made by two scripts:

```bash
scripts/textures/fetch.sh /tmp/maps                                # download the sources
python3 -I scripts/textures/convert.py /tmp/maps public/textures   # convert them (needs Pillow with WebP)
```

`convert.py` writes equirectangular WebP at quality 80:

- 4096×2048 for Earth and the Moon, 2048×1024 for the Sun and the other planets;
- 1024×512 for the major moons, Pluto, Earth's clouds and night lights, and the generic set; 512×256 for the smaller moons (or the source size, if smaller);
- Saturn's rings as a 1024×64 PNG strip with alpha, spanning 70 700 to 141 100 km from Saturn's centre (calibrated on the Cassini Division and the A and B rings' edges).

It also:

- fills the unimaged (black) areas of Triton and the Uranian moons with the mean colour of their imaged areas;
- tints the near-grey maps of Europa, Ganymede and Callisto halfway towards their body colours;
- makes the five generic looks (S8b-8) greyscale, with mean 190 and a set spread, from Solar System Scope's fictional dwarf planets and the giants.

## Procedural generic maps (sprint 15)

Six more generic maps, for generated planets' and large moons' present-day surfaces (S15-34 in `planning/sprint-15.md`), are made from seeded noise with no source image:

```bash
python3 -I scripts/textures/generic.py public/textures   # needs numpy, and Pillow with WebP; ~20 s
```

It writes 1024×512 WebP at quality 80, the same bytes on every run (fixed seeds). The noise is sampled on the unit sphere, so the maps are seamless and unpinched at the poles.

- `desert`, `volcanic`, `banded`: greyscale with mean 190, tinted by the body, like the five above;
- `ocean`, `continental`, `lava`: in colour, drawn under a near-white (`COLOUR_LOOKS` in `src/app/render/bodyStyle.ts`).

`bodyStyle`'s `worldSurface` says which surface uses which: ocean and continental their own; desert, volcanic and molten (`lava`) theirs; Hycean worlds and sub-Neptunes `banded`; cratered, icy and the giants sprint 8b's.

Every map uses east longitudes with 0° at its centre. Licences and sources are in `public/textures/CREDITS.md`; a new map needs an entry there (the budget test checks it).
