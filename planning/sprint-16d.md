# Sprint 16d — Generated surfaces: detailed plan

This expands [sprint 16d](milestone-2-sprints.md#sprint-16d--generated-surfaces) of milestone 2. It follows the handoff note [handoff-16d.md](notes/handoff-16d.md), whose questions the user answered before this plan, and [Layered structure](../docs/architecture.md#layered-structure), [Threads](../docs/architecture.md#threads) and [Celestial bodies](../docs/architecture.md#celestial-bodies).

**Status:** all building steps are done; the closing look with the user (looks 2 and 3) and the laptop test are to come. See [Build notes](#build-notes). Code comments for this sprint cite `S16d-<n>` and say "sprint 16d" ("step 16d" is a step of sprint 16c).

**Goal:** each generated planet and large moon looks like its own history, not a tinted copy of one of a few shared maps. Two worlds of one kind can be told apart, and what the inspector says about a world can be found on its face.

**In short:** a new pure layer, `model/surface/`, turns a body's saved facts into placed features (basins, seas, caps, lava plains, bands) and then into layers of physical values over the sphere. A painter turns the layers into a colour map. The maps are made in a worker, in three sizes, and `BodyLayer` wears them. The generator stores the few facts a surface needs that it doesn't keep today.

**Out of scope:**

- small moons, asteroids and comets, which keep the generic maps, and the real Solar System, which keeps its own;
- what the player knows of a surface (sprint 17) and surveys that read it (sprint 20). This sprint only makes sure they will have something to read;
- landing-site maps and the Surface tab (milestone 3);
- maps at other wavelengths (below: the design allows them, and none is built);
- other surface liquids (methane lakes), which stay in gameplay-ideas;
- a disk cache of finished maps, unless the timings of step 4 call for one (S16d-6);
- anything changing during play: clouds drift, but seasons, caps and storms are fixed.

## Settled before the sprint

The user's answers to the handoff's questions, and to the planning questions:

| Question | Answer |
| --- | --- |
| Method | **Maps, made once per body in a worker,** from pure functions of the body's saved facts. No shader prototype (S16d-1) |
| Colours | **Real hues, stretched** (*amended at look 1: not stretched*). A colour keeps its physical cause (sulfur yellow, tholin red-brown, iron-oxide rust, fresh ice white, salt pale); saturation and contrast are raised as in enhanced-colour mission images (S16d-2) |
| Clouds | **Hide by thickness.** The surface is always made in full. A cloud or haze shell covers it by pressure and gas, opaque from about a Venus or a Titan. A Filters toggle shows the bare surface, until sprint 17 decides who may use it (S16d-3) |
| A deposit's place | **Derived, never stored.** A pure function gives the features and which one holds each deposit; surveys and landing sites will call the same function. Natural clues (salt flats, pale crust, dark plains) are drawn for everyone (decision 661); nothing marks a deposit as such outside the developer view (S16d-4) |
| The facts a surface needs | **"The full present state of the world should be available from the save."** So whatever a surface reads is on `Body`, saved, and the surface never runs the generator or reads its history. Where a fact is missing today, the generator stores it (S16d-5) |
| Map cache | **Memory only, and measure first.** A disk cache is added in this sprint only if a whole system takes more than a few seconds to fill in (S16d-6) |
| Huge basins | **Fix the generator's bug** (basins wider than its own cap) **and draw large basins on ice as scars** with rings, not bowls. The cap of 1.9 radii is reported with numbers at the first look, not changed (S16d-7) |
| Looks | **Three:** after the first kinds of world are drawn end to end; when every kind and the clouds exist; and a closing one with the user's test on integrated graphics (S16d-8) |
| Other wavelengths | Raised by the user while planning: maps in infrared, microwave and so on, for the science they would give. **The design keeps them possible** (physical layers first, colour second; S16d-9). None is built here. See [Open questions](#open-questions) |

Not asked, since the code answered it: the branch of sprint 16c is merged to `master` (pull request 23), so by decision 636 any change to generated facts or saved fields bumps a version.

Once agreed, these go in `docs/decisions.md` (step 14), numbered from 678:

- **678:** generated surfaces are maps made in a worker from saved facts alone, in `model/surface/`; never saved, kept in memory (amends the sprint list's IndexedDB starting position);
- **679:** the present-day world holds all a surface needs: a surface seed, the dated basins that show, lava cover, sea depth and cover, cap edges and the traces of past seas, at `SAVE_VERSION` 8 and `GENERATOR_VERSION` 13;
- **680:** a deposit's place is derived from its body's surface, not stored (amends S16-10's "no coordinates yet");
- **681:** thick air hides the surface on the map, with a toggle until sprint 17;
- **682:** colours are real hues, stretched;
- **683:** a surface is made as physical layers, and a colour map is one reading of them, so that other wavelengths can follow.

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | New fields on `WorldFacts` and `Cratering`; the body-fixed frame moved down; the new layer's public types; `SAVE_VERSION` 8 | |
| **G. Generator**, `generation/systems/` | Fills the new facts; fixes the over-cap basins. No seed's other facts change | Interface |
| **M. Surface model**, `model/surface/` (new) | Features, layers, painters, the cloud map, deposit sites | Interface |
| **W. Worker**, `app/store/` | The surface job, its own worker, the in-memory store of maps, the setting | Interface |
| **R. Render**, `app/render/` | `BodyLayer` wears the maps at three sizes; cloud and haze shells; the filter | Interface, W |
| **U. UI**, `app/ui/` | The Filters toggle, the Settings choice, small inspector additions | Interface |

M, W, R and U can be built from hand-made `WorldFacts` (`testWorlds()`) while G is built.

## Interface

### New facts on the world (S16d-5, decision 679)

```ts
// model/system/body.ts

export interface WorldFacts {
  // …as today, and:
  /**
   * The seed of this world's surface (S16d-10): a whole number in [0, 2³²), drawn from a stream of
   * the body's own in the conversion. Everything placed by chance on the surface comes from it.
   */
  seed: number;
  /** Water on the surface today, liquid or frozen; absent with none (S16d-11). */
  water?: {
    /** km, as a layer over the whole globe. */
    depth: number;
    /** The share of the surface it covers, 0 to 1 (the generator's `COVER_FULL_DEPTH` rule). */
    cover: number;
  };
  ice: {
    polar: boolean; subsurface: boolean; global: boolean;
    /** Degrees of latitude the polar caps reach down to, 0 to 90; only with seas (S16d-12). */
    capEdge?: number;
  };
  /** What past water left that still shows; absent on a world that never had seas (S16d-13). */
  dried?: {
    /** The share of the surface the seas once covered at their widest, 0 to 1. */
    cover: number;
    /** Years since the last of them went. */
    age: number;
  };
}

export interface Cratering {
  // …as today, and:
  /** The dated basins that still show, largest first, three at most (S16d-14). */
  dated: Basin[];
  /** The share of the surface lava has covered since it was last renewed, 0 to 1 (S16d-15). */
  lavaCover: number;
}

/** One dated basin (S16d-14). */
export interface Basin {
  /** km across. */
  diameter: number;
  /** Years since it was made. */
  age: number;
  /** Lava has filled it. */
  flooded: boolean;
}
```

- **S16d-10.** `seed` comes from `purposeRng(…, 'surface')` in the conversion, so no other draw moves. Hand-made worlds give any number.
- **S16d-11.** `water` is what `depthOf` and the cover rule already work out in stage 6. For a frozen sea it is the ice's depth. Validation: both finite, `depth` > 0, `cover` in (0, 1]; present exactly when `ocean` is `surface` or `small-seas`, or a rocky world has ice on its ground, *also ice too thin to count as `ice.global` (decided by the user during step 2; until then only `ice.global` counted)*. The saved facts don't say which worlds are rocky or that a cold one is dry, so validation refuses `water` without seas only where there is no global ice and the ground is at 373.15 K or more, or there is no surface; `seeds.test.ts` checks the exact rule.
- **S16d-12** *(amended during step 2: the user saw the proposed rule and its spread, and decided).* Where ice lies goes by the kind of world:
  - *Airless, `ice.polar`:* no `capEdge`. The ice is only in craters near the poles that the sun never reaches.
  - *With seas:* `capEdge` is the lowest latitude from which the year's mean temperature is below 273.15 K all the way to the pole, from a linear energy-balance model (mean temperature, tilt, spin, air; sources in `evolution/capEdge.ts`). The generator stores it **without** setting `ice.polar`, so no polar deposit or other fact moves. None where the pole is warmer, which takes in the more tilted worlds, nor on one locked to its star: the ice on its night side is drawn by later steps from the temperature.
  - *Without seas, with frozen water too thin for `ice.global`* (a Mars): the ice gathers in the coldest place, its extent set by `water.cover`, and there is no `capEdge`. Two polar caps, with sin(edge) = 1 − cover; on a world locked to its star, round the point opposite it; at a tilt where the equator gets less sunlight in a year than the poles (53.9° to 126.1°, by the insolation formula), a belt along the equator. It follows from saved facts, so it isn't stored: `frozenWater` in `model/surface/frozen.ts` works it out for every kind here.
  - *`ice.global`:* ice everywhere, no edge.
  - Validation: `capEdge` is 0 to 90 and only on a world with seas.
- **S16d-13.** `dried` is read from the finished log by `pastOf` (`PastFacts` already has when seas held and how deep). No draws.
- **S16d-14.** `dated` is `kept` in `crateringOf`, each flagged flooded by the same rule that counts `flooded`; `largestBasin` stays as it is. Validation: at most three, falling in size, none wider than `MAX_CRATER_RADII` × the radius, no more flooded than `flooded`, ages within the body's.
- **S16d-15.** `lavaCover` is `floodedShare(s)`.
- **Versions:** `SAVE_VERSION` 8 (version 7 saves are listed greyed, Delete only, as before) and `GENERATOR_VERSION` 13. The fixture is recorded again as `generator13.test.ts`; step 2's notes must show that only the new fields and the fixed basins moved.

### The body-fixed frame, moved down

`bodyOrientation` and `longitudeOf` are pure and import only `orbital/` and `system/`. They move from `app/render/bodyOrientation.ts` to `model/system/orientation.ts`, since the surface needs them; `render/` imports them from there.

### The surface layer's public types

```ts
// model/surface/input.ts

/** All a surface is made from: plain data taken from the saved system, sent to the worker as it is. */
export interface SurfaceInput {
  id: BodyId;
  radius: number;            // km
  gravity: number;           // m/s², for relief and crater shapes
  density: number;           // kg/m³
  world: WorldFacts;
  deposits: readonly Deposit[];
  star: { temperature: number };       // the light's colour
  frame: SurfaceFrame;
  dayHours: number;          // a giant's bands go by its spin
  tilt: number;              // rad, the pole against the orbit's round the star (a moon's: its planet's)
}

/** Fixed directions on a body locked to what it orbits (S16d-16); all absent on a free spinner. */
export interface SurfaceFrame {
  /** East longitude, rad, of the point facing the parent (a moon's planet, a locked planet's star). */
  facing?: number;
  /** East longitude, rad, of the point leading along the orbit. */
  leading?: number;
  /** The locked planet's facing point always has the star overhead. */
  dayside?: boolean;
}

/** Null for a body that keeps a generic or real map: no `world`, or not generated. */
export function surfaceInputOf(system: BodySystem, id: BodyId): SurfaceInput | null;

/** A short hash of the input and `SURFACE_VERSION`: the key maps are kept under. */
export function surfaceKey(input: SurfaceInput): string;
```

```ts
// model/surface/features.ts

export type FeatureKind =
  | 'basin' | 'lava-plain' | 'sea' | 'dry-sea' | 'salt-flat' | 'ice-cap' | 'highland'
  | 'volcano' | 'rift' | 'ice-scar' | 'dark-side' | 'stained' | 'hot-pole';

export interface Feature {
  /** Stable within a body: its kind and number, as `basin-2`. */
  id: string;
  kind: FeatureKind;
  /** Rad. */
  latitude: number;
  longitude: number;
  /** km across; absent for one with no single size. */
  diameter?: number;
  /** Years since it formed, where known. */
  age?: number;
  /** The fact it was drawn from, for tests and the developer view: `cratering.dated[0]`, `trait:two-faced`… */
  from: string;
}

export interface DepositSite { deposit: number; feature: string | null; latitude: number; longitude: number }

export interface SurfaceFeatures {
  features: Feature[];
  /** One per deposit, in `Body.deposits` order (S16d-4). `feature` is null for whole-body settings. */
  sites: DepositSite[];
}

export function surfaceFeatures(input: SurfaceInput): SurfaceFeatures;
```

```ts
// model/surface/layers.ts

/** Physical values over the sphere, row by row from the north pole, east longitudes with 0° at the centre. */
export interface SurfaceLayers {
  width: number;
  height: number;
  /** km above the mean. */
  elevation: Float32Array;
  /** What the ground is, an index into `UNITS` (bare rock, lava, regolith, water, water ice, salt, sulfur, tholin…). */
  unit: Uint8Array;
  /** 0 for fresh ground to 1 for the oldest: how worn and cratered. */
  wear: Uint8Array;
  /** Added in step 3: how much of the unit's darker second material is in it, 0 to 1. */
  mix: Uint8Array;
  /** K, the mean at that place. */
  temperature: Float32Array;
}

export interface SurfaceSpec { width: number; height: number }

/** Rows `from` to `to`, so that a job can make a map in chunks. Pure and the same at any chunking. */
export function surfaceLayers(input: SurfaceInput, features: SurfaceFeatures, spec: SurfaceSpec, from: number, to: number): SurfaceLayers;

/** One point's values, for surveys and landing sites later; agrees with `surfaceLayers`. */
export function surfaceAt(input: SurfaceInput, features: SurfaceFeatures, latitude: number, longitude: number): SurfacePoint;
```

```ts
// model/surface/paint.ts

export type Band = 'visible';   // S16d-9: 'thermal', 'radar'… would be added here

/** RGBA, 8 bits each, in sRGB: the map as it is drawn. */
export function paint(layers: SurfaceLayers, input: SurfaceInput, band: Band): Uint8ClampedArray;

/** The cloud shell: null without clouds; `cover` is the alpha map, one byte a pixel. */
export function cloudMap(input: SurfaceInput, spec: SurfaceSpec): { cover: Uint8ClampedArray; color: Rgb; opaque: boolean } | null;

export const SURFACE_VERSION = 1;
```

- **S16d-9. Layers first, colour second.** Nothing in `features.ts` or `layers.ts` knows a colour. `paint` is the only reader that does, and takes a `Band`. A thermal map would read `temperature` and `unit`; a radar map `elevation`, `wear` and `unit`. This costs one more pass over the pixels and makes other wavelengths a painter each.
- **S16d-16. Leading and facing sides are worked out, not drawn.** A body is locked when its spin rate equals its mean motion and its pole is its orbit's (the conversion makes both exact). `facing` is `longitudeOf` the parent's direction at the epoch's mean anomaly; `leading` is 90° west of it *(corrected in step 3: the plan had east)*. A test over the thousand seeds checks this against the generator's own `isLocked`.
- **S16d-17. Every chance comes from `world.seed`,** through `createRng` and one `fork` per purpose (`'basins'`, `'relief'`, `'storms'`…), so a new feature never moves an old one.
- **S16d-18. A surface reads only `SurfaceInput`,** and `surfaceInputOf` reads only the `BodySystem`. A test greps `model/surface/` for imports from `generation/`.

### The worker's interface

```ts
// app/store/jobTable.ts
/** One map, in bands of rows. `level` is 0 (128 × 64), 1 (1024 × 512) or 2 (2048 × 1024). */
surface: JobDef<{ input: SurfaceInput; level: 0 | 1 | 2; clouds: boolean }, SurfaceRows, SurfaceMap>

// app/store/surfaces.ts
export interface SurfaceMap { key: string; level: 0 | 1 | 2; width: number; height: number; color: Uint8ClampedArray; clouds?: { cover: Uint8ClampedArray; color: Rgb; opaque: boolean } }
export function requestSurface(input: SurfaceInput, level: 0 | 1 | 2, onReady: (m: SurfaceMap) => void): void;
export function dropSurfaces(): void;      // a load or a new game
```

## The surface model (`model/surface/`)

A new layer in the `model/` group, after `system/`. It imports `math/`, `orbital/` and `system/` only. It is here, not in `generation/` or `app/`, because the worker (`store/`), surveys (`knowledge/`, sprint 20) and landing sites (milestone 3) all need it, and `knowledge/` is below `generation/`.

### Method

- **S16d-19. Noise is sampled on the sphere,** at the unit vector of each pixel, so there is no seam and no pinching at the poles. `noise.ts` has seeded 3D gradient noise with sums of octaves, ridges and warping. The number of octaves follows the map's size, so a small map is the large one blurred, not a different world.
- **S16d-20. Features are placed first, as a list, and drawn second.** `surfaceFeatures` is cheap (no pixels) and is what tests, the developer view and later surveys read. `surfaceLayers` draws them.
- **S16d-21. Large things one by one, small things as texture.** Basins (up to about 1,300 on one world) are stamped singly, through a grid by latitude and longitude so that a pixel tests only those near it. Craters under a few pixels are a texture whose density follows `cratering.density` and `wear`.
- **S16d-22. Relief is drawn into the colour** as a soft darkening of slopes and floors (the map is lit by Lambert alone). Whether a normal map is worth its memory and GPU time is judged at look 1 from pictures and frame times; `MeshLambertMaterial` takes one. *Amended by the user at look 1: a normal map, at twice the true height.*

### What is drawn, by fact

Each row is a rule with the facts it reads. The constants get their source in the comment beside them, as in the generator.

| Fact | On the surface |
| --- | --- |
| `cratering.dated` | Each basin at its size, placed from the seed. On rock: a bowl with a rim, rings from about 300 km, and rays if young. `flooded`: a dark, smooth floor |
| The rest of `cratering.basins` | Sizes drawn from the generator's own size law below the smallest dated one (`CRATER_SLOPE`), placed evenly at random; `flooded` of them filled, the lowest first |
| Basins on ice (S16d-7) | Past a width set by gravity, ice relaxes: a flat pale patch with faint rings, no bowl (Valhalla on Callisto; Schenk 2002 for the sizes). Younger ones keep more relief |
| `cratering.density`, `level`, `surfaceAge` | The small-crater texture and `wear`: saturated ground is rough and even; a young surface is smooth with few, sharp craters |
| `cratering.lavaCover`, `lava-plains` deposits | Dark plains over that share of the surface, in the lowest ground and in basins first |
| `water`, `ocean` | Sea level is set so that exactly `water.cover` of the surface lies under it. `small-seas`: lakes in the lowest basins. `ocean` worlds: no land, or islands under 5 km depth |
| `dried`, `once-wet` | Old shorelines and pale sea beds over `dried.cover`, fainter with `age`; salt flats in the lowest of them |
| `ice.polar`, `capEdge`, thin frozen `water`, `tilt` | Placed by `frozenWater` (S16d-12). `ice.polar` on an airless world: ice only in craters near the poles. `capEdge`: caps down to it, ragged by relief. Thin frozen water: polar caps, a patch round the point opposite the star, or a belt along the equator, over `water.cover`. `ice.global`: an ice shell, cracked where `tidally-heated` |
| `surface` `icy` / `cratered-ice` | Fresh ice: bright, with ridges and few craters. Old ice: dark, saturated, with scars |
| `volcanic`, `flood-basalt`, `sulfur-stained` | Volcano centres with flows; fresh dark provinces; sulfur rings in yellow, orange and white (Io) |
| `molten` | Dark crust plates over glowing cracks; brighter on the day side of a locked world |
| `two-faced` | One hemisphere low and smooth, the other high and cratered (Mars); the pole of the divide from the seed |
| `dark-leading`, `dark-trailing` | The coating centred on `frame.leading` or opposite it, fading over the hemisphere (Iapetus) |
| `frame.dayside` | A locked planet's hot pole and cold far side: ice on the night side where the temperature allows, bare ground at the day pole |
| `cryovolcanic`, `plumes`, `thawed`, `overturned`, `ice-stripped` | Smooth young patches with stripes; a resurfaced ice face; a dark lag left where ice went |
| `life` from `oxygen-making` up, with land | Land tinted by plant cover where it is wet and warm enough. The pigment's colour by the star's light is an open question below |
| `surface` `desert`, `arid` | Dunes and bare rock in iron-oxide tones; an arid world's small seas |
| `gaseous` | Bands whose number follows the spin and size (Rhines scale), colours by temperature (Sudarsky's classes: ammonia cream, water white, clear blue, alkali dark, silicate glow), storms from the seed; a sub-Neptune's haze flattens them; `hazy` softens |
| `atmosphere` (clouds) | The cloud map: none under thin air, broken water cloud on worlds with seas, a full deck from about Venus's pressure, orange haze with methane (Titan). Colour by the main gas |
| Deposits' settings (S16d-4) | `polar` → a crater near a pole (only airless worlds have them); `basin` → a basin; `lava-plains` → a plain; `crater` → a crater; `surface-ice` → ice ground; `brine` → a salt flat (drawn if not there); `crust` → pale highland. `body`, `subsoil`, `atmosphere`, `ocean` have no feature |

### Colour (S16d-2)

`palette.ts` holds each unit's true colour with its source (measured albedo and colour of the real analogue), and one stretch applied to all: saturation and contrast raised by fixed factors about the map's mean. The factors are set at look 1 from pictures. *Amended by the user at look 1: no stretch at all. Hues and brightness are as measured or judged for each unit (hues × 1.0, brightness to the power 1.0).* Starlight's colour is the light's own (`starLight`), not painted in.

## The generator (`generation/systems/`)

- Fill `seed`, `water`, `dried`, `cratering.dated`, `cratering.lavaCover` in `presentDay.ts`, `craters.ts` and the conversion, as under [Interface](#interface).
- `capEdge`: a new pure rule, with its source, after showing the user its spread (in `evolution/capEdge.ts`, called by the conversion, which knows the pole and the spin).
- **The over-cap basins (S16d-7).** Fourteen worlds in 15,724 have a largest basin over 2 radii. First find the cause (the handoff suspects basins sized for the body before it lost ice or a mantle, so `largestCrater` reads the starting radius). Fix it so that no shown basin exceeds `MAX_CRATER_RADII` × today's radius, and add that to `seeds.test.ts`. Say in the notes how many worlds moved.
- **Reported, not changed:** the share of old-ice moons whose largest basin is over 1.5 radii (87%). Look 1 gets the figures, how such moons look drawn as scars, and what the rule rests on.
- `GENERATOR_VERSION` 13, the fixture, `solarReference.ts` and `testWorlds()` updated; `npm run describe` shows the new facts.
- Bring `docs/guides/generator.md` up to date at each look.

## Worker and store (`app/store/`)

- **S16d-23. Surfaces have a worker of their own:** a second runner over the same job table, so a map never waits behind a porkchop plot, nor the reverse. A load or a new game cancels both runners and calls `dropSurfaces`.
- **S16d-24. Three sizes.** Level 0 (128 × 64) is asked for when a disc reaches 6 px, as textures are today, and takes the generic map's place, so a world is itself from the first. Level 1 (1024 × 512) at about 48 px. Level 2 (2048 × 1024) at about 500 px, for the two most recently seen bodies only. The thresholds are set at look 1.
- **S16d-25. Requests are ordered** by level, then by disc size, and a request for a body that left the view is dropped before it starts.
- `surfaces.ts` keeps finished maps by `surfaceKey` and level until the system changes. It holds pixels, not three.js objects.
- **Setting:** Settings → Graphics → Surface detail: Generic (as before this sprint), Standard (levels 0 and 1) and High (all three, with relief lighting; the default since look 1). It is the fallback decision 640 asks for.
- **Timings (S16d-6):** `surface.perf.ts` times each level for each kind of world and a whole median system. If a system's level 1 maps take more than about 5 s in all on the user's laptop, a disk cache keyed by `surfaceKey` is planned with the user as an added step.

## Render (`app/render/`)

- `surfaceTextures.ts`: makes a `DataTexture` (sRGB, mipmaps, the renderer's anisotropy) from a `SurfaceMap`, and disposes the level it replaces. Owned by the renderer, so a new system frees them all.
- `BodyLayer`: a body with a `SurfaceInput` asks `requestSurface` instead of `genericTexture`, and raises its level as its disc grows. Until level 0 arrives it is the flat tint, as today. With Surface detail on Generic nothing changes.
- **Sun glint on water** (approved by the user after look 1; step 8, with sea life; shown at look 2):
  - worked out in the shader each frame, on open water only. A water mask goes with each world's map; ice and land stay matt;
  - a broad highlight, as from wind-roughened water, in the star's colour, with reflection rising at shallow angles. One Earth-like roughness for all worlds at first, since wind isn't stored;
  - the real Earth gets it too, with a water mask from its own colour map or a new credited one (an entry in `CREDITS.md`);
  - clouds (step 9) cover it;
  - its frame cost is measured. If it costs too much, it goes under Surface detail High.
- **Clouds (S16d-3):** the existing cloud shell takes the generated cover and colour. An opaque deck is a shell of full cover; under one, the surface map isn't asked for until the toggle uncovers it. The atmosphere shell stays for the limb.
- `mapFilters.ts`: a new layer key `clouds`, on by default; off hides cloud and haze shells on generated worlds.
- `bodyStyle.ts`: `worldSurface` keeps giving the flat tint and the marker's colour. The tint should be near the generated map's mean colour, so nothing jumps when the map arrives; a test compares them.
- `debugHandle.ts`: `surface(id)` tells the level worn, the key and the features, for smoke tests.

## UI (`app/ui/`)

- The Filters panel's Clouds toggle, and the Settings choice.
- Inspector: the new facts where the old ones are shown (sea cover, cap edge, the dated basins with sizes and ages), in `worldText.ts`.
- Developer view (the generator-history setting): a Features list under Deposits, each deposit with the feature that holds it.

## Files

| New | What |
| --- | --- |
| `src/model/surface/CLAUDE.md` | Entry points, rules (S16d-9, 17, 18, 19), tests |
| `src/model/surface/input.ts`, `frame.ts` | `surfaceInputOf`, `surfaceKey`, the locked frame |
| `src/model/surface/sphere.ts`, `noise.ts` | The pixel grid and directions; seeded noise |
| `src/model/surface/features.ts`, `sites.ts` | Placing features; deposits' sites |
| `src/model/surface/layers.ts` | The dispatch by kind of world, `surfaceAt` |
| `src/model/surface/kinds/` `rocky.ts`, `ice.ts`, `wet.ts`, `lava.ts`, `giant.ts` | One file per family of world |
| `src/model/surface/craters.ts` | Basin and crater shapes, on rock and on ice; the small-crater texture |
| `src/model/surface/palette.ts`, `paint.ts`, `clouds.ts` | Colour, the visible painter, the cloud map |
| `src/model/surface/testInputs.ts` | Hand-made inputs, from `testWorlds()` |
| `src/model/surface/surface.perf.ts` | Timings |
| `src/model/system/orientation.ts` | Moved from `render/bodyOrientation.ts` |
| `src/app/store/surfaces.ts` | Requests, the store of maps |
| `src/app/render/surfaceTextures.ts` | Maps to textures |
| `test/smoke/surfaces.mjs` | The smoke file |
| `scripts/surfaces/render.mjs` (`npm run surfaces`) | Writes maps as PNG for given seeds and bodies, with a contact sheet by kind: for looks, without a browser |

| Changed | What |
| --- | --- |
| `eslint.config.js` | The layer `surface`, after `system` |
| `src/model/system/body.ts`, `testSystem.ts` | The new facts and their validation |
| `src/gameplay/game/save.ts` | `SAVE_VERSION` 8 |
| `src/generation/systems/` `types.ts`, `convert.ts`, `evolution/presentDay.ts`, `craters.ts`, `deposits/past.ts`, `impactRate.ts`, the fixture | The new facts; the basin fix |
| `src/app/store/` `jobTable.ts`, `jobs.ts`, `settings.ts`, `mapFilters.ts`, `useWorld.ts` | The job, the second runner, the setting, the filter, dropping maps |
| `src/app/render/` `layers/BodyLayer.ts`, `bodyStyle.ts`, `earthMaterial.ts`, `debugHandle.ts`, `MapRenderer.ts` | Wearing the maps; clouds |
| `src/app/ui/` panels, `worldText.ts`, Settings, Filters | As above |
| `scripts/systems/describe.mjs` | The new facts, and each world's features |
| Docs | `architecture.md` (layers, Threads, Celestial bodies), `features.md`, `interface.md`, `decisions.md`, `guides/` (`generator.md`, a new `surface.md`, `render.md`, the index), each touched layer's `CLAUDE.md`, the root `CLAUDE.md` |

## Steps

One fresh subagent per step, committed and pushed after each. Per step, run unit tests, lint, build, format check and only the smoke files the change touches; the whole suite at the end.

1. **Interface.** The new fields with validation and `testWorlds()`; `orientation.ts` moved; the `surface` layer in lint with its `CLAUDE.md` and public types as stubs; `SAVE_VERSION` 8. The generator fills placeholders only where validation needs them.
2. **Generator.** The new facts filled; the cap rule (shown to the user first); the basin fix; `GENERATOR_VERSION` 13 and the fixture; `describe`. Notes on what moved.
3. **Surface base.** `sphere`, `noise`, `input`, `frame`, `features` for basins, seas, caps and plains; `layers` and `paint` for two families, **old ice** and **cratered rock**; `npm run surfaces`.
4. **End to end.** The surface job and its runner, `surfaces.ts`, `surfaceTextures.ts`, `BodyLayer` at three sizes, the setting, `surface.perf.ts`, the smoke file. Then **wet worlds** (continental, arid, ocean) and **giants**, so that look 1 has the commonest kinds and the most sought.
5. **Look 1,** with the user: contact sheets of six kinds, two of a kind side by side over the Shortlist; timings per map and per system; frame times from `npm run smoke:perf` before and after; the stretch, the size thresholds and the normal-map question; the basin figures. Answers recorded in the plan.
6. **Look 1's changes.**
7. **The other rocky kinds,** in two parts: **7a,** volcanic, molten, desert, and the traits `two-faced`, `sulfur-stained`, `once-wet`, flood basalts, locked planets' day and night sides; **7b,** land on wet worlds, from plates and drawn rivers (see [Look 1: answers](#look-1-answers)).
8. **The other icy kinds:** fresh ice, cracked shells, `dark-leading` and `dark-trailing`, `cryovolcanic`, `thawed`, `overturned`, `ice-stripped`; sub-Neptunes and Hycean worlds; life's tint, on land and sea; the sun's glint on water, the real Earth's included.
9. **Clouds and haze,** in two parts: **9a,** `cloudMap`, the shells, the filter, cloud shadows and the limb; **9b,** aurorae (see [Look 1: answers](#look-1-answers)). Also in 9a, by the user's wish: **the glint's fix.** The wind varies over the sea, from the same winds that stir the clouds, so the glint breaks into brighter and duller patches round a smaller, stronger centre; and a thin crescent's glint no longer burns out to white. **Another look at cratered moons** (**9c**), which the user finds need more work, is **done first, before 9a and 9b,** by the user's wish ([notes](#step-9c-notes-cratered-moons-before-9a-and-9b)).
10. **Deposit sites and clues:** `sites.ts`, salt flats and pale crust, the developer view's Features list, the inspector's new rows. Also, by the user's wish: **anything a player could discover is decided in the layers or the facts, never while painting.** Check every kind of world against that. Known to break it: what rock is made of and how rusted it is (`rockColour` and the tints beside it in `paint.ts`), and dissolved iron in a sea (`isIronSea`). Move those out of the painter, so that it only gives them a colour.
11. **Look 2,** with the user: every kind, over the Shortlist's 15 systems, in the game and as contact sheets with each world's `describe` report beside its map. `generator.md` brought up to date.
12. **Look 2's changes.**
13. **Performance and memory:** the stress scene and a full generated system on SwiftShader and on the GPU there is; GPU memory counted; the fallback checked. **The largest continental map takes about 5.3 s:** bring it back under 5 s here, or raise it with the user again (`npm run perf` fails for it until then). Written steps for the user's test on integrated graphics.
14. **Docs, decisions, the whole test suite.** Then **look 3,** the closing one, with the user's laptop test and its changes.

## Tests

**Unit, `model/surface/`** (no GPU):

- the same input gives the same bytes; a different `seed` gives different ones; chunked rows equal one pass; `surfaceAt` agrees with the layers at pixel centres;
- no seam at ±180° and no pinch at the poles (neighbours across each differ no more than neighbours elsewhere);
- level 0 is close to level 1 averaged down;
- **each fact shows:** the share of `unit` water equals `water.cover` within a pixel row's worth; lava's share equals `lavaCover`; ice lies where `frozenWater` says, to its edge; every `dated` basin is a feature of its diameter, and its floor is lower than its rim on rock and flat on ice; flooded basins have lava floors; `dark-leading` ground is darker within 90° of `frame.leading` than opposite it; a `two-faced` world's hemispheres differ in mean elevation; a giant's band count rises with spin;
- **two of a kind differ:** for each surface type, two inputs with different facts and seeds differ by more than a fixed threshold of mean pixel difference, and so do two with the same facts and different seeds;
- every deposit has a site; a site with a feature lies inside it; a `polar` deposit lies in a crater near a pole;
- `frame`: a hand-made locked moon's `facing` points at its planet at several times; over the thousand seeds it agrees with `isLocked`;
- the palette: the tint of `bodyStyle` is within a set distance of the painted map's mean, for each kind;
- no import from `generation/` (a grep test), and lint's layer rule.

**Unit, elsewhere:**

- `body.test.ts`: validation of each new field, accepted and refused;
- `seeds.test.ts`: every world has a seed; `water` agrees with `ocean`; no basin over the cap; `dated` agrees with `largestBasin`, `flooded` and the history's impacts;
- the fixture at version 13; saves at version 8, with version 7 greyed;
- `jobs.test.ts`: the surface job in process, cancelled between chunks; two runners don't block each other;
- `surfaces.test.ts`: one request per key and level, order, dropping;
- `BodyLayer.test.ts`: levels asked for at their sizes, the old texture disposed, Generic changes nothing, an opaque world doesn't ask for its surface;
- `mapFilters.test.ts`, `settings.test.ts`: the new keys.

**Perf** (`npm run perf`): `surface.perf.ts`, with budgets set from step 4's measurements.

**Smoke:** `surfaces.mjs`: a generated system's focused planet reaches level 1 and its map isn't the generic one; an opaque world shows its deck, and its surface with Clouds off; a reload gives the same map (a hash through the debug handle); Generic shows the old maps; a load drops the old system's maps. `generated.mjs`, `systems.mjs`, `saves.mjs` and `textures.mjs` updated where they name generic maps. `screens.mjs` gains close views of six kinds.

## Done when

- Over seed-1 to seed-1000, every planet and large moon has a surface made from its saved facts alone, the same on every run and after a save and load.
- Two worlds of the same surface type, side by side, can be told apart, for every type (the user's judgement at look 2, and the unit test above).
- Each world matches its facts: sea over its stored share, caps to their edge, its dated basins findable at their sizes, lava over its share, dark sides facing the right way, giants banded by spin and coloured by temperature.
- Thick air hides the surface, and the toggle uncovers it.
- Every deposit has a derived place, and natural clues are drawn there.
- No basin is wider than the generator's cap.
- The frame rate in the stress scene and in a full generated system is no worse than before the sprint on SwiftShader (`npm run smoke:perf`), **and the user has tried it on a laptop's integrated graphics** by the written steps. Decision 640 isn't reported as met without that.
- Making maps never stalls the frame, and never delays a porkchop plot.
- `npm test`, lint, build, format check and `npm run smoke` pass; `npm run perf` is reported as it stands (the browser's rows already fail their budget, by the user's leave).
- The docs, the guides and each `CLAUDE.md` are up to date, and decisions 678 to 683 are logged.

## Risks

- **Time to make a map isn't measured.** A 1024 × 512 map is half a million pixels of several octaves of noise each. Step 4 measures it early; the outs are fewer octaves, level 1 at 512 × 256, and the disk cache.
- **Softness up close.** Level 2 gives about one texel a pixel for a planet filling a 900 px view. If look 1 finds it soft, a shared detail texture mixed in up close is the cheap answer.
- **Memory.** Thirty-two worlds at level 1 are about 85 MB on the GPU with mipmaps, and two at level 2 another 22 MB. If integrated graphics struggle, level 1 only for bodies seen close, dropping the least recently seen.
- **Most worlds are old ice or gas.** If those two families look alike within themselves, the sprint has failed whatever the continents look like. They are built first for that reason.
- **The cap rule is new physics in the generator,** and may take discussion, as 16c's rules did. It is alone in step 2 so that it can't hold up the drawing, which can use a hand-set edge until then.
- **A cloud session has no GPU.** Only the user can confirm decision 640.
- **Looks change plans.** Both of 16c's did. Steps 6 and 12 are held open for that.

## Open questions

These don't block the start. Each has a recommendation, to be confirmed at look 1 unless the user says sooner.
All four were answered there: see [Look 1: answers](#look-1-answers).

1. **Other wavelengths: how far in this sprint?** The layers make them possible (S16d-9). *Recommended:* build none now, add the idea to `gameplay-ideas.md` under surveys (a thermal map shows hot spots and night-side heat; radar sees under haze and gives roughness; each instrument on a probe could unlock one), and let sprint 20 decide which instruments exist. A thermal painter behind the developer setting would be about a day's work and would prove the separation; say if you want it in step 10.
2. **Plant colour under other stars.** Earth's green, or a pigment by the star's light (darker under red dwarfs, as some papers propose)? *Recommended:* Earth-like greens, shifted a little by star type, since the science is speculative.
3. **A normal map** for relief (S16d-22): judged from pictures and frame times at look 1.
4. **Should the system browser show a world's map?** *Recommended:* not in this sprint; the browser's speed is already over budget.

## Look 1: answers

The user's answers after look 1 (their notes are in `planning/notes/look-16d-1-review-notes.md`). Where one differs from the plan above, this section holds. What is built is in the build notes.

**Settled.**

- **Colour strength** (amends S16d-2): no stretch at all, picked from the cut sheet. Hues × 1.0, brightness to the power 1.0.
- **Relief lighting** (a normal map, amends S16d-22): at 2 times true height, picked from the cut sheet.
- **Bare rock:** metal no longer reddens it. Heat still does, but no further than at Mercury's temperature (about 440 K), held to the measured colours of the Moon and Mercury.
- **Speed:** the target of 5 s per system (S16d-6) is dropped. Up to about 5 s per world is acceptable. No disk cache and no second worker. The architecture stays as it is, since maps may later be made ahead of play; this sprint is for maps that look good.
- **Surface detail** defaults to High.
- **Basins:** the cap of 1.9 radii stays.
- **Plants:** Earth-like greens, shifted a little by the star.
- **Life tints the sea as well as the land:** green near coasts, stronger with more complex life (step 8).
- **Continental worlds whose sea covers everything** are not relabelled: the generator and its label stay as they are.
- **Other wavelengths, and maps in the system browser:** neither in this sprint.
- **The image experiment** (generated worlds beside independent pictures of such worlds): real NASA photographs beside our maps, and prompts the user can run in an image tool, are fine. Keep looking for creative ways to get an independent picture of each world. No step builds this yet.
- **Iandarras's line in the Shortlist** is out of date (it promises seas and simple life). The user says to leave it.

**Step 6: agreed in discussion, or found to be faults.**

- Soft, blended edges between kinds of ground, in place of hard, jagged ones.
- Smoother, less fractal coasts and ice edges, as weathering would leave them.
- The sea floor shows through far too deep: `SEA_CLEAR` (`kinds/wet.ts`) is 1.3 km, where real water is clear for tens of metres.
- Weaker currents and vents in oceans.
- Ejecta round craters, and better rays (Tycho's).
- Less reddening of bare rock, as settled above.
- Storms with soft edges, that sit in the flow of the bands.
- The settled values above: the stretch, relief lighting and the default detail.

**The colour of bare rock: confirmed by the user for step 7.** Bare rock differs by what it is made of, from the facts the world already stores, so that Mars-like and Mercury-like planets can be told apart. Built with the desert, once-wet and volcanic worlds, and shown at look 2 on a sheet of the four:

- rust-red where iron has met water or oxygen (the `once-wet` trait, `dried`, oxygen in the air, thin CO2 air);
- warm grey where rock has stayed dry and airless;
- pale where the crust is rich in aluminium (light-metal ore in the crust);
- dark where it is basalt (lava).

`rockColour` in `paint.ts` is the one place it would go.

**Steps 7 and 8.**

- Volcanoes, with ejecta and deposits downwind of them, and faults.
- Lava's glow as its own emissive map, coloured by temperature and not brightened by sunlight.
- Land on wet worlds from plates and drawn rivers (step 7b, below).
- A world's traits visible on its ground, `two-faced` among them.
- Life's tint, on land and sea.
- The sun's glint on open water, with sea life (step 8; see [Render](#render-apprender)).

**Step 9.** Clouds over glowing ground are lit from below. Every lava world found so far has 148 bar of air or more, so an opaque deck would hide them all. The user agrees that their glow should show through thick air, as a dull red light from below. Air also decides how pale a world looks: under tens to hundreds of bar it washes out land and sea alike, and the thickest skies may hide the surface altogether. No sea is drawn pale to stand for that (step 8).

**Approved after an experiment** (a "blind artist" that drew worlds from their facts alone; the user saw its pictures while step 6 was being built):

- *Step 7:*
  - lava fills real basins to a level;
  - a lava world's plates split in an uneven hierarchy, and glow by blackbody colour from their temperature;
  - **land on wet worlds (step 7b), decided by the user after a second experiment: plates and drawn rivers combined.** Plates place the seas, the mountain belts and the rifts. A river network, drawn as a branching tree in one ordered pass, then shapes valleys and steep coasts. Climate adds the colour, with green along rivers as well as in the rain belts. References: `notes/blind-artist-16d/round-2-plates/` and `round-2-rivers/`. Target: about 5 s a map at the largest size; if it takes longer, fewer river points first;
  - **simulated river erosion is dropped,** and the timed test of it with it. Don't build either;
  - **the user's condition:** the land method must not weigh down later test runs with a long rendering step. Unit and smoke tests use small maps or a small fixed set of worlds, and any slow method stays out of `npm test`, `npm run smoke` and the routine contact sheets.
- *Step 8:*
  - a dust-like light law (Lommel-Seeliger) on airless worlds, built with the water's reflection;
  - sea ice on wet worlds ends in rafts, which the user singled out: floes of several sizes, each kept or dropped by its own random number against one smooth "cold" field, with brash and thin new ice between them. Open water, loose floes, pack and solid sheet are then one gradation.
- *Step 9a, clouds and air:* clouds stirred by winds (spiral storms, a bank of cloud under a sun that stands still); cloud shadows at their true length, so only a thin edge near the terminator; air that scatters light at the limb; lava's glow through thick air.
- *Step 9b, aurorae:*
  - only with a live magnetic field and air;
  - a soft, slow ring round each magnetic pole, which the seed sets off from the spin axis;
  - colour by the gas; strength by the star's type, age and distance;
  - on the night side only, and brighter than life;
  - the real planets get them too.

**After comparing our maps, an image generator's and the blind artist's** (`notes/16d-image-generator-experiment/compare.jpg`), the user approved five ideas:

1. green river threads that join and widen towards the sea (step 7b);
2. volcanoes small and few at a world's scale, seen mainly as dark stains that spread from a vent, flows with frayed, finger-like edges, not as large cones; real sizes are kept (7a);
3. mountains in long belts, not scattered evenly (7b);
4. flat, angular ice floes of several sizes along ice edges (step 8);
5. on molten worlds, gaps between plates that read by day as dark cracks in grey crust, with the glow showing towards and across the night side (7a).

An image generator will not make the game's maps: its pictures are references only.

**Pinned, for the user: the magnetic field's strength.** The save keeps only whether a world has a field, not how strong it is. Whether the generator should store the strength (for the size of an aurora's ring, and for radiation later) is open.

**After step 8.** A sheet of our maps beside NASA's pictures of real worlds.

## Later work

Not for any step of this sprint.

- **Blotchy volcanic worlds.** The user agrees that many volcanic worlds look a bit blotchy: soft light and dark patches that read as noise, not as flows or terrain. Left for future work.

## Build notes

### Step 1 notes (interface)

**Built.** The new fields on `WorldFacts` and `Cratering`, with their validation and cases for each, accepted and refused; `testWorlds()` with the new facts, and two more worlds, an Earth and a Mars; `bodyOrientation` and `longitudeOf` in `model/system/orientation.ts` (the test against the real planets stays in `render/`, since `model/` may not import the real system; a small one is beside the code); the `surface` layer in lint, with cases in `layers.test.ts`; `model/surface/` with the types of [Interface](#interface) and functions that throw, naming the step that builds them; `SAVE_VERSION` 8.

**Placeholders.** Each is marked `S16D-PLACEHOLDER`. The generator gives `seed` 0 everywhere, `water` 1 km deep over the whole surface where there are seas, no dated basins and no lava cover; `capEdge`, `dried` and frozen seas' water are left out. `GENERATOR_VERSION` stays 12 and its fixture file is untouched: `fixtureKit.ts` leaves the new facts out of the hashes (`withoutSurfaceFacts`), so the 300 seeds still show that nothing else has moved. Step 2 can use the same check for "only the new fields and the fixed basins moved", then take it out and record generator 13.

**Decided.**

- `DATED_BASINS` and `MAX_CRATER_RADII` moved to `model/system/body.ts`, as validation needs them; `impactRate.ts` passes them on.
- Checked beyond the plan: dated basins number no more than `basins`, are 300 km or more and no wider than `largestBasin`; `dried` isn't allowed on a `gaseous` world. A basin may pass the cap by rounding (10⁻⁹).
- `SurfacePoint`, `UNITS` (the plan's eight), `CloudMap` and `Rgb` are given types; the plan named them only. `wear` is 0 to 1 kept as a byte, 0 to 255.
- `testWorlds()`'s ice-losing moon had its traits out of order, which nothing checked: put right.

**Where the planned rules and the generator differ,** for step 2 (counts over seed-1 to seed-999):

- *Not checked:* that `water` with `ice.global` is on a rocky world, and that a basin is no older than its body. Neither fact is on the `Body`. Both belong in `seeds.test.ts`.
- *Thin frozen water has no place.* 295 rocky worlds hold ice too thin to cover the ground (under 0.1 km), so without `ice.global`: 162 cratered, 91 volcanic and 42 desert. S16d-11 gives them no `water`, so their save doesn't say they have it.
- `ice.polar` is also true of airless worlds with ice only in cold polar craters (306 cratered worlds in the first 333 seeds), so `capEdge` is optional with it. Step 2's rule must say which of them have caps.
- 19 worlds have a basin over the cap by today's radius; some are planets, not icy moons (`seed-382 gen-p2`, `seed-703 gen-p2`). Validation will refuse them once `dated` is filled, so the basin fix comes first or with it.
- `flooded` is rounded, so it can be 0 though `floodedShare` isn't (about 100 worlds in 333 seeds). Flag dated basins by `round(share × dated)`, which never passes it.

### Step 2 notes (generator, part A)

**Built.** The over-cap basins fixed; `seed`, `water`, `dried`, `cratering.dated` and `cratering.lavaCover` filled; `GENERATOR_VERSION` 13 with its fixture (`generator13.test.ts`), step 1's `withoutSurfaceFacts` taken out; a Surfaces table in `npm run describe`, and with `--real` a short one from `SOLAR_SURFACES` (well-measured facts only). `testWorlds()` didn't need a change. **Not built:** `capEdge`, whose marker stays in `presentDay.ts`, until the user has seen the rule proposed.

**The basins' cause (S16d-7).** Stage 5 draws basins, and their limit of 1.9 radii, for the body as it formed. An icy body that then loses its ice to space ends at about half the radius, and usually lost it before the basins that show fell, so they were sized for a body no longer there. `resizedCrater` now reads the same draw from the size law cut off at today's limit: small basins hardly change, those near the limit shrink with it. No draw and no count changes.

**Evidence** (seed-1 to seed-999, the old code against the new, both through `withoutSurfaceFacts`; 15,714 worlds): the only thing that differs is `cratering.largestBasin`, on 535 worlds (111 planets, 424 moons): by over 0.1% on 145, over 1% on 110, over 10% on 29. Over the cap: 20 before (step 1 counted 19, by dated basins), none after; the widest is 1.90 radii. `validateBodySystem` finds nothing wrong.

**Decided.**

- `evolveBody` notes the seas as it goes (`BodyHistory.seas`); the plan had `pastOf` read them from the log, which doesn't hold their depth.
- `dried` is given only where past seas lasted at least a step, the ground is as old as they are, and the world has no seas and isn't frozen over (`ice.global`) now: 224 worlds, 121 of the 221 `once-wet` ones (44 of the rest are frozen over; the others have no ground, or ground made anew since).
- A frozen sea's depth is of the water it would melt to.
- The oldest dated basins are the flooded ones, `round(share × dated)` of them.
- Stage 6 leaves `seed` 0; the conversion draws it (`conversion/<body>/surface`).

**Numbers.** Old-ice moons whose largest basin is over 1.5 radii: 4,690 of 5,498 (85%; 87% of the 5,381 with any basin). The cap is unchanged.

**Open, for the user.**

- *The history's widths (settled: kept as they are, a known difference).* The log's impact entries keep the width stage 5 drew, so on the 145 worlds the history and the shown basin differ. Changing the entries would also move those worlds' impact ores, which are sized by them.
- *`capEdge` (settled: see part B).* All 1,270 worlds with `ice.polar` are airless, with ice only in cold craters: none can have a cap by a climate rule. The worlds that could have caps have air, and none of them has `ice.polar`, which validation asks for with `capEdge`.

**Thin frozen water.** 295 rocky worlds (162 cratered, 91 volcanic, 42 desert) hold 0.3 to 100 m of ice, median 20 m, over 0.007 to 2.6% of the ground by the cover rule, median 0.5%. The user decided during step 2 that they have `water` too, so S16d-11 is amended: all 593 rocky worlds with ice on the ground now have it. The save's shape doesn't change. Validation's limit is 373 K, not freezing: the last step settles the water before the temperature, so ice can lie on ground just over 273.15 K (one world in some 1,220, `soi-34 gen-p2`, at 273.5 K), and a seed mustn't fail for that. So a dry world under 373 K that is wrongly given `water` isn't caught there.

### Step 2 notes (generator, part B: the ice caps)

**Built.** S16d-12 as amended. `capEdgeOf` (`evolution/capEdge.ts`), stored by the conversion; `frozenWater` (`model/surface/frozen.ts`), which says where frozen water lies and how far; `starTilt` (`model/system/orientation.ts`), the tilt to the star, which `surfaceInputOf` needs too. `describe`'s Surfaces table says where ice lies. The last `S16D-PLACEHOLDER` is gone.

**Evidence** (seed-1 to seed-999, 15,714 worlds, against part A's code): the only thing that differs is `ice.capEdge`, added to 13 worlds. `GENERATOR_VERSION` stays 13; six of the 300 fixture seeds changed, those with such a world. `validateBodySystem` finds nothing wrong.

**Decided.**

- The rule runs in the conversion, not in `presentDay.ts`: a moon's tilt to the star isn't known before. Stage 6 hands it the light each world with seas takes in (`WorkingSystem.sunlight`).
- Three frozen-over worlds had an edge by the temperature rule, and one with thin ice. They get none: `ice.global` is ice everywhere, and thin ice goes by its cover.
- 111 airless worlds have thin frozen water too, which the decision didn't name. The 106 with `ice.polar` have it only in craters; the other 5, tilted too far for that, have it in the coldest place, as under air.
- `testWorlds()` and the save kit's Earth and Mars no longer have `ice.polar`, which now means an airless world's craters; their Mars has thin frozen water in place of an edge.

**Spread.** Sea worlds: 13 edges, 53° to 83°, median 65°; the other sea worlds are too warm (225) or locked (93). Thin ice under air (184 worlds):

| Shape | Worlds | Extent (least, median, most) |
| --- | --- | --- |
| Polar caps | 95 | down to 77°, 84°, 89° |
| Night side | 60 | within 1.7°, 7.4°, 18.7° of its middle |
| Belt | 29 | to 0.04°, 0.5°, 1.5° either side of the equator |

**Awkward cases.**

- *Tilts of about 45° to 65°.* Latitudes between the pole and the equator then get the least sunlight, by up to 6%. Twelve worlds with air; by the energy-balance model the place chosen is within 1 K of the coldest on all of them.
- *Thick air.* 34 of the 124 worlds not locked differ by under 1 K from place to place, so "the coldest place" means little there.
- *Near melting.* None in the thousand has a mean above 273.15 K (outside it, `soi-34 gen-p2` has 273.5 K); ten are within 5 K below, the warmest 273.1 K. The coldest place is never warmer than the mean, so the ice there holds.
- *Thin belts.* Half are under 1° across: three pixels at 1024 × 512. Drawing them needs relief to break them into patches.

**For later steps.** The inspector's Ice row says "Polar caps" for `ice.polar`, which are craters, and says nothing of `capEdge` or thin ice: step 10's rows should put it right.

### Step 3 notes (surface base)

**Built.** Everything in `model/surface/` but clouds, deposit sites and the other kinds: old ice and cratered rock are drawn end to end, and `npm run surfaces` writes maps and contact sheets without a new dependency. A kind not built is an error in `surfaceLayers`, null from `familyOf`, and counted by the script. Features (basins, ice scars, lava plains, seas, caps) are listed for every kind.

**What tells two apart.** *Rock:* lava's share and which basins it filled, crater density and basin sizes and ages, its heat (darker, redder), density, pale highlands and dark titanium lava over the share (`rarity`) their ore holds, ice at the poles. *Old ice:* how much rock shows (density, `layered` to `unlayered`), nitrogen and carbon dioxide frost, methane reddened to tholins over its deposit's share, frost moved to crests and cold ground on the warmer ones, bowls or scars by gravity.

**Decided.**

- A new layer, `mix`: how much of a unit's darker second material is in it. Units alone gave hard edges and one tone. And a unit, `volatile-ice`.
- `Feature.flooded`, as drawing needs it.
- `paint` takes a whole map, not a chunk: relief is shaded from the ground round about, at three breadths. The job should make layers in chunks and paint at the end (110 ms at level 1).
- Craters follow one power law through the two saved counts, at 1 km and 300 km. Their ages are spread as widely as the dated basins' are.
- `surfaceAt` agrees with level 2. Levels 0 and 1 leave out the finest craters.
- A frozen-over rocky world (`water` with `ice.global`) keeps its basins as bowls; its lava is under the ice and not drawn.
- `leading` is 90° west of `facing`, not east as S16d-16 said: a locked body turns the way it orbits (the Moon's Orientale). Over seed-1 to seed-1000 every planet has a frame just where the generator locked it, and so has every moon not captured. The test runs 250 seeds.

**Ice scars (S16d-7).** Schenk (2002) was read in part: craters on Ganymede and Callisto stop deepening, at about 1.1 km, from 26 km wide, and turn to rings from about 150 km. That width is taken to go as 1 / gravity, which is this sprint's inference. The pale patch is about the middle third; the rings reach the basin's saved width.

**Sources.** Pike's (1977) depths were checked as another paper quotes them. The crater rims, the palette's reflectances, the ray lifetime, the ring spacing and the temperatures at which ice moves are from memory or judged by eye, and say so in the code.

**Timings** (cloud container, one thread, 16 worlds a family, layers and paint, median and slowest):

| Level | Old ice | Cratered rock |
| --- | --- | --- |
| 0 (128 × 64) | 9, 39 ms | 18, 34 ms |
| 1 (1024 × 512) | 0.66, 0.89 s | 0.64, 0.71 s |
| 2 (2048 × 1024) | 2.7, 3.4 s | 2.6, 4.3 s |

**Weak points, for look 1.** Old-ice worlds with few craters (those with air, mostly) are soft and cloudy. Worlds with nitrogen and methane look like one another: cream with rust patches. Scar rings are faint under later craters. An airless locked ice world's frost has a sharp edge at the terminator (steps 7 and 8 take up locked worlds). Edges between units are hard.

### Step 4 notes (end to end, part A: the job, the store and the map)

**Built.** The surface job and its own runner and worker, `surfaces.ts`, `surfaceTextures.ts`, `BodyLayer` at three sizes, Settings → Graphics → Surface detail, the debug handle's `surface(id)` and `surfaces()`, two timing files, and `surfaces.mjs`. Old ice and cratered rock wear their own maps in the game; every other kind keeps its generic map, by asking `familyOf`. Clouds are untouched.

**Decided.**

- Only the finished pixels leave the worker, transferred. The layers stay there until the map is painted, and go with a cancelled job.
- Painting goes in steps too (`startPainting`), so the longest stretch a cancel waits for is about 0.1 s.
- A request says its disc's size whenever asked, 0 when off the canvas. A map being made for a body no longer in view gives way to a new request; one in view is finished first, so a level 2 can hold up a level 0 for up to about 2 s.
- A world goes up a level at a time (0, 1, 2), so that something shows soon, and doesn't come down as it shrinks.
- The store keeps only the last two maps of level 2 (8 MB each); S16d-6 had every map kept.
- A map that fails is logged once and not tried again.
- The job's `clouds` argument is left for step 9.

**Not built:** the test that `bodyStyle`'s tint is near its map's mean colour. It isn't near now (60 seeds; distance in sRGB, median and 90th percentile): cratered planets 41 and 56, cratered moons 22 and 66, old-ice planets 81 and 146, old-ice moons 40 and 92. The maps' brightness hangs on the stretch, set at look 1, so the tints are best set with it, in step 6. Until then a world changes shade as its first map comes.

**Speed.** Noise now keeps, along a row, what neighbours share (`octavesOf`); the temperature by latitude, the crater grid's columns and the brightness curve are worked out once; rays are skipped where they can't show. Of 67 million bytes in 32 maps at level 1, 120 differ, each by 1. Bundled as the worker is, one thread of the cloud container, 16 worlds a family, median and slowest:

| Level | Old ice, before | after | Cratered rock, before | after |
| --- | --- | --- | --- | --- |
| 0 | 8, 19 ms | 7, 18 ms | 14, 20 ms | 13, 26 ms |
| 1 | 0.69, 1.11 s | 0.44, 0.55 s | 0.62, 1.05 s | 0.46, 0.64 s |
| 2 | 2.5, 3.4 s | 1.8, 2.6 s | 2.4, 3.2 s | 1.8, 2.7 s |

Whole systems at level 1, by `npm run perf` (the kinds drawn so far): 14 worlds 7.4 s, 10 worlds 5.6 s, 8 worlds 4.1 s. So 16 worlds would take about 8 s here, still **over the 5 s mark** of S16d-6, against 10 to 11 s before; the mark is for the user's laptop, not measured. The game never asks for them all at once: level 0 for a whole system is 0.2 s, and level 1 only for discs of 48 px. The disk cache is the user's to decide at look 1. A second worker is the other way: about half the wait where there are cores to spare.

**Frame times,** SwiftShader, 4 cores, an otherwise idle machine. **They prove nothing about real GPUs,** where only the user's laptop test counts.

- *Stress scene* (`npm run smoke:perf`, two runs each; no generated world is in it): median frame 11.9 and 12.0 ms before, 10.4 and 12.7 after; 422 and 430 frames in 20 s before, 477 and 407 after.
- *A generated world filling the map* (`PERF_SEED=seed-4`, new; frames drawn in 20 s): 629 and 659 before. After: Generic 599, 593, 630; Standard 590, 573, 566, 611, 617; High 531, 550, 602. Standard is about 3% under Generic run beside it, within the spread; Generic's own drop from before is on a path that didn't change, so probably the machine. High is about 8% under Generic.

**For step 4's second part and later.** A new family is drawn as soon as `familyOf` names it. `surfaces.mjs`'s check 4 uses a volcanic world as a kind not drawn yet, `generated.mjs`'s check 3 an icy one, and `BodyLayer.test.ts` a Titan: each needs changing when its kind is built.

### Step 4 notes (end to end, part B: wet worlds and giants)

**Built.** `kinds/wet.ts` on `wetGround.ts` (`continental`, `arid`, `ocean`) and `kinds/giant.ts` on `giantFacts.ts` (`gaseous`), registered in `familyOf`, so the game wears them. New units: soil, sea ice, cloud tops, storm, glowing gas. Old ice and cratered rock are unchanged: 35 maps from four systems came out the same byte for byte, so `SURFACE_VERSION` stays 1.

**Decided, wet worlds.**

- The sea level is the height with exactly `water.cover` of the sphere under it. Seas that cover everything but are 3.8 to 5 km deep leave a few islands, at most 0.25% of the globe; deeper, none.
- `lavaCover` is read as a share of the *dry* ground, as lava under a sea doesn't show.
- Land is rusted only with oxygen in the air: ochre when cool, red when hot (goethite and hematite). Without it, basalt and granite greys.
- Dry belts sit where air sinks, by spin and size. Hot seas turn milky with silica (dropped in step 8: [Step 8 notes](#step-8-notes-8a-the-other-icy-kinds-sea-ice-and-sea-colour)). Both are drawn from general knowledge, not from a source checked.
- A locked world's far side has ice where the layer temperature is under 271.35 K, the freezing point of sea water.
- Nothing is green, and dried seas, salt and clouds wait for their steps.

**Decided, giants.**

- The temperature Sudarsky's classes go by is the saved one over 1.5 (the generator's `GIANT_1BAR`).
- The number of bands is the Rhines count, with winds of 100 m/s when cold rising to 1,500 m/s when hot. Locked giants get few and broad ones, and a hot spot blown east of noon.
- Haze flattens the bands of light, warm giants. Methane's blue comes with cold and a high share of heavy elements, so small cold giants are the bluest.
- Storms come with inner heat (gravity, and age to the -1.2), and not on giants heated mostly by their star.
- The evening side of a gaseous world is nearly as warm as noon when cool, and much colder when hot (`climate.ts`).

**Deviations.** `hycean` worlds stay undrawn, for step 8. `generatedSurfaces.test.ts` now maps the wet worlds of all its 250 seeds, as the first 25 hold only five.

**Timings** (`npm run perf`, cloud container, one thread, one world each, layers and paint):

| Level | Continental | Arid | Ocean | Giant | Hot giant | Old ice | Cratered rock |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 10 ms | 10 ms | 9 ms | 6 ms | 3 ms | 7 ms | 6 ms |
| 1 | 0.39 s | 0.47 s | 0.37 s | 0.13 s | 0.12 s | 0.41 s | 0.44 s |
| 2 | 1.6 s | 1.9 s | 1.6 s | 0.51 s | 0.51 s | 1.6 s | 1.8 s |

Whole systems at level 1: 21 worlds 8.1 s, 15 worlds 6.4 s, 12 worlds 4.7 s; still over S16d-6's 5 s mark for full systems on this machine.

**Weak points, for look 1.**

- Light giants of 400 to 1,000 K are nearly plain tan or pink balls, told apart by hue alone. Hot, light gas giants are dim mauve.
- Storms look like discs laid on the bands: their edges are hard and the bands don't flow round them.
- Arid worlds over 90% lava with oxygen (about half of them) all look like rust and dark mottling.
- Continental worlds with oxygen and small seas are alike: tan with blue lakes. In the game a warm star's light turns them more orange still.
- Ocean worlds differ only in blue or milky, currents, and ice. A third or so of a sheet can't be told apart at a glance. Continental worlds with 100% cover look the same as ocean ones.
- Edges between units are hard, and at level 1 coasts show pixels on a disc 700 px wide.
- Colours are judged by eye, not taken from measured spectra.

### Step 6 notes (6a, how the maps are drawn)

**Built,** in `model/surface/` (`SURFACE_VERSION` 2):

- **Colour:** no stretch. `rockColour(input)` is the one place for rock's colour.
- **Edges:** a pixel holds up to two materials (new layers `other`, `otherMix`, `share`), mixed as light when painted. A kind lays them with `lay` and `layOver`, soft where the change is gradual (soil and lava, tholin and ice, storms). Where it is sharp, `sharpenEdges` samples 8 points in the pixel. `unit` stays the pixel's middle, and a cover of a half lies on the level, so the facts' shares still hold.
- **Coasts and ice margins:** `erosionOf(input)` wears the ground near the sea, by air, rain, warmth and how fast the ground is rebuilt. Shallow shelves and lowland follow the shore.
- **Sea:** the floor's light falls by e every 20 m (was 1.3 km), so only a thin shelf is bright. Currents and vents are faint.
- **Craters:** lobed ejecta blankets, and on young craters a few long rays and many short ones, with a gap on the side a slanting impact came from. Old lava darkens with age, so that rays show on it.
- **Giants:** bands bend round storms and break up in their wakes. A strongly tilted giant has more smog on one hemisphere, and haze's hue follows its heat a little more.

**Deviations.** `app/store/surfaceJob.ts` changed too, to copy the new layers. Neither the normal map nor the default detail is here: 6b does both.

**Measured** (`npm run perf`, cloud container, one thread, layers and paint, the last of three runs):

| Level | Continental | Arid |
| --- | --- | --- |
| 0 | 58 ms | 66 ms |
| 1 | 0.93 s | 1.37 s |
| 2 | 3.3 s | 4.4 s |

These two are the slowest kinds, and timings vary by up to half between runs. In the runs before, at level 2, old ice and cratered rock took 2.1 to 2.9 s, ocean worlds 2.1 to 2.8 s, giants 0.6 to 1.0 s. Whole systems at level 1: 21 worlds 13.3 s, 15 worlds 9.5 s. The budgets in `surface.perf.ts` are now 120 ms, 2.6 s and 5 s (the user's limit), and 1.7 s a world for whole systems.

**Rock's colour against the measured bodies** (light, averaged over a map without lava):

| | Red over green, drawn | Measured | Blue over green, drawn | Measured |
| --- | --- | --- | --- | --- |
| Like the Moon (250 K) | 1.13 | 1.20 | 0.87 | 0.80 |
| Like Mercury (440 K) | 1.19 | 1.15 | 0.85 | 0.76 |

Drawn rock is thus a little too blue, by about a tenth. The Moon's red is carried on from its measured B − V, not measured itself.

**Weak points, for look 2.**

- Without the stretch, lava plains are very dark, and old rock with much lava is hard to read on a dark sky.
- Arid worlds over 90% lava are still much alike, and so are ocean worlds: clouds and life should help.
- Light warm giants are still nearly plain, told apart mostly by hue.
- Where a mountain chain meets the sea the coast is still ragged, and bare-rock chains look speckled.
- How fast weather wears a coast, and how rays are spread, are judged by eye, not from a source.

### Step 6 notes (6b, relief lighting and the map's side)

**Built.**

- **Relief lighting** (S16d-22): `slopes.ts` makes a normal map from the elevation, at twice true height, in the worker. It has two bytes a pixel; three.js finds the third part. Levels 1 and 2 wear it, on High only. Giants and worlds of sea alone have none, and seas are flat. The sphere has tangents of its own (`bodySphere`), because three.js's fallback frame bends east and north unequally away from the equator. `surfaces.mjs` renders a pit and checks which wall is lit, at the equator, by 180° and at 80° south.
- **Relief isn't drawn twice.** A lit map leaves out the finest painted relief, which the light now draws. The two broader breadths stay painted: at twice true height, 3 km over a sixth of a radius slopes by about half a degree, too little for light to show.
- **No cliffs.** Light showed steps of up to 2.8 km that colour had hidden, where a basin or lava plain wiped out older craters at a line. Older ground now fades out at such edges (`Renewals` and `shore` in `craters.ts`), and a test looks for steps.
- **Tint:** `meanTint` (`tint.ts`) estimates a world's mean colour from its facts, so that it hardly changes shade when its map comes.
- **Priorities:** the runner pauses a map being made for one of a lesser level, then carries on with it. Still one worker.
- **High is the default.** A saved choice is kept. Settings are saved all together, so whoever changed any setting before has Standard saved, and must press High once.
- **Coasts:** the finest relief is cut near the shore of mountain chains too, and bare rock's edges are softer. The speckle is gone; coasts are 3 to 6% shorter, and a little ragged still, which is left to step 7.
- **Room for more:** a map's textures are one set (`SkinTextures`), made, worn, counted and freed together. Step 8's water mask can go in the colour map's alpha, unused today, at no cost in memory; lava's glow is one more texture.

`SURFACE_VERSION` is 3.

**Deviations.** A level 0 also goes before a running level 1, not only before a level 2. `perf.mjs` now sets the detail in the stress scene too, and defaults to High.

**Tint against the map's mean** (distance in sRGB steps, seeds 1 to 150; the median, with the old tint's in brackets): giants 2 (70), cratered rock 2 (47), old ice 9 (42), continental 8 (79), arid 1 (128), ocean 2 (64). The worst is 58, an old-ice moon with much methane.

**GPU memory,** mipmaps included, if every drawn world has been seen at level 1 and two at level 2:

| System | Standard | High |
| --- | --- | --- |
| Median (11 worlds drawn, 8 with ground) | 29 MB | 64 MB |
| 32 worlds, all with ground | 85 MB | 152 MB |

**Frame counts** (`npm run smoke:perf`, 20 s, two runs of each, in turn). They come from SwiftShader, which draws on the processor, so they prove nothing about real graphics hardware. Another process was expected to be using one core, but none was seen when the runs began.

| | Generic | Standard | High |
| --- | --- | --- | --- |
| Close-up of seed-4 gen-p1 | 539, 590 | 556, 591 | 407, 388 |
| Stress scene (no generated worlds) | 314, 416 | 336, 438 | 407, 432 |

High draws about 30% fewer frames close up, in software. The stress scene wears no such maps, so its spread is noise. The user's test is in [laptop-test-16d.md](notes/laptop-test-16d.md); decision 640 waits for it.

**Weak points.** Relief is strongest at the terminator and faint at noon, as in life. The steps left on cratered rock are of 0.2 km at most, on the two worlds searched.

### Step 7 notes (7a, the other rocky kinds)

**Built.**

- **Dry rock is one ground** for cratered, volcanic and desert worlds (`dryGround.ts`, `rocky.ts`), as they are one history with different facts. Lava is a level flood in the real relief: flooded basins fill first, then volcanoes' flows, then everywhere else until it covers exactly `lavaCover`. Craters older than the lava drown in it, and those made since stay.
- **Volcanoes and rifts** (`volcanoes.ts`): shields of 110 to 900 km, 8 or more by the world's size with Venus's count as the most, known by dark, frayed flows of three ages; ash down the wind where there is air, round halos where there is none; open lava in the active ones; a flood-basalt province where one is going on. A world whose facts have no basins gets none.
- **Molten worlds** (`molten.ts`, `plates.ts`): plates of three sizes, only some broken again; cracks, rafts and lakes; more open melt the hotter, from about 5% at 1,400 K to 85% at 2,600 K.
- **Glow** (`glow.ts`, `glowMaterial.ts`): a map of its own, by a black body's colour and brightness, drawn in as an eye would. By day it is drawn by its share of all the light there, from the melt's brightness against sunlight on the rock. So a world at 1,500 K has dark cracks by day, and one at 3,000 K shines by day too; neither is a special case.
- **Deserts:** wind-drawn dust, dunes over 8 to 32%, bare rock on the heights.
- **Dried seas** leave a pale bed, old shorelines and salt in the lowest ground, fading with age. **Two-faced** worlds have a high, cratered side and a low, smooth one. **Sulfur** lies on stained moons, and thinly on cold airless volcanic worlds.
- **Colour of rock:** as the user approved. The "tenth too blue" error is gone: bare rock is within 5% of the Moon's and Mercury's measured ratios, which a test holds.

`SURFACE_VERSION` is 4.

**Deviations and judgements.** Two-faced worlds move three quarters of the low side's craters to the high side, so that their number stays the facts'. Past three layers of overlapping rays, older craters' rays aren't drawn. The tests for seams and poles now take four worlds of dry rock together, on smaller maps, with the same limits: one pole may happen to hold a crater's wall. Changing Surface detail to Generic now also frees the maps of worlds out of sight; before, they stayed until seen.

**Weak points.**

- Every molten world found has air of 96 bar or more, which evens out its heat: a locked one's day side is hotter by about 1%, so it hardly shows.
- Over about 2,200 K a molten world has almost no crust, so those look alike.
- An airless locked world's night side is never lit, so nothing of it shows but ice and open lava.
- Worlds nearly all under lava, with few craters, are readable but still plain.
- In the game, the old air shell still veils a molten world's day side in yellow, so its grey crust and dark cracks show best on the contact sheets; step 9 replaces it.
- Hot, dry deserts are alike: pale dust with dark lava. Their dunes are hard to tell from the dust.
- Rock's colour has no iron value to go by, so dry grey worlds differ by heat, density and ore alone.
- Most worlds take 3.5 to 5 s at the largest size; the most battered volcanic ones about 7.

### Step 7 notes (7b, the land of wet worlds)

**Built,** for continental, arid and ocean worlds, from the blind artist's two methods in our own code.

- **Plates** (`crust.ts`) put seas, long mountain belts, rifts, old worn joins, sagging basins and swells where they are.
- **Rain** (`rain.ts`): a walk upwind from each place, with `winds.ts`'s wind, over warm or cold sea and over what mountains stand in the way. On a locked world air rises under the star and sinks on the far side.
- **Rivers** (`rivers.ts`): 9,000 uneven points for every size of map, and 120,000 more for maps over 256 wide, which start from the first's ground. One pass inland from shores and dry sinks, one back counting the water, one up again for heights. Nothing is simulated or repeated.
- **Colours** (`wet.ts`): soil by wetness and rock, sand, bare rock and snow on ranges, lava, pale river beds, salt in sinks, and plants.

`SURFACE_VERSION` is 5. Dry worlds, old ice and giants are unchanged, byte for byte, on the test worlds.

**How the plate rule follows from the facts** (`crustOf`). The save holds no word on plates. But only plates make ground anew everywhere at once, apart from tides and an overturning crust, which have facts of their own. The lava of a one-piece crust buries its ground bit by bit, and is counted in `lavaCover`, as are the basins it hasn't reached.

| Facts | Taken as | Drawn |
| --- | --- | --- |
| live volcanoes, no basin, no lava-buried ground, not tidally heated or overturning | plates today | fresh belts and rifts, and old joins |
| no basin, some lava-buried ground, never overturned | plates that stopped | worn joins only |
| any other | one piece | swells, sags and lava; no belts |

Held to the histories of the 266 wet worlds with land in seeds 1 to 1200: all 80 with plates today are drawn so and no other is, and all 107 that never had plates are one piece. Of 79 whose plates stopped, 34 show no sign of it in their facts and get no old belts. Among 50 worlds of sea alone, 3 with plates today aren't recognised and one that never had any is taken for stopped; neither shows.

**Judgements.**

- Plants need life in the facts: full cover for complex or sentient, thin mats for life that has begun to make oxygen, none for simple life. The star shifts their green a little (`starGreen`).
- A wet world's ground still rusts only under oxygen. That agrees with 7a's rule, by which seas that have *gone* rust their beds: water with no oxygen washes iron out instead.
- Under oxygen, old soil on hard ground is redder and wind-rubbed sand paler, so deserts vary.
- Snow and rivers never fill half a pixel, so the sea's, the lava's and the caps' shares stay the facts'.

**Time,** ms a map with everything, one core, nothing else running, 25 worlds with land:

| | 128 | 1024 | 2048 |
| --- | --- | --- | --- |
| Median | 186 | 1,320 | 3,090 |
| Worst | 259 | 2,010 | 4,480 |

Worlds of sea alone take about 0.9 s at the largest. The container's speed varies: one `npm run perf` had the arid row at 5.4 s, over its budget of 5, and two reruns had 3.6 and 4.1. The smallest map costs more than before, as it needs the broad rivers too. The most battered volcanic world of seeds 1 to 80 went from 7.1 to 5.4 s by drawing rays only where they fall and sorting only where craters overlap; the rest is for step 13.

**Tests.** The surface tests took 45 s before the step. Shared and smaller maps in the tests brought that to 20 s, and with the new land and its tests it is about 24. No check was dropped or loosened. The seam test takes one arid world, whose pole may happen to lie on a slope: over 60 seeds a step over the pole is 0.95 of one elsewhere (median), but over twice it, the test's limit, on 6. A change to the land may trip it by chance.

**Weak points.**

- Mountain belts are still grainy up close rather than ridged.
- Arid worlds nearly all under lava look much alike: brown on dark grey, with few rivers to see.
- Worlds of sea alone are plain until clouds come (step 9).
- Some small lakes have similar, star-shaped inlets, where valleys drown.
- Near the poles shores are stretched on the flat map, though not on the globe.
- In the game the old air shell still tints and veils these worlds (step 9).

### Step 8 notes (8a, the other icy kinds, sea ice and sea colour)

**The user's requests after step 7b,** done apart from this step: night sides are black (no fill light), a companion star's light is at most 2%, and the wheel zoom slows near the focused body.

**Built.** Every kind of generated world now has its own map; none keeps the shared ones. The glint and the light law are left for 8b.

- **Young ice** (`kinds/freshIce.ts`), by how hard its shell is worked: long double ridges, bands and broken, salt-stained ground (Europa); stripes near one pole under plumes (Enceladus); blocks of old, cratered ground between grooved lanes (Ganymede); cells of ice that turns over (Triton). Frosts of methane, nitrogen and carbon dioxide lie on it (`frosts.ts`), pool in basins, and are broken by the newest cracks.
- **Frozen seas** (`frozenSea.ts`): ice with seams or overturned plates, round 7b's land, with glaciers in its valleys.
- **Traits:** `dark-leading` is a sharp dark face on ice and a soft mantle on rock; `dark-trailing` reddens ice. `ice-stripped` and `thawed` leave a dark lag on rock.
- **Sub-Neptunes** (under 22 Earths) are hazier and calmer than giants. **Hycean** worlds have a bank of cloud under their star over blue gas.
- **Ice edges** (`coldEdge.ts`, `floes.ts`): the approved gradation, from open water through loose floes and pack to solid sheet; on land, snow by height and glaciers down valleys. The dotted pattern under locked worlds' night sides is gone.
- **Life at sea** (`plankton.ts`): faint green swirls, for life that makes oxygen.

`SURFACE_VERSION` is 6. Dry rock, molten worlds, old ice and larger giants without the traits above are the same byte for byte.

**Decided.**

- Floes are 400, 160 and 64 km across on every world. Real floes are mostly far smaller, and a map couldn't show them: these stand for the plates that leads cut a pack into, and for the largest tabular bergs.
- Half the ground is ice where the facts put an edge (measured 0.45 to 0.52), so caps keep their extent.
- **Sea colour** (the user's decision). Hot seas are as dark as cool ones: silica turns water milky mainly where hot water cools. Seas are dull green only while life is `oxygen-making`, when iron rusts in the surface water. Earlier life, later life and life that has ended leave them blue. This rests on models and one modern island's waters (Matsuo et al. 2025), and the paper was known here only through summaries. Those say such waters look brighter than blue seas; here they are kept dark.
- A Hycean world came up once in 1,000 seeds, so the check that every kind turns up often leaves it out.

**Time** at 2048 × 1024, 20 worlds one at a time: 0.8 to 4.8 s, and colours 0.1 to 0.4 s more. One is over the target of about 5 s: a battered icy world with no ocean (seed-13 gen-p4-m1), 6.0 s. About 9% of `icy` worlds are of that sort; two others took 4.5 and 4.8. Seas with life and ice had first gone over the timing check's budget; the check stands as it was, and the drawing was made cheaper. Young ice is looked at again at four places, not eight, in each pixel on an edge (`Ground.soft`), with no difference to be seen.

**Tests.** The surface tests take about 28 s, against 24 before the step.

**Weak points.**

- Many frosted planets look alike: cream with fine lines.
- Most ridges are 1 to 3 pixels wide at the largest size, so only the widest look double.
- Broken ground on cracked shells is a little hard-edged.
- On a locked world of sea alone the ice edge is still fairly straight seen whole.
- In the game a locked world's ice lies on its black night side, so its edge hardly shows.
- `thawed` worlds of sea alone show nothing special.

### Mountains notes (between 8a and 8b)

**Built.** Mountains on wet worlds are now ranges with valleys, not grain. The method is the one in `planning/notes/blind-artist-16d/round-3-mountains/notes.md`: folds along a belt, and spurs steered by its slope.

- **Belts** (`kinds/belts.ts`) follow lines traced along our plates' borders (`crust.ts`), which give their side, age and height. Two thick plates make a wide belt with a plateau behind it. A thin plate diving under makes a narrow one with volcanoes. Old joins are low, worn folds.
- **No creases or knots.** Lines are eased until they bend no tighter than a belt can follow, spurs fade out where downhill turns about, and where belts cross their heights add up, never lower than either.
- **Rivers** find their way over the ranges and the larger ones cut through them. They leave pale fans and plains at the foot.
- **Snow** lies by the temperature at that height (6.5 K/km on an Earth, in proportion to gravity) and thins out where little falls: none on hot or very dry worlds. It is a unit of its own, so the facts' ice shares are untouched. Plants use the same fall of temperature with height, and still need life.
- `SURFACE_VERSION` is 7.

**Decided.**

- Heights are the Earth's, as commonly given: 3.8 to 5.2 km for collisions, 2.6 to 4.2 for coasts and 0.8 to 1.4 for old belts, before scaling by gravity. The snow rule follows Ohmura et al. 1992. Both are from general knowledge; the paper was not read.
- Painted relief is weaker on wet worlds, as the light now shows the ranges.
- Frozen seas share this ground, so belts would show there too. The eight looked at all have a one-piece crust, without belts. Deserts and volcanic worlds don't use belts and are unchanged.

**Tests changed.** The check that thick air smooths shores now counts two worlds at 512 wide, not three at 256, with the same limit (0.9). At 256 the ratio over eight worlds was 0.906 before this step and 0.907 after, so it had passed by its choice of worlds; at 512 it is 0.862 and 0.863. The check on where belts rise reads the field they moved to.

**Time** at 2048 × 1024, six worlds one at a time: 3.8 to 4.5 s, against 2.7 to 4.6 before. Making the ground ready takes 0.2 to 0.4 s more. Edges are looked at again at four places in a pixel, not eight, which pays for part of it. The surface tests take about 33 s, against 28.

**Weak points.**

- On dry plains a belt's edge is still a little tubular and scalloped, and it can look laid on.
- Fans are faint, and rivers can hardly be seen inside mountains.
- About one step in eight of the larger rivers inside belts climbs by over 150 m as drawn, where a crest is finer than the rivers' points. The rivers' own heights always fall.
- Where a whole belt is cold it is one white band, with little rock showing.
- Snow is blocky at the largest size (20 km a pixel), and volcano tops are white dots. At 128 wide belts are hardly to be seen but for a few pale pixels.

### Step 8 notes (8b, the glint on water and the light on dust)

**Built.** Both are in `app/render/bodyLight.ts`, added to three.js's Lambert shader. Shader patches now go through `shaderPatches.ts`, so that a body can wear several and bodies of a sort share one compiled program.

- **Glint:** Cox and Munk's slopes (1954) for a 7 m/s wind, as a microfacet reflection (Walter et al. 2007), for each star, the companion's as faint as its light. Clear air yellows it towards the edge of the disc.
- **Dust:** Hapke's reflectance for even scatterers (1981), which is Lommel-Seeliger on dark ground. It goes by each pixel's own albedo, so bright ice comes out near Lambert, as light scatters in it many times. That is the answer for icy airless worlds: no rule of their own.
- **Water mask:** 1 less the water's share, in the colour map's alpha. That costs no memory or transfer, and dry maps are unchanged. Alpha isn't premultiplied, and mipmaps average it as they should. `npm run surfaces` writes its pictures opaque.
- **The real Earth's mask** is its colour map's blue, read in the shader: its seas are one flat colour. No file was added or downloaded. By area 69% comes out as water; pack ice, shoals and land do not.
- `SURFACE_VERSION` is 8. Water with drifting life in it is now level in the normal map, as other water was.

**Decided.**

- **Loose ground** ends where air stops small meteoroids, which make and turn over the dust: in about their own weight of it. It fades out from 0.05 to 5 kg/m² of air. The Moon and Io are far under that, Mars far over. Of the worlds with ground in 300 systems, 140 of about 3,660 fall between.
- **Molten worlds** keep Lambert's law, as their skin isn't dust.
- **Brightness:** a whole full disc is as bright as before, within 7%, and a half one between 0.9 and 1.25 times. A full disc of dust is thus duller in the middle and brighter at the edge.
- **Real airless bodies** have a table of true albedos beside their maps' mean light, as some maps are drawn several times too bright and would else be shaded like ice. The albedos are the ones commonly given, not checked against papers.
- **The glint's air** is never more than the Earth's, though half the worlds with seas have over 9 bar. The map doesn't yet draw what such air does (step 9), and a deep red glint alone would look like lava. The haze that thick air is drawn with does dim it.

**Not done.** No body has seas of hydrocarbons in the data, and the real Titan's are hidden, so none glint. A generic map holds no mask, so on Generic only the real Earth glints. The game casts no shadows on bodies, so there were none to check.

**Frame counts** (`npm run smoke:perf`, 15 s, SwiftShader, two runs before and two after): a wet world 238 and 245, then 252 and 209; an airless moon 259 and 271, then 296 and 270; the stress scene 261 and 242, then 237 and 256. No difference shows over the spread. This container has no graphics hardware, so it proves nothing about real ones.

**Weak points.**

- The glint is a smooth patch, with no streaks of calm or rough water.
- On a thin crescent its middle is burnt out to white, as in photographs, and only its edges look yellow or orange.
- The sources are cited from general knowledge; the papers were not read.

### Mountains notes, second pass (between 8b and 9)

**Built.** The user found our mountains sparse beside the Earth's. Wet worlds with moving plates now have:

- **Wide zones.** About half the closing borders carry several ranges with basins and high ground between them, as in the Andes and the American West. The rest stay narrow. Belts are less broken, and some send off side ranges.
- **Highlands away from belts.** Escarpments stand on both sides of rifts (as by the Red Sea, or the Drakensberg), broken block country lies beside some belts (Basin and Range), and old joins are sometimes two lines with raised ground between. Stopped plates have only worn uplands, and one-piece crusts have no belts, as before.
- **Foothills** some 150 km wide, uneven, in place of the tubular edge.
- **Snow** falls off steep faces, so rock shows through cold belts, and lies less on the sunny side.
- **Rivers.** The ground is cut to the bed of each larger river, with a flat floor and paler fans at the foot.
- `SURFACE_VERSION` is 9.

**Coverage**, as it fell. No number was adjusted to match the Earth. Mountainous land has over 0.6 km of relief within 3 × 3 pixels at 512 × 256, strongly so over 1 km; medians of 89 worlds.

| | Mountainous | Strongly |
| --- | --- | --- |
| Earth | 30% | 15% |
| Moving plates, before | 5.6% | 2.8% |
| Moving plates, now | 16% | 10% |
| Stopped plates, now (before) | 0.9% (0.3%) | 0% (0%) |
| One-piece crust (unchanged) | 0.7% | 0% |

The gap is mostly that these worlds have far more land than the Earth, while the length of plate borders goes by the whole globe. Of the whole globe 11% is mountainous, against about 9% on the Earth. The Earth's figure also counts the edges of its ice sheets.

**Decided.**

- Widths and heights follow the real belts named in `belts.ts` and `crust.ts`, from general knowledge; no paper was read.
- Ice margins go by the land without its belts, which keep their own snow. Wide belts would else carry the caps up to 14° past their edge.
- Edges between soft materials are looked at three times more, not four, with the middle counted in. This also changes blended edge pixels a little on arid and ocean worlds and on moons of fresh ice.

**Tests changed.**

- Rivers that climb over 150 m inside belts: the limit is 2%, from 15%. As measured, 11.7% before and 0.2% now.
- Smooth shores under thick air: still under 0.9 of the length on worlds without plates (0.83, unchanged). With plates the limit is now 0.95, from 0.9: the ratio over six worlds went from 0.86 to about 0.91, because more shores follow mountains under any air. **This is a looser limit.**
- New: which kinds of belt moving and stopped plates may have, and that steep cold faces hold less snow.

**Time: over the limit on one kind of world.** `npm run perf` fails for `continental` at 2048 × 1024: 5.3 s (5.3 to 5.7 over several runs), against the 5 s limit from look 1. The same check gave 4.5 s before this pass. The limit was not changed. Belts now cover far more ground, and each place in one costs about twice a bare one. Savings that leave the picture alone (no ranges under deep sea or on the last low foothills, quicker lookup of belts) took back about 0.3 s. Tried without gain: fewer looks at edges, doing edges row by row, and keeping the eddies' gradients. The surface tests take about 40 s, from 33.

**Weak points.**

- Worlds whose plates have stopped hardly look different on the globe.
- Worn and block ranges can still look like the teeth of a comb, and like fingers where the sea drowns them.
- Fans are blotchy with ragged edges, and snow is blocky, when seen very close (20 km a pixel).
- Belts under an ice cap show through as grey-brown bands.

**Accepted by the user, after this pass.**

- **5.3 s for the largest continental map** stands until step 13, which must bring it back under 5 s or raise it with the user again. The timing check keeps its limit, so it fails for `continental` meanwhile.
- **The 0.95 shore limit** on worlds with plates.

### Comparison sheet notes (between the mountains and 9)

Nothing in `src/` was changed: these are faults to choose from. The sheets were made outside the repo.

**Compared.** One renderer drew everything with the game's light, dust law, glint and film curve, without clouds, haze or air.

- Nine real worlds (the Moon, Mercury, Mars, Earth, Io, Europa, Ganymede, Callisto, Enceladus), each from its real map and twice from its facts, seeds 1 and 2. For the Moon also NASA's colour map and heights (LOLA, on SVS), for scratch use only.
- The blind artist's four worlds: ours now, the artist's, and the image generator's. Round three's mountain globe is left out, as it is a test world.
- A set of 16 for a blind critic, 4 of them real.

**The shipped real maps are not all true.** Europa, Ganymede and Callisto are grey maps half tinted by us. Callisto's and Enceladus's have large parts never imaged (a NASA mosaic stood in for Enceladus). Mars is far redder than photographs, and the Moon's seas are darker against its highlands than in NASA's map (6 times against 2.7).

**Facts made up or guessed.** The rest come from `solarReference.ts` or are commonly given values, from memory.

- The Moon: basins' ages, 10 of 43 flooded, last lava 1.2 billion years ago. Its count of craters over 1 km (0.034 per km²) is a published catalogue's, from memory.
- Mercury: the Moon's crater density, 20 of 46 basins flooded, basins' ages, last lava 3.5 billion years ago.
- Mars: 20 basins, 6 flooded; lava over 30%; dried seas over 30%; last lava 100 million years ago; its caps as water ice over 1%.
- Europa: its salts' richness; crater density. Ganymede and Callisto: crater density and number of basins. Io and Enceladus: no craters at all. Moons' tilts.

**Faults, worst first.** Each says where the cause lies.

1. **Every crater on airless rock and old ice is a dark disc with a pale rim, even with the sun overhead** (*painting*). Brightness follows height: the correlation is 0.81 on our Moon, 0.17 to 0.23 on the real one. Our lowest ground is 24% darker than level ground and the highest 23% brighter; the real 2 to 4% and 4 to 13%. The painter still shades by relief (`RELIEF_SHADES` in `paint.ts`) on maps that are then lit as well.
2. **The ground between craters is too smooth, and craters are all alike** (*layers*). Fine relief, about 5 to 20 km across, is 34 to 44 m at the median against the real Moon's 133; the median slope is 1.0° against 2.3°. The steepest tenth agrees (9.1° and 8.6°). The real highlands are craters worn into craters down to the finest detail. Ours are crisp round bowls set apart on a plain.
3. **Callisto is lost under a dark disc** (*facts, then layers*). `dark-leading` only says yes or no, and is drawn as strongly as on Iapetus: 40% of our Callisto at an albedo of 0.05, with a torn edge. The real difference between its sides is slight. The whole map's mean is 0.08 against a true 0.2.
4. **Old ice has none of Callisto's or Ganymede's character** (*layers and painting*; for Ganymede *facts* too). Callisto is a dark plain covered in bright craters, with rings all round Valhalla. Ours is a smooth brown plain with few craters, thin rings and small flat patches. Ganymede's grooved ground is about 2 billion years old, so it counts as old ice and gets no grooves. Counted as young, it has them, but its dark blocks are hard-edged jigsaw pieces and it is too blue-white.
5. **Our old moons have too many middling craters** (*facts, and the size law in the layers*). Over seeds 1 to 150, cratered moons of about the Moon's size have a median of 383 craters over 20 km per million km². The Moon has about 137. Given the Moon's own counts, ours has 152. More than half of such moons sit at the generator's cap of 0.154 per km².
6. **The Moon's seas aren't seas** (*layers*). They are 17% of the ground, as they should be, but as many separate patches, even in width, with one fringed edge. The real ones are a few flooded basins joined into one dark region, with bays, drowned rims and a sharp shore. Ours are 1.5 to 1.7 times darker than the highlands, against about 2 (*painting*).
7. **Two-faced dry worlds lose too many craters on the low side** (*layers*). Three quarters go, so one half is nearly bare. The Moon's near side outside its seas is as battered as the rest.
8. **Rays are too short and few** (*layers and painting*). Ours are small stars. Tycho's and Mercury's cross a quarter of the globe or more, and Mercury is speckled with bright young craters. Basins' rings are too round and too bright, like targets.
9. **Mars is brown, not rust** (*painting*). Red over green is 1.4 in ours; true Mars is nearer 2. Its craters stand out as on an airless moon, and it has no huge volcano, canyon or dark sand sheet to know it by.
10. **Io has too few, too large rings** (*layers*): every volcano has a red ring and a dark blot. The real one has many small dark pits, few rings, and is yellower.
11. **A molten world's night side is one even red** (*painting or layers*), brighter than its cracks deserve. The outside pictures keep the crust black and only the cracks and lakes shining.
12. **Mercury is olive-brown** (*painting*); the real one is near grey.
13. **Enceladus's ridges stand out like wires past the edge of night** (*layers*: too high for so small a moon), and it has no old cratered north or folded ground. Europa's brown patches are hard-edged blots, evenly spread, where the real ones gather in regions; its lines are better.
14. **Continental worlds:** land is mottled softly where the real one has sharp detail, plants end in soft blots, and long thin islands strung along plate borders look unnatural. Seas, shores, belts and caps hold up well. The half-frozen world's ice shows little, as nearly all of it lies in the night.

**Right already.** The Moon's overall spread of brightness (darkest and brightest tenths 0.62 and 1.36 of the middle, against 0.54 and 1.35 in NASA's map), its height range (2.5 to 2.7 km against 2.3) and its mean albedo (0.13 against 0.11).

**The blind critic** saw 16 unlabelled globes (`planning/notes/16d-comparison/`). It knew all four real ones and gave them 7 to 9 out of 10; ours got 3 to 6 (best: continental; worst: volcanic, arid, desert, ocean). Its recurring faults, worst first: lava, sand and ice lie on the ground like stickers, with one hard edge that ignores the relief beneath; craters look stamped, all fresh, with dark floors and pale outlines; no texture between small and large; one ragged edge for coasts, lava and cloud belts alike; no air. It would mend the craters first.

**For step 9c.** Faults 1 to 3 and 5 to 8 are the ones for cratered moons. Fault 1 is probably the cheapest to mend and does the most harm. What became of each is in the [notes](#step-9c-notes-cratered-moons-before-9a-and-9b).

**Uncertain.** How bright the real Moon's fine detail is depends on the map: NASA's has shading taken out, the shipped one keeps some. Mercury, Callisto and the rest have no measured heights here, so their relief is judged by eye.

### Step 9c notes (cratered moons, before 9a and 9b)

**What was wrong, and is mended** (numbers of the comparison notes' faults):

- **1. Dark discs.** Bare rock and ice are no longer painted by height. Bright is what is new (ejecta, rays), or too steep to keep its dark soil: a thin line under each rim, and central peaks.
- **2. Crispness and variety.** Craters are drawn at every stage of wear, by how many have fallen since, and the oldest are left out. Outlines are uneven, rims broken. The rough ground between is worn craters down to the pixel.
- **Middles,** new: by width, gravity and ice (`middleOf`): bowl, flat floor with a peak or a cluster, peak ring, broken outer rings; on ice, pits and domes. Peaks wear down, drown in deep lava, and some craters have none.
- **3 and 4. Callisto.** Dust goes black only on a slowly turning moon of weak gravity (`runawayOf`, after Spencer & Denk 2010), from facts already saved. Its bright craters now lie on dark, mottled ground. Still open: Ganymede's ground.
- **5. Too many middling craters.** The cause was the generator's cap, 0.154 per km², some 4.5 times what the most battered real ground shows. The saved density is now capped at 0.034 (`CRATERS_SEEN`; Minton et al. 2019, Robbins 2019). `GENERATOR_VERSION` 14. Over 300 seeds nothing moved but 1,934 bodies' densities. The Moon's 137 over 20 km in the comparison notes is Head 2010's; Robbins 2019 has 184.
- **6. Seas.** Lava stands higher round the basins it filled, and those lie on one side; great dry basins lie away from them. Shores follow the relief.
- **7. Two-faced worlds** keep all their craters on the low side.
- **8. Rays** reach up to 60 radii, few of them; old ones shorten. Small young craters speckle the ground.
- **12. Mercury** is greyer, as far as the test of its measured colour allows.

| | Before | After | Real |
| --- | --- | --- | --- |
| Brightness against height, our Moon (correlation) | 0.81 | 0.09 | 0.17 |
| Floors, rims, beside level ground | 0.76, 1.23 | 0.99, 1.01 | 0.98, 1.04 |
| Relief under 21 km, median | 44 m | 136 m | 133 m |
| Slope, median and steepest tenth | 1.0°, 9.1° | 2.1°, 10.3° | 2.3°, 8.6° |
| Craters over 20 km per million km², old Moon-sized moons, median | 383 | 187 | 184 |

The Moon's numbers are a check: none was aimed at, but the first version of each rule was changed where its picture looked wrong.

**The veil's strength was raised to pass a test.** `iapetus` in `testInputs.ts` has our Moon's size, not Iapetus's, so by the new rule no dust runs away there. The test still wants its dusty side under 0.6 of bare; a first veil (0.4) gave about 0.7. It was set to 0.75 on clean ice, which mixing fine dark dust into bright ice allows. No test was changed. Better: give that input Iapetus's true size.

**Still weak.** Under a high sun rims are fainter than the real Moon's, and too even in width. Rings round the largest icy basins are narrower than Valhalla's. Pits and domes hardly show: at the largest map they are one or two pixels. Mercury is still a little olive. Small patches of lava lie scattered far from the seas.

**Times,** largest map: cratered rock 2.8 to 3.1 s, old ice 2.1, volcanic 4.2, desert 3.3; continental 5.2 to 5.4 (5.3 before), still over. **Battered young ice** has no case in `npm run perf`, was over 5 s already, and is now about 15% slower: 8.2 s against 7.1 for `seed-13/gen-p3-m3`, run in turn on a slow day. For step 13. The system browser's rows were 5.2 to 6.0 ms each against a limit of 5 in the last runs, but as much on the starting commit, run in turn.

**Lava on our two Moons** is 2.1 to 2.2 times darker than the highlands (1.6 to 1.7 before).

### Step 9c follow-up notes

**1. High sun.** Four causes of the softness, all ours: young craters under two pixels were thinned over wide spots; the steep walls of small old ones were not drawn at all; those of larger ones were averaged into even circles; and shores and mottling were smooth. Now walls are bare by the slope they have there, in arcs, ledges and pieces, and craters down to half the least width with a shape show as bright points while their walls stand. Ejecta are as bright as the share of new rock left in the soil: their thickness (McGetchin et al. 1973) against the depth stirred since (Morris 1978, as Jordan et al. 2022 give it), less the old soil that far-flung lumps dig up (Oberbeck 1975). McGetchin and Oberbeck are from memory.

Spread of brightness (log) after a band-pass, a check and not a target. NASA's Moon map is itself adjusted, and Mercury's has relief shading in it, so neither is a measure of albedo.

| Highlands of our Moon | 5 km | 20 km | 80 km |
| --- | --- | --- | --- |
| Before | 0.041 | 0.050 | 0.055 |
| After | 0.049 | 0.055 | 0.060 |
| NASA | 0.052 | 0.050 | 0.056 |

Mercury 0.021 to 0.027 at 5 km (shipped map 0.074); Callisto 0.061 to 0.070 (0.085).

**2. Rays** by the same law, 16 radii long as a rule and 50 at most (Braden & Robinson 2013). What is published gives Mercury fewer and shorter rayed craters than the Moon, not more, so nothing was added for it.

**3. Colour.** The rock's hue was right: 1.2 red and 0.8 blue over green, as measured from Earth (ROLO). What made it brown is that nothing did what an eye does with an even cast, and that the film curve raises the saturation of dark ground (1.18 to 1.27 in red). `eyeWhite` adapts to the world's own plain ground, by CIECAM02 (0.69 of the way), in the body's light, not in the map: the test of the measured colour stands. Starlight is white for a sun, and nothing is converted twice. Callisto's dark ice was also too red: now by its Hubble spectra (arXiv:2506.00151). New rock is less red than old. Dust, tholins, rust and lava keep their difference from the ground round them.

| Red and blue over green | Before | After | Real map |
| --- | --- | --- | --- |
| Moon, highlands | 1.19, 0.80 | 1.05, 0.95 | 1.04, 0.98 |
| Moon, seas | 1.17, 0.86 | 1.03, 0.97 | 1.07, 0.98 |
| Callisto, dark ground | 1.26, 0.76 | 1.03, 0.94 | 1.11, 0.90 (half our tint) |

**4. Ice.** Pits and domes by White et al. 2025: they show from some 50 km under a low sun, faintly, as few pixels hold them. Rings of the largest basins now run past the edge to 1.9 radii, as Valhalla's.

**5. Shores** leave out three quarters of the finest relief, and lava finds its way into a crater only from a plain near its own level. Volcanic and desert worlds keep theirs.

**6. The veil** is 0.5 (0.75 before), worked out: a few decimeters of dust stirred into one or two metres of ice is a fifth of it, which hides as much as half a cover. `iapetus` in `testInputs.ts` has Iapetus's true size, weight and spin. Its test passes as it stands.

**7. The white line** on `seed-1/gen-p6-m2` was one of the bright cliffs of a moon with a dark trailing side, drawn on its leading side, where Dione has none, and as one smooth line. They now stand on the trailing side only, as strands in zones some 0.1 radii wide.

**Times**, largest map, run in turn with the starting commit: `seed-13/gen-p3-m3` 7.0 to 7.1 s (7.1 to 7.3), our Moon 4.9 (4.6), Callisto 2.3 (2.2), `seed-1/gen-p6-m2` 3.8 (3.7), `seed-1/gen-p3-m1` 5.7 (5.3): cratered rock and old ice are 3 to 7% slower, for what they now draw. In `npm run perf` cratered rock takes 3.1 s, old ice 2.2; only `continental` fails there (5.3 s), as before. **A test near its limit:** `generatedSurfaces.test.ts` has 30 s, and took 28 by itself on the starting commit on a slow day; it timed out once here until small maps were made faster, and passes now with little to spare.

**Still weak.** Great ray systems are fewer and fainter than Tycho's or Jackson's. Rays of small craters look like stars. Dark lava plains are still smooth. Mercury keeps a contrast well under its map's, some of which is shading. The bright ice of Callisto is neutral where its spectra have a trace of warmth.

### Step 9a notes: clouds, haze, air and the glint

**Built.** `weather.ts` works out a world's air over a day on a coarse grid (belts by spin, eddies, storms): for each place, where its air came from, and the wind near the ground. `clouds.ts` says what clouds a world has from its facts (`skyOf`) and draws them by looking noise up where the air came from. The sea's glint reads the same wind, on the real Earth too. The app draws the clouds as a shell, Rayleigh's light of the air over the ground, true-length cloud shadows, a limb by gas and pressure, and lava's light on clouds from below. **Clouds** in the Filters panel takes all that off generated worlds, and only then is the ground under a closed deck made. `npm run surfaces -- --clouds` draws clouds on the script's globes.

**Decisions.**

- Skies: none under 0.05 bar; water cloud over seas, closing between 12 and 92 bar; a dry world's deck between 2 and 92 bar; an orange haze where methane is over a tenth of the carbon dioxide and no oxygen burns it.
- Storms turn by hemisphere and by the way the world spins (`SurfaceInput.backwards`, from the saved spin: no generator change). A locked world has a bank of cloud under its star, and its clouds don't drift.
- The glint has a smaller, stronger centre in a wide skirt, and is held under what burns out. The cap of one Earth atmosphere on its reddening is gone: deep air now dims and reddens it, and veils the sea too, so it no longer looks like lava.
- The night side stays black: the limb's glow ends 5° past the terminator on generated worlds (15° before, as still on real ones).

**Deviations.** A cloud map has two bytes a pixel, not one: how bright and how much hidden. Air is drawn at 35% of its true depth (`AIR_SHOWN`), a choice for looks: at its true depth most worlds' ground pales away. Clouds off hides the air and limb too.

**Times**, largest map: clouds 0.7 to 1.4 s and weather 0.3 to 0.9 s, once per world, apart from the ground, whose times didn't change (`continental` 5.6 to 5.7 s in turn with the starting commit's 5.5 to 5.9). In a full `npm run perf`, `continental` (6.4 s), `molten` (5.1 s; 4.2 by itself) and the system browser's rows (5.7 ms each; 5.4 to 5.8 on the starting commit) were over their limits. `generatedSurfaces.test.ts` is at its 30 s limit on the starting commit as well (29 to 30 s by itself there, 27 to 31 here), and timed out in both full runs: it needs to be made faster.

**Still weak.** The wind's patches in the glint are faint. A dry world under some 10 bar of clear carbon dioxide looks blue, like a sea. The thickest rain cloud and a locked world's bank have little shape at noon. Clouds drift away from the coasts they formed on. `rain.ts` still gives fast spinners one dry belt, where the clouds have several.

**Open:** the night side's ice on locked worlds (black, a twilight carried by the air, or faint starlight), and how deep air is drawn.

### Step 9b notes: aurorae

**Built.** `model/surface/aurora.ts` says who has aurorae and works out the rings; `app/render/auroraMaterial.ts` draws them. Each pixel's line of sight is followed through the layer of air that shines, in two pieces from above and five at the limb. Three curtains hang in it, on lines a noise folds, with a soft veil round them; light a curtain gives to each piece is summed exactly, so thin ones don't break up. The real Earth, Jupiter, Saturn, Uranus and Neptune have them, by their measured fields.

**The rules.**

- *Who:* the `magnetic-field` trait and at least a gram of air to the square metre. The facts say nothing of a field under a hydrogen envelope, so giants, sub-Neptunes and Hycean worlds are taken to have one, as the four real giants do.
- *Size:* the field, worked out in `fieldStrength` (Olson and Christensen 2006 for rock, with a weak, tangled field past a local Rossby number of 0.12; Christensen 2009 and Reiners and Christensen 2010 for gas giants; Uranus's and Neptune's for the rest), against the star's wind (Johnstone 2015, slowing with age), gives how far off the wind is held, and a dipole's line from there comes down at the ring. Checks: the Earth's lies 66° to 68° from its magnetic equator, Jupiter's 11° from its magnetic pole, Saturn's 15° in the north and 18° in the south. A saved strength would replace `fieldStrength` alone.
- *Age:* not on the bodies, so it is read off the oldest ground in the system.
- *Poles:* from the seed; near the spin axis for most, at any slant for ice giants and slow rock.
- *Strength:* as the field and the root of the wind's pressure, with a giant's own spin added; drawn as its power 0.3, as the real ones span ten thousand to one.
- *Colour:* by the gases' shares; living worlds' oxygen outweighs the rest.

**Choices to look at.** They lie over the clouds, and shine over thick opaque air as well, being above it. On a generated world they go with the Clouds filter, as its air does; the real planets keep theirs. On Generic there are none, as an out for slow computers. A locked world's stay in the night, but their folds move. Folds take four minutes of game time to change, and never less than 14 s of the player's; they stop with the clock. Heights are true to within limits, but giants' curtains are drawn some times taller than life.

**Cost,** software rendering, a night-side pole filling the view, frames before and after, twice: the Earth 104 to 108 ms, then 161 to 172; `seed-59`'s `gen-p8`, whose ring is one of the widest, 63 to 64, then 133 to 135. Nothing is drawn, and next to nothing worked out, for a body without one, off the canvas, under 40 px across, or with its ring by day or behind it. On a real GPU it isn't measured: it goes on step 13's list for integrated graphics. `discard` saved nothing in software, `return` did.

**Still weak.** From right above little of the red tops shows. Giants' rings are plain: no spots of their moons, nor light inside the ring. A moon's ring takes no account of its planet's own field. Stars' winds are all as fast as the Sun's. Slow rocky fields come out stronger than Mercury's is.

### Step 10 notes: deposit sites and clues

**Built.** `sites.ts` gives every deposit a place, checked by `surfaceAt`, and `surfaceSurvey` lists it with the surface's features for the developer view (in the worker). New ground: `pale-crust`, graded salt with old shore lines and blown dust, a white fringe round small seas, brine that has come up through ice, a polar crater wherever the facts put ice in one, and frozen carbon dioxide on the coldest ground. The inspector's rows say how much of a world its seas cover, how far its caps reach, and the largest basins' sizes and ages; "Polar caps" is now "In craters near the poles" on worlds without air.

**What broke the user's rule, and where it went.** In the painter: how pale and warm the rock is (drawn by chance), how rusted and with which rust, dust on lava, what dirt lies in the ice, ice that never parted from its rock, iron in the sea, the light leaves catch, and a giant's stain, methane, haze and red storms. All are now in `makeup.ts`; the painter gets that and the layers, and can no longer reach a fact or the seed. What clouds are made of is in `skyOf`. `surfaceAt` gives the make-up and the heat of melt too. Salt went by the deposit's concentration, and pale highland was only a shade of the soil: both are layers now. The move alone changed no pixel of 94 worlds' maps; what has changed since is the new clues, and the shares of materials beside them.

**The rules.**

- *Salt* lies where the facts say water dried (`dried`), on wet worlds' inland sinks, and on small seas' shores, with or without a deposit. Under old ice it comes up in the youngest wide craters, or by cracks where there are none, and in stained pools on young ice over a brine deposit; not under jets' snow.
- *Pale crust* needs a magma ocean. The save says so only through what one leaves: rich aluminium ore, titanium-rich lava or lean rare earths.
- *A site may be buried.* Volcanic worlds' old seas and lava plains, and some on other kinds, lie under newer ground: the facts keep the deposit and not the place, so the site says `buried` and names a feature only if one is left.

**Deviations.** `SurfaceFeatures` has no `sites`: they take 0.1 to 0.5 s a world, at most about 2, and no map needs them, so they have a function of their own. For the same reason wet worlds' salt pans are listed only by the survey, by the ground as drawn: a list made from the coarse lie of the land named many that a lake, ice or lava covers.

**Still weak.** Pale crust is close in shade to common soil, and tells mostly by its edge against lava and dark ground. A salt pan in a crater still ends at the crater's crisp wall. Wet worlds' small pans show the ground's own cells close up.

**Open:** two clues still hang on a deposit, as no other fact tells of them: pale crust on an ore of a magma ocean, and stained pools on young ice on a brine deposit. Saving that a world once melted, and how salty its ocean is, would free them.

### Step 11 notes: look 2's material

**Made.** [look-16d-2.md](notes/look-16d-2.md), the user's page: 83 worlds of the Shortlist's 15 systems, each with facts to look for, whether its picture shows them, and room for remarks. [look-16d-2-findings.md](notes/look-16d-2-findings.md): faults worst first, with places, causes and sizes, for step 12. 24 sheets in `notes/look-16d-2/` (5.4 MB). The generator's guide is up to date. No code was changed.

**Verdict.** Of the 83, 41 tell their facts well, 26 partly, 8 weakly, 4 are hidden by cloud and 4 say something false. All 4 are dark ground under clear blue air, which reads as sea.

**Settled.** Lava and frost still look like stickers on ground without air or cloud; sand and thin ice mostly don't. No seams or pinched poles, and no jumps between the maps' sizes. Aurorae change slowly at normal speed and smoothly at ×100. The real Earth's clouds are too faint because their map is read as a colour: a mean cover of 23% comes out as 9%.

**Not judged.** Flicker at 60 frames a second, as software rendering gives only a few.

**Choices.** The user's page has two new questions of its own (Thiandi V under its deck; when the blotchy volcanic worlds are taken up). The scripts that took the pictures were for this once and aren't kept.

### Step 12a notes: air, clouds, light and heat

**What was wrong, and what was done** (faults by number in [look-16d-2-findings.md](notes/look-16d-2-findings.md)).

- *The real Earth's clouds (4).* Their map is an amount, and was read as a colour. No other real map is misread. The map's royal-blue sea is tinted in the material (`EARTH_SEA`), to match ours.
- *Dry ground as sea, mauve land (1, 3).* Three causes, three rules. Dust in the air (`airborneDust` in the make-up; mended below): Mars's under Mars's air, the Earth's over the Earth's seas, washed out by seas and rain, and none under the still air of a closed deck. Lava that has long lain under air is browner and lighter (`weatheredLava`). And the air's blue grows over land only to that of about one and a half Earths; over the sea, to twelve. The last is a choice for looks: the eye sees through a haze it knows, and a map can't.
- *Heat (10).* `shining(kelvin)` is the one curve, for melt, ground and hot giants, with no exposure for each world. By day glow and sunlight run together about the brighter of the two, so no day is darker than its night and there is no line between them. Provinces where flood lava runs now have open channels in their newest flow.
- *Marbled skies (7).* In dense air clouds are carried less far, and under a nearly closed sky the broad pattern shows, not threads. Decks take their shade from volcanoes (sulfur), heat and cold (frozen carbon dioxide); smog from its methane, tilt and spin, with a detached layer at the limb; sub-Neptunes from their haze (6).
- *Smaller ones (12).* Deep air dims the glint and no longer reddens it. Giants' small storms differ in size, length and tone, some are brown, and the great red one has a smooth edge and a pale rim. Pink aurorae are dimmer, as hydrogen's light is mostly beyond an eye (`visible`); giants' rings have uneven arcs. Cloud keeps nearer to its coasts, and `rain.ts` has several dry belts on fast spinners, from the function the clouds use. Wind patches are stronger.

**Not found.** The notch where an aurora's ends meet: nothing in the code is uneven there, and no picture showed it again.

**Sources checked.** Right: Johnstone 2015, Mamajek 2008, Reiners and Christensen 2010, Vidotto 2013, Zeng 2016 and 2017, Baker 2011 (the Moon's and Mercury's ring sizes), McGetchin 1973's exponent, Ridley 2016's dust (by Kok 2017), Dyudina 2016. What could not be checked is marked in the comments of `aurora.ts` and `craters.ts`; those of the clouds and winds were not all gone through.

**Still weak.** Hazes differ in pattern more than in colour. Many giants show no storm on the side one sees. Kriaka I's night is black though its day is 1,334 K: it is locked and has no air, so its night is truly cold.

**Times.** Maps take as long as before (continental still about 5.6 s, over its limit); clouds of closed decks some 0.2 s longer at the largest size, the others no longer.

**Second pass: too much dust, and flat melt.** Dust alone had taken the blue from Goda V, Raka IV and Monilla III. Halfway to the limb, the air over their land sends back 4 to 5 times as much blue as red without dust; the cap on blue leaves that as it was, and only dims it (by a quarter, nothing and a half); the dust brought it to 0.7 to 1.4. They have no lava, so its weathering did nothing there. Lava on dry worlds went the same way: under dust, not by counting it twice.

- *How much.* A dry Earth was given 1.2, which is the Bodélé's, the dustiest hollow there is. Whole deserts have 0.25 to 0.30 (Gkikas et al. 2022), so between Mars (0.5) and them dust falls a little with pressure. A dry world now holds 0.2 to 0.5, where it had 1 to 1.9.
- *Where.* At the limb it now lies as low as it does where it rains; on worlds with no seas it is mixed through the air, as on Mars. It is still one number for a world, not more over dry land than over wet.
- *Its colour* is the ground's: the Sahara's where nothing has rusted, ochre or red where it has, darker where the crust is.
- *The cap on blue* holds only for land seen from above, and lets go towards the limb.
- *Glow.* Still one curve, but above some 1,800 K it rises by a quarter power and no longer levels off, so hot melt keeps its swirls. It can't do everything: melt differs by only some 200 K on one world, and what the hottest gain in contrast, worlds of 1,500 K lose in brightness. Before step 12 each world had an exposure of its own, and both were stronger.

**Still weak after it.** Fadora VI (2,922 K) shows its swirls faintly, and the nights of worlds near 1,500 K are very dark: Kava I's glow is hardly seen.

### Step 12b notes: the ground

**Built** (faults by number in [look-16d-2-findings.md](notes/look-16d-2-findings.md)).

- *Lava (2).* A plain is some hundreds of flows (`plains.ts`), each with its own tone and age, the newer over the older. Shores fade by the lava's age, from a step to a wide margin where old ground stands out of it. A volcano's whole reach is one old, grey shield, with a few narrow, newer tongues; some last erupted from a crack. Away from tides 8% of the smallest shields are active, and more of the wide ones, where it was 35% of all: so there are fewer black flows and fewer lava lakes at night.
- *Ice ridges (5).* A drawn line is wider than a real ridge pair, so the same ice is spread as wide, and no slope is over about 6° before the maps double it. Lines wander, fade and pick up again, and half of them end at another of their age. They are 0.2 to 1.7 rad long (were 0.35 to 2.6), and more of them.
- *Frost (8).* Outside deep basins it goes by hollows and shaded slopes as well as the broad lie of the land, over a margin five times as wide. The share it covers still follows its deposit, by a level found with those in it.
- *Craters (9).* Terraces are arcs that drift and break off. Scars' rings are unevenly spaced, in arcs, and left out where a map is too coarse to hold them. Rays under a few pixels wide blur into a splash, on the largest map only round craters some six pixels in radius or less.

**Tried and put back.** Wrinkle ridges on lava: at their real height they can't be seen. Bent leads in the ice of locked worlds: no better, and some stood out more.

**Not done.** *Callisto's red:* our dirt has the colour of Hubble's spectra, and the 1.11 it was held to is from a map half tinted by us, so nothing was changed. *Mercury's contrast:* no rule found. Pale crust, the lone stained pool on `seed-2/gen-p1`, salt pans at crater walls and small pans close up.

**Deposits' places moved.** Of 911 on seeds 1 to 20, 85 changed (a few only in what lies on them): lava plains, crust and one basin by the new shores and flows (34), ice by the new lines and frost (51, nearly all on open ice that no feature marks). All but one keep their feature; `seed-11/gen-p2`'s basin salt went from under sulfur in one basin to the open floor of another.

**Giavos IV a** (`seed-3159/gen-p4-m1`), on the list to be left alone, keeps its craters, sulfur and vents, but its black flows are now mostly grey. The other worlds on the list look the same.

**Sources.** Checked in summary only: Dameron and Burr 2018 (Europa's ridges slope less than loose ice can), NASA's PIA01664 (their height and spacing). From memory: Hiesinger et al. 2011, Schaber 1973, Bertrand et al. 2018, the count of the Earth's volcanoes.

**Times**, largest map, best of four, before and after, s: continental `seed-75/gen-p3` 5.65, 5.72; volcanic `seed-6320/gen-p1` 4.15, 3.71 and `seed-4/gen-p1` 4.80, 4.96; molten `seed-289/gen-p2` 4.50, 4.46; cratered rock `seed-1/gen-p3-m1` 6.33, 6.45; old ice `seed-13/gen-p3-m3` 8.36, 8.44; young ice `seed-1711/gen-p8-m2` 2.96, 2.88. In `npm run perf` `continental` fails as before; in the one full run `desert` (5.01 s against 5) and the system browser's rows (5.10 ms against 5) failed too. Run alone, twice, `desert` took 3.5 and 4.3 s, and 3.4 and 3.7 on the code before; the rows' code wasn't touched, nor run again.

**Still weak.** Grooved bands on young ice still bead a little close up. Old lava shores can look blurred close up on small dark patches. Volcanic worlds are plainer from afar.

### Step 13 notes: performance

**No picture changed, and no deposit moved.** Proof: the bytes of every layer, colour map, slope map, glow, wind and cloud map before and after, 69 worlds of every kind at all three sizes and 1,200 worlds of seeds 1 to 80 at 64 wide, with the deposits' places on seeds 1 to 16; and 12 worlds' maps and clouds as the game's worker makes them, in chunks. All are identical, so `SURFACE_VERSION` stays.

**What was done.**

- *A world's ground is worked out once* (`sameWorld`). The worker gets a new copy of a world's facts for each map, so its rivers, sea level and winds were found again for each size and for the clouds. Cloud jobs also worked out features that they never used.
- *Lava's feeders* on battered rock were looked for among all flooded basins at each pixel; now only among those near it.
- *Ejecta* found the same blur again at each look; now once a crater.
- *Wet worlds:* belts and rifts that can't reach a place are skipped before their bends are worked out; the sea's level starts from places kept between worlds; a river point's row comes from a table.
- *Chunks* hand on the two rows that neighbours share.

**Times,** s. The cloud machine's speed swings by some 20% from run to run, so small differences mean nothing. The first two rows are all the maps of one world as the game makes them (three sizes and clouds), two runs of each; the rest are largest maps alone, the better of two or three.

| | Before | After |
| --- | --- | --- |
| All maps, continental `seed-75/gen-p3` | 11.1, 11.6 | 8.2, 9.3 |
| All maps, arid `seed-27/gen-p4` | 10.8, 8.8 | 6.0, 6.4 |
| Young ice `seed-13/gen-p3-m3` | 7.3 | 7.0 |
| Cratered rock `seed-1/gen-p3-m1` | 5.2 | 4.7 |
| Cratered rock with lava `seed-4/gen-p1` | 4.1 | 3.3 |
| Continental `seed-75/gen-p3` | 4.5 | 4.5, no real change |
| Volcanic, molten, desert, ocean, giants | 0.9 to 4.1 | no real change |
| Features of a wet world | 0.10 to 0.29 | 0.10 to 0.27; most 5 to 15% less |
| `generatedSurfaces.test.ts`, all of it | 31 to 34 | 29 |

**Targets missed.** In `npm run perf`:

- *`continental`* takes 5.7 to 6.8 s by run against 5 (before, 5.7 to 7.6). The built game's code is some 15% faster, about 4.5 to 5 s. Young ice stays at about 7 s in the game. No one thing is slow: on young ice craters take 24%, cells 16%, noise 16%, cracks and ejecta 6% each; on a continent the rivers' ground takes 16%, noise 13%.
- *The system browser's rows* take 5.3 to 5.9 ms against 5. It isn't the sprint's doing: the code from before the sprint takes 5.0 to 5.8 on the same machine in turn. The time is in the bodies' histories (`evolveBody` and its processes), spread over many small steps. Half of it is the first 200 rows, before the browser has compiled the code (5.5 ms, then 3.0). Nothing was changed.
- *Aurorae.* A view full of them takes 63 ms in software where the bare planet takes 12. Of the 52 added, about 10 go on covering the pixels and the rest on following the light through the noise, two lookups at each of three to six places. The one rewrite found that keeps every pixel (skipping the day side's angles) saved nothing, so the shader is as it was. Fewer places or a half-size picture would be faster, and would lose fine curtains. Hardware graphics are for the laptop test.

**What would meet them.** Two or three workers for the largest map, each making some of its rows, which already come out the same however they are cut: measured for the layers alone, with each worker preparing the world again, young ice takes 7.3 s with one, 5.6 with two and 4.2 with three; cratered rock 5.7, 4.3, 3.4; continental 4.7, 3.7, 3.5. Each costs some 50 MB and a busy core. That changes S16d-23, so it is the user's to decide.

**Frames and memory** (software rendering). `npm run smoke:perf`: median frame's work 15.3 ms, 95% under 26.5; `seed-4` close up 1.6 and 2.1. While maps are made, frames take as long as after: the view never stops. Graphics memory on High: a world close up 17 to 21 MB with its clouds; eight worlds visited 63 MB, seven 57. It grows by about 4 MB for each further world seen, as only the largest maps are limited to two; a new system frees everything (5 MB, the new one's own). The worker keeps the last two worlds' workings, at most some 70 MB, where it kept 55.

**Speed-ups turned down,** so as not to tie the maps to today's eye, exposure, sizes or globe:

- leaving out ground under a closed deck, heat where nothing glows, or any layer the picture doesn't use;
- working noise, cells or broad relief out on a coarse grid and blending between, which a closer view would show;
- fewer looks inside a pixel along sharp edges;
- single passes written by hand for one kind of world, or noise in WebAssembly.

**Where the code already mixes what a world is with how it is seen** (listed only; nothing was changed):

- `glow.ts`: the glow map holds brightness as an eye takes it (`shining`) and screen colours, not power by wavelength. The heat itself is in the layers (`temperature`, `melt`).
- `paint.ts`: `Band` has one value, `visible`; pixels are 8-bit sRGB, with the open water's share in their alpha, and some relief is painted in as shade.
- `slopes.ts`: slopes are stored at twice their steepness.
- `clouds.ts`: the cloud map holds how bright and how hiding a cloud is to an eye, with two colours, not water or optical depth; `Sky.opaque` means opaque to visible light, though radio and some infrared go through.
- `makeup.ts`: some of it is how bright, warm or red a thing looks (`crust.pale` and `warm`, `stain`, `redStorms`), not what is in it.
- `aurora.ts`: colours are red, green and blue, not lines, and `visible` is the share an eye sees.
- In the layers, `wear` partly stands for brightness (rays, new ejecta), and ridges are drawn wider than they are.
- `app/render/`: the air's strength (`AIR_SHOWN`) and its cap on blue, `eyeWhite`, and the brightness of aurorae are set for looks. There is no exposure as such.

**Closer views.** The layers' rules work at any width. A pixel costs less in a finer map, not more: 1.4 to 3.6 µs at 8,192 wide (4×), 1.0 to 3.6 at 16,384 (8×). So a tile of 512 × 512 is 0.25 to 1 s, and a whole globe at 4× one to two minutes. In the way: `surfaceLayers` makes whole rows, not a part of one; each new width prepares its world again (0.05 to 0.8 s); the finest things are craters, noise and belts, while rivers and coasts follow points of a fixed spacing; painting reads the whole map for its relief; and `surfaceAt` answers for 2,048 wide.

**Moving clouds.** Winds (`weatherOver`) and cloud (`startClouds`) can be called on their own, with no map of the ground. One more cloud map of the same world takes 1.1 to 1.4 s at the largest size, 0.3 at the middle one, and nothing for its winds, which are kept (0.25 to 0.9 s the first time). In the way: neither takes a time. A cloud is noise looked up where its air was hours before, so carrying it on for days would tear it to threads: two sets, each begun afresh in turn and faded into the other, would move without popping, as the aurorae's folds do. Storms would need to be born and die. A map every few game hours, faded into the next in the shader, fits the worker.

**The laptop test** ([laptop-test-16d.md](notes/laptop-test-16d.md)) is rewritten in three parts, with clouds, aurorae and how long maps take. It is still to be done, and it alone says how real graphics hardware does.

### Step 14 notes: docs, decisions and the whole suite

**Docs.** The architecture, features, interface and guides are checked against the code and brought up to date, with a new guide, [surface.md](../docs/guides/surface.md). Decisions 678 to 683 are in the log; those that wait for the user say so, and what was done meanwhile. [16d-questions.md](notes/16d-questions.md) lost its finished lists; no question changed.

**Look 2's page** has new pictures from the finished code, of the same worlds and views, and each of the 83 verdicts was looked at again: 47 worlds tell their facts well (41 before), 24 mostly or partly, 8 weakly, 4 are hidden by cloud, none says something false (4 before). No look was changed. Still odd: snow on Kesi V's mountains lies in even rows; Kava I's red night can hardly be seen; a few fresh black volcanoes look cut out (Cialuda III, Eileso I).

**Tests added,** as the plan asked for them and they were missing: worlds are the same after a save and load; the Moon and Callisto differ by their seeds alone; six close views in `screens.mjs`.

**"Done when", item by item**

| | |
| --- | --- |
| Every world of seeds 1 to 1000 has a surface, the same after a save and load | Yes: all 15,724, by a script run by hand (maps 32 wide, made twice). Tests hold it on fewer seeds |
| Two of a kind can be told apart | The test passes; **the user's judgement is to come** |
| Worlds match their facts | Tests pass |
| Thick air hides the ground, the toggle bares it | Yes, `surfaces.mjs` |
| Every deposit has a place, with clues drawn | Yes: 2,050 deposits on 40 of the 1,000 seeds. 18 lie buried (question 12), and two clues show only with their deposit (question 11) |
| No basin over the cap | Yes, on all 1,000 |
| Frame rate no worse, and the laptop test | **Not met.** The stress scene is no worse; close up on High a world costs about 30% of the frames in software (step 6b), and a view full of aurorae more. **The laptop test isn't done, so decision 640 isn't met** |
| Making maps never stalls a frame or a porkchop plot | Yes: step 13's measurements, and the jobs' tests |
| The suite passes | Yes, below; `perf` as it stands |
| Docs and decisions | Yes |

One test does less than the plan says: a frame's bearings are tested on 250 seeds, not 1,000.

**Checks.** `npm test`: 3,037 passed. Lint, build and format check pass. The full `npm run smoke`: all 17 files, `transfers` and `saves` among them, in 505 s. `npm run perf`: 24 of 25 passed; `continental` fails (5.6 s against 5). The system browser's rows passed this time, at 4.7 ms against 5; at step 13 they took 5.3 to 5.9, so they lie at their limit.

### Closing changes, part 1: aurorae, twilight and the Clouds filter

**Aurorae have their real brightness.** `Aurora.luminance` (`model/surface/aurora.ts`) is a ring's mean to an eye, in cd/m², in place of `visible`; `auroraShown`'s power law is gone, so ratios between worlds are the true ones.

- *From power to light.* The Earth's ring takes 17.4 GW a hemisphere in the mean of all weather (Newell, Sotirelis & Wing 2009), 1.7 mW/m². Electrons give 1.5 kilorayleighs of green light for each (measured: 1.73 and 1.23), and a kilorayleigh of green is 0.00019 cd/m². So the mean ring is 0.0004 cd/m². The observers' classes I to IV (1, 10, 100, 1,000 kilorayleighs) are 0.0002 to 0.2.
- *Other gases,* for the same power: nitrogen 0.08 of oxygen's light, hydrogen about 0.15, carbon dioxide 0.5, water 0.1, methane 0.05, rock vapour 1. The first two are worked out from measurements; **the last four are judgements.**
- *Jupiter's* was too weak: Galileo saw 80 to 300 kilorayleighs of visible light from above. `SPIN_POWER` went from 0.6 to 3.4 for it, giving 130, and Saturn 5. All worlds whose spin drives their ring gain with it.
- *Shared out by the shader.* What it sums up was measured from above over thirteen worlds and eight seeds (`meanSum`, good to 15%), so a ring's mean is right. Its folds are only about twice the mean; real arcs are narrower and brighter than that.

**Exposure** (`app/render/exposure.ts`). `AURORA_EXPOSURE` is `'night'` or `'day'`. The day's is each world's own daylight. The night's is a real photograph's: an aurora from the space station at f/1.4, a quarter of a second, ISO 6400, which by a light meter's rule puts 0.015 cd/m² at middle grey. It wasn't fitted to any look.

**Day side.** Whole rings are drawn, with no mask. The map's picture is exposed for the day, so adding night-exposed light to it would show aurorae in daylight. Instead each pixel works out the light behind the aurora in cd/m² (ground at 0.3 reflection, twilight counted) and adds film(behind + aurora) − film(behind) at the one exposure. By day that is nothing, at either exposure, and in twilight it fades by itself. Not counted: a companion star's light, a moon's, and city lights.

**What comes out.** At the night's exposure the Earth's common ring is 5 of 255 from above, a trace; nitrogen's and weak ones don't show; Jupiter's is faint. The strongest, on giants and hot worlds at some 200 times the Earth's power, **are as bright as before or brighter,** and that is what the numbers say. Storms, ten times and more the mean, aren't modelled.

**Twilight** (`twilight.ts`, `airHeight.ts`). There was something to replace: `DUSK`, `dusk` and a 15° wrap on real worlds' limbs, all for looks. Now `caught` says how much starlight air catches past sunset, by the world's radius in scale heights, and `skyLight` how much of it clear air sends down, with ozone. Ground, clouds, the air's light and the limb go by it, at the day side's exposure.

- *Against the Earth's:* 980 lux at sunset by geometry, 740 at sunset as seen, where some 400 is measured; 5.0 with the Sun 6° down, where 3 is. So **up to twice too bright,** as nothing but clear air is reckoned with, and still black on screen a few degrees into the night.
- *Titan's:* a tenth of full light at sunset, 1.6% at 12° down; its smog's scale height, 45 km, is measured (García Muñoz & Cabrera 2018).
- Most worlds gain a faint, narrow edge. It is wide on Titan, on a small moon with half a bar, under smog and on a hot sub-Neptune, whose air stands high beside their size. Worlds without air are as they were, and night-side ice shows no more than before.

**The Clouds filter** is now Settings → Developer → Hide clouds and air, off by default. It bares generated worlds as before and leaves the real Earth alone.

**Tests whose rule the user changed.** The filter's: the Filters panel now must not have Clouds, and "shows clouds unless turned off" is replaced by one for the setting. Aurorae: "draws stronger ones brighter, in a range an eye can follow" is gone with the power law, and new ones hold the brightness to measurements; "is not drawn when all its ring is in daylight" now asks only whether it is behind the body, and the smoke test checks that none shows by day. The smoke test counts a pixel as lit from 8 of 255, not 40, in all its three counts, as real aurorae are dimmer. `dusk`'s test went with it, replaced by `twilight.test.ts`.

**For the user:** which exposure, from the pictures; and whether aurorae should have weather, so that storms show now and then.

### Closing changes, part 2: old lava, cut-out flows and snow in rows

**Lava looks as old as it is** (`model/surface/lavaWear.ts`). Until now only active volcanoes were dark, and a flow at rest was painted nearly as pale as the ground. Now each flow goes by its years:

- *No air.* The black glass goes in some 3 million years (about 1 mm of rock worn away per million years, Hörz et al. 1975). The basalt under it stays dark. Impacts strew paler ground over it: a fifth in 3.3 billion years, a round figure from Li & Mustard (2003), less where little pale ground is left.
- *Under air.* It rusts: thousands of years at a bar, ten million in air like Mars's (**a judgement**), years above some 700 K (Filiberto et al. 2020). Dust buries it where dust settles, in 300,000 years under a sky like Mars's (Christensen 1986), on about two fifths of the ground (from memory).
- *Sulfur and frost* cover it as they do other ground, from 100,000 years on (**a judgement**).
- *Years.* A volcano at rest gets its last eruption evenly over the time since its ground was made, which is read from basins or crater counts. Active volcanoes are the same ones as before: 2,255 of 13,601 on the 157 volcanic worlds of seeds 1 to 100, tidal worlds counted.
- *Lava isn't bright for being new.* Young airless ground was drawn up to 1.8 times brighter, old lava with it. That holds for powdery soil, not for solid rock, so it is gone for lava and for ground whose crust turned over. **Those worlds are darker as a whole for it** (Usa I, Dani I).

**Cut-out flows** had five causes, all general: that brightening, which new lava alone didn't get; ends only 2% of a flow wide, and sides one pixel wide; tongues bent so far by noise that they closed into blobs; pale rims inside shields, where the count jumped from one age to another; and noise that didn't join up round a vent, which cut a straight line due west of each. A veil laid over two materials that share a pixel could also break off (`layOver`).

**Snow in rows** came from a rule that bared every slope of the drawn ranges, which are regular and some four times too wide, so that each crest and valley was a white line. Now at most 15% of a steep pixel is cliff, and slopes full in the sun lose up to 40% more (both judgements).

**Tests.** One rule truly changed: "are not one white sheet where they are cold: steep faces are bare" in `belts.test.ts` now asks that steep slopes in the sun be barer than shaded ones, and that shaded ones keep their snow. `lavaWear.test.ts` is new. No other number was changed.

**Deposits:** 36 of 911 (seeds 1 to 20) moved, none to another feature. 33 lie in lava plains, where the site sought is the one richest in dark rock, which now differs; the other 3 (an ice moon, a volcanic moon and a continental world) moved with the correction to `layOver`. **Time:** six worlds' largest layers took from 2% less to 7% more. In `npm run perf`, `continental` is over its 5 s as before (5.5 s); `desert`'s smallest map went over its 120 ms once (129), as the old code also did once in three runs, and else takes 66 to 73 ms.

**Still not right:** Cialuda III keeps one small dark patch and a dark wedge, soft now but odd in shape. Some of Usa I's small volcanoes look like splashes, and show more now that they are dark. Sulfur still ends in a stepped edge against some lava plains. On Osir I dust hides nearly all the lava.

### Closing changes, part 3: plain shapes for minor bodies

**Every asteroid, comet and dwarf planet, and every moon under the major-body mass (some 100 km in radius), is a plain grey lump** unless it has a map of its own. That goes for generated and real ones alike: no texture, no colour by kind. The shape is a fact of the body, worked out in `model/system/shape.ts` from its size, density and ID, and drawn by `app/render/minorBody.ts`. Nothing new is saved.

**How far from round** follows from sources, with nothing set by eye:

- *Small bodies* are broken rock: axes of 2 : √2 : 1 on average, as in laboratory impacts (Fujiwara et al. 1978), with a spread near that measured on Eros's boulders.
- *Lumps* of three to six round the body are as high as on six real bodies. Their heights were measured from NASA's shape models of Eros, Itokawa, Steins, Lutetia, Phobos and comet 67P.
- *Large ones* sink under their own weight, by the rule of Lineweaver & Norman 2010 ("The Potato Radius"): round from about 300 km for rock and 200 km for ice, sooner the denser.
- *Check.* The shortest axis over the longest, against 22 of the large asteroids of Vernazza et al. 2021: within 0.08 of the measured mean in each of three size classes. Nothing was fitted to them.

**Scale.** The volume, and so the mean radius, stays the body's own. Three things made sizes look inconsistent, and are changed:

- The 20 heaviest asteroids had a 6 px marker and the rest one of 4 px. All have 4 px now. (Where it goes, at a disc 6 px across, the lit part of a body is about as large.)
- Every body was a ball under one of a few shared maps, whose craters were as large on a comet of 1 km as on Vesta.
- Real ones were dark brown, generated ones bright and icy.

**Real bodies.** Only Phobos and Deimos have maps of their own among them, and they stay balls. The repository has no shape models. Ceres and Vesta had no maps of their own either, only shared ones, so they are plain too. Real asteroids follow the same rule as generated ones, so Bennu isn't its real spinning top. They have no spin axes in our data, so they lie flat to the ecliptic and don't turn, as before.

**What still goes by a ball:** clicks (the ends of a long body fall outside its disc), the target reticle, labels, and distances in the sim. A ship in rendezvous 500 m from the mean radius of a long body of several kilometres can be drawn inside its end. The camera keeps clear of the farthest point.

**Cost:** about 5 ms once for each body seen up close, and 300 kB on the GPU. Bodies under a disc of 1.25 px in radius are no longer drawn under their markers.

**Tests whose rule the user changed:** the tints by density of small bodies, the generic map on a body without one, and the marker's size by mass. New: `shape.test.ts`, and a check in the smoke test `textures`.

**Still not right:** a body casts no shadow on itself, so a hump on the night side can be lit. The marker is bluer and brighter than the grey body it turns into.
