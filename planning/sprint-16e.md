# Sprint 16e — Real units, cached maps and the sensors view: detailed plan

This expands [sprint 16e](milestone-2-sprints.md#sprint-16e--real-units-cached-maps-and-the-sensors-view) of milestone 2. It follows the outline [handoff-16e.md](notes/handoff-16e.md) and the planning discussion with the user of 31 December 2026 and 1 January 2027, whose answers are under [Settled before the sprint](#settled-before-the-sprint). Background: [Layered structure](../docs/architecture.md#layered-structure), [Threads](../docs/architecture.md#threads), and the two living guides, [generator.md](../docs/guides/generator.md) and [world-rendering.md](../docs/guides/world-rendering.md).

**Status:** all 16 steps are built, with a step 11b (the halo) and steps [14a to 14e](#after-look-2) added on the way. **Not closed:** it waits for its closing look with the user ([16e-closing-look.md](notes/16e-closing-look.md)). Look 1 was held on 1 January 2027 (see [Build notes](#look-1-1-january-2027)), and look 2 the same day, with its questions and answers in [16e-questions.md](notes/16e-questions.md). Step 15's study ([16e-bands.md](notes/16e-bands.md)) had three questions, answered on 2 January 2027 (decision 705). Code comments for this sprint cite `S16e-<n>` and say "sprint 16e" ("step 16e" is a step of sprint 16c).

**Goal:** a generated system's maps are made once, in the background, and kept on disk; the whole generation record is there for the game to read; and a new Sensors view shows a world as a telescope on a ship would see it, by eye, by CCD or by a thermal sensor.

**In short:**

- Maps hold what a world is (temperature and melt, not glow), and a browser test ties each shader to its TypeScript twin. The map looks as it does today.
- The generator's record (bodies, summary, every body's history) moves down to `model/` and is read through one accessor. The generator learns three facts: a field's strength and axis, an ocean's salt, whether a world once melted.
- Maps and the record are cached in IndexedDB. When a system is opened, all its maps are made in the background, with an indicator of progress.
- A new pure layer, `model/sensing/`, holds the optics, the sensors and the eye. A new view, Sensors (S), replaces the map with the picture from a telescope carried by a ship.

**Out of scope:**

- the map's own rendering, but for the three small touches under [Render](#r-render-apprender);
- a build step that makes systems ahead, and a fixed set of systems (after this sprint). Typed seeds work as now;
- dust by physics (a sprint of its own);
- radar, height and the other sensors of [evidence-and-instruments.md](notes/evidence-and-instruments.md) (sprints 19 to 21);
- telescopes as ship parts, with mass, cost and limits on where they work. Their data is recorded here and not enforced;
- pictures as saved observations, and exposures that take time to build up (sprint 17);
- maps in more than three bands. A study only ([step 15](#steps));
- background stars, ships as targets, smear from the ship's own motion, charge spilling from saturated pixels as streaks (the user thinks not; to be decided at look 2), and a survey camera that takes the haze out;
- maps larger than 2,048 × 1,024, and closer views. A 4,096 map waits for the build step, where nobody waits for it.

## Settled before the sprint

The user's answers in the planning discussion. Once built, those marked with a number go in `docs/decisions.md`, from 688.

**The sprint**

| Question | Answer |
| --- | --- |
| Shape | One sprint: real units, then the cache, then the sensors view (S16e-1) |
| The map | **Not worked on.** It keeps its look, its "every world lit alike" rule and the aurora stopgap (`AURORA_EXPOSURE`). The honest picture is the Sensors view's (S16e-2) |
| Moved out | Dust by physics; the fixed set and the build step; radar and height; telescopes as parts |

**Maps made ahead** (688)

| Question | Answer |
| --- | --- |
| First stage | **A disk cache, filled in the background** when a system is opened. The build step comes later and fills the same store (S16e-3) |
| Indicator | On screen, saying that maps are being made and how far along (S16e-4) |
| Largest size | 2,048 × 1,024 stays. **Surface detail becomes Low and Medium:** Low is what Generic was, Medium is what High was and is the default, and what Standard was is dropped. A High setting with a 4,096 × 2,048 map was considered and put off until systems are made ahead in a build step: made in the browser it would take some ten minutes and several hundred megabytes a system (S16e-5) |
| Limit | **The last 5 systems opened, with all their maps,** level 2 included. It was 10 until the user changed it on 1 January 2027, having seen what maps weigh ([16e-sizes.md](notes/16e-sizes.md)): 64 MB for an average system and 135 for the largest. All of it is cleared when the generator's or the maps' version changes (S16e-6) |

**The record and the generator** (689, replacing 636's "the history log is not saved"; 685 built)

| Question | Answer |
| --- | --- |
| The record | In this sprint, as one step: types moved down, one accessor (S16e-7) |
| New facts | A field's strength and axis, an ocean's salt, whether a world once melted: one step, one change of version (S16e-8) |

**The sensors view** (690, 691)

| Question | Answer |
| --- | --- |
| Where | A view of its own. The left sidebar stays, the map gives way to the picture, the right sidebar holds the telescope's controls (S16e-9) |
| Ways in | A tab bar at the top, **M** for Map and **S** for Sensors; "View through telescope" on a body; a telescope button in the active ship's panel, to be judged when seen (S16e-10) |
| Ship, telescope and target | **The Sensors view has a selected ship of its own,** apart from the map's active ship (★) and selection. A click on a ship in the left sidebar selects it there, and the right sidebar then lists that ship's telescopes, of which one is chosen: for now every ship has the whole list. A click on a body in the left sidebar makes it **that ship's sensor target,** at once. **Each ship has one sensor target, shared by all its telescopes and sensors:** changing ship changes the target to that ship's, and changing telescope doesn't. It is apart from the navigation target, which is where it starts. **Each sensor on each ship remembers its own settings** (filter, zoom, offset from the target's centre, integration, stretch and balance), so switching sensor or ship and coming back gives the same view. A new target frames itself afresh (S16e-20): zoom and offset start again for it, and the rest is kept. No "set as navigation target" button (S16e-11) |
| The clock | Carries on at its rate. The timeline and time controls stay on screen (S16e-12) |
| Telescopes | **A fixed list of named classes,** in `content/`: no custom sizes. Each records what it can do and what it needs (cold optics, its real field), for later costs and limits (S16e-13) |
| Sensors | **The eye and the CCD are separate renderers,** to try both. Heat is a third sensor, on telescopes that are cold enough, and on a small close-range camera (S16e-14) |
| Filters | **Three bands** for now, from the maps we have. More bands are explored on paper (S16e-15) |
| The eye | Adapts over a finite time, in real seconds: 1 to 2 s to a brighter view, 10 to 15 s to a darker one, with a burnt-out or black view meanwhile (S16e-16) |
| The CCD's picture | Shown at once, for an exposure ending now. The clock never stops in play, so the grain is always drawn afresh. What it should do at a high warp is open (S16e-17) |
| Exposure | **Integration time and display stretch are two controls,** each automatic unless set, with a histogram (S16e-18) |
| Smear | The telescope tracks perfectly. Only the world's turning smears a long exposure (S16e-19) |
| Zoom | On both sensors. The eye keeps to the physical limit on how wide it can see through a large telescope (the aperture ÷ 7 mm), so on the 6 m and 30 m classes it can't take in a planet's moons. A new target fills about 60% of the view; in to a practical limit, out far enough for its moons. Mouse wheel to zoom, drag to pan (S16e-20) |
| The CCD's pixels | **One sensor pixel is one pixel of the picture, at every zoom,** so zoom is optical and the grain follows it. No resolution is chosen. **To look at again when it comes up in building: the user is not settled on it** (S16e-21) |
| Field | Not limited. The telescope's real field is drawn as a faint outline (S16e-22) |
| Colour | **The eye balances colour by itself; the CCD never does.** The eye shifts its white towards the average of what is in view, in part and over time, which takes in the star's colour too: the general form of the map's `eyeWhite`. A CCD's colour is three exposures put together, balanced **to the star** unless set (a white surface in this star's light is white, so the Moon is brownish, as measured), or **as counted**, or **each band on its own** (no cast, differences brought out: near what the eye sees) (S16e-23) |
| Diffraction | **Every picture is diffraction limited,** by 1.22 × wavelength ÷ aperture for its band: red some 1.4 times blurrier than blue, heat some 18 times. Zoom goes somewhat past the limit, so that the softness shows. Point-like bodies get the rings of a real telescope's pattern; discs a smooth blur (S16e-24) |

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | The record's types in `model/system/`; the telescope list's types in `content/`; the new layer `model/sensing/` and its public types; the heat map's type; the layer rule in `eslint.config.js` | |
| **M. Surface model**, `model/surface/` | Heat as temperature and melt; slopes stored true | Interface |
| **G. Generator**, `generation/systems/` | Gives up its record types; three new facts | Interface |
| **N. Sensing**, `model/sensing/` (new) | Light in real units, optics, the CCD, the eye, stretch, framing | Interface |
| **W. Store**, `app/store/` | The record's accessor; the disk cache; the background fill; the sensors view's state | Interface |
| **R. Render**, `app/render/` | The map reads the heat map; a second renderer for the sensors view | Interface, M, N, W |
| **U. UI**, `app/ui/` | The tab bar, the sensors view and its panel, the progress indicator | Interface, W |

N is pure and can be built and tested before R and U exist. W's cache can be built before N.

## Interface

### The record, moved down (`model/system/record.ts`)

`HistoryEntry`, `SystemSummary`, and the types they need (`BodyStateValues`, `InteriorHeat`, `LifeUnderIce`, `Melt` and so on) move from `generation/systems/types.ts` to `model/system/`. The generator imports them from there. No shape changes.

```ts
/** All the generator worked out about one system. Plain data, so it can be cached and, later, shipped as a file. */
export interface SystemRecord {
  seed: string;
  /** `GENERATOR_VERSION` when it was made. */
  generator: number;
  summary: SystemSummary;
  /** Per body, oldest first. Bodies that were removed are kept too. */
  history: Readonly<Record<BodyId, readonly HistoryEntry[]>>;
}
```

The bodies themselves are the world's `BodySystem`, as now: the record doesn't hold a second copy. `GeneratedSystem` becomes `{ system, record }`.

Functions over the record live beside it (`recordFacts.ts`): `massLost(record)`, `interiorHeat(record, id)`, `lifeUnderIce(record, id)`, taken from `store/generatedHistory.ts`. Anything new that is worked out from the record goes here as a pure function, not on the save.

### New facts on the world (`model/system/body.ts`)

```ts
interface WorldFacts {
  // …
  /** A working field (the trait `magnetic-field`): null without one. */
  field: { /** At the surface, on the magnetic equator, tesla. */ strength: number;
           /** The magnetic pole, in the body's own frame: its tilt from the spin axis and its longitude, rad. */
           tilt: number; longitude: number } | null;
  /** Whether the world was once molten all over (a magma ocean), and until when, years after the collapse. */
  onceMolten: { until: number } | null;
}
// on the ocean facts (open or under ice):
/** Dissolved salts, kg per kg of water. */
salt: number;
```

The rules for each are to be sourced at step 5 (see [Generator](#g-generator-generationsystems)). `GENERATOR_VERSION` 15, `SAVE_VERSION` 9.

### Heat, in place of glow (`model/surface/heat.ts`)

```ts
/** What the ground's heat is, not how it looks: for every world with a map of its own. */
export interface HeatMap {
  width: number; height: number;
  /** Kelvin, a float16 per pixel. */
  temperature: Uint16Array;
  /** The share of each pixel that is melt, 0 to 255. */
  melt: Uint8Array;
}
export const heatMap: (layers: SurfaceLayers) => HeatMap;
/** What an eye makes of it: today's `glow.ts`, as a function of temperature and melt. The map's shader has its twin. */
export const glowOf: (kelvin: number, melt: number) => [number, number, number];
```

`SurfacePixels.glow` becomes `heat: HeatMap | null`. It is made for every mapped world from level 1 up, not only hot ones, as the thermal sensor reads it. Slopes are stored at their true steepness (`slopes.ts`), and the shader doubles them, as the painter did.

### Telescopes (`foundation/content/telescopes.ts`)

```ts
export type Cooling = 'warm' | 'passive' | 'active';
export type SensorId = 'eye' | 'ccd' | 'thermal';
export type FilterId = 'clear' | 'blue' | 'green' | 'red' | 'colour';

export interface Telescope {
  id: string; name: string;
  /** Metres. */
  aperture: number;
  /** Recorded, not used by the picture: zoom stands in for it (S16e-21). */
  focalRatio: number;
  /** The real sensor's field, rad: drawn as an outline. */
  field: { width: number; height: number };
  cooling: Cooling;
  /** Kelvin, in use. */
  opticsTemperature: number;
  /** The wavelengths its optics pass, metres. */
  range: readonly [number, number];
  sensors: readonly SensorId[];
  /** What it is modelled on, and where its figures are from. */
  source: string;
}

export interface Sensor {
  id: SensorId; name: string;
  range: readonly [number, number];
  filters: readonly FilterId[];
  /** Electrons per photon; electrons a pixel holds; electrons of noise per read; electrons per second in the dark. */
  efficiency: number; fullWell: number; readNoise: number; dark: number;
  /** The warmest optics it works behind, kelvin: recorded, and used only to say which telescopes carry it. */
  needsBelow: number | null;
}

export interface Filter { id: FilterId; name: string; centre: number; width: number;
  /** How much of each of the map's three bands it passes. */
  bands: readonly [number, number, number] }

export const TELESCOPES: readonly Telescope[];
export const SENSORS: Readonly<Record<SensorId, Sensor>>;
export const FILTERS: Readonly<Record<FilterId, Filter>>;
```

The list, with figures to check against sources when it is written:

| Entry | Aperture | Sensors | Notable for |
| --- | --- | --- | --- |
| Close-range camera | 5 cm | CCD, thermal | From orbit; small enough to cool |
| 100 mm refractor | 0.1 m | eye, CCD | The smallest telescope |
| 0.4 m reflector | 0.4 m | eye, CCD | |
| 1 m class | 1 m | eye, CCD | |
| Hubble class | 2.4 m | eye, CCD | Narrow field, warm optics |
| Roman class | 2.4 m | eye, CCD | Very wide field |
| 6 m class | 6.5 m | eye, CCD, thermal | Cold optics |
| 30 m class | 30 m | eye, CCD, thermal | The extravagant one |

The eye is offered on every telescope, though a real space telescope has no eyepiece, so that both renderers can be tried everywhere.

### Sensing (`model/sensing/`)

A new layer in `model/`, after `surface/` and before `sim/`. It imports `math/`, `content/`, `system/` and `surface/`: no ships, so a viewer's place comes in as a plain vector. All of it is pure. Everything a shader does has its twin here.

```ts
// light.ts: light in real units
/** The star's light on a body, W/m² in each of the map's three bands, by its temperature, luminosity and distance. */
export const sunlight: (star: StarInfo, distance: number) => Bands;
/** What a lit, matt surface sends back, W/m²/sr per band. */
export const radiance: (reflectance: Bands, light: Bands, cosine: number) => Bands;
/** What ground at a temperature gives off in a band (Planck), W/m²/sr. */
export const thermalRadiance: (kelvin: number, range: readonly [number, number]) => number;
/** All the light of a body too small to show a disc, by its phase: W/m² at the viewer. */
export const pointFlux: (body: PointBody, light: Bands, phase: number, distance: number) => Bands;

// optics.ts
/** The finest detail, rad: 1.22 × wavelength ÷ aperture. */
export const sharpness: (aperture: number, wavelength: number) => number;
/** The blur to draw, as a Gaussian's width in pixels of the picture. */
export const blurPixels: (telescope: Telescope, wavelength: number, view: View) => number;

// framing.ts
export interface View { /** The angle the picture's height covers, rad. */ field: number; /** Pan from the target, rad. */ offset: [number, number] }
export const defaultField: (angularDiameter: number) => number; // the target at 60% of the height
export const fieldLimits: (telescope: Telescope, sensor: Sensor, target: TargetSize) => { min: number; max: number };
export const zoomBy: (view: View, steps: number, limits) => View;

// ccd.ts
export interface Exposure { /** Seconds of game time. */ seconds: number }
/** Electrons a pixel collects from a radiance: by the aperture's area, the sky a pixel covers, the time and the band. */
export const electrons: (radiance: number, telescope: Telescope, sensor: Sensor, pixelAngle: number, exposure: Exposure, filter: Filter) => number;
/** The spread of the count: photon noise, read noise and dark current together. */
export const noiseOf: (electrons: number, sensor: Sensor, exposure: Exposure) => number;
/** The time that puts the brightest part just under saturation. */
export const autoExposure: (brightest: number, …) => Exposure;
/** How far the world turns in an exposure, in pixels at the disc's centre. */
export const smearPixels: (spin: number, exposure: Exposure, view: View, angularDiameter: number) => number;

// stretch.ts
export interface Stretch { black: number; white: number; curve: 'linear' | 'log' }
/** How three bands become a colour picture (S16e-23). */
export type Balance = 'star' | 'counted' | 'each';
/** The factor on each band: for `star`, what makes a white surface in this star's light white. */
export const balanceOf: (balance: Balance, star: StarInfo, sensor: Sensor, histograms: readonly Histogram[]) => Bands;
export const autoStretch: (histogram: Histogram) => Stretch;
export const shown: (value: number, stretch: Stretch) => number;
export const histogramOf: (values: ArrayLike<number>, fullWell: number) => Histogram;

// eye.ts
export interface EyeState { /** The light it is used to, cd/m². */ adapted: number; /** What it takes for white, as a factor on each band. */ white: Bands }
/** One step of adaptation, in real seconds: fast to brighter (`BRIGHTEN`, 1.5 s), slow to darker (`DARKEN`, 12 s). */
export const adapt: (state: EyeState, seen: number, seconds: number) => EyeState;
/** One step of its colour balance: `white` moves towards what would make the view's average grey, and stops `ADAPTED` of the way (as `eyeWhite` does). */
export const adaptWhite: (state: EyeState, mean: Bands, seconds: number) => EyeState;
/** What it shows of a light: burnt out far above what it is used to, black far below. */
export const response: (luminance: number, state: EyeState) => number;
/** How much colour is left in dim light, 0 to 1, and how much sharpness. */
export const colourLeft: (luminance: number) => number;
/** How an eyepiece's magnification dims an object with a disc. */
export const eyepieceBrightness: (aperture: number, magnification: number) => number;
```

### The sensors view's state (`app/store/useSensors.ts`)

```ts
export interface SensorsState {
  /** The view's own selected ship: starts as the active ship, and never changes it. */
  ship: ShipId | null;
  /** The telescope chosen on that ship. */
  telescope: string;
  /** Each ship's one sensor target, shared by all its telescopes: it starts at the ship's navigation target, else the body it orbits. */
  targets: Readonly<Record<ShipId, BodyId>>;
  sensor: SensorId;
  /** What each sensor on each ship was last set to, by ship, telescope and sensor. */
  settings: Readonly<Record<string, SensorSettings>>;
}
/** One sensor's settings on one ship: kept while the game is open. */
export interface SensorSettings {
  filter: FilterId;
  /** Zoom and offset, and the target they were set for: another target starts from `defaultField`, centred. */
  view: View; framed: BodyId;
  exposure: 'auto' | Exposure;
  stretch: 'auto' | Stretch;
  balance: Balance;
}
/** The settings of the chosen sensor on the selected ship: its defaults if it has none yet. */
export const settingsOf: (state: SensorsState) => SensorSettings;
/** The selected ship's target. */
export const targetOf: (state: SensorsState) => BodyId | null;
```

Not saved, as the selection is. Dropped on a load or a new game. `useView` gains `mainView: 'map' | 'sensors'`.

## M. Surface model (`model/surface/`)

- `glow.ts` becomes `heat.ts`: the layers' temperature and melt are stored as they are, and `glowOf` holds what used to be painted in.
- `slopes.ts` stores true slopes.
- `SURFACE_VERSION` 22. The colour map doesn't change.
- The other places where what a world is and how it looks still mix ([world-rendering.md](../docs/guides/world-rendering.md), section 20) are left: clouds as brightness, the make-up's looks, aurorae as red, green and blue. The sensors view reads them as the map does.

## G. Generator (`generation/systems/`)

- Imports the record's types from `model/system/`. `generateSystem` returns `{ system, record }`.
- **Field strength and axis,** for every world with the trait `magnetic-field`, giants under hydrogen too. By a published scaling law from the heat flowing out of the core and the core's size; the axis's tilt from a small spread round the spin axis, larger for ice giants. Which law is settled at step 5, with its source, and checked against the Earth, Mercury, Ganymede, Jupiter and Uranus in the analogues test.
- **An ocean's salt,** from how much rock the water has met and how much of the ocean has gone (lost to space, or frozen out), for open seas and seas under ice.
- **Once molten,** from what the history already holds: a giant impact, the heat of forming for a large enough world, or tides.
- No other fact of any seed changes: the fixture's other fields are compared before and after.
- `aurora.ts` keeps its own poles if the stored axis would move the aurorae on the map (S16e-2): see [Open questions](#open-questions).

## N. Sensing (`model/sensing/`)

As the interface above. Rules worth stating:

- **Real units throughout.** Light is W/m² per band, or cd/m² where an eye is meant. No constant is set for looks.
- **A sensor reads the true world and loses some of it:** to the optics' blur, to noise, to saturation.
- **The three bands** are the colour map's red, green and blue, read as reflectance in bands near r′, g′ and a blue one. `clear` is their sum. `colour` is three exposures shown as red, green and blue.
- **The eye and the CCD share the light and the optics, and nothing after.**
- **Zoom costs light on both** (S16e-21): a pixel that covers a quarter of the sky collects a quarter of the light. On the CCD that is grain; on the eye, dimness.
- **The eye's zoom** is an eyepiece. Its least magnification is where the beam leaving it is as wide as the pupil (the aperture ÷ 7 mm), and `fieldLimits` stops there: the eye can't zoom further out.
- **Diffraction limits every picture** (S16e-24), by the band's own wavelength. Discs are blurred smoothly; a point-like body is drawn as the pattern a round mirror gives, with its rings.
- **The practical limit of zoom** is where the blur is `FINEST_PX` (8) pixels wide: past the limit far enough for the softness to show. The far limit takes in the target's outermost major moon (`camera/framing.ts` has that rule already), or 10 times the target's width.

## W. Store (`app/store/`)

### The record (`systemRecord.ts`, replacing `generatedHistory.ts`)

- `useSystemRecord()` gives `{ status: 'none' }`, `{ status: 'changed', saved, current }` or `{ status: 'ready', record }`.
- A new game keeps the record that made its world. A load reads it from the cache, or else runs the generator again on the seed. If that takes over 50 ms it runs in the job worker.
- A save from another `GENERATOR_VERSION` has no record (`changed`), as today: the world still loads and draws.
- The developer setting gates only what the inspector shows.

### The disk cache (`surfaceDb.ts`, `surfaceCache.ts`)

A database of its own in IndexedDB, beside the saves'.

| Store | Key | Holds |
| --- | --- | --- |
| `systems` | seed | when last opened, the versions it was made by, and the names of its maps with each one's bytes |
| `records` | seed | the record |
| `maps` | `surfaceKey` (the hash of a world's input and `SURFACE_VERSION`, which exists), level, and whether it is clouds | each layer as bytes, packed |

- **Read-through:** `requestSurface` looks in memory, then on disk, then makes the map and writes it.
- **Versions:** on opening the database, everything made by another `GENERATOR_VERSION` or `SURFACE_VERSION` is deleted.
- **Limit:** 5 systems (10 until 1 January 2027, S16e-6): opening a sixth deletes the least recently opened one's maps and record.
- **Failures** (no IndexedDB, quota) are results, never throws: the game carries on making maps live, and says so once in the console.
- **Room for saves:** the saves share the browser's quota, so one that fails for lack of room deletes the cache and is tried once more.
- **Packing** is as step 6 chose: each value less its left neighbour's, through the browser's `CompressionStream`, in the worker.

### The background fill (`surfaceFill.ts`)

- When a generated game is opened with Surface detail on Medium, every mapped world's maps are queued: all of level 0, then level 1, then level 2, ground and clouds, the largest worlds first. Each is skipped if the disk has it.
- A map asked for by the view goes ahead of the fill, as now.
- Level 2 maps made by the fill go to disk and not into memory, which keeps only the last two asked for, as now.
- The surface runner becomes a pool: `min(3, hardwareConcurrency − 2)` workers, and at least 1.
- `useSurfaceFill()` gives `{ worlds: { done, total }, maps: { done, total }, running }`.
- A load or a new game stops it.

## R. Render (`app/render/`)

### The map: three touches only

0. Surface detail's settings are renamed, and what Standard drew (a world's own map without its slopes) goes. On Medium, the default, nothing changes.
1. `glowMaterial.ts` reads the heat map and makes the glow in the shader, with `glowOf`'s twin. The slopes' doubling moves into the shader.
2. Maps arrive from the cache.
3. Nothing else. A comparison of pixels before and after (see [Tests](#tests)) holds it to that.

### The sensors view (`app/render/sensor/`)

A renderer of its own (`SensorRenderer.ts`), hosted by `SensorScene.tsx`, with its own three.js scene. It shares `surfaceTextures.ts` and the material code with the map through options, never by changing what the map draws.

Each frame, on a fixed grid (`SENSOR_GRID`, 1,024 pixels high, whatever the screen's density, so pictures and tests are the same everywhere):

1. **Scene, in real units.** The bodies in the field are drawn from the selected ship's place into a half-float target, as radiance per band: the target, its moons and whatever lies along the line of sight, so a planet in the way hides the target. Sunlight is true for each body's distance and star. Clouds, air, rings and aurorae are drawn by the map's materials with real units switched on and no film curve. A body under a pixel or so across is a point of the right brightness (`pointFlux`). Bodies are drawn far to near, each with its own depth range.
2. **Smear.** If `smearPixels` is over half a pixel, the scene is drawn at up to 8 moments across the exposure and averaged.
3. **Optics.** A blur of `blurPixels` for the band.
4. **Sensor.**
   - *CCD and thermal:* radiance to electrons, noise from a hash of the pixel and the frame, clipped at the full well.
   - *Eye:* the eyepiece's dimming, then `response` at the present adaptation, with colour and sharpness lost in dim light.
5. **Shown.** The stretch; one band in grey, or three as colour; heat as temperature on a colour scale.

A small copy of the sensor's picture is read back a few times a second for the histogram, the automatic exposure and stretch, and the eye's adaptation.

The thermal sensor reads the heat map, by Planck's law over its band. A body without one (minor bodies, the real planets) is at one temperature all over, its world's.

The grain is drawn afresh for every picture, as the clock never stops in play. What it does at a high warp is an open question.

`debugHandle.ts` gains `sensors()`: the state, the values of a few named pixels at each stage, and the histogram.

## U. UI (`app/ui/`)

- **`layout/TopBar.tsx`:** a tab bar, Map and Sensors. Sensors is disabled with no ships, with the reason as its title.
- **`keymap.ts`:** `M` and `S`, in every view. Keys marked `when: 'map'` do nothing in the sensors view. Esc there returns to the map once nothing else is open.
- **`layout/AppShell.tsx`:** in the sensors view, `SensorView` takes the map's place and `SensorPanel` the inspector's. The left sidebar, the top bar and the timeline stay.
- **`sensors/SensorView.tsx`:** hosts the scene; the wheel zooms, a drag pans, a double click recentres; the field's outline; the target's name, its distance and the finest detail in km; a legend in kelvin for heat.
- **`sensors/SensorPanel.tsx`**, its words and rules in the pure `sensorText.ts`:
  - Telescopes: the selected ship's, as a list to choose from (for now the whole of `TELESCOPES` on every ship). Then, for the chosen one: Sensor (those it carries; others greyed, with the reason), Filter;
  - Zoom, as the field's width and, for the eye, the magnification;
  - Integration: Auto, or a time (CCD and thermal);
  - Stretch: Auto, or black and white points and the curve; the histogram, with the saturation line;
  - Colour balance, for a colour picture: To the star, As counted, Each band on its own;
  - Facts: aperture, finest detail at the target, how the optics are kept cold, its real field.
- **`layout/LeftSidebar.tsx` and its lists:** in the Sensors view a click on a ship selects it for that view, and a click on a body makes it that ship's sensor target. One click each, and the row is marked. The map's active ship, selection, focus and camera are untouched, and the map's own clicks (select, double click to fly) are as they were.
- **Ways in:** "View through telescope" in a body's context menu (`contextItems.ts`) and its inspector; a telescope button in `ActiveShipPanel`.
- **`map/SurfaceProgress.tsx`:** "Making maps: 5 of 14 worlds" and a thin bar, in a corner of the map and of the sensors view, gone when done. A `progressbar` for screen readers.
- **`menu/SettingsPanel.tsx` and `store/settings.ts`:** Surface detail is Low or Medium (the default). A stored `generic` becomes `low`, and `standard` and `high` become `medium` (`sanitizeSettings`).
- **Shortcuts sheet and `docs/interface.md`:** the new keys and the new screen.

## Files

| New | |
| --- | --- |
| `src/model/system/record.ts`, `recordFacts.ts` | The record and functions over it |
| `src/model/surface/heat.ts` | In place of `glow.ts` |
| `src/foundation/content/telescopes.ts` | Telescopes, sensors, filters |
| `src/model/sensing/` | `light.ts`, `optics.ts`, `framing.ts`, `ccd.ts`, `stretch.ts`, `eye.ts`, `index.ts`, `CLAUDE.md` |
| `src/app/store/systemRecord.ts`, `surfaceDb.ts`, `surfaceCache.ts`, `surfacePacking.ts`, `idb.ts`, `surfaceFill.ts`, `useSensors.ts` | |
| `src/app/render/sensor/` | `SensorRenderer.ts`, `SensorScene.tsx`, `sensorPasses.ts` (the shaders), `sensorBodies.ts`, `pointSource.ts` |
| `src/app/ui/sensors/` | `SensorView.tsx`, `SensorPanel.tsx`, `Histogram.tsx`, `sensorText.ts` |
| `src/app/ui/map/SurfaceProgress.tsx` | |
| `test/smoke/shaders.mjs`, `sensors.mjs`, `cache.mjs` | |
| `planning/notes/16e-sizes.md`, `16e-bands.md` | Step 6's measurements; step 15's study |

| Changed | |
| --- | --- |
| `eslint.config.js` | The new layer |
| `src/generation/systems/types.ts`, `generate.ts`, the present-day step | Types moved; three facts |
| `src/model/system/body.ts`, `src/gameplay/game/save.ts` | New facts; `SAVE_VERSION` 9 and its migration |
| `src/model/surface/slopes.ts`, `version.ts`; `src/app/store/surfaceJob.ts`, `surfaces.ts`, `jobs.ts` | Heat, true slopes, the cache, the pool |
| `src/app/render/glowMaterial.ts`, `surfaceTextures.ts`, `exposure.ts`, the materials that gain a real-units option | |
| `src/app/store/useView.ts`; `src/app/ui/layout/`, `keymap.ts`, `panels/`, `menu/ShortcutsSheet.tsx` | The tab bar and the ways in |
| `src/app/store/generatedHistory.ts` | Removed |

## Steps

Each step ends with `npm test`, `npm run lint`, `npm run build` and `npm run format:check` passing, and `npm run smoke` where something visible changed.

1. **Interface.** The types above, the new layer's rule, empty modules with their signatures. Telescopes' figures sourced.
2. **The shader test.** `shaders.mjs`: each shader function that has a TypeScript twin (`bodyLight`, `twilight`, the glow, the aurora's sum) draws a few known inputs, and the pixels are compared with the twin's values. Before anything else changes, so it also records the map as it is: the pixel hashes of six worlds close up, as `screens.mjs` poses them.
3. **Heat and true slopes.** The map's pixels on Medium are compared with step 2's. Surface detail renamed.
4. **The record.** Types moved, the accessor, `generatedHistory.ts` gone, the history view and the browser reading the record.
5. **The three facts.** Rules sourced and written; analogues; fixture; versions; the inspector's World section shows them; `generator.md`.
6. **Measure.** For six systems: the bytes of every layer at each level, raw and by each way of packing, the time to pack and unpack, and the time to fill a system with 1, 2 and 3 workers. Written up in `16e-sizes.md`. The packing and the worker count are chosen from it.
7. **The disk cache.** Read-through, versions, the limit of 5, the record beside the maps.
8. **The background fill and its indicator.**
   - **Look 1, with the user:** a system opened twice; the indicator; the map unchanged; the sizes. A fair place to close the sprint and open another, if the rest looks too large.
9. **`model/sensing/`,** with its tests. No drawing.
10. **The sensors view's shell.** The tab bar and keys, the layout, the state, the left sidebar's clicks, the panel's controls, the ways in. The picture is a placeholder.
11. **The CCD.** The scene in real units, points, what is in the way; blur, electrons, noise, saturation; stretch, histogram, automatic exposure; zoom, pan and the outline.
12. **The eye.** The eyepiece, adaptation to brightness and to colour, the loss of colour and sharpness.
13. **Filters and heat.** The three bands, colour and its balance; the thermal sensor, its scale and legend.
14. **Smear.**
    - **Look 2, with the user:** the sensors view. Here the CCD's resolution (S16e-21) is looked at again.
    - **Held on 1 January 2027.** The answers are in [16e-questions.md](notes/16e-questions.md), and added steps 14a to 14e. Their details are under [After look 2](#after-look-2).
    - **14a. Mends from look 2.** The haze's gap, the zoom, the eye, the ship's own motion.
    - **14b. Real pixels, and the telescopes.** Pixel sizes, mosaics, shortest exposures and dark filters, the two new telescopes, a telescope's own warmth.
    - **14c. What the automatic exposure goes by.**
    - **14d. Exposures in game time.**
    - **14e. Shadows and eclipses.**
15. **More bands: a study.** What u′, i′, z′ and the methane band would show on our worlds, what each ground and gas needs, where measured spectra are, and what it adds to the maps' size. On paper only.
16. **Docs and the whole suite.** Decisions 688 on; `features.md`, `interface.md`, `architecture.md` (the new layer, the cache, the second renderer); both living guides; each touched layer's `CLAUDE.md`; the root `CLAUDE.md`; the sprint list. A closing look.

### After look 2

Decided with the user on 1 January 2027 ([16e-questions.md](notes/16e-questions.md), its last section foremost). What is marked *assumed* is Claude's, to be shown at the closing look.

**14a. Mends**

- **The haze's gap** (section I there): on generated worlds the haze over the disc and the shell beside it give the same light where they meet, lit along the line of sight. In the sensors view only.
- **Zoom:** smaller steps, and eased from one to the next, as the map's is.
- **One view for each ship** (zoom and offset), shared by all its telescopes and sensors. Each holds it within its own limits, and it comes back when they allow it. It replaces a view for each sensor.
- **The eye:** used to the dark in half the time; the shift to blue in the dark (Purkinje's), from a published source.
- **The ship's own motion smears** (`sensorShipMoves`, now always on).

**14b. Real pixels, and the telescopes**

- **A pixel size for each telescope,** with a source. The exposure, the grain and the full well go by it. A picture's pixel that covers many real ones shows their mean, with the grain that leaves; one finer than a real pixel shows it no finer than it is. It replaces S16e-21.
- **Mosaics:** the widest view of a CCD or a thermal sensor is about 200 of its fields, whatever the target. The outline of each field is drawn.
- **A shortest exposure for each sensor,** with a source, and dark filters (each passing a tenth of the light of the one before, *assumed*) put in by the automatic exposure when needed, or by hand. The panel names the one in use.
- **Telescopes:** a Webb class (6.5 m, gold mirrors, from 0.6 µm: no colour picture and no eye), and an 8 m class for visible light as Gemini, in place of the 6 m class. A full review of the classes is in 16f.
- **A telescope's own warmth** is light that the thermal sensor counts: it adds noise and fills the well, and so limits what is detected. Each has one fixed temperature. Sunshields and which way it points come later.

**14c. The automatic exposure**

- It stops at about one pixel of smear, with more grain. An exposure set by hand may go on.
- In heat it goes by the ground, and lava may burn out.
- It doesn't run to its limit where there is nothing to see.
- A click on the picture sets the region it goes by; another way puts that back to the whole.

**14d. Exposures in game time**

- **Each picture drawn adds the light of the game time since the one before,** so that nobody needs to know how long drawing takes. Smear, and what gets in the way, come with the slices. Each slice has its own temperatures.
- **A long exposure is a stack of subframes.** Each is read out, with its own noise and full well. A colour picture's filters take turns from one subframe to the next, so that all three fill in together. What burns out goes by the subframe. **Its length is automatic unless set by hand** (the user, 1 January 2027): one simple rule, the same everywhere, so that nobody has to think about it, with a manual setting beside it. The total time is set apart from it, and is automatic too by default.
- **It shows as it comes in,** grainy and then clearer, with a progress bar.
- **When done it stays,** with its time in the caption. A "Repeat" switch starts the next one at once. A readout time for each sensor says how soon.
- **A change** of target, view, telescope, sensor or filter starts it anew. A pause holds it. It isn't saved with the game until sprint 17.
- A mosaic is taken as one frame for now; frame by frame comes later.

**14e. Shadows and eclipses, for light**

- A body dims where others stand between it and its star, by the share of the star's disc they cover: ground, clouds, air and rings. Not in heat yet, and not on the map.
- A point in front of a disc covers what is behind it.

**Step 15's study** also takes in heat through air: water vapour and CO₂, the air's temperature apart from the ground's, weather, and a giant's belts.

**Moved to [sprint 16f](milestone-2-sprints.md#sprint-16f--climate-the-map-and-the-real-worlds):** the climate in the model, frost in heat, the map's aurorae, the Solar System's fixes, the telescope review.

If the sprint runs long, what goes first, in order: smear, the eye's loss of colour, panning, the thermal sensor.

## Tests

**Unit (`npm test`)**

- `record`: `generateSystem`'s record is plain data and survives JSON; `recordFacts` gives what `generatedHistory.ts` gave, for the same seeds.
- The three facts: analogues within stated ranges (the Earth's field about 30 µT, Jupiter's some 400 µT, none for Venus and Mars; the Earth's sea about 35 g/kg; the Moon and the Earth once molten). No other fixture value changes.
- Save migration from 8 to 9.
- `heat`: temperature and melt match the layers; `glowOf` gives the old glow's colours for a table of values.
- `light`: the Sun at 1 AU gives 1,361 W/m² in all, and its share in each band; the inverse square; `pointFlux` of a full Lambert sphere against the known formula, and the Moon's brightness from the Earth.
- `optics`: Hubble at 550 nm resolves 0.05″.
- `framing`: the default, both limits, a target with and without moons; zoom never leaves the limits.
- `ccd`: electrons scale with area, time and the square of the pixel's angle; noise is the root of the count when photons rule; `autoExposure` lands the brightest pixel at `AUTO_FILL` of the well; `smearPixels` for a 10-hour day.
- `stretch`: black and white points, both curves, the automatic one on a two-peaked histogram (a crescent and its night side); `balanceOf`: to the star, a white surface under a red dwarf and under the Sun both come out white, and lunar ground brownish; each band on its own, it comes out grey.
- `eye`: `adapt` reaches 90% of a brighter level within 2 s and of a darker one within 15 s; it doesn't depend on the step's length; `response` is burnt out and black at the right ratios; colour is gone below the stated level; `adaptWhite` turns lunar ground nearly grey, as `eyeWhite` does, and a white surface under a red dwarf less red; `eyepieceBrightness` falls as the square of magnification and is level below the pupil's limit.
- `surfaceCache` with a fake database: read-through, a miss on a changed version, the sixth system evicts the first, a failing database falls back to making maps.
- `surfaceFill`: the order, what is skipped, progress, stopping on a new game.
- `useSensors`: a body clicked sets the selected ship's target and no other ship's; changing telescope or sensor keeps the target; a sensor's filter, zoom, offset, integration and stretch come back after switching away and back, by sensor and by ship; a new target starts its zoom and offset again and keeps the rest.
- `sensorText`: every control's words; a sensor the telescope lacks gives its reason.
- Components (jsdom): the tab bar and keys; the shell's swap; the left sidebar's clicks in each view; `SurfaceProgress`.

**Browser (`npm run smoke`)**

- `shaders.mjs`: the twins, as step 2, and each new sensor pass against `model/sensing/`.
- `cache.mjs`: a generated system opened, filled, reloaded: the second time no map is made (`surfaces()` counts them), and the pixel hashes are the same. A version change clears the store.
- `sensors.mjs`: S and M; a body clicked becomes the target; a known world through each telescope, with the blur's width measured from the picture; a crescent at a short and a long exposure (the night side dark, then shown, and the crescent saturated); the eye burnt out and settling within 2 s; a moon's planet in the way hides it; the histogram's counts. The map's selection and camera are as they were on return.
- `surfaces.mjs`, `generated.mjs`: as now, passing without changes to what they expect of the map.
- `screens.mjs` gains the sensors view: three worlds through three telescopes.

**Timing (`npm run perf`, `npm run smoke:perf`)**

- The largest map's limit is 10 s, and the system browser's rows' 10 ms each (5 s and 5 ms until the user raised them on 1 January 2027).
- The time to fill a whole system is reported, not limited.
- The sensors view's frame time on software rendering and on a GPU, reported by `perf.mjs` with a flag.

## Done when

- Opening a generated system a second time, after a reload, draws every world's own map with none made again.
- While maps are being made, the indicator says so and how far along; the game can be played meanwhile.
- The cache holds at most 5 systems (10 until 1 January 2027), and a change of `GENERATOR_VERSION` or `SURFACE_VERSION` empties it.
- The map's pictures of generated worlds match those from before the sprint, pixel for pixel but for rounding.
- Any code in `model/` or above can read a system's whole record, and a world's field strength and axis, its ocean's salt and whether it once melted are on the world and in the save.
- In the Sensors view, for a ship and a body:
  - a larger telescope shows finer detail, and the blur measured in the picture is what the optics give;
  - a far world is dim or a point, and a body in the way hides it;
  - on the CCD a longer integration cuts the grain and then saturates the bright parts; zooming in adds grain; a crescent and its night side can each be exposed for, and a fast-turning world smears;
  - the eye is burnt out for a second or two on turning to a bright world and blind for some ten seconds on turning to a dark one, and sees faint worlds in grey;
  - heat shows lava and a warm world's temperature on a scale in kelvin, on the telescopes that carry the sensor.
- M and S switch views, and the map is as it was left.
- The whole suite passes, and the docs and guides are up to date.

## Risks

- **It is a large sprint.** Look 1 is placed where it can be closed with the cache done and the sensors view left for the next.
- **Two renderers can drift apart.** The sensors view uses the map's materials through options, and `shaders.mjs` covers both.
- **Half-float targets and textures** on software rendering and integrated graphics. Step 11 checks them first; the fallback is 8 bits on a logarithmic scale.
- **Sizes.** Systems took 15 to 135 MB, more than the "some tens of megabytes" planned for, so the limit was put to the user again before the cache was built: 5 systems in place of 10, with level 2 on disk.
- **Memory with three workers** each holding a level 2 map's layers. Step 6 measures it.
- **Keeping the map unchanged** while its stored heat and slopes change. Step 2's hashes are the guard.
- **The field's scaling law** may not fit both rocky worlds and giants. If not, two laws, each with its source.

## Open questions

Each has the answer the plan assumes. The user may change any of them.

1. **The grain at a high warp.** Open, from the user. At a thousand times speed each frame is a new exposure of a world that has turned, so the grain boils. It could be redrawn only a few times a second, or be averaged.
2. **The real Solar System in the Sensors view:** it works, with its photographs read as reflectance and one temperature per body. No work on its looks, as decided at sprint 16d.
3. **Aurorae and the stored field axis.** If using it would move the aurorae on the map, they keep their present poles until the map is next worked on.
4. **The thermal sensor on the 30 m class:** assumed yes, as the giant ground telescopes carry one.
5. **The CCD's resolution** (S16e-21), to be looked at again at look 2.

## Later work

Noted in the discussion, and not for this sprint:

- **Telescopes as ship modules:** each ship owning particular telescopes, so that the right sidebar's list is that ship's own; the left sidebar there perhaps becoming a list of telescopes or sensors.
- **Costs and limits from the recorded data:** a sunshield's and a cooler's mass and power, which way it may point from the star, places too warm to work, time to cool down, coolant that runs out; the real field enforced.
- **Exposures that take game time,** and pictures kept as observations (sprint 17).
- **More bands** (step 15's study), and the sensors that aren't telescopes.
- **The build step and the fixed set of systems,** filling the same cache ahead of time. With it, a **High** setting for Surface detail, with maps of 4,096 × 2,048.

## Build notes

### Step 1: Interface

- **Built:** `foundation/content/telescopes.ts` (eight telescopes, three sensors, five filters, each with sources); `model/sensing/` with its types and signatures, `index.ts` and `CLAUDE.md`; `model/surface/heat.ts` (`HeatMap`, `heatMap`, `glowOf`); `MagneticField` and `OnceMolten` in `model/system/body.ts`; the types of `app/store/useSensors.ts`; the layer's rule, with its cases in `test/lint/layers.test.ts`. Functions not built throw, naming their step. Nothing in the game uses any of it yet.
- **Left to step 4:** `SystemRecord` and `recordFacts.ts`. The record's type needs `SystemSummary` and `HistoryEntry`, which `model/` can't import from the generator, and a second copy of them would be worse than none.
- **Left to step 5:** `field`, `onceMolten` and the oceans' `salt` on `WorldFacts`, as nothing fills them yet. `ocean` is a plain state (`OceanState`), not an object, so `salt` needs a place: an optional field of `WorldFacts` beside it is the simplest.
- **For step 3:** one temperature and a share of melt per pixel don't hold all that `glow.ts` paints from. Melt has a temperature of its own beside its skin's (`SurfaceLayers.melt`), and a giant's gas is dimmed by its `mix`. To keep the map's pixels, the heat map needs the melt's temperature too, and `glowOf` or the map something for the gas.
- **Telescopes' figures:**
  - The close-range camera is 57 mm, as Cassini's wide-angle camera is, and the 0.4 m reflector 432 mm, a real one's size.
  - The 6 m and Roman classes pass light from 0.4 µm, unlike Webb (0.6, by its gold mirrors) and Roman (0.48), or they couldn't take a colour picture.
  - The 30 m class is as cold as Webb. The real one stands on warm ground.
  - The thermal sensor works from 8 to 12 µm, behind optics under 120 K, by Planck's law. That limit is ours, not a published one.
- **Filters** are those of a real set (Baader's), at 455, 535 and 642.5 nm: red is 1.4 times blurrier than blue.
- **Signatures filled in or added:** `autoExposure` takes what `electrons` does; `sharpnessLeft` beside `colourLeft`; `SENSOR_GRID` is in `framing.ts`, as the blur in pixels depends on it. Distances are km, as in `system/`.

### Step 2: The shader test

- **Built:** `test/smoke/shaders.mjs`, in `npm run smoke`, about 65 s alone. `glowShown` in `glowMaterial.ts`, the twin that the glow's shader lacked. `picture(size)` on the debug handle: the map's own pixels, without the page's labels. Nothing that draws the map was changed.
- **The twins** are drawn into a picture of floats, one pixel a case, by the very code and uniforms that the game's patches give a material. They agree within 2.5 × 10⁻⁴, and the limit is 10⁻³. To add one, add an entry to `TWINS`: its cases, the GLSL, a line that calls it, and the TypeScript. `SHADERS_PART=twins` runs only these, in 15 s.
- **The map's guard** is six pictures, 640 px square, in `test/smoke/shaders/` (1.4 MB, lossless WebP): a continental world, an ocean, a molten one in its night (without its clouds, for the melt's glow), a cratered one, a hot giant with glowing gas and aurorae, and a ringed giant. All have clocks that never start and fixed seeds, unlike other smoke files, as they record those seeds on purpose. Every run so far gave the same pixels.
- **Reading it:** "the same pixel for pixel", or the largest difference, the mean and the share of pixels off by over 1 of 255. Up to 3 and a mean of 0.05 it passes and still prints the numbers. Tried: air drawn 1.4% deeper and a sea 0.4% calmer fail on the ocean (2, 0.078), and a glow's edge moved by 0.01 on the hot giant (6, 0.049, 2.9% of pixels). Changes as small as 1 of 255 pass, so read the lines and not only the result.
- **With a GPU:** hashes depend on the renderer, so the worlds are always drawn with SwiftShader, in a browser of their own. The twins use the GPU. That path was run here, but on no real GPU.
- **Not as `screens.mjs` poses them:** orbits, trajectories and belts are off, and the two hot worlds are seen from further round, where their glow shows. `screens.mjs`'s desert and volcanic worlds gave way to the molten one and the hot giant: the volcanic ones tried show next to no glow.
- **Found: aurorae are drawn at about a third of their true luminance.** `meanSum` says a ring's mean is its `luminance` to some 15%. Looked at from over the pole, over 16 seeds, it is 0.39 of it for the Earth, 0.33 for Jupiter and 0.34 for Saturn. To put it right makes the map's aurorae three times brighter, so it was left (S16e-2), and the test holds the shader to these numbers. **For the Sensors view** (steps 11 to 14), which is in real units, the aurora's `uBright` needs this put right.
- **For step 5:** new fields may change aurorae on the continental world and the giants, and a changed generator may change any world. Then record anew with `SHADERS_RECORD=1`, and look at the pictures first. Do it in a commit of its own, so that no other change hides in it.

### Step 3: Heat and true slopes

- **Built:** `heat.ts` in place of `glow.ts`; `SurfacePixels.heat`; the glow drawn on the graphics card; slopes stored true; Surface detail Low and Medium; `SURFACE_VERSION` 22. The painted colours are the same, byte for byte, in the three worlds compared.
- **The map's guard, not recorded anew:** four worlds are the same pixel for pixel. The molten one differs by at most 2 of 255 (mean 0.0006) and the hot giant by at most 3 (mean 0.0087, 0.03% of pixels off by over 1). Both are from rounding: the glow's curve goes by steps of 10 K, and a float16 sometimes falls on the other side of one. `glowOf`'s twin is in `TWINS`.
- **`HeatMap` holds more than the plan's:** `molten`, the melt's own heat (K, float16), and on giants `clear`, the share of the deep gas's light that gets out between the high clouds (0.35 to 1, by `mix`, the old factor). `melt`, `molten` and `clear` are null where there is nothing to say, so most worlds have the temperature alone.
- **Bytes and time,** the largest map (a quarter of it for level 1). "Packed" is plain gzip, by way of a first look:

| | Temperature | Melt's share and heat | Clear | Time to make | `glow.ts` took |
| --- | --- | --- | --- | --- | --- |
| cratered (seed-4's gen-p1) | 4 MB, 0.5 packed | | | 8 ms | 0 |
| continental (seed-75's gen-p3) | 4 MB, 0.005 packed | | | 11 ms | 0 |
| molten (seed-30's gen-p2) | 4 MB, 0.02 packed | 6 MB, 0.8 packed | | 20 ms | 404 ms |
| hot giant (seed-391's gen-p2) | 4 MB, 0.2 packed | | 2 MB, 0.4 packed | 25 ms | 428 ms |

- **Cold worlds:** a float16 holds a temperature within 0.05%, so 0.06 K at 128 K and 1 K at 2,000 K.
- **The glow is drawn once for each map, into a picture of light that the sphere wears,** and not worked out on the sphere (`createGlowDrawer`). There one pixel sees many of the map's, and it is their light that must be averaged: the glow of their mean heat is another thing. It takes as much graphics memory as before, and for the largest map some 100 ms of one frame in software rendering (sending the old picture took 26); on a real GPU it wasn't measured. What is drawn so is lost with the graphics context, so it is drawn again then. `shaders.mjs` checks the picture, before and after such a loss.
- **Slopes: a deviation in how they are written down.** As a plain normal map in bytes at their true steepness, doubled in the shader, they fail the guard (cratered: 13 of 255, mean 0.056; continental: 4, mean 0.081), as doubling doubles the bytes' steps too. Two bytes a part would double their size in the cache. So the bytes hold the normal of ground `SLOPE_CODE` (2) times as steep, which only says where a byte's steps are fine. `slopeAt` gives the true slope, and a material draws it `RELIEF_LIGHTING` times as steep by its `normalScale` (`SLOPE_SCALE`, which comes to 1). **For step 11:** a true picture wears the same texture with a `normalScale` of 1 / `SLOPE_CODE`.
- **Surface detail:** with Standard gone, a map always has its slopes where `litAt(input, level)` says it can, so `lit` is no longer asked for or part of a map's name: **a map is its key, its level and ground or clouds, as step 7's database has it.** `surfaces.mjs` checked Standard's 1,024 map in five places; it now checks that size on a disc of 300 px, and the largest elsewhere.
- **Level 0 has heat only where a world can glow,** as the glow was there.
- **For step 7:** a map's `heat` is an object of arrays in the job's result. `transferables` now looks inside such objects.
- **For step 13:** a giant's temperature is its gas's at 1 bar. A sensor at 8 to 12 µm sees higher and mostly colder gas, and under deep air it sees the air, not the ground: neither is in the heat map. `clear` is for visible light, and a judgement.
- **Left as it was:** the light on clouds from below (`CloudMap.glow`) is still a small picture in colours, painted by `glowMap`.

### Step 4: The record

- **Built:** the record's types in `model/system/record.ts`, with no change of shape; `recordFacts.ts`; `generateSystem` returning `{ system, record }`; `store/systemRecord.ts` in place of `generatedHistory.ts`, read by the inspector and the system browser; the `systemRecord` job; `startScenario`, which gives a new game its world and its record. No system changed: `GENERATOR_VERSION` is still 14, and the fixture didn't move.
- **Compared with `generatedHistory.ts`** before it went: 203 seeds, 10,386 bodies, every history, lost mass, interior heat and life under ice the same. `record.test.ts` keeps a few of those values. The record is also the same whatever the epoch, so a cache needs only the seed and the version.
- **How long a run takes:** a page's first, with the code still cold, 43 to 53 ms in Chrome on this machine and 48 to 81 ms in Node with a smoke run beside it. Later ones 7.5 ms (median of 480 seeds), at most 33. So the first is at the limit of 50 ms, and over it on a slower machine, and a load is most often a page's first run: **a load always uses the worker.** From load to record took about 0.3 s the first time (dev server, as the worker starts) and 36 to 53 ms after that.
- **Two states more than the plan's:** `making`, while the worker runs, and `failed`, with the reason in the console. The inspector's History says so in words, and the other lines that read the record (a star's lost mass, interior heat, life under ice) appear when it is there.
- **The system browser** still makes the selected seed's system on the spot, now by `browsedSystem` in `systemRecord.ts`: the pane shows the whole system at once, and needs the `BodySystem` too, which the record doesn't hold.
- **The developer setting** gates only the inspector's sections. The record is made on every load, whether or not anything is selected.
- **For step 5:** `record.test.ts`'s values are for version 14. The three facts shouldn't move them.
- **For step 7:** read the cache first in `obtain` (`systemRecord.ts`), and write there what was made. A new game's record comes by `keepRecord` and must be written too. `obtain` is async, and a later load makes its answer void.
- **Smoke:** step 3 had run only the two files it touched. The whole suite, run on its commit before this step, passed: 18 files in 356 s. `systems.mjs` gained a check: a generated game saved, the page reloaded, the save loaded, and the same History.

### Step 5: The three facts

- **Built:** `WorldFacts.field`, `salt` and `onceMolten`, with their validation; `fieldStrength.ts`, `salt.ts` and `onceMolten.ts` in `generation/systems/evolution/`; `model/system/magnetism.ts`; four rows in the inspector's World section; `GENERATOR_VERSION` 15, its fixture; `SAVE_VERSION` 9 with a migration from 8 (`gameplay/game/migrate.ts`).
- **No other fact changed.** 600 whole systems with their records (seed-1 to seed-300 and proof-1 to proof-300; 107 companions, 17 evolved stars, 9,266 worlds) are the same before and after with the three facts left out, and so are all 300 of generator 14's recorded hashes. All 1,470 aurorae of 400 seeds are the same to the last digit. The fixture was then written again: only `bodies`, `planets` and `moons` moved.
- **The field's law: one for all,** Christensen, Holzwarth and Reiners (2009), by the heat that flows out of the dynamo, with three geometries: an iron core, a gas giant's metal hydrogen, and a shell of conducting water. No constant is fitted to a world's field. In µT, the real one after it: Earth 27 (30), Jupiter 470 (417), Uranus 29 (23), Ganymede 0.35 (0.72), Saturn 38 (21), Neptune 36 (13). **Mercury fits poorly: 2.4 (0.195), twelve times too strong,** as its dynamo is thought to be buried; the test holds it to 5 to 15 times. Ice giants share one inner heat, between Uranus's and Neptune's measured ones.
- **The axis is the aurorae's own** (open question 3 settled as assumed): the draw moved to `magneticAxis`, which both use, so nothing on the map moves. Mercury's and Ganymede's real axes, nearly upright, don't follow its rule that slow worlds lean. **The aurorae keep their own strength** (`fieldStrength` in `aurora.ts`), as the stored one would change their size and brightness on the map. The Sensors view reads the same aurorae; taking the stored strength is one line, when the map is next worked on.
- **Who has a field:** worlds with the trait, and all under hydrogen, as the aurorae have it. The weakest sub-Neptune's of 600 systems is 9 µT.
- **Salt** comes out at 36 g to the kg of water for the Earth, 14 for a Europa and 1.4 for a Titan. Seas of generated rocky worlds: 9 to 71 g, half of them over 60, as most have less water than the Earth. Worlds born with little water top out near 72; only one that lost its water gets a brine.
- **Once molten** is when the surface set, 5 million years after the last melting, and not when the last melt under the crust froze (150 to 200 million for the Moon). Null under hydrogen, where the plan's type didn't say. **Tides, which the plan lists, never count:** Io was found in 2025 to have no ocean of magma.
- **Real bodies carry no `world`,** so the three facts aren't given for them; the real planets' measured fields stay in `aurora.ts`.
- **The migration** is the first one. A save doesn't hold what the facts come from, so the seed's system is made again (20 to 40 ms, on the main thread) and must match the saved worlds to 1 part in 10⁹, else the save is refused as before, as are saves of generators before 14. Four saves written by the code before this step load. The tests that the version before is refused now use the one before that, as 8 loads.
- **For later steps:** a `WorldFacts` made by hand needs `field` and `onceMolten`, and `salt` with an ocean. If a later step changes the generator again, version 8 saves stop matching and are refused, unless the migration is kept working. `SURFACE_VERSION` is unchanged, as the pixels are; a map's key does change, as it hashes the whole world.
- **The map's guard, not recorded anew,** gives the same lines as after step 3: four worlds the same pixel for pixel, the molten one at most 2 of 255 off and the hot giant 3. `saves.mjs` now expects a version 9 file.

### Step 6: Measure

- **Built:** `scripts/surfaces/sizes.mjs` with its page, its worker and `packing.mjs`; the results in [16e-sizes.md](notes/16e-sizes.md). Nothing in the game changed.
- **Sizes: 15 to 135 MB a system, 64 on average, so 10 systems are some 640 MB.** That is more than "some tens of megabytes" for large systems, so the limit of 10, or level 2 on disk, was the user's to settle. Recommended: keep both. **The user's answer, the same day: 5 systems, with all their maps.**
- **Packing chosen:** each value less its left neighbour's, channels apart, through `deflate-raw`; red and blue less green first; two-byte numbers differenced whole and split into high and low bytes. The row above, which the plan suggested, is worse. A map from the disk unpacks in 0.17 s at level 2.
- **Workers:** the plan's `min(3, hardwareConcurrency − 2)`, at least 1. A system fills in 30 to 142 s with one, 18 to 74 with two and 14 to 50 with three, with nothing else running. With three the page's memory peaks at 1.1 to 1.3 GB in most systems.
- **Time limit proposed** for a whole system (not taken up: see [below](#decided-on-1-january-2027-quality-before-speed)): seed-75 in 75 s with 2 workers on this machine. `continental` still fails its 5 s (6.1), and the system browser's rows their 5 ms (5.4, and 5.3 before the sprint).
- **For step 7:** pack and unpack in the worker. `packing.mjs` is the reference, with the loops made by `new Function`, which the game shouldn't copy. The saves share the origin's quota: if one fails for lack of room, drop the cached maps and try again.
- **For step 8:** each level of a world works out its weather and features afresh once other worlds have gone between, some seconds in systems with many skies. The map's frame rate during a fill wasn't measured.
- **Smoke:** step 5's commit, whole: 18 files passed in 342 s.

### Step 7: The disk cache

- **The limit is 5 systems, with all their maps.** The user changed it from 10 on 1 January 2027, after step 6's sizes. Opening a sixth deletes the one opened longest ago.
- **Built:** `surfaceCache.ts` (the rules), `surfaceDb.ts` (the database, `space-game-surfaces`, and one in memory for tests), `surfacePacking.ts` (the jobs `packedSurface` and `unpackSurface`), `idb.ts` (shared with the saves), `test/smoke/cache.mjs` (84 s alone). `surfaces()` on the debug handle counts maps made, read and written. Nothing that draws the map changed, and no map's pixels.
- **The record** has a store of its own, `records`, as an object and not as JSON, so that a system's small entry can be rewritten with each map without it. `obtain` reads and writes it, and a new game's is written when its world is opened. Its key is the seed; the entry and the record both hold the generator's version.
- **A system's entry lists its maps' names and bytes.** Every write is one transaction with that entry, so nothing can be left behind without an owner. Step 8 can read there what the disk has, and its sum is the system's size.
- **Packing** is step 6's, with plain loops, and comes back exact: every layer type, and the maps of every hand-made test world at 1,024 px with their clouds (once, by hand). **A map is packed before it is shown,** as its pixels are handed over and not copied: some 0.5 s more for a largest map on this machine, the first time only.
- **When it can't be used:** maps are made live and the console says so once, from when a generated world is open. Tested: no IndexedDB, a database that refuses, one that never answers (10 s, then the cache is off until the page is reloaded), no more room (what is there is still read), a browser that can't pack. A map that can't be read or unpacked is deleted and made again. `deflate-raw` has no checksum, so damage that leaves the size right would show; the browser's own checks are relied on for that.
- **Two tabs:** one map is written once. A system that another tab let go isn't brought back by the one that still has it open, which then makes its maps live. A tab gives way at once to a newer version of the database and goes on without; a newer tab doesn't wait for one that holds on.
- **Versions** are checked whenever the world changes, so also when the page loads, with the sandbox open.
- **A save from another generator** isn't cached: its seed may already stand for another system.
- **Saves:** one refused for lack of room empties the cache, and is tried once more; so do autosaves and imports. Nothing more is written for the open system until it is opened again. Tried by hand on a real full disk (Chrome on 300 MB, a quota of 189 MB, filled until it refused): the save went through in 29 ms and the room was free at once. `cache.mjs` makes up the refusal, as the quota set by Chrome's tools isn't applied to IndexedDB. The saves' own errors now give the browser's reason; before, a failed request could hide it.
- **Left open:** the browser may clear a site's whole storage when the disk runs low, saves with it. `navigator.storage.persist()` would guard against that; it was so before this step, and isn't used.
- **For step 8:** `packedSurface` gives the pixels too, which the fill doesn't need. `cachedSurface` counts a map as made or read. Where `state().writes` is false there is nothing to fill. The pool must take `unpackSurface` as well.
- **Smoke:** whole, after the last change of code: 19 files passed in 357 s. The map's guard, not recorded anew, gives the lines it gave after step 3.

### Step 8: The background fill and its indicator

- **Built:** `surfaceFill.ts` (the order, what is skipped, the progress, when it stops) with `useSurfaceFill()`; a job runner with more than one worker (`jobs.ts`, `MAP_WORKERS`); `SurfaceProgress.tsx`, in the map's lower left corner; `keptMaps` and `fillSurface` in the cache; a part of `cache.mjs`. Nothing that draws the map changed.
- **Times,** on this machine (4 cores, so 2 workers; software rendering; Chrome, dev server), seed-75, 17 worlds and 63 maps: **filled in 54 s untouched, and 57 s while being looked at** (55 s in step 6's bare page).

| | Without the fill | During it |
| --- | --- | --- |
| Frames a second, the whole system in view | 60.2 (95% within 16.9 ms) | 59.0 (22.2 ms) |
| …one world filling the view | 9.7 (109 ms) | 9.5 (115 ms) |
| A world flown to just after opening: least, middle, largest maps of ground and clouds | 1.5, 4.6, 10.1 s | 1.5, 4.9, 11.6 s |
| The same, 20 s after opening | | 0.5, 1.4, 7.8 s |
| The same, after a reload, all on disk | 0.6, 1.5, 2.2 s | |

- **Playing doesn't suffer clearly,** so nothing was done to lessen it. One run of each, and not on a real GPU.
- **The view goes first.** Its map pauses one of the fill's in a worker. One that the fill is making already is taken over and hurried, not made twice; one that the view is making, the fill waits for, and makes if the view turns away. The view still has one map made at a time. Having its ground and clouds made side by side would shorten the 10 s above, and is a change for when the map is next worked on.
- **No map of the fill stays in memory,** not only those of level 2 as planned: a level 1 map is read back in 0.05 s, and a large system's would take over 100 MB.
- **The indicator:** "Making maps: 5 of 17 worlds". A world counts when all its maps are on disk, so the number stays at 0 for the first quarter of the time, while the small maps are made. So the bar doesn't go by worlds but by the pixels made (`share`, one field more than the plan's), and moves from the start. Maps on disk count as done, so a fill cut short goes on from where it was.
- **When it isn't there:** with all on disk it never shows (watched for in the browser); with no cache, no more room, on Low, in the real Solar System and in a save of another generator there is no fill. A load, a new game and Low end it at once, and Medium starts it again. When writing ends part way, the fill ends with the map in hand, a few seconds at most.
- **A map that fails to be made** is said in the console and counted as done; the next opening tries it again.
- **`holdFill` on the debug handle** holds the fill back. `cache.mjs` uses it in the parts that count the view's own maps, and `systems.mjs` while it times the table; everything else runs with the fill.
- **For steps 10 and 11:** `SurfaceProgress` goes in the sensors view too: put it in that view's own element, as in `MapView`. Maps asked for there should come through `requestSurface`, which has all of the above.
- **Smoke:** whole, after the last change of code: 19 files passed in 398 s (357 before; `cache.mjs` has grown by some 40). The map's guard, not recorded anew, gives the lines it gave after step 3. The first whole run failed two checks, and both tests were changed, neither's limit:
  - `systems.mjs`'s scrolling of 1,000 rows took 17.6 ms a step, over its 16, with an open system's fill and another smoke file beside it. Alone it takes 8.3 ms with the fill and 8.2 without. It measures the table and already held the map back, so it now holds the fill back too.
  - `shell.mjs` read the full-screen button the moment the browser was in full screen, before the page had heard of it. It passed in three runs after that. It now waits up to 2 s for the button. Nothing of this step is in it.

### Decided on 1 January 2027: quality before speed

From the user, during step 7. **For step 16 to enter in `docs/decisions.md`:**

- **From now on quality is preferred over speed of rendering** in making maps. Future sprints may explore map rendering that takes more time.
- **One map may take 10 s to make, not 5,** and the limit may rise again. There is no limit on filling a whole system: its time is reported.
- **A row of the system browser may take 10 ms, not 5.** The check's second limit, 3 s for its 500 rows, came to 6 ms each, so it is gone.
- This amends 678 (about 5 s a world) and 686 (both checks left failing until systems are made ahead).
- **`npm run perf` with these limits,** once, with nothing else running: all 25 checks pass. The slowest largest map, `continental`, took 5.2 s, and a row 4.3 ms.

### Look 1 (1 January 2027)

**The user's answers.** For step 16 to enter in `docs/decisions.md`:

1. **The sensors view is built in this sprint:** on to steps 9 to 16.
2. **Mercury's field, twelve times too strong by the law of step 5, is accepted.**
3. **The game asks the browser to protect its saves** from being cleared when the disk runs low. Only the saves need it, not the cached maps.

**Built for the third:**

- **`keepSaves.ts`** asks by `navigator.storage.persist()`, after a save of the player's own (Save, Save as, Import). Firefox shows the player a question; Chromium browsers and Safari decide by themselves ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)). The save doesn't wait for it, and no answer, a refusal or an error changes anything.
- **Not asked again within 30 days,** whatever the answer. Never again would be worse: Chrome refuses a site it hardly knows, as it is at a first save, and may agree later. The date is in localStorage; where that can't be written, it isn't asked.
- **An autosave doesn't ask,** as nobody expects a question then. So a player who never saves by hand isn't protected.
- **The maps' database is in a storage bucket of its own,** `space-game-maps`, where the browser has them: Chromium browsers from 122 on, not Firefox or Safari ([Chrome's page](https://developer.chrome.com/docs/web-platform/storage-buckets), [the proposal](https://github.com/WICG/storage-buckets)). In Chromium `navigator.storage.persist()` covers the default storage alone (its source, `QuotaDatabase::GetBucketsForEviction`). In Firefox and Safari the maps stay beside the saves, and are kept with them if the browser agrees.
- **What step 7's build left in the default storage is deleted,** by its exact name, once the bucket is there. Its maps are made again, once.
- **Both need a secure page** (https, or localhost). On any other, all is as it was before.
- **Room for a save:** the limit counts the bucket and the default storage together, so the rule still works. Tried by hand in Chrome on a real full disk of 300 MB, with 40 MB in the bucket: the save was refused once, the maps went, and it was saved, in 30 ms.
- **`cache.mjs` has a part 0:** with no buckets the cache is beside the saves, and the first save asks and the second doesn't; then, with buckets, it is in its own, the old one is gone, both saves are the same to the letter, and Chrome says that the saves are kept and the maps not. Its leave is given by the test, as headless Chrome refuses by itself (so it did when tried).
- **Smoke:** whole: 19 files passed in 387 s. The map's guard, not recorded anew, gives the lines it gave after step 3.

### Step 9: `model/sensing/`

- **Built:** every function of the layer, with `sensing.test.ts`; `notBuilt.ts` is gone. Nothing in the game uses it yet, so nothing visible changed. `surface/heat.ts` gives out the eye's sensitivity it already had (`daylightSight`).
- **Twins to come,** closed-form and marked in their comments: `radiance`, `electrons`, `noiseOf`, `shown` (step 11); `luminanceOf`, `response`, `colourLeft` (12); `thermalRadiance` (13). That last one is a sum of 32 terms, twice, as the hottest lava needs: in a shader a table by temperature, made from it, is cheaper. `electrons` is a plain factor on the radiance.
- **Added to the interface:** `allSunlight`, `shareOf`, `BAND_RANGES`, `EFFICACY`, `luminanceOf`, `pixelAngleOf`, `bandOf`, `wavelengthOf`, `magnificationOf`, and constants with names. `Histogram` also holds `least`, `most` and `mean`, as a dim picture is all in its first step. `SENSOR_GRID` is in `optics.ts` now, or the two files would import each other. No signature changed.
- **Light:** the Sun at 1 AU gives 1,361 W/m² in all, and 148, 158 and 189 in red, green and blue. Measured above the air (ASTM G173) they are 153, 168 and 206, as the Sun isn't quite a black body. To an eye it is 119,000 lux, and really 128,000. The full Moon lights the Earth with 0.20 lux, and really 0.27, as a matt ball lacks its extra brightness when full.
- **Choices, not sources:** the brightest pixel at 80% of the well; the automatic exposure at most an hour, as Hubble's camera takes; the eyepiece's 50°, as a Plössl's; the widest view 60°; a wheel's step 1.2; the eye's range of 3.7 factors of ten (published) as 1.5 above what it is used to and 2.2 below; its balance of colour over 10 s, one curve in place of the two published; the automatic stretch in a straight line from the emptiest to the fullest pixel.
- **The far limit of zoom** is the moons or ten times the target, whichever is farther, and never nearer than where the finest detail is one pixel, or a point couldn't be zoomed at all.
- **The eye's 1.5 and 12 s** are for its whole range, 1 to 10⁸. A smaller step takes less: a thousandfold one to darker is 90% done in some 6 s.

**What the CCD's automatic exposure comes to** (green, the target over 60% of the height unless it is too small for that; worked out from these functions, before any drawing):

| | 57 mm camera | 100 mm | Hubble class | 30 m class | Nearest zoom, 100 mm and up |
| --- | --- | --- | --- | --- | --- |
| The Moon from 400,000 km | 9 ms | 3 ms | 5 µs | 0.03 µs | 0.9 s |
| Jupiter from 1 AU | 5 s | 1.7 s | 3 ms | 18 µs | 5.5 s |
| A moon of ice at 30 AU, 500 km in radius, from 1 AU | 450 s, a point | 250 s, a point | 154 s | 10 s | 154 s (250 on the 100 mm) |
| …one of 1,350 km from 400,000 km | 2.7 s | 0.9 s | 1.5 ms | 10 µs | 154 s |
| The Moon's night side, by earthlight, from 400,000 km | 173 s | 56 s | 0.1 s | 0.6 ms | 1 hour, and not full |
| A night side with no light at all | 1 hour | 1 hour | 1 hour | 1 hour | 1 hour |

**What the eye sees** (cd/m² at the widest it may go to 60%, and at the nearest zoom):

| | 100 mm | Hubble class | 30 m class | Nearest zoom |
| --- | --- | --- | --- | --- |
| The Moon | 259 | 4,620 | 4,620 | 0.9: three quarters of its colour |
| Jupiter from 1 AU | 0.45: two thirds of its colour | 261 | 697 | 0.14: half |
| The small moon of ice | 0.003: grey | 0.005: grey | 0.08: 40% | 0.005: grey |
| The Moon's night side | 0.014: 15% | 0.24: half | 0.24: half | 5 × 10⁻⁵: grey |

**Heat,** 8 to 12 µm: a world at 100 K gives 0.0038 W/m²/sr, which fills the well in 0.2 s on the close-range camera (from 100,000 km) and in 0.8 s on the 6 m and 30 m classes (a body of Io's size from 4.2 AU). At 50 K it is 10⁻⁸, and a room's is 38: some 1 to 3 electrons a second, so an hour still shows it, at 36 to 97 times its noise. At 30 K there is nothing to see. Lava at 1,400 K gives 2,900, and fills the well in 0.2 to 1 µs. In visible light it shines at 2,700 cd/m², over half as bright as the sunlit Moon.

**For look 2 and the steps before it:**

- **Exposures far shorter than any shutter's** on large telescopes near their target (0.03 µs). Nothing is saturated, and the picture is right; the number is odd to read. A real telescope would use a dark filter.
- **With automatic exposure there is next to no grain** at any zoom: the brightest part always has 52,000 electrons, 228 times their noise. Grain shows in the dark parts, in exposures set by hand, and where an hour isn't enough. So "zooming in adds grain" holds for a fixed exposure.
- **At the nearest zoom every telescope needs the same exposure for a world that shows a disc,** as a wider aperture's finer pixel takes away what it gathers. A large one's gain is detail, and light on points.
- **The eye with a large telescope close by sees only a patch of ground:** the 30 m class's widest view is 42″, and the Moon from 400,000 km is 40 times as wide. This is the limit asked for (S16e-20).
- **A night side beside a crescent is under 3 electrons** when the crescent is exposed for, at earthlight's brightness: black, as in real pictures. No starlight is modelled, so a night side with no moon or planet to light it stays black at any exposure, and the exposure goes to an hour over nothing. Planetlight is `pointFlux` of the neighbour, used as the light: step 11 should add it, or moons' nights are empty.
- **Step 11:** lava's visible glow is `thermalRadiance` by `BAND_RANGES`. The colour picture is counted by the red, green and blue filters, each with its own band, at one exposure for all three (`balanceOf` assumes that), set by the brightest of them. A point's light goes into the picture as `pointFlux` over the square of `pixelAngleOf`, spread by the blur. The rings of a point's pattern aren't here. Put a new field through `zoomBy(view, 0, limits)`.
- **Step 12:** `adapt` needs the light of what is looked at and not the whole picture's mean, which a black sky pulls down until the world is burnt out. The mean weighted by brightness itself (Σ L² / Σ L) is near that. `white` is a factor to put on the bands before `response`. The finest line seen is `EYE_FINEST` over `sharpnessLeft`, in the eyepiece, where a pixel is 2.9′: good light shows no blur.
- **Left out, and noted in the code:** light lost at mirrors and filters (so real exposures are some three times as long), heat given off by the telescope itself (by step 1's reckoning a cold camera's mirrors at 100 K would shine as ground at 85 K does, if they give off a tenth of a black body's light, so colder worlds would be lost in it), and a photon's energy is that of its band's middle, which at 50 K counts heat some 15% low.

### Step 10: The sensors view's shell

- **Built:** the Map and Sensors tabs, M, S and Esc; `mainView`; `useSensors`; `ui/sensors/` (`SensorView`, `SensorPanel`, `Histogram`, `Choice`, `sensorText.ts`); the left sidebar's clicks; the three ways in; the maps' progress and the alarms in both views; the shortcuts sheet; `test/smoke/sensors.mjs`. The picture is a placeholder that says so.
- **The map stays mounted and paused.** Its frame loop also runs the game's clock, and its textures would have to be made again. Hidden, it advances the clock and draws nothing (`MapRenderer.runHidden`; the smoke test counts). It is hidden by `opacity` and `inert`: its labels set their own `visibility`, and `display: none` would resize its canvas.
- **What only the map shows goes to the map:** `focusOn`, a preview, a load and a new game set `mainView`. In the sensors view a body's or ship's menu says "Focus on the map", "Inspect on the map"; a press on the timeline's strip doesn't preview there, and a click on one of its events goes to the map.
- **Which ship:** S and the tab keep the view's own ship, at first the active one. "View through telescope" on the map takes the active ship, and within the view the view's. With its ship destroyed the view says so, until another is chosen.
- **What is remembered:** each ship's target, telescope and sensor, and for each ship, telescope and sensor the filter, zoom, exposure, stretch and balance. A ship not used yet takes the telescope in hand. Another telescope keeps the sensor if it carries it, else takes the CCD. A new target frames each sensor afresh when it is next used. Nothing of it is saved with the game (S16e-9).
- **The tree's arrows only move** in the sensors view, and Enter, Space or a click choose, as each new target starts the zoom again. In the ships' list the arrows choose.
- **Integration times** read from `1.00 ns` to `1 h 00 min`, three figures, in ns, µs, ms or s, then as other durations. Typed: `250 us`, `1/250 s`, `2 min 30 s`, or a bare number in the unit shown. − and + go by 1, 2, 5. "Set" starts from what Auto came to, or 10 ms with no picture.
- **The histogram** has one plot for each band of a colour picture, named, and not three colours in one. The one set of red, green and blue tried for that was too alike in red and green for the colour-blind (a difference of 4.0 where 8 is wanted), and plots with names need no colours. Heights go by the logarithm of the count. Its numbers are in words under it.
- **Deviations:** the zoom field is the view's height and not its width, as `View.field` is; what it spans at the target is under it. The apertures are in the telescope list, and with the finest detail in Facts.
- **Also:** `moonReach` (`model/system/body.ts`) is the rule for a planet's outermost moon, which the map's framing had and the zoom's limit shares. The map's toolbar wraps in a narrow window; its buttons' words ran out of them at 1000 px before.
- **Expectations changed:** a body's menu has "View through telescope" after Inspect (`contextItems.test.ts`); ⌘S is not tried as a stand-in for the new S key, as it saves (`keymap.test.tsx`).

**For the steps after it:**

- **Step 11:** replace the placeholder in `SensorView`; the caption, the progress and the notifications stay. Draw `shownView(state)`, from `sightOf(world, ship, target)`. The wheel, the drag and the double click are not there yet: each goes through `setView`. Only draw while the view is mounted. A kept preview doesn't apply: the view shows now.
- **Steps 11 to 13:** hand what was measured to `setReading({ exposure, stretch, histograms })`: three histograms for colour, else one. Auto's words, the histogram and "Set" read it. It is state, so write it a few times a second at most, not each frame.
- **Step 12:** the eye has no reading. Its panel says only that it gets used to the light.
- **Look 2:** the panel is longer than the window for the CCD, as an inspector can be, with its section titles kept in sight.

### Step 11: The CCD

- **Built:** `app/render/sensor/` (`SensorRenderer`, `SensorScene`, `SensorBodies`, `PointSources`, `sensorPasses.ts`, the pure `sensorFrame.ts`, and `sensorInput.ts`: the wheel, a drag and a double click); `grain.ts`, `pointShare`, `pointReach`, `jinc`, `hides` and `autoStretchOf` in `model/sensing/`; a `real` option on the map's `BodyLayer`, ground light, air, aurorae and glow; the real field's outline; "Earth is in the way." in the caption (`inTheWay`). The eye and heat say "Not built yet". The order of a picture, and what each material does in real units, is in [world-rendering.md](../docs/guides/world-rendering.md), section 17.
- **A body is drawn by itself and then put over the picture,** far to near, with a camera and a depth range of its own, and from no more than 500 radii off through a narrower view. That is what lets a moon and the planet 10⁶ km behind it both be sharp. Air is put over by premultiplied alpha: what shines adds, what hides takes away.
- **Real light on worlds:** a night side is lit by its brightest neighbour (earthshine; the Moon at half a second has some 10,000 electrons from it), a companion star by what it gives, rings by light scattered once. Aurorae are mended by the share step 2 measured (0.335 and 0.39), and only here. The real Earth's cities are at a round 100 nW/cm²/sr, general knowledge that a search didn't confirm.
- **Points:** a body under about a pixel in radius. A round mirror's pattern with its rings, once the finest detail is 2 to 4 pixels; under that, a bell curve summed over each pixel, as the rings are too fine to draw. A point and a disc of the same moon give the same light to 8%.
- **The exposure** goes by the brightest pixel, and for a star or a point by what it would be at its middle, which float16s can't always hold. It is measured at most four times a second, and at once when the view or a setting changes.
- **Pictures on a slow machine:** one that takes over 50 ms is followed by a rest as long while only the clock moves, so that the panel answers. On the software renderer a picture takes some 0.25 s (the Earth, filling it) to 0.5 s (Jupiter from the Earth, with a wide blur) at 1,201 × 1,024; frames are 17 ms at the median. `PERF_SENSORS=1 npm run smoke:perf` measures it. Not tried on a real GPU.
- **Checked in numbers** (`sensors.mjs`, `shaders.mjs`): the blur is as wide as asked to 0.2% and keeps all the light; a point is 6.65 px wide at half its light, for 6.62 by the optics; Ganymede has `pointFlux`'s light to 1%.
- **The map draws the very same pixels** as before the step: all six recorded worlds match, and the two that differ from their recordings by 2 and 3 levels did so before, with the same hashes.
- **Sources** were opened where the code takes numbers from them (the two polynomials, the hash, the rings' two formulas) and agree: see [bibliography.md](../docs/bibliography.md).
- **Deviations:** bodies are seen where they are now (no light's delay), as on the map. Stars, belts and ships aren't drawn. No eclipses, and no shadow of one body on another. A point before a disc adds its light and hides nothing. Dense rings, such as Saturn's B ring, come out too dark, as light scattered more than once is left out.

**For the steps after it:**

- **Step 12:** take the picture `SensorRenderer.light` (after the optics and the points) in place of `counts` and `shown`; it is W/m²/sr by band times `unit`. `SensorView`'s `drawn` decides which sensors have a picture. The small copy, `brightest`, holds the most of each 8 × 8 pixels, and not the mean.
- **Step 13:** `balanceOf` is already used by `shown` (`uBalance`), for all three balances. Heat needs a scene of its own band from `BodyLayer`: no body writes one yet.
- **Step 14:** average scenes before the `optics` pass. `SensorBodies.look` and `draw` take any time.
- **Look 2:** the CCD's resolution (S16e-21) is to be raised again. An automatic exposure on a large telescope near a world is a fraction of a nanosecond ("0.00737 ns" for the Earth from 60,000 km on the 30 m class): right, and odd to read. The real field is a dot over a near world on any telescope from 1 m up.

### Step 11b: The halo

Added after step 11. **Decided with the user on 1 January 2027:** an over-exposed part of a picture blooms, by the light a telescope really spreads far from where it belongs. It is always there, in proportion to the light. Streaks, charge that spills along a sensor's columns, stay out: the user thinks not, to be decided at look 2. The eye's own glare comes with step 12. "Glare from the star" is so no longer out of scope, for stars within a picture's height of the view.

- **Built:** `model/sensing/halo.ts` (the law), `app/render/sensor/halo.ts` (`SensorHalo`, for discs) and the points' own in `pointShare`; `scatter` for each telescope. It is added to the real light before electrons, noise and the full well. The law, its parts and how it is drawn are in [world-rendering.md](../docs/guides/world-rendering.md), section 17.
- **Sources:** Hubble's mirror as measured in orbit (Hasan and Burrows 1995) for all with mirrors, and Cassini's wide-angle camera as measured in flight (West et al. 2010, our fit) for the close-range camera and the refractor. No other telescope's figures were found that go so far out, so these are class values.
- **Measured** (`shaders.mjs`, `sensors.mjs`): passes within 2.2% of the law from 3 to 1,000 pixels, and 2.3% for light from outside the picture. Beside a crescent Moon in the app, 0.95 to 1.00 of what the law makes of its light. It counts over 2% of the well out to 3, 39 and 127 pixels off the edge at 1, 100 and 1,000 times the automatic exposure, which itself hardly changes: some 36 electrons of 65,000 at 23 pixels.
- **From outside the view:** discs and points up to 1,024 pixels off the edge shed light into it. Farther ones shed none, so a star just beyond that is missing its glow.
- **Cost:** on the software renderer, both measured with `PERF_SENSORS=1 npm run smoke:perf` the same day, 20 s with the clock running gave 22 pictures of the Earth for 42 before, and 17 of Jupiter for 21. Frames stay at 17 ms at the median. Not tried on a real GPU.
- **Labels:** lengths under a kilometre are in m, cm or mm (`formatSpan`), in the caption, the zoom and the Facts.
- **Dense rings** were dark for two reasons: their lumps were matt balls, which shine back half as much as rings' particles do, and Saturn's picture was read as their albedo, which is twice as high. Both are mended in the sensors view only (`ringLight`, and `lumps` in `ringShare`). **Still short:** Saturn's B ring has 0.80 of the light Hubble measured from 4.5° high and 0.61 from 26° (6° from opposition, 814 nm). The rest is mostly the shadows that close-lying lumps hide from an eye with the star behind it, and light scattered more than once. It would take the published simulations' curves, by phase, height and depth, as a table: a job of its own.
- **Expectations changed in `sensors.mjs`:** at half a second the sky beside the Moon is no longer dark, as the halo lights it, so the check for earthshine is now the step at the dark edge (21,487 electrons within it, 16,250 without). Ganymede's light is compared with what its halo leaves within the square summed.

**For the steps after it:**

- **Step 12:** `SensorRenderer.light` has the telescope's halo in it. The eye's glare comes on top, and can be drawn by `SensorHalo` with wings of its own if it is given as `Wing`s.
- **Step 13:** `haloOf` takes any wavelength. Mirrors scatter next to nothing of heat, but diffraction and dust spread it more widely.
- **Look 2:** streaks, yes or no.

### Step 12: The eye

- **Built:** `model/sensing/glare.ts` and more of `eye.ts`; `app/render/sensor/eyePicture.ts`, in place of `counts` and `shown`; the panel's magnification, its least, the beam into the eye, and the eye's state, the light in view and the colour left. How it works is in [world-rendering.md](../docs/guides/world-rendering.md), section 17.
- **Glare:** the CIE's total glare function (Vos and van den Berg 1999), as McCann and Vonikakis 2018 print it. They give the first shoulder as 0.046°, which would scatter 36 times the light there is; 0.0046° comes to 1.03 over the half sphere, and is used. Age 35 and middling pigment are choices.
- **Adaptation** is to the brightness-weighted mean over the view, 1° at a time. An eye opened on a view comes from a lit cabin, at 100 cd/m²; going from one target or telescope to another it keeps what it was used to.
- **Shown brightness:** S16e-16's fixed middle grey (0.18) is replaced by Krawczyk's curve, so that a dim view looks dim, and held at 0.4, our choice from pictures: his 0.68 washed bright worlds out. So the unit test for middle grey has other numbers, and a 160th of the light is under 13 of 255 on a screen where it was 4.5.
- **Flashes:** a system's wish for less motion is followed by an eye that is used to every view at once. Otherwise burning out is as the eye has it; it can't repeat within some two seconds.
- **The real field** isn't outlined for the eye: it is the camera's.
- **White** is a screen's white, daylight, for the eye (`GREY`); equal light in the three bands was a little yellow before.
- **Measured** (`sensors.mjs`, 100 mm refractor, the eye's clock held and stepped): turned from Neptune to the Moon, all of the disc is white; 2 s later none, and the eye is settled. Turned back, at most 1 of 255 after 5 s, and Neptune is seen at 12 s, without colour. The glare 25 to 190 pixels off the Moon is 1.01 of the formula (97 to 20 cd/m²), and a point's within 1.7% from 9 to 1,000 pixels (`shaders.mjs`). Twice the magnification dims Mars 4.01 times.
- **Cost:** on the software renderer, 12 pictures of Jupiter in 20 s by eye for 17 by CCD; frames stay at 17 ms at the median (`PERF_SENSORS=1 npm run smoke:perf`). Not tried on a real GPU.
- **By the pictures:** the Moon and the Earth are convincing, with a soft glow. Jupiter's moons show as faint points, dimmer than an observer would say, as a screen's pixel can't be as bright as a star is to the eye. The Sun is a white disc in a veil.

**For the steps after it:**

- **Step 14:** the eye has no smear of its own; a scene averaged before the optics reaches it as it is.
- **Look 2:** whether to draw the eyepiece's round edge, and whether the Moon's 0.4 and the burnt-out second are as the user likes them.

### Step 13: Filters and heat

- **Filters:** the three bands, the colour picture and its three balances were already built in steps 10 to 12, and nothing had to be added. They were checked in pictures: Mars by each band, and a world under a red dwarf by each balance.
- **Built for heat:** `warmth.ts` and `heatScale.ts` in `model/sensing/`; `app/render/sensor/heatBodies.ts` and the pass `heat`; `HeatLegend.tsx` over the picture, and the panel's scale: Auto or From and To in kelvin, the target's coldest and hottest, and from what temperature something counts. How it works, and what is left out, is in [world-rendering.md](../docs/guides/world-rendering.md), section 17.
- **The ground's temperature isn't the heat map's** (a deviation). The map holds `climateOf`'s, by which ice lies and which the map's look depends on (S16e-2): it has no mornings and no afternoons, and on a locked world without air it makes the place under the star 2.07 times the mean, where sunlight allows √2. The sensor so works out each place's day from sunlight, conduction and air, and takes only melt from the heat map. So the real planets aren't at one temperature all over either, as the plan had them.
- **Giants and closed skies** are drawn at their effective temperature, darker to the edge, and not at 1 bar: a camera sees the level heat leaves from. Made-up giants get the heat of their own by mass^2.64 from Jupiter or, under 50 Earth masses, from Uranus and Neptune, at the Sun's age.
- **Against what is known** (`warmth.test.ts`, `sensors.mjs`), K, model and measured: the Moon's equator 385 at noon (385), 103 at midnight (101), 95 before dawn (95). The Earth's clouds 263 near the equator (261.5 ± 2.8 over the globe). Venus 227 (226.6, its black body). Jupiter 124.9 (124.4); in the middle of its disc 132, near the edge 113. Mercury's noon 566 at its farthest from the Sun (590 to 725 over its orbit, by NSSDC: a little low). Europa's noon 120 (128).
- **Choices without a source:** the wind of the Earth's land on every world; air under 0.001 bar counts as none; the split at 50 Earth masses; the law for loose ground carried on to thick air; the automatic scale spans at least a tenth of its top; 3 times the noise to be counted; 120 K for the optics (the Facts say "assumed").
- **The table** for Planck's law has 1,024 steps of the logarithm of temperature, and another for the way back. The shader is within 4.2 × 10⁻⁷ of its twin, and the table within 0.5% of the law.
- **Cost:** some 50 to 75 ms for a body's temperatures, kept until the star has moved on.
- **Exposures** go down to 0.1 ps (1 ns before): automatic ones of heat near by are some 1 to 30 ps. So the test's list of steps is 51 long, where it was 39. The test that the thermal sensor says "Not built yet" is now one that it has a picture.
- **Not done:** the telescope's own warmth isn't in the picture. Mirrors at 120 K that give off a tenth of a black body's light would outshine what is under some 99 K: the Moon's night, Saturn and Uranus. At 50 K, as Webb's are, they wouldn't.

**For the steps after it:**

- **Step 14:** heat goes through `SensorBodies.look` like light, so a scene averaged before the optics works for it too. Its temperatures are kept for a moment, so samples within an exposure share them.
- **Look 2:** whether 120 K should depend on the telescope, and its own heat be drawn; whether the automatic exposure should go by the ground and let lava burn out, as a world with one lava lake is dark but for it; the picosecond times, which are right and odd to read; and frost, without which Mars's winter pole is too cold.

### Step 14: Smear

- **Built:** what moves in the picture, or whose ground turns, by over half a pixel during the exposure is drawn at several moments of it and averaged, before the optics. `turnPixels`, `momentsOf` and `hidesAll` are in `model/sensing/`; the rest is in `SensorBodies` (`Shutter`, `follow`, `lay`) and `SensorRenderer`. The exposure ends at the picture's time (S16e-17).
- **Each body by itself, not the whole scene** (a deviation from section R). What stands still is drawn once. The plan's 8 moments are what a body that fills the picture gets; a small one gets a moment for each pixel it goes, up to 256, as long as all its moments cost no more than 8 whole pictures. Else a moon that goes 60 px would be 8 dots. Points get a trail of points.
- **The world's turning and the moons' motion, not the ship's.** S16e-19 says that only the world's turning smears, and the ship's own motion is under "Out of scope". The target stays in place, and the ship stays where it is beside the body it goes round (if that is a star, beside its target). Moons beside a tracked planet do trail: a little more than S16e-19 says. `__spaceGame.sensorShipMoves(true)` lets the ship's motion in, to compare.
- **The eye** has no smear. **Heat** goes the same way as light. All moments of an exposure share the temperatures worked out for its end, and only the hour goes on. In an hour, the longest exposure, temperatures at the same hour change by under 0.01% on the Moon and under 0.1% on Mercury's orbit. The worst case tried, 0.05 au with an eccentricity of 0.4, is off by under 2% on the mean and 6% at its dawn line (`warmth.test.ts`).
- **Against lengths worked out by hand** (`sensors.mjs`), the smeared row fitted by a drawn-out sharp one: Jupiter in 200 s 10.5 px (11.3 by hand), the Earth's heat in 600 s 13.75 (14.1), Io's trail in 25 min, by the spread of its light, 30.4 (30.2). The ship's own motion, let in, turns the Moon by 1.50 px (1.51). The two fits come out short by some 3 to 8%, as the ground goes slower away from the middle of the disc. The length that the code itself works out is within 1% of the hand's.
- **Automatic exposure** smears by what the picture before came to. The first picture of a view is drawn again if its exposure turns out long enough to smear.
- **Cost,** drawing alone, in software (SwiftShader, 1201 × 1024): a picture in which nothing moves takes as long as before (Jupiter 382 and 392 ms, 396 and 404 before; the Earth's heat 341 and 353, 367 and 363 before). Jupiter in 20 s, 2 moments, takes 513 to 541 ms; with all 8 moments 1.4 to 1.6 s. Not measured on a GPU.
- **`PERF_SENSORS=1` is slower:** in 10 s, 8 pictures of the Earth (10 or 11 before) and 3 of Jupiter (8 before), with a longest frame of 2 s (0.6 before). Its ship is in a low orbit over the night, so its exposures are long: 5 s for the Earth, which turns by 5.8 px in it, and an hour for Jupiter, which is behind the Earth. The Earth's dark ground is then drawn 8 times over the whole picture, to no use. Bodies all behind another are no longer drawn at all.
- **A change in pace:** a picture slower than `SLOW_MS` is now followed by its rest with the clock stopped too, where it was drawn again without one. So a software renderer draws half as many of a still scene, and its panel answers. Quick pictures come as before.
- **Choices without a source:** half a pixel to smear from (the plan's); a moment for each pixel or each width of the blur; 8 pictures' worth and 256 moments; the way through an exposure in 8 straight parts. All are for the time it takes, not for looks.
- **Pictures:** in sunlight near a world an exposure long enough to smear is burnt out, so smear shows on faint worlds. In heat only moons' trails were caught: long exposures of warm worlds are burnt out too, and a cold giant is the same all round.

**For look 2:**

- Whether the ship's own motion should smear. Left out, a low orbit or a fast flyby looks too sharp: Deimos passed at 10 km/s goes 199 px in 4.4 s, and is drawn as if it went 23.
- Whether the automatic exposure should stop short of smearing. On a faint world with a 9.4-hour day it asks for 20 min, in which the ground goes 69 px.
- Whether it should go to an hour when there is nothing to see, which is also what costs the most.

### Step 14a: Mends from look 2

- **The haze's gap.** The old shell was lit by how high the star stands where the line of sight enters it, which was 10 to 20° nearer the eye than where the line passes nearest to the ground, since the shell was 1.5 to 6% of the radius high. So it was in daylight beside a disc already dark. Now `app/render/haze.ts` adds up the light scattered once along the line of sight, and `hazeLight` is the one rule for the disc, for what is over its clouds, and for the air beside it, which is as high as it really is. Light scattered more often keeps `airLight`'s factor. No constant is for looks; eight places for the sum, and where it begins and ends, are for the time it takes (within 7% of 20,000 steps, 10% for low dust). Only with `real`: `shaders.mjs`'s six pictures of the map pass as they were recorded.
- **Across the night edge,** green light over that of the disc's middle, from 12 radii off and 25° round from under the star, from 3 px inside the edge to 3 px beside it:

| World, and how far round from the night towards the pole | Before | After |
| --- | --- | --- |
| `usa`/`gen-p5` (4 bar), 65° | 1.0, 0.3, 0.1, **11.8**, 4.4, 4.0, 4.0% | 3.4, 2.2, 1.1, 0.4, 0.2, 0.1, 0.1% |
| `seed-12`/`gen-p3` (24 bar, clouds), 50° | 1.5, 1.0, 0.4, 0.4, **14.2**, 14.2, 18.7% | 3.0, 2.4, 1.4, 1.1, 0.8, 0.8, 0.3% |
| `seed-10`/`gen-p5` (closed cloud), 50° | 0.3, 0.2, 0.1, 0.1, **11.5**, 11.5, 14.9% | 0.4, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1% |
| `seed-7`/`gen-p4` (smog), 50° | 3.3, 2.5, 1.3, 0.7, **6.9**, 6.9, 6.9% | 8.7, 8.4, 6.9, 6.1, 3.9, 3.9, 3.5% |
| `usa`/`gen-p7-m1` (0.003 bar), 0° | 0.3, 0.2, 0.1, 0.1, **1.2**, 0.9, 0.6% | 0.3, 0.3, 0.2, 0.2, 0.1, 0.1, 0.1% |
| Mars, 50° | 11.2, 11.2, 11.3, **18.7**, 10.6, 10.6, 5.7% | 6.6, 5.4, 2.0, 0.3, 0.2, 0.2, 0.1% |
| Earth, 65° | 14.1, 12.7, 11.9, 14.9, 6.6, 1.7, 1.7% | 13.7, 11.4, 8.4, 2.4, 0.6, 0.3, 0.3% |

- **One rise is left, and is right:** on the thin-aired moon the air just beside the edge is up to 0.8% of the middle's light brighter than the dark ground just inside it, as a line of sight that misses the ground goes through twice the air.
- **The real planets** keep their own shells and maps (there is no record of their air to light them by), and only lost the false daylight: the star's height is now taken where the line of sight passes nearest. Venus, Titan and the giants were looked at too.
- **A smog's detached layer** isn't drawn in the sensors view any more: it was a look, and came out as a blue ring off the haze.
- **Cost of the haze,** in software: a picture filled by `usa`/`gen-p5` takes 1.6 to 1.9 s, where it took 1.2 to 1.3. Not measured on a GPU.
- **Zoom:** a step is 1.1 (1.2 before), a press of − or + three of them, and the view eases to it with a time constant of 0.08 s (the map's is 0.05). The panel's field and "Frame" ease too. A drag goes with the pointer, and a new target, telescope or sensor shows at once; so does everything for who asked for less motion. While it eases, every picture measures its own exposure, which stayed within about 1.5% of the square of the field: no flicker, and nothing more was needed for it.
- **One view for each ship** (`useSensors.views`). It is kept as it was chosen, a new target's too, and held within a telescope's limits only when shown, its offset as well.
- **The eye:** `DARKEN` is 6 s. Purkinje's shift is CIE 191:2010's blend of the CIE's two sensitivities, by the light of each place. **It isn't "dim things look bluer":** the rods see blue far better than red but tell no colours apart, so blue things stay light and red ones go dark, both towards grey. A tint of blue over all would be a film-maker's. What the eye gets used to and the panel's "Light in view" go by the same measure; the light of what it looks at is still weighted by daylight sight.
- **The ship's motion** always smears, and `sensorShipMoves` is gone. Where its path begins within the exposure (a launch, a burn), it is taken to have come along the orbit it is on. By hand and by the code: the Moon passed at 5 km/s, 1.51 px in 18 s; from a round orbit 400 km up, 3.00 px in 1 s. A low orbit's picture takes 0.73 s in software with an automatic exposure (0.67 before), and 1.7 s at most, with all 8 moments.
- **The Sun behind the Earth, and beside it.** With the ship's motion in, an hour from a low orbit had the Sun in sight for a part of it, and it shone through the Earth at the end: a star is drawn where it stands at the end, so now whatever hides it then hides it. That turned up an older fault: with a star's disc beside lit ground the picture had no exposure and was blank, as the star is more than a float16 holds. It now has one. **Still wrong there:** Auto exposes for the star's true surface, of which the picture holds only a part, so the star comes out nearly black. To be settled with Auto's rules.
- **Expectations that changed:** in `sensing.test.ts` the eye's times are halved. In `useSensors.test.ts` and `sensors.test.tsx` a view belongs to a ship and no longer to a sensor's settings. In `sensors.mjs`, Neptune is still black after 2 s and seen after 6 (5 and 12 before), and the check that the ship's motion is left out is now that it is in. In `shaders.mjs` the twin of ground under air in real units is `hazeLight`.
- **Checks, on a slow machine without a GPU:** every unit test passes when given the time, but up to five run into their time limits in the whole suite (`jobs`, `generatedSurfaces`, `BodyLayer`'s aurorae, `seeds`); three of them do so in the tree before this step too. Of the smoke files, `systems.mjs` (1,000 rows scrolled in a median of 20 to 25 ms, 16 asked for) and `surfaces.mjs` (a second world's map isn't there in time) fail one check each, and the same ones before this step. All others pass.

### Before step 14b: the picture checks, and the limits that step 14a ran into

- **The sensors view's checks are in seven parts** (`sensors-shell`, `-picture`, `-points`, `-eye`, `-heat`, `-smear` and `-edge`), each with a page and a scene of its own, so that a change is checked by the parts it touches. `node test/smoke/run.mjs sensors` runs them all. All 77 numbered checks are the same ones with the same limits, compared by name, and pass as they did; "no console errors" is now asked of each part.
- **Where the time was,** in `sensors.mjs` by itself (794 s on the machine of 1 January 2027, without a GPU): 313 s in the eye, 160 in smear, 136 in the picture, points and zoom, 125 in the shell, 34 in heat and 25 at the night edge.
- **What made it faster:** fixed sleeps are now waits for the thing itself (`settled` in `sensors()`: the last picture is of what is set now, with every map it asked for); a window of 1000 × 800 where only the middle of the picture or a ratio matters; no steps of the eye finer than its checks need; and the clock stopped once the shell's checks of it are done. **Now: 267 s for all seven, two at a time.** None was moved to the unit tests: each measures a picture.
- **The whole suite** took 1,095 s before and 1,148 s after, so it didn't gain as a whole when it was measured: the sensors parts took 541 s of it where the one file took 781, but the other files, which are unchanged, took 1,577 s where they took 1,317. This machine's speed changes by that much from hour to hour, so only runs close together compare. **On 2 January, after the container was started anew and was faster again,** the old file took 440 s within the old suite (that run was stopped before its last three files), and the eight parts 341 s in all within the whole suite after step 14b, with that step's new checks among them; that suite took 687 s.
- **The time limits that fail are the machine's doing and not step 14a's.** Measured with nothing else running, on the code of step 14 (e78d373) and of step 14a (ac1597c):

| | Step 14, earlier that day | Step 14, now | Step 14a, now |
| --- | --- | --- | --- |
| `npm test` | all pass, 137 s | 6 fail, 403 s | 4 fail, 366 s |
| `systems.mjs`, 1,000 rows scrolled, median (16 ms asked for) | passed | 20.2 ms | 31 ms, and 21.3 in the whole suite |
| `surfaces.mjs`, until `seed-28`'s `gen-p6` has its map (30 s allowed), three times each | passed | 31.0, 30.4, 29.3 s | 36.2, 31.5, 29.3 s |

- So the same code then took 2.7 to 2.9 times as long as it had. The tests that fail are the same in both (`jobs`, `generatedSurfaces`, `seeds`, and now and then `BodyLayer`'s aurorae), only by their time limits: with long ones all pass. **No limit was changed.** On 2 January, on the faster container, every one of them passes as it stands, `systems.mjs` and `surfaces.mjs` too, on step 14b's code; those two passed on step 14a's as well. To recommend: leave the limits as they are. If slow ones are to be used for long, `surfaces.mjs`'s 30 s for a map and `seeds.test.ts`'s 15 s to make its systems are the two to raise, as neither measures speed on purpose; the scrolling check does.

### Step 14b: Real pixels, and the telescopes

- **Each sensor but the eye has a camera** (`Camera` in `telescopes.ts`): its pixel, its frame and its shortest exposure, each with a source (`camerasSource`, and the bibliography).

| Telescope | Pixel | Frame | Shortest | Heat: pixel, frame, shortest | Optics |
| --- | --- | --- | --- | --- | --- |
| Close-range camera | 59.75 µrad | 3.5° | 5 ms | 0.25 mrad, 80 × 60 mrad, 1/30 s | 100 K |
| 100 mm refractor, 0.4 m reflector | 3.76 µm | 36 × 24 mm | 32 µs | | |
| 1 m class | 0.389″ | 26.6′ | 0.13 s | | |
| Hubble class | 0.0395″ | 2.7′ | 0.5 s | | |
| Roman class | 0.11″ | 46.7 × 23.3′ | 3.16 s | | |
| Webb class (new) | 0.031″ | 5.1 × 2.2′ | 10.7 s | 0.11″, 74 × 113″, 2.8 s | 45 K |
| 8 m class (new) | 0.0096″ | 5.5′ | 38 ms | | 274 K |
| 30 m class | 0.004″ | 8.3 × 3′ | 0.72 s | 0.029″, 30″, 1/150 s | 45 K |

- **What is no single real camera:** the 8 m class has the pixels and time of Gemini's speckle cameras over the field of its GMOS; the 30 m class has the pixels of IRIS over the field of its wide spectrometer. The 1 m class's 0.13 s is how long its shutter takes to move: no shortest exposure is published. MICHI's pixel (heat on the 30 m) is its field, seen only in a search's extract, over its detector's 1,024 pixels. That the 8 m is as warm in space as on Maunakea is an assumption.
- **S16e-21 is replaced.** Counts, grain and the full well go by the camera's pixel. Where one of the picture's covers many, it shows their mean with the grain that leaves (Hubble's empty sky: 3.00 electrons in one pixel, 0.333 in the mean of 81). Where it is finer, the pass `bin` gives a real pixel one light and one grain all over. So an automatic exposure no longer changes with the zoom. A mean hides the few pixels that burn out within it.
- **Mosaics:** `MOST_FRAMES` is 200. A grid is odd by odd, so that one frame is in the middle, which makes 195 at most in a usual window: 15 × 13 for Hubble, a view 35′ high. The user's "about 38′" is the square of 200. `fieldLimits` goes by this alone; the target and its moons don't matter any more, and 60° is the limit for all. Outlined in the picture, and told in the caption. It is taken as one exposure.
- **Dark filters** each pass a tenth, up to 12. The automatic exposure takes as few as make it long enough, so it comes to one to ten times the shortest. The Earth from 850,000 km: 3.8 s behind three of them by Hubble, 84 s behind five by Webb.
- **The Webb class** has no eye and no colour, and only a red filter for light, as its gold passes from 0.6 µm. **A telescope named `class-6m`** in what is remembered is the Webb class if its sensor was for heat, and else the 8 m class; a filter that a telescope lacks becomes one it has.
- **A telescope's own warmth:** 8% of a black body's light, four gold mirrors at 2% each, for every telescope with a thermal sensor. One pixel with optics at 100 K tells nothing under 64 K from it; with 45 K nothing under 42 K in an hour. So the close-range camera shows Neptune (63 K in its middle) as scattered dots and Pluto not at all, and the Webb class shows Neptune well. The panel has it under Facts.
- **Grain is no longer taken for a find.** Any one pixel over three times the noise used to set the panel's "hottest" and the scale, and brought in the brightest light of the scene, seen or not. Now over 1% of the pixels must stand out (0.13% do by chance), or a spot that is itself bright enough.
- **The lone dots beside the disc** in step 14a's close-ups were a fault, and not moons or grain. It was not in `haze.ts`: a pixel that a triangle covers in part is lit by the normal at the pixel's middle, and at the edge of a ball, where triangles are seen from the side, that is far off and may point back to the day. `lightWithinEdges` takes it within the triangle, in the sensors view only. On `usa`/`gen-p5`'s dark edge there were nine such pixels, and now none; `sensors-edge.mjs` counts them, and fails without the mend. The map's six pictures pass as they were recorded.
- **Expectations that changed in the picture checks.** Scenes that the 6 m or Hubble class could no longer take in go by other telescopes: the halo by the 0.4 m reflector, heat and smear by the close-range camera, the night edge by the 0.4 m reflector. The Earth's light in the Moon's night is looked at after 100 s and no longer 0.5, as real pixels are finer. Zooming: the automatic exposure stays the same within 5%, where it stayed the same over the square of the field. In the shell, the time set is 2 s and not 250 µs, which is under Hubble's least. New: `sensors-pixels.mjs`, two checks of a telescope's warmth, and the dots. In the unit tests, zoom limits and exposures by the target's size became those by frames and real pixels.
- **For 14c:** a star's disc takes many dark filters. The first telescope, Hubble, shows only a patch of a world that is near. An automatic exposure in heat is ended by the telescope's own warmth on the close-range camera, after 0.1 s.
- **For 14d:** the shortest exposures of Webb and Roman are the times to read a whole frame, and may serve as readout times. A well that fills with a telescope's own warmth is what subframes get round: 100 of them go ten times as deep.
- **For 14e:** nothing was built.
- **For 16f's review:** the 1 m class's pixel is coarser than what its mirror resolves; whether Webb and Roman should have filters past red.
- **Checks:** lint, build and format pass, all 3,325 unit tests (191 s) and all 27 smoke files (687 s, two at a time, in software).

### Step 14c: The automatic exposure

- **The sensors view starts with the 0.4 m reflector** and no longer with the Hubble class: the user's decision of 2 January 2027. Only the starting choice changed. The checks that went by the old one choose Hubble themselves now: a time's shortest in `sensors.test.tsx`, and the settings in `sensors-shell.mjs`.
- **All the rules are in `model/sensing/auto.ts`,** in their order: what it goes by (`goesBy`), until that is four fifths full, a pixel of smear (`steadyTime`), the camera's shortest with its dark filters, an hour. It gives a time and what ended it (`AutoEnd`), which the panel says in words, and knows nothing of how a picture is taken.
- **The pixel that the smear limit goes by is the picture's,** or the camera's own where that is wider. What matters is what is seen, and smear within a pixel of the picture isn't. So a wide view may take longer than a near one. What counts is how far the target goes, or its ground; without it in view, or in the marked part, whatever else is there. A moon's trail beside the target ends nothing. Pluto passed at 20 km/s and 7,000 km off by the 100 mm refractor goes 1.00 px, in 0.9 s.
- **Where the limit is shorter than the camera's shortest,** the camera's holds, and the panel says that it smears.
- **Nothing to see:** what wouldn't stand out from the noise in an hour, by three times, gets 1 s (`NOTHING`, our choice). What would in an hour, but not within a pixel of smear, is taken to that pixel all the same.
- **Heat** goes by the ground: the thermal scene's second channel has all the light but the lava's and the stars', and goes through the same optics, so lava's own glow isn't taken for ground. Lava counts where it is over half of a world's disc.
- **A star beside something else burns out** (14a's leftover). It counts if it is the target, is marked by itself, fills over half of what counts, or if there is nothing else. Beside it the light is taken on the worlds' discs alone, for no more than lit ground can be. Where its glare over most of a disc is more than that (the Earth's night with the Sun's edge 0.2° off it), it is by what half of the disc has, as all would else be white. A star that is exposed for is no longer black: in so short an exposure the picture's unit goes by its light (`forStar`), by hand too.
- **A click marks a square** of a tenth of the picture's height, outlined in dashes. It is a place in the sky beside the target, as the view's offset is: it goes along with a drag and grows with the zoom. Each ship has one, for all its telescopes and sensors, until it gets another target; out of the picture it doesn't count. "Go by the whole picture" in the panel ends it. A drag and a double click mark nothing, and neither does a click by eye or with a time set by hand.
- **The automatic stretch goes along** (beyond the plan): white is at the brightest of what the exposure goes by, if a part is marked or something burns out. Else a marked night would stay dark beside its burnt-out day whenever smear or the hour ends the exposure first.
- **Expectations that changed.** In `sensing.test.ts` an exposure of no light at all is a second, where it was an hour; an hour is now asked of a faint light. In `sensors-points.mjs` Jupiter behind the Earth is looked for in a view ten times as wide: Io only came into the old one by its trail of an hour. New: `sensors-auto.mjs`.
- **For 14d:** the total time is `autoExposure`'s, subframes split it. Lava or a star that burns out does so by the subframe. A smear limit by the picture's pixel holds for the whole stack, not for a subframe.
- **For the closing look:** an empty sky is shown as coloured snow, as the automatic stretch draws its read noise from black to white. It did so before this step too.

### Step 14d: Exposures in game time

- **The rules are in `model/sensing/stack.ts`** (`Stack`: one subframe's exposure, how many, how many filters), and the clock's part is one function, `SensorRenderer.expose`, which begins an exposure, lets it go on by the game time that passed, or leaves it. `begin` and `advance` are only given stretches of time. The sum is in float32s (a float16 can't hold an hour's), and `mean` makes of it what `counts` made before: electrons of one subframe. So a picture's light, its histogram and a stretch set by hand mean the same from the first light to the last.
- **Both automatic.** The total, for each filter, is 14c's: until the brightest has given four fifths of a well, at most an hour, and at most a pixel of smear for the whole stack, all its filters' turns together. A subframe is just short enough that the brightest doesn't burn out, a telescope's own warmth counted, within the camera's shortest, and **at most a minute** (`LONGEST_SUBFRAME`, our choice, so that a colour picture's three fill in together). So bright things take one subframe for each filter, and faint ones a stack. What a telescope's own warmth used to fill is now a stack too, and gets deeper.
- **Colour takes three times as long as one filter,** and smears for as long. A time set by hand is for each filter, and the panel gives the sum (`3 colours × 4 × 50.0 s = 10 min 00 s`).
- **A first look,** so that there is never an empty picture, with a paused clock either: each exposure begins with a picture of now, with about a second of light in all (`FIRST_LOOK`, our choice). The automatic exposure is measured from it, once, and stays as it is until the end. An exposure that is no longer than that is done with it, in one picture as before. What is on the screen gives way only to what has as much light.
- **High warp:** whatever passed between two pictures is one slice, and all its subframes one sum with one draw of grain, of the right spread. 12,000 subframes in one picture have the grain of them all (`sensors-stack.mjs`).
- **Simplified:** within a slice all filters share its light, so at a high warp what moves has no coloured edges. Subframes follow each other without a gap: readout (`Camera.readout`) is only between one exposure and the next. A change of stretch, balance or scale only develops the same counts anew.
- **Repeat** is a switch with a third state until it is touched (our choice): what is done at the first look repeats by itself, and is as live as before, without waiting for a readout, as the slowest camera would else show what was there 96 s ago; longer ones stay. With Repeat the finished picture stays until the next is done. "Expose again" starts one anew.
- **Readout times** are whole frames': 50.5 s for the close-range camera, 0.16 s for the two small telescopes, 28 s for the 1 m, 96 s for the Hubble class. For Roman, Webb, the 8 m and the 30 m it is taken to be as long as the shortest exposure, which is an assumption.
- **An empty sky is dark:** the automatic stretch's white is at least 50 times the noise of an empty pixel (`OVER_NOISE`, by eye: at 30 the sky was still snow, at 100 a disc at five times the noise was lost). So while a faint picture's grain fades, it also gets brighter.
- **Checks.** New: `stack.test.ts`, `sensors-stack.mjs`, and the slice's shader against its twin. The older parts take exposures at once (`sensorsAtOnce` of the debug handle), with the clock stopped. Expectations that changed: in `sensing.test.ts` what Auto fills is the sum's light, no longer one well; `sensors-smear.mjs` goes through one filter, but for one case in colour, which smears for three times as long; `sensors-picture.mjs` asks for a second picture, as a finished one stays, and for the panel's new words.
- **For 14e:** shadows come with the slices, if they are worked out for the time that `SensorBodies.look` is given.
- **For the closing look:** whether a minute, a second's first look and the third state of Repeat feel right.

### Step 14e: Shadows and eclipses, for light

- **What there was:** nothing of this. Neither view had a shadow of one body on another, of a planet on its rings or of rings on their planet; only clouds' shadows near the edge of night.
- **The rule:** each place dims each star's light by the share of its disc that is hidden from there, two circles' common area (`hiddenShare` in `foundation/math/shadows.ts`, with its twin in `app/render/shadows.ts`). Umbra and penumbra come of themselves. Ground, clouds and rings ask it once for each star, and `hazeLight` at each of its 8 or 16 places along the line of sight. The real planets' shells of air ask it once, where the line of sight passes nearest. A companion star is covered apart from the first, and a star can hide another.
- **What can cast:** for each body drawn, and each moment of a smear, the stars, planets of over 1,000 km and its own planet's family, if the shadow reaches it. **At most four** (`MOST_CASTERS`), the largest. What hides under 0.15% of the star at the most is left out: Venus before the Sun, seen from the Earth, hides 0.1%.
- **Rings:** bright ones let through exp(−τ / sin B), by their strip's own opacity, blurred as the star's width makes it. Faint ones take nothing, as they are drawn thicker than they are. The planet darkens its rings.
- **Points** lose the mean over their ball, in the exposure too. They hide what is behind them in the picture of the discs before the optics, by their area (`pointCovers.ts`), and a point before another point, as a planet before its star from far off, takes its share too.
- **Neighbours' light** goes by what that neighbour itself gets: a moon in its planet's shadow sheds none. What stands between the two doesn't count.
- **Time:** shadows are worked out for the moment that the bodies are posed at, so slices have their own. A shadow that moves over a world that stands still gives it more moments (`sweepOf`), which the automatic exposure takes no notice of. A shadow has steps where it goes more than `MOST_PICTURES` (8) moments can show, as all smear has: 8 of Io's shadow in 10 minutes, on a disc that fills the view.
- **Against what is known:** the eclipse of 8 April 2024: its umbra fits Espenak's path of 197.5 km between the two ways of measuring it, within 1%; its penumbra is his within 0.5%. The lunar eclipse of 27 July 2018: umbra and penumbra 0.652° and 1.177°, and total for 103.8 minutes within one, if the Earth is taken 87 km larger for its air, as his figures do. **Ours has no air in it,** so its umbra at the Moon is some 2% narrower. Io's shadow on Jupiter is 3,640 km wide, and about 3,600 by Juno's picture (PIA23437).
- **In the picture,** pixel by pixel against the Sun's hidden share (`sensors-shadows.mjs`): within 0.011 for Io on Jupiter and the Moon on the Earth, under 0.001 for the Earth on the Moon. The game's moons go by mean elements, so its eclipses fall on other dates than real ones.
- **Cost,** in software, with shadows over without, for a picture filled by: Jupiter with three moons that may cast 11% (0.65 to 0.73 s), the Earth in an eclipse up to 5%, Saturn 3 to 15%, and a generated world under air, a moon's shadow on it, 15 to 20% (3.1 to 3.6 s), as its haze asks at each place. Not measured on a GPU.
- **Left out:** a star's darker limb; a flattened planet's flattened shadow; rings' shadows on moons and on other bodies; the two hidden shares of two bodies at once overlapping (each is taken of what the other leaves); a point's shadow weighed by the side of it that is seen; a planet's shadow on rings that are seen as a point.
- **For later, the red of a lunar eclipse:** a wholly eclipsed Moon is black here. It would take the light that goes round the planet's edge through its air, bent by up to some 1.2° for the Earth (twice the refraction at its horizon, from memory) and reddened by all the air that it passes: for each world with air, a table by colour and by how deep in the shadow, from its `Haze` and its air's refraction, added to `castersLeft` for a caster with air. A step of its own.
- **For heat later:** nothing of this is in the thermal picture, and its pixels are the same with shadows and without. It holds no starlight sent back, so there was none to leave as it is. The ground there has to cool and warm again (`warmthOf` goes by the hour alone). Points hide nothing there yet either.
- **Debug handle:** `sensorShadows(on)` draws without any of it; `sensors()` has `shadedBy` and `lit` of each body.
- **Checks.** New: `shadows.test.ts`, `sensors-shadows.mjs` (35 s), two twins, and two cases of the haze's. No expectation changed. Lint, build and format pass, all 3,357 unit tests (188 s) and all 30 smoke files (707 s, two at a time, in software).

### Step 15: More bands, a study

- **Written:** [16e-bands.md](notes/16e-bands.md). No code changed.
- **Recommended, in order:** giants' belts and smog's own warmth in heat; what the ground is kept on disk, with i′, z′, u′ and 889 nm painted from it when asked for; an infrared camera (1.25, 1.5, 2.2 and 2.3 µm), which tells ice, salts, clays and carbonates apart; after 16f's climate, water vapour, carbon dioxide and dust in heat; then how high each cloud stands.
- **Worked out from data, not from memory:** reflectances from the USGS library's samples and Karkoschka's spectra; the cost in bytes and time from 30 worlds made again; heat through air line by line from HITRAN, for the Earth and four generated worlds. The water continuum's formula is from memory. The throwaway programs aren't kept.
- **Found on the way, not mended:** Titan, and so any smog world, is some hundreds of times too faint in heat near 9 µm (88 K, where Spitzer saw about 130). A generated giant's heat map already holds its belts, in `clear`, and the thermal picture doesn't use them. Ground under a few bar of carbon dioxide is shown some 35 to 55 K warmer than a camera would see it.
- **For when filters are added:** `filtersOf` checks only the short end of a telescope's range. The infrared needs the long end too.
- **For the user:** the disk (about 480 MB for five systems, in place of 320), when to build it, and whether the game should name what a band shows.

### Step 16: Docs and the whole suite

- **Written:** decisions 688 to 705, and 636, 637, 678 and 685 to 687 put right; `features.md`, `interface.md` and `architecture.md` (the sensors view, the cache, the second renderer, the exposure's clock); both living guides, and short additions to seven others; `CLAUDE.md` files; the sprint list, with 16f and a small sprint for more bands (18b, a working name); [16e-closing-look.md](notes/16e-closing-look.md). Two later ideas of the user's are in `gameplay-ideas.md`.
- **Where docs and code disagreed:** the architecture said that only the map's renderer reads the wall clock (the sensors view's does too); `interface.md` had no sensors view and no indicator for the maps; the decisions log gave 684 as its next number; `surface.md` still had a map of glow, which is now one of heat.
- **The whole suite,** on the code of step 15, which this step didn't change: lint, build and format pass; all unit tests pass (179 s); all 30 smoke files (707 s, two at a time, in software); all 25 timing checks (401 s). On this machine a system's row takes 5.6 ms (10 allowed), and the sharpest map 0.6 s (giants) to 6.0 s (continents) for its layers.
- **Found, not mended:** in heat, a streak one pixel wide and some seven high on the night side of the Moon's far side, as hot as the day; it stays near one meridian as the ship moves. Likely `atan` at longitude 180° in `heatBodies.ts`, where a few pixels get the opposite hour: this isn't proved.
