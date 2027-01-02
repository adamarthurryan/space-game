# How a world is drawn: a guide

> **A living guide.** Kept up to date in the same way as [generator.md](generator.md): at the end of each sprint, and at each look checkpoint, for the rest of milestone 2 (root `CLAUDE.md`), when `src/model/surface/` or how bodies are drawn changes. **Last brought up to date:** the end of sprint 16e (2 January 2027, all its steps built, before its closing look): the sensors view draws the same worlds in real units, with a telescope's halo, by CCD, by eye or by their heat, and smeared by what moves in a long exposure, the ship too, with air that is lit along the line of sight, in exposures that take game time, with shadows of bodies and rings on each other, and counted by each camera's real pixels ([section 17](#17-exposure-what-is-physical-and-what-is-for-looks)). Since sprint 16d: maps hold heat in place of glow, and true slopes; Surface detail is Low or Medium; maps are kept on disk; and a whole system's are made in the background when it is opened ([section 14](#14-sizes-worker-memory)).

This guide follows a generated world from its saved facts to the screen. It is the companion of [generator.md](generator.md), which ends where this one begins: at a body's `WorldFacts`. It covers two layers of work: working out what the world is like, place by place (`src/model/surface/`), and drawing it (`src/app/store/` for the jobs, `src/app/render/` for the materials). Like the other guides it is for human coders and reviewers, not a source of truth. Where it disagrees with [architecture.md](../architecture.md#celestial-bodies), [features.md](../features.md), [decisions.md](../decisions.md) or the folders' own `CLAUDE.md` files, those win, and this guide should be fixed.

Two short code guides stay beside it: [surface.md](surface.md) for the surface layer's functions, and [render.md](render.md) for the whole map renderer (frame stages, camera, picking, other layers). Decisions are cited as `S16d-<n>`, from [sprint-16d.md](../../planning/sprint-16d.md).

## Contents

1. [What it is](#1-what-it-is)
2. [Principles](#2-principles)
3. [The pipeline at a glance](#3-the-pipeline-at-a-glance)

**Part 1: what the world is like**

4. [From facts to input](#4-from-facts-to-input)
5. [Kinds of ground](#5-kinds-of-ground)
6. [Features: what is where](#6-features-what-is-where)
7. [The physical layers](#7-the-physical-layers)
8. [The main rules, ground by ground](#8-the-main-rules-ground-by-ground)
9. [Make-up, rust, dust, wear and age](#9-make-up-rust-dust-wear-and-age)
10. [Clouds and winds](#10-clouds-and-winds)
11. [Aurorae: where and how bright](#11-aurorae-where-and-how-bright)
12. [Where the deposits lie](#12-where-the-deposits-lie)

**Part 2: how it is drawn**

13. [Painting the maps](#13-painting-the-maps)
14. [Sizes, worker, memory](#14-sizes-worker-memory)
15. [Which body wears what](#15-which-body-wears-what)
16. [Live drawing: light in the shader](#16-live-drawing-light-in-the-shader)
17. [Exposure: what is physical and what is for looks](#17-exposure-what-is-physical-and-what-is-for-looks)
18. [Quality settings and costs](#18-quality-settings-and-costs)
19. [Minor bodies](#19-minor-bodies)

**Working on it**

20. [Where the two parts still mix](#20-where-the-two-parts-still-mix)
21. [Testing and tools](#21-testing-and-tools)
22. [Planned and discussed](#22-planned-and-discussed)
23. [Recipes](#23-recipes)

## 1. What it is

The generator says that a world is, for instance, volcanic, 310 K, with 41% of its ground under lava, three dated basins and 0.4 bar of air. It doesn't say where anything is. The surface layer places it all from the world's own `seed`, and gives physical values at every place: height, material, wear, temperature. A painter then turns those into pictures for an eye, and the renderer lights the pictures live.

Nothing made here is in a save. The maps are made from the facts, in web workers, when a system is opened or a world is first seen close enough, and kept on disk for the last five systems opened ([section 14](#14-sizes-worker-memory)). What is kept there can always be made again.

## 2. Principles

- **What a world is, apart from how it is seen.** Physical layers come first and colour second (S16d-9). Only `paint.ts` and `palette.ts` know the ground's colours. The layers could also feed radar, a heat picture or a landing site.
- **Anything a player could discover is decided in the layers, never in the paint** (the user's rule). The painter gets the layers and a `Makeup`, never the facts or the seed, so it can't invent anything. `makeup.test.ts` holds it to that.
- **Clouds are weather.** Nothing discoverable may hang on them.
- **Rules with sources, no tuning toward a share or a look** (decision 667, as in the generator). Where no source was found the comment in the code says it is a judgement. The few numbers chosen for looks are named and kept in the painting and drawing (section 17).
- **Same seed, same world.** Every chance comes from `world.seed`, by `createRng` and one `fork` for each purpose, so a new feature never moves an old one.
- **Every size of map is the same world.** A small map only leaves out the finest craters and noise.
- **No seams.** Noise is sampled on the sphere, at each pixel's unit vector (S16d-19), so nothing pinches at the poles or breaks at the map's edge.
- **A saving of time never costs a picture, or a use to come.** It is proved by comparing the bytes of many worlds' maps.

## 3. The pipeline at a glance

```mermaid
flowchart TD
  W["Body.world, deposits, spin, star<br/>(saved)"] --> I["surfaceInputOf<br/>input.ts, frame.ts"]
  I --> F["surfaceFeatures<br/>features.ts: what is where"]
  F --> L["surfaceLayers<br/>layers.ts, kinds/: nine physical layers"]
  I --> L
  I --> M["makeupOf<br/>makeup.ts: what it is made of"]
  I --> K["skyOf, weatherOver, startClouds<br/>clouds.ts, weather.ts"]
  I --> S["surfaceSurvey<br/>sites.ts: deposits' places"]
  F --> S
  subgraph maps ["Pictures, made in the worker"]
    P["colour map<br/>paint.ts, palette.ts"]
    N["slope map<br/>slopes.ts"]
    G["heat map<br/>heat.ts"]
    WI["wind map<br/>weather.ts"]
    C["cloud map<br/>clouds.ts"]
  end
  L --> P
  M --> P
  L --> N
  L --> G
  K --> C
  K --> WI
  maps --> T["surfaceTextures.ts<br/>sizes, textures, memory"]
  T --> B["BodyLayer.ts and the materials<br/>sunlight, air, twilight, glint, glow"]
  A["auroraOf<br/>aurora.ts, from the BodySystem"] --> B
  B --> X["film curve, screen"]
```

| Step | Where | Runs |
| --- | --- | --- |
| Input, features, layers, make-up | `model/surface/` | in the worker, by the `surface` job |
| Painting, slopes, heat, clouds, wind | `model/surface/` | the same job |
| The job and its chunks | `app/store/surfaceJob.ts` | worker |
| Order, keeping and cancelling of maps | `app/store/surfaces.ts`, `jobs.ts` | main thread |
| The disk cache | `app/store/surfaceCache.ts`, `surfaceDb.ts` | main thread; packing and unpacking (`surfacePacking.ts`) in the worker |
| The background fill | `app/store/surfaceFill.ts`, shown by `app/ui/map/SurfaceProgress.tsx` | main thread; the maps in the workers |
| Which size a world wants; textures | `app/render/surfaceTextures.ts` | main thread, each frame |
| What each body wears | `app/render/layers/BodyLayer.ts`, `bodyStyle.ts` | main thread |
| Light, air, clouds, aurorae, rings | the materials in `app/render/` | graphics card |
| Deposits' sites | `sites.ts`, by the `survey` job | worker, only for the developer view |

---

# Part 1: what the world is like

## 4. From facts to input

`surfaceInputOf(system, id)` gathers everything a surface may be made from: the id, radius, gravity and density, the `WorldFacts`, the deposits, the star's temperature, the length of its day, its tilt, which way it spins, and a **frame**. The frame says where the facing point (a locked moon's planet) and the day side (a planet locked to its star) are, and which side leads on the orbit: 90° west of the facing point. A body without `world` gives null and keeps another look (section 15).

`surfaceKey(input)` is a hash of the input and `SURFACE_VERSION`: two worlds with one key have the same map. `sameWorld(input)` gives back the object that stood for an equal input lately (it remembers two worlds). Costly workings, such as rivers and sea level, are kept by input object, so this lets all sizes of one map share them.

Nothing here reads the generator or a body's history. A fact that a surface needs and lacks must be added to `WorldFacts` and saved. Since sprint 16e the record of how a system was made has its types in `model/system/record.ts`, where this layer could read one, but it doesn't yet (section 22).

## 5. Kinds of ground

`familyOf(world)` in `layers.ts` picks the code by the world's `surface`:

| `surface` | Family | Code in `kinds/` | What it draws |
| --- | --- | --- | --- |
| `cratered-ice` | old ice | `ice.ts` | dark, battered ice; dust, frost, bright cliffs, basins sunk to scars |
| `icy` | fresh ice | `freshIce.ts`, or `frozenSea.ts` with `water` | ridges, bands, stripes with plumes, cells of turning ice; or a whole sea frozen over |
| `cratered`, `volcanic`, `desert` | dry rock | `rocky.ts`, `dryGround.ts` | one ground for the three: craters, lava, volcanoes, dry seas, dunes |
| `molten` | molten | `molten.ts` | plates of skin on melt |
| `continental`, `arid`, `ocean` | wet | `wet.ts`, `wetGround.ts`, `crust.ts`, `belts.ts`, `rivers.ts` | land, seas, mountains, rivers, plants, snow, ice |
| `gaseous` | giant | `giant.ts`, `giantFacts.ts` | bands, storms, haze |
| `hycean` | hycean | `hycean.ts` | a bank of cloud over clear deep gas |

An unknown kind gives null, and the map shows a shared generic map: one family is never drawn as another. Which facts tell two worlds of a kind apart is in the [generator guide](generator.md#6-the-present-day-worlds-traits-and-what-is-going-on-now).

Each family has a `Prepare`: it makes the ground ready once for a map's width, then answers place by place.

## 6. Features: what is where

`surfaceFeatures(input)` gives the list of large things, for the layers, the deposits' sites and the developer view:

1. **Basins.** The dated ones first, each at its saved width and age. Undated ones that lava filled are the lowest near one "heart", as the Moon's seas lie together; on dry rock, empty ones that would fall there are moved to the other side. On ice an old, wide basin may be an `ice-scar`.
2. **On dry rock:** lava plains, small seas, dry sea beds, salt flats, volcanoes, rifts, the high side of a two-faced world, pale highlands, polar craters that hold ice. **On worlds with seas:** the deepest seas and the lava plains of the dry ground. **On others:** lava plains.
3. **Under ice:** the places where an ocean's brine has come up.
4. **On molten worlds:** volcanoes.
5. **Ice caps**, by `frozenWater` (`frozen.ts`), which knows five cases: everywhere, polar caps, the night side, a belt round the equator of a world on its side, or only craters near the poles.

A giant has storms only. **The list names the largest and no more:** 5 lava plains, 8 volcanoes, 3 rifts, 3 pale highlands, 5 polar craters. The ground draws all of them, from the same code. Ordinary craters, mountain belts and rivers aren't listed. A wet world's salt pans are listed by the survey alone, since a lake, ice or lava may cover any of them.

`FeatureKind` also names `dark-side`, `stained` and `hot-pole`, which no code makes.

## 7. The physical layers

A map is equirectangular: rows from the north pole, 0° east in the middle, twice as wide as high. `surfaceLayers` fills nine arrays:

| Layer | Unit | Meaning |
| --- | --- | --- |
| `elevation` | km | height over the mean, or over the sea |
| `unit` | index in `UNITS` | what lies at the pixel's middle |
| `wear` | 0 to 1, a byte | 0 as new as can be, 1 as old as any |
| `mix` | 0 to 1 | how much of the material's darker second part is in it: dust in ice, iron-rich rock |
| `other`, `otherMix` | as above | a second material in the same pixel |
| `share` | 0 to under a half | how much of the pixel that second material holds |
| `temperature` | K | the mean over the year |
| `melt` | K | of molten rock, 0 elsewhere |

The 27 units (`units.ts`) run from `bare-rock`, `lava` and `regolith` to `snow` and `pale-crust`. New ones go at the end.

**Sharp edges.** A second pass (`sharpenEdges`) looks at eight more places in each pixel on a sharp edge, to find how much of each material it holds. Coasts and lava shores are then smooth without blur.

**Chunks.** Rows come out the same however they are cut.

**One place.** `surfaceAt` gives a point's values, as on a map 2,048 wide.

**Temperature** (`climate.ts`) follows the year's sunlight at each latitude for the world's tilt (Nadeau and McGehee 2017), evened out by air. That a bar of air is what evens it by half is a round number.

## 8. The main rules, ground by ground

Constants and full citations are in the comments. "By abstract", "from memory" and the like mean what they do there: the paper itself was not read.

### Craters (`craters.ts`)

| Rule | Source | Judgement or weak point |
| --- | --- | --- |
| Sizes follow one power law through the two saved counts (1 km and over, 300 km and over) | the generator's counts | a slope of 2.3 where the counts don't give one |
| Never more than 0.034 per km² that show | Minton et al. 2019 | |
| Ages from an early rain that fades and a steady one | Neukum's chronology, as in the generator | |
| Shapes: bowl, peak, ring, basin, by size and 1/gravity | Pike 1977; Baker et al. 2011 | terraces and roughness judged |
| On ice: shallower, pits and domes, basins that sink to ringed scars | Schenk 2002 and 2004; White et al. 2025 | ring spacing of 50 km is a guess |
| Ejecta thin out outward, and soil turns over in time | McGetchin et al. 1973; Morris 1978 | |
| Young craters are bright and have rays | Braden and Robinson 2013, at second hand | rays last 1.1 billion years, a textbook figure with no source read. Ours come out fainter than Tycho's; the rule is to be checked |

Craters are drawn largest first, down to two pixels, with specks under that; at most 80,000. Worn ones lose their rims and floors by how many have fallen since.

**Bright ground is new or steep, never high.** Bare rock and ice aren't shaded by height at all: on the Moon the lowest ground is a few per cent darker, and that is because it is lava.

### Dry rock (`rocky.ts`, `dryGround.ts`, `plains.ts`, `volcanoes.ts`)

- **Lava floods.** It is level, fills low ground, and covers exactly the saved `lavaCover`, volcanoes' own flows counted in. Flooded basins fill first.
- **Volcanoes** are broad shields seen by their flows, not their height, with a few newer tongues. About 8% have lava still black and new, more under strong tides. Sizes, numbers and the 8% are judged from the Earth, Mars and Io on general knowledge.
- **Dry seas** leave a bed, old shore ledges and graded salt (`salt.ts`), by the fact that water dried and not by any deposit.
- **Sulfur** lies on airless ground under 380 K where the facts say so; how much is judged.
- **Dunes and wind streaks** need at least a thousandth of a bar.
- **Pale crust**, which floated on an ocean of melt, is drawn only where an ore tells of one. This gives the deposit away; see section 22.
- **Thin ice** lies where `frozenWater` says.

The order in which materials are laid is: soil, pale crust, bare rock, plains and flows, sea bed and salt, dust left by lost ice, dunes, rift rock, ash, sulfur, water, open melt, coats of dust, water ice, frost.

### Wet worlds

- **The sea** covers exactly `water.cover`. Shelves break off at 0.13 km, as on the Earth, and a floor shows only through some 20 m of water (general knowledge).
- **Plates** (`crust.ts`). The facts don't say whether plates move. `crustOf` reads it from volcanoes, lava, basins and a lost crust, as *moving*, *stopped* or a *one-piece lid*. Checked against the generator on 266 wet worlds, all moving and one-piece ones were right, and 45 of 79 stopped ones.
- **Mountain belts** (`belts.ts`) only where plates move or did. Seven shapes: collision, coast, inner ranges, block country, rift scarps, old folds, high tables. Heights and widths are general knowledge, and **spurs are drawn some four times too wide**, or a pixel couldn't show them.
- **Rain** (`rain.ts`) is one walk upwind from each place, with dry belts whose latitude goes by the spin: a rule between a fixed 28° and Held and Hou 1980.
- **Rivers** (`rivers.ts`) follow the lie of the land by one flood fill over uneven points, about 220 km apart on an Earth and 65 on larger maps. The largest cut through ranges. Nothing is simulated in time.
- **Plants** only with oxygen-making or complex life, not on ground under 262 K. **Plankton** goes by how far life has come. A dull green, iron-rich sea only while life is `oxygen-making` (Matsuo et al. 2025, by abstract).
- **Snow** lies by the temperature at that height (6.5 K for each km on the Earth, scaled by gravity): on ground under 271 K, or up to 11 K colder where little falls (Ohmura et al. 1992, as commonly given). Since the closing changes it lies as a **sheet**: at most 15% of a steep pixel is bare cliff, and steep slopes full in the sun lose up to 40% more. Before, drawn slopes shed their snow, and as they are too wide and regular, every crest was a white line. Both shares are judgements.
- **Ice edges** (`coldEdge.ts`, `floes.ts`): caps reach the saved `capEdge`, with floes of real sizes at sea and glaciers in valleys on land. A locked world's dark side freezes under 271.35 K.
- **Order:** soil, dunes, bare rock, river silt and fans, lava, salt, plants, big rivers, snow, ice.

### Ice

- **Old ice** (`ice.ts`): how dirty goes by layering, as unparted ice still holds its rock. Frost moves to cold, bright places between about 95 and 130 K. Steep walls shed dust and shine.
- **Coats** (`coatings.ts`): dust on a leading side is a faint veil, and black only on slow, light moons, as Iapetus. A trailing side stains.
- **Frosts** (`frosts.ts`): nitrogen, carbon dioxide and methane, each over the share its deposit says. Frost lies deep only in basins, and thins over hollows and shaded slopes elsewhere. How much each counts is judged.
- **Fresh ice** (`freshIce.ts`) by how hard the shell is worked: ridges and bands, stripes where there are plumes, cells where no ocean lies below. No slope is steeper than a set limit.
- **Brine** (`brineWells` in `salt.ts`): bright patches in the youngest wide craters of old ice, as in Ceres's Occator; stained pools on young ice, only with a brine deposit.
- **Frozen seas** (`frozenSea.ts`) keep the land they had when warm.

### Melt, giants and Hycean worlds

- **Molten:** the hotter, the more open melt, from 5% of the ground near 1,400 K to 85% near 2,600 K. The two ends are judged.
- **Giants:** the number of bands goes by spin and size (Rhines's rule); cloud colour by temperature (Sudarsky's classes); storms by the heat from within. A planet locked to its star has a hot side, blown east.
- **Hycean:** a bank of cloud under the star. Nothing has been seen of one, so it is a judgement.

## 9. Make-up, rust, dust, wear and age

`makeupOf(input)` says what a whole world is made of, as one value for each thing:

| Part | From | Notes |
| --- | --- | --- |
| crust: pale, warm, carbon | density, heat, deposits | some chance from the seed |
| rust: share, hematite | oxygen, water, heat, air | ochre when cool, red when hot |
| dust in the air | dry ground, pressure, seas | see below |
| ice: dirt, own rock, tholins | layering, coats, methane | |
| the sea's iron; the light leaves catch | life; the star's temperature | |
| gas: heat balance, methane, stain, haze, red storms | a giant's facts and seed | null for others |
| weathered lava | lava, air, years | |

**Dust in the air** (`dust.ts`). A line drawn through two points: Mars, 0.5 deep at 0.0061 bar, and the Earth's deserts, 0.3 at 1.013 (Gkikas et al. 2022). It falls off with seas, and between 20 and 92 bar, where the ground's winds are slow. It is one amount for the whole world, and knows no gravity, wind or storms. To be modelled by physics and made local (section 22).

**Lava goes by its years** (`lavaWear.ts`, new in the closing changes). A flow's age, not whether its volcano is active, says how dark it is. What wears it:

| Where | What happens | How fast | Source |
| --- | --- | --- | --- |
| No air | only the black glass goes; the basalt stays dark | 3 million years | Hörz et al. 1975, by summary |
| No air | impacts strew paler ground over it | a fifth in 3.3 billion years, less where little pale ground is left | Li and Mustard 2003, by abstract; a round figure |
| Air of a bar | it rusts | 5,000 years | judged |
| Air like Mars's | it rusts | 10 million years | **a judgement** |
| Hot air, from 450 to 700 K | it rusts at once | 10 years | Filiberto et al. 2020, by abstract |
| Dusty air | dust buries it where dust settles; a tenth stands out | 300,000 years under Mars's sky | Christensen 1986, by abstract |
| Sulfur or frost falling | they lie on it as on the ground | from 100,000 years | **a judgement** |

Where nothing dates the ground, its age is read from its craters (`groundYears`). Lava is never bright for being new: that is a property of powdery soil.

**Rock under the dust.** Lava's own tone goes by the world's density, as if uncompressed.

**Edges of flows** thin out over a share of their length. A few still look odd: one dark wedge on Cialuda III, and small volcanoes on Usa I like splashes.

## 10. Clouds and winds

**What a sky holds** (`skyOf` in `clouds.ts`), from facts alone:

| Sky | When | Closed |
| --- | --- | --- |
| none | under 0.05 bar; giants, which are all cloud | |
| `haze` (smog) | methane over a tenth of the carbon dioxide, and no oxygen (Trainer et al. 2006, as commonly given) | by methane: Titan's ground is hidden, Pluto's not |
| `water` | seas, or steam | from 12 to 92 bar, as rain keeps clearing it |
| `deck` | dry worlds | from 2 to 92 bar, Venus's |

What a deck is made of goes by volcanoes (acid), heat (salts, dust) and cold (carbon dioxide ice). Their colours are partly judged. `opaque` means that an eye can't see the ground.

**Winds** (`weather.ts`): one day's air on a grid of 512 × 256. Belts by the spin (`winds.ts`), eddies, lows, and tropical storms over seas above 299.5 K where the spin is enough. For each place it finds where the air was some hours before, in 15 steps. Speeds are the Earth's, whatever the world: a weak point. Storms turn as the spin has them. A locked world has a bank of cloud under its star instead.

**The cloud map** is noise looked up where the air came from, so it is drawn out along the wind; denser where the belts, tracks, land and cool seas make it so. Clouds are of one moment: they drift round as a whole on the map, but don't change.

**The same wind** roughens the sea for the star's glint (`windMap`, mean 7 m/s), on the real Earth too.

## 11. Aurorae: where and how bright

`auroraOf(system, id)` (`aurora.ts`) reads the `BodySystem`, not a `SurfaceInput`, and serves the real planets too. A body has aurorae if it has a live magnetic field and at least a gram of air to the square metre. The facts say nothing of a field under hydrogen, so giants, sub-Neptunes and Hycean worlds are taken to have one.

| Value | How | Weak points |
| --- | --- | --- |
| field strength (`fieldStrength`) | from size, density and spin: Olson and Christensen 2006 for rock, Christensen et al. 2009 and Reiners and Christensen 2010 for giants | not the saved `field`, which goes by the heat and iron the generator knows (sprint 16e); slow rocky worlds come out stronger than Mercury; ice giants take Uranus's |
| pole and lean (`dipoleOf`) | the seed | not saved |
| ring size | how far off the field holds the star's wind (Johnstone et al. 2015) | every star's wind is as fast as the Sun's |
| star's age (`systemAge`) | the oldest ground in the system | the age isn't on the bodies |
| brightness, cd/m² | power that comes down (the Earth's 1.7 mW/m², Newell et al. 2009) times light for each gas | the light of carbon dioxide, water, methane and rock vapour is judged; a mean, with no storms |
| colour | by the gases' shares | red, green and blue, not lines |

Since the closing changes the brightness is the real one. The Earth's mean ring is 0.0004 cd/m².

## 12. Where the deposits lie

A deposit is saved with a `setting` and no place. `surfaceSurvey(input)` (`sites.ts`) finds one: it tries up to 40 places on each feature that suits the setting, then up to 400 anywhere, and takes the first whose ground is right by `surfaceAt`. Nothing is stored, and a player isn't told. It takes from tenths of a second to about 2 s, so it is a worker job of its own; maps never need it.

Some sites are `buried`: newer ground has covered what held them. That is kept on purpose. Only a survey will find those.

**A change to the ground can move sites.** The new lava tones moved 36 of 911. None changed feature.

---

# Part 2: how it is drawn

## 13. Painting the maps

All of these are made from **whole** layers, in the worker.

| Map | File | Holds | Bytes a pixel |
| --- | --- | --- | --- |
| colour | `paint.ts`, `palette.ts` | sRGB; alpha is 1 less the share of open water | 4 |
| slopes | `slopes.ts` | the ground's own steepness, as a normal's two parts | 2 |
| heat | `heat.ts` | K, as a float16 (within 0.05% at any heat) | 2 |
| …where any of it is molten | | melt's share of the pixel, and the melt's own heat, K | 1 + 2 |
| …on giants | | the share of the deep gas's light that gets out between the high clouds | 1 |
| clouds | `clouds.ts` | how bright, and how much hidden | 2 |
| light on clouds from below | `clouds.ts` | sRGB, always 256 × 128 | 4 |
| wind | `weather.ts` | 0.1 m/s a step, always 512 × 256 | 1 |

**Colour.** Each unit has a pale and a dark colour (`PALETTE`), given as linear reflectance and mixed on a log scale by `mix`. The make-up shifts them: rust, pale crust, dirt, tholins, haze. Then new ground is brightened, two materials in a pixel are averaged by `share`, and relief is shaded. The brightnesses are round values as usually given and the hues are judged; **none was read from a paper**.

**Relief in the paint.** Heights are compared with their surroundings at three breadths, and valleys darkened. Bare rock and ice have none. A map that comes with slopes leaves out the finest breadth, since the light draws it.

**Slopes.** They are written down true: `slopeAt` reads a pixel's rise to the east and to the north, km a km. The bytes hold the normal of ground twice as steep (`SLOPE_CODE`), only so that their steps are fine where nearly all ground is, near level. How steep the ground is *drawn* is the shader's business (`RELIEF_LIGHTING`, section 16).

**Heat** is made for every world's maps from level 1 up, hot or not, and for the least map only where something glows. A giant's is its gas's at 1 bar, and the 0.35 to 1 of its light that gets out is a judgement.

**Glow** is made from the heat (`glowOf`, and its twin in `glowMaterial.ts`), and not kept. One curve (`shining`) turns heat into brightness for melt, hot ground and hot giants, from about 900 K. Its colour is a black body's, by the CIE's functions. Its shape is a judgement, from pictures. No world has an exposure of its own.

**An eye's white** (`eyeWhite`). On battered airless worlds the light is multiplied by a factor that makes plain ground look nearly grey, as an eye used to it would see (CIECAM02). The map itself keeps the measured colour.

**Lava's light on clouds** is drawn for looks and orientation: in truth next to nothing would come through a thick deck.

**Tint** (`tint.ts`): the map's mean colour, estimated from the facts alone, for the flat sphere before the first map comes.

## 14. Sizes, worker, memory

| Level | Size | From a disc of | Holds |
| --- | --- | --- | --- |
| 0 | 128 × 64 | 6 px | colour; heat where something glows |
| 1 | 1,024 × 512 | 48 px | colour, heat, slopes, wind |
| 2 | 2,048 × 1,024 | 500 px | the same |

Clouds come in the same three sizes, as maps of their own, and are asked for first. Under an `opaque` sky the ground isn't made at all.

```mermaid
sequenceDiagram
  participant B as BodyLayer (each frame)
  participant T as SurfaceTextures
  participant S as store/surfaces.ts
  participant C as store/surfaceCache.ts
  participant W as worker
  B->>T: see(skin, disc size)
  T->>S: request(input, next level)
  S->>C: lowest level first, then largest disc
  alt on disk
    C->>W: unpackSurface job
  else
    C->>W: packedSurface job
    W-->>W: layers in chunks, then painting, slopes, heat, wind, then packing
  end
  W->>C: finished pixels, and packed ones to write
  C->>S: finished pixels
  S->>T: onReady
  T->>B: textures on the sphere, old ones freed
```

- **One step at a time.** A world goes up a level at a time as it grows on screen, and doesn't come down as it shrinks.
- **Up to three workers** make the maps, apart from the one that serves porkchop plots: two fewer than the machine shows cores, and at least one (`MAP_WORKERS`). The view has one map made at a time, and the rest serve the fill. A chunk is about 50 ms, so a cancel soon takes effect. The smallest map is one chunk.
- **Order.** A map of a lower level pauses one of a higher, so a world's first picture never waits for another's sharpest. The paused one goes on after.
- **Cancelling.** A map waiting for a body that has left the view is dropped, and so is one being made when another world asks. A new system or a load drops everything.
- **Failure** is logged once and not tried again; the body keeps what it wears.
- **On disk** (sprint 16e): a map that isn't in memory is read from IndexedDB, and only made if it isn't there. Unpacking the largest takes about 0.2 s, where making it takes 1 to 6; packing adds about 0.5 s to the making. Each value is written less its left neighbour's, through the browser's `deflate-raw`, and every layer comes back exactly. The last 5 systems opened are kept, some 64 MB each when all their maps are there ([16e-sizes.md](../../planning/notes/16e-sizes.md)), and a new `GENERATOR_VERSION` or `SURFACE_VERSION` empties it all. **Without a working disk, or room on it, maps are made live,** and the console says so once. A save that finds no room takes the cache's. In Chromium browsers the maps are in a storage bucket of their own, so that a browser short of disk space can clear them and leave the saves.
- **The background fill** (`surfaceFill.ts`, sprint 16e). When a generated system is opened on Medium, all its worlds' maps that aren't on disk are made and put there: every world's level 0, then level 1, then level 2, the largest worlds first, ground then clouds. They aren't kept in memory. The map's lower left corner says "Making maps: 5 of 17 worlds" meanwhile. A world counts when all its maps are there; the bar goes by the pixels made.
  - **The view goes first.** A map that it asks for pauses one of the fill's, and one that the fill is already making is hurried and shared, not made twice.
  - **It ends** with Low, another system or a load, or when nothing more can be written, and goes on from what is on disk the next time. With no cache there is no fill, and maps are made as worlds are seen.
  - **Times** on a cloud machine with 4 cores (two workers) and software rendering: seed-75, 17 worlds and 63 maps, in 54 to 57 s. The frame rate hardly changes: 59 frames a second in place of 60 with the whole system in view, and 9.5 in place of 9.7 with a world filling it. A world looked at just after opening had its largest maps in 11.6 s, and in 10.1 without the fill.
- **Kept pixels.** In memory, all maps that the view asked for, but only two of level 2 for ground and two for clouds. At most two worlds *wear* level 2 of each kind.
- **Memory.** A level 2 ground with slopes is 17 MB on the graphics card with its smaller copies (mipmaps), and 11 more with a glow. Its heat is on the card only while its glow is drawn from it. In the computer's memory it is 16 MB, and 6 more where any of it is molten. Measured: 17 to 21 MB for a world close up, about 4 MB more for each further world visited. Each worker keeps two worlds' workings, at most about 70 MB. With a fill in three workers the page's process peaks at 1.1 to 1.3 GB for most systems.

## 15. Which body wears what

| Body | Picture |
| --- | --- |
| Generated planet or large moon with `world` | its own maps, or a tinted generic map on Low |
| Real planet or moon | a fixed image in `public/textures/bodies/`, loaded once from 6 px and never unloaded |
| Any star | the Sun's map; others whitened or reddened by temperature (`starMap`, `desaturateMap`). Unlit, and not put through the film curve |
| The real Earth, besides | city lights at night, a cloud map, wind on its sea, a tint on the map's flat blue sea so that it matches ours (`EARTH_SEA`) |
| Bodies with no `world` and no image | see [Minor bodies](#19-minor-bodies) |

`TEXTURED_IDS` in `bodyStyle.ts` lists the real bodies with images. Twelve shared generic maps (`public/textures/generic/`) stay for the Low setting and for bodies with no map of their own. All are turned by `bodyOrientation`.

## 16. Live drawing: light in the shader

Bodies use three.js's Lambert material with named patches (`patchShader`), so bodies that need the same parts share one compiled program. What differs is in uniforms. Most light functions are written twice, in TypeScript for tests and in GLSL: **change both together.**

| Part | File | What it does | Basis |
| --- | --- | --- | --- |
| Dust in a vacuum | `bodyLight.ts` `dustLight` | airless ground is nearly as bright at the disc's edge as in the middle | Hapke 1981 |
| How loose the ground is | `looseGround` | fades out from 0.05 to 5 kg/m² of air | Love and Brownlee 1993 for what falls; the span judged |
| Slopes | three.js's normal map, on a sphere with tangents (`bodySphere`) | relief catches the light | drawn twice as steep as it is, a look: the material's `normalScale` (`SLOPE_SCALE`) |
| Glint on water | `glint` | the star mirrored in a wind-roughened sea | Cox and Munk 1954; Walter et al. 2007; held under burn-out by `GLARE` |
| Air over the ground | `airLight`, `airThrough` | adds the air's own light, hides what is under it | Rayleigh scattering by gas and weight, dust by its grains |
| Limb | `atmosphereMaterial.ts`, `limbStyle` | the thin bright edge, with smog's separate layer | colour by the same air; width and strength for looks |
| Twilight | `twilight.ts` | light that air still catches past the edge of day | geometry and scale height (`airHeight.ts`); no number for looks |
| Clouds | `cloudMaterial.ts` | a shell at 1.005 radii; tops lean to the star; shadows from 10 km up | shading judged |
| Glow from heat | `glowMaterial.ts`, `createGlowDrawer` | draws each heat map once into a picture of light, which the sphere wears. Not done on the sphere, where a pixel sees many of the map's: it is their light that must be averaged, not their heat | `glowOf` |
| Glow by day | `glowMaterial.ts`, `addGlow` | day and night glow joined about the brighter of the two | the join judged |
| Aurorae | `auroraMaterial.ts` | curtains, followed along each line of sight | brightness real; shape and folds invented |
| Rings | `planetRings.ts` | one lit sheet; Saturn's own strip, others by id | brightness partly their own, a look |
| Companion star | `BodyLayer.ts` | a second light, 2% of the main star's at most | in truth about a millionth |

Some notes:

- **Sunlight** is the same for every body, whatever its distance: strength 3, with no falloff. A cooler star's light is a little warmer, half way to white. No light but the stars': the night side is black.
- **Twilight** uses the world's radius counted in scale heights of its air, of gas or of smog. Large radius, thin edge; a small world with tall air has a wide one. Oxygen worlds get the Earth's ozone, which keeps the last light blue. Against measurements of the Earth it is **up to twice too bright**, as only clear air is reckoned with, and still black a few degrees into the night.
- **Aurorae and daylight.** There is no mask. Each pixel works out the light behind the aurora in cd/m² and draws film(behind + aurora) − film(behind), so daylight washes it out by itself. A companion's light, moonlight and city lights aren't counted. The shader's sum was measured over thirteen worlds, so that a ring's mean should be right to some 15% (`meanSum`), but `shaders.mjs` (sprint 16e) finds it at about a third of its true luminance. That is left as it is while the map's look is not to change. Folds take four minutes of game time to change and at least 14 s of the player's.
- **Not drawn on the map:** eclipses' shadows, a planet's shadow on its rings or the rings' on it (the sensors view has all three), moonlight, planetlight, city lights on generated worlds.

## 17. Exposure: what is physical and what is for looks

There is a hidden automatic exposure. Every body gets the same light, so each is exposed for its own daylight. How much its ground sends back is kept, so dark worlds look dark. Then one film curve (three.js's ACES) and sRGB serve the whole view.

Aurorae alone are in real units, and need a scale. `exposure.ts` has two: the day's, each world's own daylight, at which no aurora would show, and the night's, from a real photograph taken on the space station (f/1.4, a quarter of a second, ISO 6400). `AURORA_EXPOSURE` is `'night'`. **This is a stopgap:** the ground is still drawn at the day's. It is to be revised with the cameras.

| For looks | Where | Value |
| --- | --- | --- |
| Depth of the air drawn | `AIR_SHOWN` | 0.35 of the true |
| Blue over land and sea no deeper than | `LAND_AIR`, `SEA_AIR` | about 1.5 and 12 Earths |
| Dust shown over water | `DUST_AT_SEA` | 0.3 |
| Steepness of slopes | `RELIEF_LIGHTING` in `surfaceTextures.ts` | 2 |
| Companion's light | `COMPANION_FILL` | 0.02 |
| Glow's curve | `BRIGHT`, `DIM`, `JOIN`, `TOP` in `heat.ts` | judged from pictures |
| Glint's ceiling | `GLARE` | 0.36 |
| Atmosphere shells' width and rim | `bodyStyle.ts` | 1.5 to 6% of the radius |
| Rings' own light, faint rings' alpha | `planetRings.ts` | brighter than true |
| Star colours' contrast | `STAR_CONTRAST`, `STAR_MAP_CONTRAST` | 1.4, 2.5 |

`exposure.ts`, `twilight.ts`, `aurora.ts`'s brightness, the glint and the airless ground's light are physical, within their named approximations.

### The same worlds in real units: the sensors view

Since sprint 16e's step 11 a second renderer, `app/render/sensor/`, draws what a telescope's CCD counts and, since step 12, what an eye at its eyepiece sees. It uses the map's own `BodyLayer` and materials with an option, `real`; without it they draw as before, which `shaders.mjs` holds them to. With it:

| | On the map | In the sensors view |
| --- | --- | --- |
| Starlight | the same for every body | `sunlight`: true for the distance and the star, in W/m² for each of three bands; a companion's too |
| Night side | black | lit by its brightest neighbour (`pointFlux`), as the Moon is by the Earth; the real Earth's city lights at `CITY_LIGHTS`, a guess |
| A map's colour | tinted and greyed for looks | the reflectance. An airless real body's photograph is scaled to its measured mean (`groundShare`); the others are read as they are (`REAL_MEANS`, for when they are points) |
| Air | 0.35 of its depth, capped | all of it, and a generated world's lit where it is seen (`hazeLight`, below) |
| Limb of a generated world | 1.5 to 6% of the radius | as high as its air is |
| Glint, dust over the sea | held down | as they are |
| Glow | `GLOWS`, for an eye | Planck's law, from 500 K (`REAL_DARK`) |
| Aurorae | at about a third of their light, through the film curve | mended by `DRAWN_SHARE`, in W/m² |
| Rings | partly their own light | light scattered once, by their depth (`ringShare`). Bright rings are of lumps that shine back as Callisto does, and ice is as pale as Saturn's B ring was measured to be (`ringLight`) |
| Curve | ACES | none: electrons, and the stretch; or the eye's own response |

**The steps of a picture.** (1) `SensorBodies` says what is in the field, draws each disc by a camera of its own, far to near, and puts them over each other: a near world hides what is behind it, and air lets it through. Numbers are float16s, so each picture has a unit, with the brightest lit ground near 4,096. (2) The optics: a blur, one width for each band, and the halo (`SensorHalo`, below). (3) `PointSources` adds what is under a pixel or so across, with a round mirror's rings and its own halo. Points aren't blurred again. (4) Electrons, noise and the full well. (5) The stretch. `sensorPasses.ts` has the passes. Each has its twin in `model/sensing/`. The eye takes the place of (4) and (5), below.

**Air, along the line of sight** (step 14a; `app/render/haze.ts`). On the map the haze over the disc goes by how high the star stands over the ground under it, and the shell beside the disc by another rule. Near the edge towards the night the two don't agree: the disc went black, and a bright ring stood beside it. In real units `hazeLight` does both for generated worlds. It adds up the light scattered once along the line of sight, at eight places (sixteen beside the disc), each lit by what is left of the starlight there and dimmed by the air on the way out. Dust has a scale height of its own. Light scattered more often comes on top by the same factor as on the map (Hapke's). So the two sides give the same where they meet, and the ring is as thin as the air is. By day, seen from above, it is the map's haze at its true depth. A closed deck or smog is lit by the same sum, as the top of a cloud with no end below. At the edge of the ball, where its triangles are seen from the side, a pixel's normal is taken within the triangle (`lightWithinEdges`, step 14b): taken at the pixel's middle it could point back to the day, and lit dots stood on the dark edge. Clouds are seen through the air over them. In software it makes a picture filled by a world with air some 40 to 60% slower. The real planets keep their shells, which are as wide as on the map, but lit by how high the star stands where the line of sight passes nearest, and no longer where it enters the shell.

**Real pixels** (step 14b). A picture is 1,024 pixels high at every zoom, but what is counted, and for how long, goes by the camera's own pixels (`Camera` in `telescopes.ts`: its pixel, its frame and its shortest exposure).

- **Zoomed out,** one of the picture's pixels covers many real ones and shows their mean: the count of one, with the grain divided by the root of their number. What is smaller than a pixel of the picture is exposed for as the real pixels would have it, so that a moon as a point doesn't burn out. Shown is the mean, in which a few burnt-out pixels don't stand out.
- **Zoomed in,** a real pixel covers up to eight of the picture's or so. The pass `bin` gives all of them its mean light, and they share one count and one grain.
- **Mosaics.** A view wider than one frame is put together from a grid of them, the middle one in the middle, each outlined. 200 frames are the most, and so the widest view, whatever the target. It is taken as one exposure for now.
- **Dark filters.** Where the brightest part would fill a pixel sooner than the camera's shortest exposure, the automatic exposure (below) puts in dark filters, as few as will do, each passing a tenth. By hand they are set beside the time.

**The halo** (step 11b) is the little light a telescope spreads far from where it belongs. It is always there and in proportion, so it shows round what is over-exposed, or beside something far fainter. It comes before the electrons and the full well, so a burnt-out part sheds its true light, and what goes into it leaves the middle. `model/sensing/halo.ts` has the law, three parts of the form (1 + (θ/a)²)^(−s/2):

- **Diffraction's wings:** a sixth of the light, falling by the third power. Where a point's rings are drawn they are the rings, so they aren't counted twice.
- **What the optics scatter,** falling by the power 2.5: for telescopes with mirrors, Hubble's as measured in orbit (1.9% of green light, more of blue); for the two smallest, Cassini's wide-angle camera's (5%). Both stand for their class (`scatter` in `telescopes.ts`).
- **Dust,** 1% for mirrors, falling by the third power.

It is a sum of 13 bell curves, each twice as wide as the one before, drawn in copies of the picture down to a 64th of its size (`app/render/sensor/halo.ts`). Measured against the law it is within 2.2% for points from 3 to 1,000 pixels away, from the smallest telescope to the largest (`shaders.mjs`). Being fixed in angle, it grows with the zoom. **Light from outside the picture** reaches into it from up to 1,024 pixels (one picture's height) off its edge; what is farther out sheds none. Streaks along a sensor's columns are left out.

**The eye** (step 12; `model/sensing/eye.ts` and `glare.ts`, drawn by `app/render/sensor/eyePicture.ts`) takes the light after the points. The picture always looks 50° high to it, so one of its pixels is 2.9′, whatever the telescope, and nobody sets an exposure.

- **Brightness.** What has a surface is at most as bright as to the naked eye: a magnification over the aperture ÷ 7 mm dims it, by its square. That is why it is also the least magnification.
- **Glare:** the light that the eye itself scatters, by the CIE's total glare function, for an eye of 35 with middling pigment. It is drawn by `SensorHalo`, as a telescope's halo is, and comes on top of that. Fixed in angle at the eye, it is as wide in every picture, so a world magnified has less of it beside its own size. What falls within about 0.15° stays with the middle.
- **What it is used to** is the brightness-weighted mean of the view, glare and all, each point of it taken as the 1° about it that an eye looks at. Black sky so counts for nothing, and a pin-point for little. It follows in real seconds, whatever the game's speed: time constants of 0.08 s to more light and 0.33 s to less. Turned from Neptune to the Moon it is burnt out, and used to it within 2 s; the other way it is blind, and sees Neptune after some five seconds.
- **The response:** the light it is used to is shown at up to 0.4 of a screen's light, and dimmer below 15 cd/m² (0.03 in the dark), 32 times that is burnt out, and a 160th black. A star is burnt out for good.
- **In dim light the rods see too,** and they see blue-green best and red hardly at all. How bright a light is goes by the cones over 5 cd/m², by the rods under 0.005 (the CIE's V′), and by both between (CIE 191:2010; `brightnessOf`). So as it gets dark red things go dark before blue ones, which is Purkinje's shift: of a red and a blue that are equally bright by day, the blue is over a hundred times as bright in starlight. **Nothing turns blue by it:** rods tell no colours apart, so in the dark both are grey, the one dark and the other light. At Neptune the whole world looks over twice as bright to the eye as its daylight measure says.
- **Dim light** takes the colour between 5 and 0.005 cd/m², and sharpness: a blur of up to some 4 pixels.
- **Colour:** in some ten seconds it takes the light it sees for white, by two thirds to four fifths of the way, so a world under a red dwarf stays brownish. Where it sees no colour it does none of that.
- **Steps are cheap.** While the picture rests between two drawings, only the last pass is drawn again. Who asked the system for less motion gets an eye that is used to every view at once. There is no other limit: a view can't burn out again before about a second in the dark.

Left out of it: glare from what is outside the picture, the eyepiece's round edge, and after-images.

**Heat** (step 13; `model/sensing/warmth.ts` and `heatScale.ts`, drawn by `app/render/sensor/heatBodies.ts`) is a scene of its own: what each place gives off from 8 to 12 µm by Planck's law, as if it were black. It goes through the same optics, halo and electrons, with a well of its own.

- **How hot the ground is** isn't taken from the map's heat but for melt. The map holds `climateOf`'s temperatures, the year's mean by place with a night on top, which is what ice and life go by. A camera sees this hour's. So `warmthOf` works out the day for 36 latitudes: sunlight against what the ground gives off, what it keeps (conduction through a day that repeats), and what the air brings. No figure is fitted. The Moon's equator comes to 385 K at noon, 103 at midnight and 95 before dawn, where Diviner measured 385, 101 and 95.
- **Under air** the ground's mean is the world's own (`world.temperature`, or NSSDC's for the real ones), and air evens out its day by its weight. Sea keeps one temperature. The Earth's land is some 36 K warmer at noon than at midnight on the equator.
- **Cloud and giants.** A camera sees no deeper than the air lets heat out. A giant's temperature in the record is that at 1 bar; its light leaves from higher and colder gas, so it is drawn at its effective temperature: the sunlight it takes in, and heat of its own by its mass. That is 124 K for Jupiter, not 165. Thick cloud does the same, so Venus is 227 K at its tops, and not 737. Air seen at a slant is seen higher up, and the disc darkens to its edge (Eddington's law).
- **Lava** is the map's melt over that, by its share.
- **The scale** goes from the coldest to the hottest of the target's disc, or by hand. Under what stands out from the noise by 3 times it is black, and the panel says from what temperature that is ("Counts from"). Automatic exposures are for the ground, and lava burns out (step 14c, below): mark a night side to see it. The night beside a bright day also holds the telescope's halo, which adds a few kelvin (the Moon's midnight, alone in the view, reads 106 for 103).
- **Left out:** clear air is taken as clear, though water vapour and thick CO₂ dim this band (ground under a few bar of CO₂ is shown some 35 to 55 K too warm); frost, which holds a polar night at the temperature its air freezes at (Mars's winter pole reads 125 K, colder than dry-ice frost lets it get); warm smog high above cold ground (Titan reads 88 K, where Spitzer saw some 130 near 9 µm, so every smog world is far too faint there); eclipses, light from neighbours and a companion star's heat, sunlight sent back (next to nothing here), mountains, weather and a giant's belts.
- **The telescope's own warmth** (step 14b): its mirrors give off 8% of a black body's light at their temperature, which is fixed (`ownWarmth`). Its mean is taken off the picture, but its grain stays and it takes its room in each pixel's well, so a longer exposure stops helping once it is full. With optics at 100 K one pixel tells nothing under some 64 K from it, and with the Webb class's 45 K nothing under some 42 K in an hour. Where a pixel of the picture is the mean of many, it is a few kelvin less. Only optics under 120 K carry the sensor at all, a limit of our own. Of what stands out from the grain, up to 1% of the pixels is taken for chance, and the panel then names no temperature.

**Smear** (step 14; `turnPixels`, `momentsOf` and `hidesAll` in `model/sensing/`, drawn by `SensorBodies`). A body that moves, or whose ground turns, by more than half a pixel during the exposure is drawn at several moments of it and averaged, between steps (1) and (2) above. The exposure ends at the picture's time.

- **Each body by itself.** What stands still is drawn once. A body that fills the picture gets up to 8 moments; a small one gets one for each pixel it goes, up to 256. Points leave a trail of points.
- **What moves:** the world's turning, and its moons beside it. So does the ship (since step 14a): the telescope keeps its target in the middle, and what the ship's own way does is turn the target's side to it and let its surroundings pass. From 400 km over the Moon the ground goes some 3 px in a second, in a picture of the whole disc.
- **Heat** is smeared like light, with one set of temperatures for the whole exposure. The eye has no smear.
- **Where it shows:** on faint worlds, and as the trails of moons. Near a sunlit world an exposure that long is burnt out.
- **Cost,** in software: none when nothing moves (about 0.4 s a picture), and 1.4 to 1.6 s with all 8 moments.

**The automatic exposure** (step 14c; `model/sensing/auto.ts`, which has all of its rules in their order, and how it is split into subframes). It is measured from a small copy of the picture, read back at most four times a second, and at once when the view or a setting changes.

1. **What it goes by:** the brightest real pixel of the picture, or of the part that was marked by a click. A star beside anything else is left to burn out, and so is lava in heat. They count where the star is the target or was marked by itself, where either is over half of what is looked at, or where there is nothing else to see. Beside a star the light is taken on the worlds' discs alone, and for no more than lit ground can send back, as the star's glare lies over them; where that glare is more over most of them, for what half of them has. In heat, `HeatBodies` writes what isn't a star's or lava's light into the picture's second channel, and it goes through the same optics.
2. That is just to fill its pixels. What wouldn't stand out from the noise in an hour is taken for nothing, and gets a second.
3. **Smear:** it stops when the target, or without it what else is in the part that counts, goes a pixel (`STEADY`). A pixel of the picture, or the camera's own where that is wider: smear within a pixel isn't seen. So zoomed out it may take longer.
4. **The camera's shortest,** smear or not, with dark filters if that is still too long.
5. **The longest:** an hour, for each filter.

White is at the brightest of what it goes by, so that a marked night side can be seen beside its burnt-out day. Where the picture would have to hold a star's own light beside lit ground, in a short exposure, its unit goes by the star (`forStar`).

**Exposures take game time** (step 14d; `model/sensing/stack.ts`). One is a stack of subframes, each read out with its own noise and its own full well, and a colour picture's filters take turns. Each picture drawn adds the light of the game time since the one before, with its own smear, temperatures and what stands in the way; however many subframes that is, they are one sum with one draw of grain. What is shown is the mean, so the light stays and the grain fades. An exposure begins with a first look of about a second of light, and a shorter one is done with that, and follows itself: a view of a sunlit world is live. An automatic subframe is just short of burning out, and a minute at the most.

**White is at least 50 times the noise** of an empty pixel (`OVER_NOISE`), for looks: a sky with nothing in it is dark.

**Shadows** (step 14e; `app/render/shadows.ts`, `foundation/math/shadows.ts`). Each place asks how much of each star's disc is hidden from there: two circles' common area, by their angles. So an umbra and its penumbra are as wide as they should be without being drawn as such. Ground, clouds, rings and each place along a line of sight through the air ask it. What may stand in the light is chosen for each body drawn, and at each moment of a smear: at most four, the largest. Bright rings dim their planet by their depth and by how slanting the light goes through them, and their planet darkens them. A body too small for a disc loses the mean over its ball, and takes away the light of what it hides behind it. Its brightest neighbour's light goes by that neighbour's own shadow. Left out: the red light that air bends into a shadow (a wholly eclipsed Moon is black), rings' shadows on moons, and all of it in heat.

**Left out there:** light from a second neighbour, light scattered more than once in rings, and the brightness that rings gain because their lumps lie close and hide each other's shadows (so Saturn's B ring has 0.61 to 0.80 of the light Hubble measured), background stars, belts, ships, and a star's darker limb. A real planet's shell of air is as high as on the map, 1.5 to 6% of the radius. A smog's detached layer isn't drawn.

## 18. Quality settings and costs

**Settings → Graphics → Surface detail:**

| | Low | Medium (default) |
| --- | --- | --- |
| Maps | shared, tinted | own, to 2,048 wide |
| Slopes | no | yes |
| Clouds, air over the ground | no; a simple shell with haze | yes |
| Aurorae | none | yes, from a disc of 40 px |

Until sprint 16e these were Generic and High, with a Standard between them (own maps to 1,024 wide, without slopes) that is gone; a stored setting is carried over. A High with larger maps waits until systems are made ahead of time.

**Settings → Developer → Hide clouds and air** bares generated worlds of clouds, air, limb and aurorae, and leaves the real planets alone. It is for checking, not for play.

**Time for maps**, seconds in the game's worker on a cloud machine, from step 13's notes (its speed swings by a fifth):

| | |
| --- | --- |
| All maps of a continental world, three sizes and clouds | 8 to 9 |
| All maps of an arid world | 6 to 6.5 |
| Largest map: young, battered ice | 7 |
| Largest map: cratered rock; continental | 4.7; 4.5 |
| Largest map: volcanic, molten, desert, ocean, giants | 0.9 to 4.1 |
| Largest cloud map; its weather, once a world | 0.7 to 1.4; 0.3 to 0.9 |

In `npm run perf` the largest `continental` map takes 5.5 to 6.8 s, against a limit of 10. The user raised it from 5 on 1 January 2027: quality now goes before speed of rendering, and the limit may rise again.

**Time for frames.** Making maps hardly slows the view, even a whole system's (section 14). In software rendering a view full of aurorae takes 63 ms where the bare planet takes 12. No figures were taken on real graphics hardware; the user's laptop test found no trouble, even with the largest maps. What lags is the first making of a world's maps, which the fill now mostly does before it is looked at.

## 19. Minor bodies

Asteroids, comets and small moons, which have no `world`, are plain grey, lumpy shapes. Near the large end of their size they are nearly round, and toward the small end more like a potato. They have no texture, and nothing here says what they are made of. Their looks get a later sprint: composition on the surface, and variety in shape.

How far one is from round follows from its size and density, by its strength against its own weight (Lineweaver & Norman 2010, "The Potato Radius"; laboratory fragments for the small end). The lumps come from its ID, and nothing is saved. The mean radius stays the body's own, and clicks, reticles and rendezvous distances still go by a ball of that radius. Ceres and Vesta are plain too; only Phobos and Deimos keep maps, on balls.

Files: `src/model/system/shape.ts` (the shape), `src/app/render/minorBody.ts` (the mesh), `layers/BodyLayer.ts` and `bodyStyle.ts` (who gets one). Sources and known faults: part 3 of the closing changes in [sprint-16d.md](../../planning/sprint-16d.md#closing-changes-part-3-plain-shapes-for-minor-bodies).

---

# Working on it

## 20. Where the two parts still mix

Step 13 listed eight places where what a world is and how it is seen are still mixed. Checked against the code as it is now:

| Place | Still so? | For pre-rendering and cameras |
| --- | --- | --- |
| `glow.ts` held brightness as an eye takes it, in screen colours | no: `heat.ts` holds temperature and melt (sprint 16e) | a giant's gas has one depth, 1 bar, and the light on clouds from below is still a colour |
| `paint.ts` has one `Band`, `visible`; 8-bit sRGB with water in the alpha, some relief painted in | yes | keep the layers; other bands need their own painter |
| `slopes.ts` stored slopes at twice their steepness | no: stored true, and exaggerated in the shader (sprint 16e) | done |
| `clouds.ts` holds brightness and hiding for an eye, not amounts of water; `opaque` is for visible light | yes | keep how much cloud, if cheap; radar sees through |
| `makeup.ts` is partly how a thing looks (`pale`, `warm`, `stain`, `redStorms`) | yes | needs what is in it |
| `aurora.ts` gives colours as red, green and blue | yes, but `visible` has gone: its brightness is now in cd/m² | needs lines of light |
| In the layers, `wear` partly stands for brightness, and ridges and spurs are drawn too wide | yes, but no longer for lava | fine for pictures, wrong for heights up close |
| `app/render/` sets the air's strength, its cap on blue and `eyeWhite` for looks | partly: aurorae are now real, and `exposure.ts` exists for them alone | these become settings of a view |

Three more: sunlight is the same at every distance; a companion's light is set for looks; and heat's curve isn't tied to the light that falls on the world. None of the three holds in the sensors view.

What is already apart: heights, materials, temperature and melt are physical values, and the colour map holds reflectance and not light, so everything lit live can go on being live.

## 21. Testing and tools

- **`npx vitest run src/model/surface`**: small maps of hand-made worlds (`testInputs.ts`).
- **`generation/scenarios/generatedSurfaces.test.ts`**: generated worlds of every kind, the same after a save and load. **`aurorae.test.ts`** beside it: rings held to measurements.
- **`src/app/render/*.test.ts`**: the light functions, twilight, exposure, styles. They can't run the shaders: the smoke tests do.
- **`node test/smoke/run.mjs shaders`** (sprint 16e): each GLSL function with a TypeScript twin, drawn for known inputs and compared number by number, and six worlds close up against the pictures recorded in `test/smoke/shaders/`. It says how far apart they are. The worlds are always drawn by the software renderer, so a GPU changes nothing. Its header says how to record them anew. **`node test/smoke/run.mjs sensors`** checks the sensors view's picture in numbers: a point's width and light, a crescent's electrons, what is hidden, and the eye: how long it is burnt out or blind, its glare and its colours.
- **`node test/smoke/run.mjs surfaces`**: maps in a real browser. **`cache`**: the disk cache and the background fill; a system filled and reloaded has no map made again and the same pixels. `node test/smoke/screens.mjs <dir>` takes pictures of the main screens and of worlds close up.
- **`npm run surfaces -- [seed | seed/body …] --out <dir>`**: maps as PNG files, with a sheet of lit globes for each kind. `--kind cratered --count 36`, `--level 0|1|2`, `--night`, `--clouds`, `--flat`. It does its own simple lighting: no air, twilight or aurorae.
- **`npm run perf`**: `surface.perf.ts` times each family at each size, and `generatedSurfaces.perf.ts` whole systems. **`npm run smoke:perf`** gives frame times; `PERF_SEED=seed-4` for one world close up.

**Two version numbers.** `SURFACE_VERSION` (`version.ts`, now 22) is raised when the same input gives other pixels. It is part of the key of kept maps, and will matter more once maps are files. `GENERATOR_VERSION` and `SAVE_VERSION` change only when facts do.

| Change | Raise |
| --- | --- |
| A rule in features, layers, make-up, paint, slopes, heat or clouds | `SURFACE_VERSION` |
| Only a material in `app/render/`, or `aurora.ts` | nothing |
| Something made faster, with the same bytes | nothing, but prove it |
| A new fact on `WorldFacts` | `SAVE_VERSION`, `GENERATOR_VERSION`, and `SURFACE_VERSION`, as the facts are in the input |

## 22. Planned and discussed

From [16d-questions.md](../../planning/notes/16d-questions.md) and [handoff-16e.md](../../planning/notes/handoff-16e.md), where the reasons are. What sprint 16e built of them is said beside each; what it decided is in [decisions.md](../decisions.md), 688 to 705.

### Decided

- **Systems with their maps made ahead of time:** a fixed set, chosen for interest, loaded when opened. Maps are made layer by layer; light, air and aurorae stay live.
- **The files hold what a world is:** temperature and melt, not glow. (Built in sprint 16e's step 3.)
- **The whole generation record** can be read by the map maker, as a data file for each system. (Sprint 16e moved its types to `model/system/` and keeps it on disk. The map maker doesn't read it yet.)
- **Clues follow the past, not the deposit.** Pale crust and stained pools show wherever a world's past would cause them, if that is plausible.
- **Fields' strength and axis come from the generator,** in place of `fieldStrength` and `dipoleOf`. (Sprint 16e's step 5 saves both as `WorldFacts.field`. The axis is the one drawn here, by `magneticAxis`; the aurorae keep `fieldStrength`, so that the map stays as it was, S16e-2.)
- **Dust becomes a local layer, and is modelled by physics.**
- **Exposure belongs to a view:** cameras with rules of their own. A default game view stays much as today. (Built in sprint 16e as the sensors view. On the map the aurorae's night exposure stays until sprint 16f looks at them.)
- **Cameras get the true air** (built); a survey camera may take it out (not built).
- **For sprint 16f:** `climateOf` put right for worlds without air, and the day's course moved from `sensing/warmth.ts` into the model, for the map, ice and heat to read alike; frost, giants' belts and smog's own warmth in heat, and heat through air at the end; the map's aurorae at their true light; Saturn's B ring. The map's recorded pictures may then be recorded anew, once the user has seen it before and after.
- **For a small sprint before 19** (decision 705): what the ground is kept on disk, new bands painted from it when asked for, and an infrared camera ([16e-bands.md](../../planning/notes/16e-bands.md)).
- **The night side stays black** at a usual exposure, but for twilight.
- **Later sprints:** volcanic worlds (dark, dull ones and soft blotches), stars and minor bodies, the rule for crater rays, solar weather that aurorae answer to.
- **Left as they are:** the Earth's sea tint, 8% of volcanoes active, buried deposits.

### Not decided

- How many systems, how they are chosen, where the files live, how sharp they are, and whether any other seed can still be played.
- What becomes of saves.
- Which sensors come after the eye, the CCD, heat and the infrared ([evidence-and-instruments.md](../../planning/notes/evidence-and-instruments.md)), and what layers they need that we lack: minerals by place, ice thickness.
- **The red of a lunar eclipse,** from light that air bends into the shadow.
- **Closer views** and **clouds that move:** kept open. Step 13's notes in [sprint-16d.md](../../planning/sprint-16d.md#step-13-notes-performance) say what stands in the way and what each would cost.

## 23. Recipes

**Add a feature.** Decide which fact calls for it; if none does, add the fact in the generator first. Add its kind to `FeatureKind` and its name to `app/ui/panels/featureText.ts`. Place it in `features.ts` from its own `fork`, so nothing else moves. Draw it in the family's `Prepare`. If it can hold a deposit, let `sites.ts` look there. Test that two worlds that differ only in the fact differ on the ground. Raise `SURFACE_VERSION`.

**Add a material.** Add it at the end of `UNITS`, its colours to `PALETTE`, and lay it in the right order with `lay` or `layOver`. Check `meanTint`, and whether `slopes.ts` or `sites.ts` should know it.

**Add a layer.** Add it to `SurfaceLayers`, `createLayers` and `LAYERS`, and to the `Place` that a family fills; `sharpenEdges` must know what to do at an edge. The job copies every entry of `LAYERS`. Think of memory: 2 million pixels at the largest size.

**Change a colour rule.** If the change tells something of the world, it belongs in the layers or `makeup.ts`. If it is only how a material looks, change `palette.ts` or `paint.ts`. Look at sheets before and after with `npm run surfaces`; run `tint.test.ts`; raise `SURFACE_VERSION`.

**Change a rule of the ground.** Have a source or a reason that isn't a look. Compare many seeds, not one world. See how many deposits move.

**Add a kind of map** (as slopes and heat are). Make it in `surfaceJob.ts` as one more step and count it in `stepsOf`; add it to `SurfacePixels`, to `SkinTextures` and `texturesOf`, and put it on in `BodyLayer.wearOwn`. Take it off again in `wearGeneric`.

**Add a material effect.** Write the function in TypeScript with a test, then in GLSL. Add it by `patchShader` under a name of its own, with `replaceChunk`, which fails loudly if three.js changes. Put what differs between bodies in uniforms, not in the code: materials with the same patches share a program. Try it on Low and Medium, on a real body, and with a companion star.

**Add a family.** A `Prepare` in `kinds/`, an entry in `PREPARE` and `familyOf`, an estimate in `tint.ts`, a hand-made input in `testInputs.ts`, a line in `surface.perf.ts`.

**Make something faster.** Compare the bytes of every layer and map before and after, on many worlds of every kind and all sizes. Don't drop what today's eye or exposure doesn't show.
