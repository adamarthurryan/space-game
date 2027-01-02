# Guide to the `surface/` layer

`src/model/surface/` says how each generated planet and large moon looks: from the facts a world is saved with to a colour map, a map of its slopes, a map of its heat (since sprint 16e, in place of its glow), its clouds and its aurorae (sprint 16d). It is pure TypeScript with no graphics. It imports only `math/`, `orbital/` and `system/` (and may import `content/`). Nothing it makes is saved.

This guide describes the code as it stands at the end of sprint 16e. [world-rendering.md](world-rendering.md) explains the same code at length, with the rules' sources and how worlds are drawn. The rules are in [architecture.md](../architecture.md#celestial-bodies) and, in full, in the folder's own [CLAUDE.md](../../src/model/surface/CLAUDE.md), which has an entry for every file. The code cites decisions as `S16d-<n>` ([sprint-16d.md](../../planning/sprint-16d.md)). Which facts tell two worlds of a kind apart is in [generator.md](generator.md#6-the-present-day-worlds-traits-and-what-is-going-on-now).

## 1. From facts to pictures

```
Body.world, deposits, spin …          (saved, from the generator)
   │  surfaceInputOf                  input.ts, frame.ts
   ▼
SurfaceInput ──▶ surfaceFeatures      what is where: basins, seas, volcanoes, caps …
   │                 │
   │                 ▼
   │             surfaceLayers        physical values at each pixel: height, kind of ground,
   │                 │                wear, temperature, molten rock
   ├─▶ makeupOf ──┐  │                what the whole world is made of
   │              ▼  ▼
   │             paint                sRGB pixels, for an eye
   │             slopeMap             the ground's slopes
   │             heatMap              how hot the ground is, and where molten
   │
   ├─▶ skyOf, weatherOver ──▶ cloudMap   clouds, by the winds over a day
   └─▶ surfaceSurvey                     features, and where each deposit lies
auroraOf(system, id)                     rings of light round the magnetic poles, with their brightness in cd/m²
```

| Step | Knows | Doesn't know |
|---|---|---|
| Features and layers | facts, places, km, K | any colour |
| Make-up | what rock, dust, ice, sea and gas hold | places |
| Painting, slopes, heat | layers and make-up; colours | the world's facts, its seed, its deposits |
| Clouds and weather | air, heat, seas, spin | what lies on the ground, but for sea, land and lava's light |

This split is the point of the layer (decision 683). What a world *is* stays apart from how it is *seen*, so that later sprints can show the same worlds through other detectors, at other wavelengths, through filters or at other exposures. Eight places where the two are still mixed are listed in the plan's [step 13 notes](../../planning/sprint-16d.md#step-13-notes-performance).

## 2. Key files

| File | What it is |
|---|---|
| `input.ts`, `frame.ts` | `SurfaceInput`, all a surface may read; `surfaceKey`, what a map is kept under; the facing and leading sides of a locked body |
| `features.ts`, `sites.ts` | The features placed, for any kind of world; where each deposit lies, and whether newer ground buries it |
| `layers.ts`, `units.ts` | `familyOf`, `surfaceLayers`, `surfaceAt`; the kinds of ground |
| `makeup.ts` | What a whole world is made of: how pale or rusty its rock, dust, dirt in ice, iron in the sea, a giant's gases |
| `kinds/` | One file for each family of world, and what several share: `ground.ts` (laying materials), `dryGround.ts`, `wetGround.ts`, `crust.ts`, `belts.ts`, `rivers.ts`, `frosts.ts`, `coldEdge.ts`, `salt.ts` |
| `rain.ts`, `craters.ts`, `volcanoes.ts`, `plains.ts`, `plates.ts`, `cracks.ts`, `floes.ts`, `coatings.ts` | Shapes and materials that families use |
| `lavaWear.ts`, `dust.ts` | How long a flow of lava stays dark, by its years, the air and the dust; how much dust a world's facts allow |
| `noise.ts`, `sphere.ts`, `relief.ts`, `climate.ts`, `cells.ts` | What everything is built on |
| `palette.ts`, `paint.ts`, `slopes.ts`, `heat.ts`, `tint.ts` | From layers to pictures; `tint.ts` guesses a world's mean colour before its map is there |
| `winds.ts`, `weather.ts`, `clouds.ts`, `airHeight.ts`, `aurora.ts` | The air |
| `frozen.ts` | Where ice lies on a world without seas |
| `testInputs.ts`, `surface.perf.ts` | Hand-made inputs for tests; timings |

## 3. Common patterns

- **Prepare once, then ask for each place.** A family is a function that makes its ground ready for a map's width and returns another that gives one place's values. The same function answers for a row of a map and for one point (`surfaceAt`).
- **Features first, pixels second.** Large things are placed one by one in a list; small ones are texture.
- **Shares are exact.** Where a fact says how much of a world is sea or lava, `levelFor` finds the height with exactly that share under it.
- **Every chance has its own stream:** `createRng(world.seed).fork('purpose')`. A new feature takes a new name, and moves nothing else.
- **Noise is asked at a unit vector,** never at a pixel, so there is no seam and no pinched pole. A field asked at every pixel goes through `octavesOf`, which keeps what neighbours share.
- **Kept by input:** what is slow to prepare is in `WeakMap`s keyed by the `SurfaceInput`. A worker gets a copy each time, so it calls `sameWorld(input)` first.
- **Lava looks as old as it is.** A flow's darkness comes from its years and from what wears it, not from whether its volcano is active. Without air it stays dark for billions of years; in dusty air it goes pale where dust settles; sulfur and frost lie on it as on other ground.
- **Edges:** a pixel holds up to two materials and the second's share. `lay` and `layOver` set them; `sharpenEdges` samples inside the pixel where an edge is sharp.

## 4. Who uses it

- `app/store/surfaceJob.ts` makes a map in the worker: layers in chunks of rows, then painting in steps; clouds are a job of their own. `app/store/surfaces.ts` keeps the maps. See [store.md](store.md).
- `app/render/` wears them, and draws the air, shadows, glint and aurorae. See [render.md](render.md).
- `app/ui/panels/FeatureList.tsx` lists features and sites for developers.
- `npm run surfaces` writes maps as pictures, without a browser.

## 5. Testing

- `npx vitest run src/model/surface`: hand-made worlds, small maps. That each fact shows, that maps have no edges, that chunks and points agree with whole maps, that a small map is the large one made smaller.
- `generation/scenarios/generatedSurfaces.test.ts`, `depositSites.test.ts` and `aurorae.test.ts`: generated and real worlds, as this layer may not import the generator.
- `test/smoke/surfaces.mjs`: in the game.
- `npm run perf`: the times. A largest map may take 10 s (5 until 1 January 2027), and quality goes before speed.

## 6. Recipes

**To change how something looks:** find whether it is a matter of what is there (a layer, a feature or the make-up) or of its colour (`palette.ts`, `paint.ts`), and change it there. Raise `SURFACE_VERSION` (`version.ts`). Look at a sheet: `npm run surfaces -- --kind volcanic --out <dir>`.

**A new kind of ground:** add it at the end of `UNITS` (`units.ts`), give it a colour in `palette.ts`, and lay it in the families that have it.

**A new fact:** put it on `WorldFacts` or `Cratering` (`system/body.ts`) with its validation, fill it in the generator, bump `SAVE_VERSION` and `GENERATOR_VERSION`, and read it here through `SurfaceInput`.

**A new kind of world:** a family in `familyOf` and `PREPARE` (`layers.ts`), its file in `kinds/`, its estimate in `tint.ts`, and an input in `testInputs.ts`, which brings it into the general tests.

**A new way of seeing** (radar, another filter; heat is there since sprint 16e, read by `sensing/`): a reader of the layers beside `paint`, with its own value of `Band`. Don't put it into the layers, and don't leave anything out of them because today's picture doesn't show it.
