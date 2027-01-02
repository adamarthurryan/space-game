# System Architecture

This document covers how the game is built. What the game does is in [features.md](features.md), the build order is in [milestones.md](../planning/milestones.md), and open questions and decisions are in [decisions.md](decisions.md).

## Technical constraints

- Purely client-side, browser-based. TypeScript, plain three.js for the map, React for the UI panels. Desktop browsers, with mouse and keyboard. React Three Fiber (R3F) hosted the map up to milestone 1 sprint 2 and was replaced with plain three.js at the start of sprint 3 (decision 90).
- **The simulation is independent of rendering.** Everything below `app/` is plain TypeScript with no React or Three.js, and can be unit-tested headlessly.
- **World state is plain data:** objects, arrays and typed arrays keyed by ID, with no class instances and no functions. Sim code is functions over that data. This makes saves a straight serialisation, and keeps the option of moving the sim into a Web Worker later (see [Threads](#threads)).
- **Reproducibility:** generation is seeded, so the same seed and generator version give the same system. Sim code uses no `Math.random` and no wall-clock time, so a world loaded from a save recomputes the same trajectories and event times on the same browser engine. Input replay is not a goal: saves store full world snapshots.
- **Scale:** the late game has hundreds of bodies, tens to hundreds of ships, and dozens of stations, at time warps up to ×10⁷. Anything that runs per object per frame must be cheap.
- **Integrated graphics** (decision 640): the game must be playable on a standard laptop's integrated graphics. Rendering features are measured there, or on software rendering, not only on a discrete GPU, and keep a cheaper fallback where they need one.

## Layered structure

The layers are in five groups, one folder each in `src/`. Lowest first:

```
src/
  foundation/   No game state: pure tools and data
    math/         Vec3 (float64), units, root finding, PRNG
    orbital/      Pure math: Kepler, SOI, Lambert, integrators
    content/      Game data as typed TypeScript: module types, resources, recipes, structures.
                  Imports nothing; importable from any layer
  model/        The state of the game, and how it advances
    system/       The solar system: star, bodies, orbits, spin, present-day worlds, deposits, rings, belts; later sites
    surface/      How each generated world looks: placed features, physical layers, maps of colour, slopes and heat, clouds, aurorae (sprint 16d)
    sensing/      What a telescope's sensors make of a world: light in real units, optics, CCD, heat, eye, exposures (sprint 16e)
    sim/          Clock, event queue, ships, stations, trajectories, nodes, thrust arcs, environment
    knowledge/ *  Survey: detection, orbit determination, assays
    economy/ *    Stockpiles, facilities, production, construction, crew, ecosystem & population
  generation/   What builds a starting state
    systems/ *    The procedural system generator: seed and parameters in, a `system/` model out
    scenarios/    Starting worlds: the sandbox (on the real solar system), the stress scene, generated systems, ships
  gameplay/     What the player does to the model
    planning/     Maneuver planning tools (impulsive & low-thrust)
    routes/ *     Logistics routes: route scripts, run with the planning tools
    game/         Player actions & their rules, saves, progression, win/lose
  app/          The browser
    store/        View state (zustand), world access, job worker
    render/       three.js: bodies, orbits, trajectories, overlays
    ui/           React DOM: panels, inspectors, timeline, screens

  * planned, no code yet
```

- **Dependency rule:** each layer imports only from the layers before it in this list, plus `content/`, so a group never imports a later group. Nothing outside `app/` may import React or Three.js. ESLint import rules enforce this (`eslint.config.js`).
- **The solar system and the game state are separate** (decision 524). `system/` holds what is true about the place, as generated. It never changes during play. `sim/`, `knowledge/` and `economy/` hold what changes, keyed by body ID: a body's geology says what deposits it started with, and the economy records what has been mined.
- **The system generator works without a game** (decision 525). `surface/`, in the same way, sees only `math/`, `orbital/`, `content/` and `system/`, never the generator: a surface is made from saved facts alone (S16d-18 in `planning/sprint-16d.md`). `sensing/` sees only `math/`, `content/`, `system/` and `surface/`: no ships, so a viewer's place is a plain vector. `systems/` may import only `math/`, `orbital/`, `content/` and `system/`: no ships, clock or world, so many systems can be generated, rated and offered before a run starts. Its working bodies, which evolve through the stages of a system's history, are private types; its last step converts them to the `system/` model.
- **The real solar system is a placeholder for play testing** (decision 526). It is scenario data in `scenarios/`, and nothing in `system/` or `systems/` is designed around it.
- **Rules that span layers live in `game/actions.ts`.** Every player action (`addNode`, `runTool`, `setAlarm`, `assignRoute`, `queueConstruction`, …) goes through it. It checks the rules that need knowledge of higher layers (for example, a transfer target's orbit must be known well enough), then calls into `planning/`, `sim/` or `economy/`. Lower layers never check those rules themselves.
- **Content as data:** ship module types and other game content are typed data files, separate from code that uses them (see [Content files](#content-files)).

Source layout, as built and as planned (`station.ts`, `thrustArc.ts`, `environment/`, `lowThrust.ts`, `progression.ts`, `rules.ts`, `recipes.ts`, `structures.ts` and everything in the layers marked * don't exist yet):

```
src/
  foundation/
    math/       vec3.ts, shadows.ts, units.ts, time.ts, roots.ts, rng.ts, pqueue.ts
    orbital/    elements.ts, kepler.ts, propagate.ts, soi.ts, lambert.ts, frames.ts, passages.ts,
                approach.ts, integrate.ts, sample.ts
    content/    types.ts, registry.ts, resources.ts, materials.ts, designs.ts, telescopes.ts, recipes.ts,
                structures.ts, modules/ (one file per module type)
  model/
    system/     body.ts, orientation.ts, shape.ts, record.ts, recordFacts.ts, testSystem.ts (test support)
    surface/    input.ts, features.ts, sites.ts, layers.ts, makeup.ts, paint.ts, slopes.ts, heat.ts, tint.ts,
                weather.ts, clouds.ts, airHeight.ts, aurora.ts, kinds/ (one file per family of world, and what they share)
    sensing/    light.ts, optics.ts, framing.ts, ccd.ts, stretch.ts, eye.ts
    sim/        clock.ts, events.ts, ship.ts, station.ts, fleet.ts, shipStatus.ts, target.ts,
                trajectory.ts, burn.ts, maneuver.ts, upcoming.ts, thrustArc.ts, proximity.ts, stack.ts, alarms.ts,
                environment/ (radiation.ts, solar.ts), world.ts
    knowledge/  detection.ts, orbitDetermination.ts, assay.ts, display.ts
    economy/    stockpile.ts, facility.ts, rates.ts, construction.ts, crew.ts
  generation/
    systems/    the staged generator (sprints 13 to 16c; companion.ts and lateStar.ts are wide binaries and red giants),
                and stats.ts: rows and statistics over many systems;
                evolution/ (stage 6: evolve.ts, state.ts, star.ts, processes.ts, rule.ts, rules/,
                presentDay.ts, smallBodies.ts, belts.ts, background.ts, rings.ts, replay.ts, deposits/ (chemistry.ts, past.ts, rule.ts,
                size.ts, place.ts, rules/: ices, rock, history))
    scenarios/  scenario.ts, generatedScenario.ts, stressScenario.ts, sandboxShips.ts, lunarMission.ts (test support), realSystem.ts,
                data/ (JPL tables, SBDB asteroids, the real belts, background groups and rings)
  gameplay/
    planning/   types.ts, path.ts, context.ts, burn.ts, basic.ts, plane.ts, hohmann.ts, transfer.ts,
                ejection.ts, aim.ts, lambertTransfer.ts, biElliptic.ts, porkchop.ts, tools.ts,
                rendezvous.ts, finite.ts, lowThrust.ts
    routes/     the route script and its runner (planned)
    game/       actions.ts, save.ts (and saveKit.ts, test support), progression.ts, scenario.ts, rules.ts
  app/
    store/      useWorld.ts, useView.ts, viewHint.ts, mapFilters.ts, shown.ts, toolDraft.ts, orbitKeys.ts, jobs.ts,
                jobProtocol.ts, jobTable.ts, jobWorker.ts, porkchop.ts, systemBrowser.ts, systemRecord.ts, useSensors.ts, surfaces.ts, surfaceJob.ts, surfacePacking.ts, surfaceCache.ts, surfaceDb.ts, surfaceFill.ts, idb.ts, saveDb.ts, saves.ts, keepSaves.ts, settings.ts
    render/     Scene.tsx (React host), MapRenderer.ts, stages.ts, mapFrame.ts, debugHandle.ts, previewTime.ts, projection.ts,
                precision.ts, picking.ts, pathPicking.ts, pathScreen.ts, screenDash.ts, trajectoryGeometry.ts, thrustRibbon.ts, burnTicks.ts,
                trajectoryMarkers.ts, trajectoryMaterial.ts, nodeMarkers.ts, NodeGizmo.ts, nodeGizmoMath.ts,
                soiRings.ts, ringObject.ts, orbitLineObject.ts, orbitFade.ts, encounterGhosts.ts, markerMaterial.ts, viewFilters.ts, targetReticle.ts, draftPath.ts,
                bodyStyle.ts, starMaterial.ts, shipStyle.ts, bodyTextures.ts, planetRings.ts, beltBands.ts, beltMaterial.ts,
                earthMaterial.ts, atmosphereMaterial.ts, haze.ts, shadows.ts, approachMarkers.ts, perfStats.ts,
                sensor/ (the sensors view's own renderer),
                layers/ (belts, bodies, orbits, SOI spheres, trajectories, the tool draft, markers, minor bodies,
                the approach ghost), input/ (camera,
                pointer), overlays/ (labels, declutter, trajectory markers), camera/ (controller,
                framing, camera stage)
    ui/         layout/, panels/, fields/, fleet/, alarms/, filters/, map/, timeline/, planner/, about/,
                menu/ (the game menu), systems/ (the system browser), sensors/ (the sensors view), dev/ (the performance overlay), keymap.ts, useMapKeys.ts, format.ts,
                useFormat.ts, parse.ts, theme.css, economy/, construction/, designer/
public/textures/  bodies/ and generic/ surface maps (WebP), CREDITS.md; made by scripts/textures/
scripts/systems/  report.mjs (`npm run systems`): the generator's statistics on the command line; fixture.mjs: writes the
                generator's baseline fixture
```

`scenarios/scenario.ts` builds the starting world for a scenario; `game/scenario.ts` holds the rules that run during it (goals, failure checks).

## Threads

- **The sim runs on the main thread.** The world is a single plain object. The clock advances it once per frame, before rendering. The renderer's frame stages read positions from it directly; React panels re-render from a world version counter (see [State management and persistence](#state-management-and-persistence)). Interactive work, such as recomputing the active ship's trajectory while a node is dragged, is a direct function call with no thread round trip.
- **Heavy, pure computations run as jobs in a Web Worker** (decision S8-19). `store/jobs.ts` `runJob(name, args, { onProgress, signal })` sends a named job and its plain-data arguments to the module worker `store/jobWorker.ts`, and resolves with the result. A job in `store/jobTable.ts` is three pure functions from `orbital/`, `planning/` or `generation/systems/`: how many chunks, one chunk, and the merge (`store/jobProtocol.ts`). The worker posts each chunk's result (typed arrays transferred, not copied), so the caller sees progress, and an aborted signal stops the job between chunks. One worker runs one job at a time. Where there is no `Worker` (tests), the same handler runs in process. Jobs:
  - the porkchop grid (one Lambert solve per cell, 8 departure rows per chunk);
  - the system browser's rows (one generated system per seed, 20 per chunk; `store/systemBrowser.ts`, S14-30);
  - the record of a loaded game's system (`store/systemRecord.ts`, S16e-7), as the generator's first run in a page can take over 50 ms;
  - generated worlds' own maps (`store/surfaces.ts`, S16d-23), made or read back from the disk cache, on a second runner with up to three workers of its own (sprint 16e), so that neither kind of work waits for the other. When a generated system is opened the rest of its maps are made there in the background (`store/surfaceFill.ts`, S16e-3); what the view asks for goes first. A job of a higher `priority` pauses the one running, which carries on after it: a world's first map never waits for another's largest. Clouds are a job apart from the ground (`surfaceJob.ts`), and what a world's sizes and clouds share is worked out once;
  - a generated world's features and deposit sites, for the developer view (`survey`, S16d-4), on the first runner;
  - later, if profiling shows the need: batch Lambert sweeps, batch trajectory recomputation and closest-approach searches.
- **The sprint 10 measurement** (S10-16 to S10-21, [planning/notes/performance.md](../planning/notes/performance.md)): **nothing moved to the worker.** The stress scene (100 ships, 500 asteroids) runs headless at ×10⁷ with `advanceWorld` at a median of about 2.5 ms, a p95 of about 6 ms and a maximum under 30 ms per frame, against budgets of 4, 12 and 50 ms, and a load (`rebuildDerived`) in under 0.1 s. The cost that was there was algorithmic (proximity searches between pairs that could never meet), and was fixed on the main thread: worker jobs would only have hidden it and made results arrive a frame late. Target-only rendezvous (S10-30) then removed most of the rest. `render/perfStats.ts` times each frame stage and layer, with counters from the sim, shown by the dev-only performance overlay; `npm run perf` checks the budgets.
- **Moving the whole sim to a worker** stays possible, because world state is plain data and the sim has no rendering dependencies. Sprint 10's numbers don't call for it; look again with the economy in milestone 3.

## Content files

Ship module types, and the other content the game reads, are **typed TypeScript data files** in `src/foundation/content/`. There is **one file per module type**. Each file exports an array of definitions, checked against its type with `satisfies`. TypeScript then checks the fields and the cross-references in the editor and at build time, with no parser or runtime schema library.

```
src/foundation/content/
  types.ts                # ModuleBase and one type per module kind
  registry.ts             # lookup by ID and by kind
  resources.ts            # raw and refined resources; defines ResourceId
  recipes.ts              # facility inputs → outputs
  structures.ts           # habitats and megastructures (Bernal sphere, O'Neill segment, …)
  modules/
    backbones.ts          # as built: mass and volume limits. Goes in milestone 2 (decision 605)
    engines.ts            # chemical, solid-core NTR, gas-core NTR, nuclear electric, …
    energy-sources.ts     # solar arrays, fission reactors, (fusion cores), batteries
    radiators.ts          # heat rejection capacity
    tanks.ts              # propellant and volatile storage, by stored resource
    cargo.ts              # holds for bulk and packaged goods
    crew.ts               # crew compartments, life support, storm cellars
    shielding.ts          # water jackets, HDP liners, magnetic deflection
    tools.ts              # survey instruments, mining rigs, harvesters, tug clamps
    facilities.ts         # station modules: refineries, factories, shipyards, docks, habitats
```

**Types:**

- Resource IDs are the keys of the `resources` object, so a misspelt resource in a recipe, propellant or material list is a type error.
- Every module type extends a **shared base type**, and adds only the fields its kind needs. Fields are added when the system that reads them is built (for example, landing capability flags arrive with landing).
- A module's family is its **`category`** discriminant (`'backbone' | 'engine' | 'tank'` so far), so `Engine.kind` stays the engine type. Units inside `content/` are fixed by convention: mass in kg, volume in m³, thrust in N, Isp in s; `sim/` converts where needed (decision 93).
- **Preset designs** (`content/designs.ts`) name a backbone, modules with counts, and an inert payload mass. A ship copies them when it is created, so changing a design never changes existing ships (decision 94).

```ts
// resources.ts
export const resources = {
  hydrogen: { name: 'Hydrogen', kind: 'refined' },
  'structural-metals': { name: 'Structural metals', kind: 'raw' },
  // …
} as const satisfies Record<string, Resource>;
export type ResourceId = keyof typeof resources;

// types.ts
interface ModuleBase {
  id: string; // unique across all module files
  name: string;
  mass: number; // kg, dry
  volume: number; // m³; will feed the structural mass (decision 605)
  materials: Partial<Record<ResourceId, number>>; // build cost, kg
  power?: number; // kW; negative = consumes (electric drives draw here)
  heat?: number; // kW of waste heat
  crewRequired?: number;
}

interface Engine extends ModuleBase {
  category: 'engine';
  kind: 'chemical' | 'ntr-solid' | 'ntr-gas' | 'electric'; // 'chemical', and 'ntr-gas' for the stand-in mothership (S13-33)
  thrust: number; // N
  isp: number; // s
  propellant: Partial<Record<ResourceId, number>>; // mass fraction of each propellant, summing to 1
}
```

Every maneuver node is flown as a finite burn at the ship's full combined thrust (decision 443), so a burn's duration follows from thrust, Isp and the ship's mass; nothing about it is stored on the engine. Thrust arcs for low-thrust engines (milestone 3) are a separate plan item. Whether a drive needs external power follows from its `power` field.

Example entry in `modules/engines.ts`:

```ts
export const engines = [
  {
    id: 'ntr-solid-small',
    name: 'Solid-core NTR (25 kN)',
    category: 'engine',
    kind: 'ntr-solid',
    mass: 2300,
    volume: 9,
    thrust: 25000,
    isp: 900,
    propellant: { hydrogen: 1.0 },
    heat: 1200,
    materials: { 'structural-metals': 1800, fissiles: 40, 'precious-metals': 5 },
  },
] as const satisfies readonly Engine[];
```

**Checks:**

- Type checking covers field names and types, and resource-ID references.
- A Vitest content test covers what types can't: IDs unique across all files, module-ID references in structures, and sanity checks (positive mass and volume, non-empty propellant for engines that need it). It runs with the rest of the test suite.
- Content edits hot-reload in dev like any other module.
- `registry.ts` builds the read-only lookups: `registry.engines`, `registry.byId(id)`, and so on.

**Adding a module type:** add a file in `modules/`, a type extending `ModuleBase`, and a registry entry. Code that reads module stats should use the shared base fields where it can, so a new type often needs no other code changes. That code includes design validation, derived stats, the power and heat balance, and the designer UI.

**Saves** store module IDs, not copies of the definitions. So a balance change to a content file applies to existing saves.

## Units, precision and rendering scale

- **Units:** `km`, `s`, `kg`, `km/s`, `kW`, `mSv`. Time is seconds from the scenario epoch, as a float64 `number`.
- **Precision:** a solar system spans ~10¹⁰ km, but docking happens at a few hundred metres. Float64 is enough, as long as relative positions between ships are computed in a frame local to the pair and not from heliocentric positions.
- **Camera-relative rendering:** the GPU is float32. The scene's axes are the world axes in km, and its **origin is the camera focus point**: every frame, positions minus the origin are computed in float64, _then_ converted to float32 (`render/precision.ts`), so nothing on the GPU holds a world position. During a refocus the origin moves between the two bodies, both evaluated at the current `t` (decision 77).
- **Depth:** a logarithmic depth buffer with fixed near (1e-3 km) and far (1e13 km) planes; every custom shader includes three's `logdepthbuf` chunks (decision 78).
- **Orbit lines:** a body's orbit is drawn around its parent, resampled from its mean elements at `t` every frame in float64 and starting at the body, so the body always sits on its line (decision 80). Ship trajectories are drawn relative to the **reference frame body**, not the camera's focus: `useView.frame` is a fixed body or the active ship's parent (followed across SOI changes), resolved each frame by `resolveFrameBody` (`render/mapFrame.ts`) into `ViewSnapshot.frameBodyId`. Each point is expressed in that frame at its own time, and written through the same float64 → float32 path (decisions 107, 153–155). Trajectory markers, node glyphs, the gizmo and the encounter ghosts use the same frame.
- **Display scale:** bodies are drawn at true size when close, with a minimum screen-space size. Zoom is logarithmic. Minor bodies use instanced rendering, and their orbit lines are only drawn on demand.

**Rendering conventions** (plain three.js; decision 90):

- **The sensors view has a renderer of its own** (sprint 16e): see [The sensors view](#the-sensors-view).
- **One renderer, one loop, for the map.** `render/MapRenderer.ts` owns the `WebGLRenderer`, the scene, the camera, a `ResizeObserver`, the map input listeners (`render/input/`) and the `requestAnimationFrame` loop; but for the sensors view's renderer, it is the only place in `render/` that reads the wall clock. `render/Scene.tsx` is the only React component apart from the DOM overlays: it creates the renderer in an effect, disposes it on unmount, and renders the label and trajectory-marker overlays (decision 91).
- **Frame stages** run in the order of `STAGES` (`render/stages.ts`) and share a per-scene `MapFrame` of plain arrays (`render/mapFrame.ts`), allocated once per body system: the clock, body world positions, ship world positions, the camera (which sets the origin, and may follow a ship), the projection of every body and ship to the screen, the scene layers, then the labels and trajectory markers (decisions 84, 92). The clock stage runs `advanceWorld`, which handles sim events, before all render updates. The ship arrays are reallocated only when the set of drawn ships changes.
- **The map is drawn at the view time** (decisions 144–146, 151): `frame.t` is the preview time during a preview, and the clock's `t` otherwise (`frame.now` is always the clock's). Bodies, orbit lines, ships, trajectories, node glyphs, the camera, framing and plane snapping all use `frame.t`. Ships are placed from their **trajectory** at that time (`shipPointAt`), not from `ship.orbit`, so a previewed ship is past its nodes and SOI changes, around the right parent; a ship whose trajectory doesn't reach it isn't drawn. Trajectories are drawn from `frame.t` on, and during a preview the route flown since now is drawn faded. Map editing is off in a preview.
- **Layers** are classes (`render/layers/`: bodies, orbits, SOI spheres, trajectories, the open tool's draft path, encounter ghosts, markers, drawn in that order) with `update(frame, view)`, an optional `sync(world)` called when the store version changes, and `dispose()`. One layer per kind of object (all bodies, all orbits, all trajectories), iterating the world, rather than one object per entity. A layer rebuilds its three.js objects only when the set of entities changes, never per frame.
- **Filters** (decisions 209–211): the renderer computes `visibleSet` (`store/mapFilters.ts`) when the world, the filters, the focus, the selection or the active ship change, into `frame.bodyHidden` and `frame.shipHidden`. A hidden body gets no disc, sphere or marker in the projection, so nothing draws, labels, picks or is occluded by it; a hidden ship isn't in the drawn set. The layer toggles reach the layers in the `ViewSnapshot` (`layers`, and the Trajectories filter resolved to `trajectoryShips`).
- **Logic stays out of three.js:** projection, picking, decluttering, fades, framing and the camera controller are pure TypeScript modules, tested headlessly; the layers and the renderer only apply their results to three.js objects.
- **Picking is screen-space** (`render/picking.ts`): from the projection stage, the nearest node glyph within reach, then the nearest drawn ship marker within reach, **even when it is dimmed behind a nearer disc** (ships beat bodies, sprint 12), then the nearest disc under the cursor, then a label (a merged label's "+N" part is a target too), then the nearest body marker within a pixel radius (decisions 82, 110, 126). `pickShipsAt` lists every drawn ship marker under the pointer, for the UI's chooser when there is more than one. Where nothing is picked, the active ship's projected path gives the ghost node (`render/pathPicking.ts`), and last `pickPath` finds the nearest drawn trajectory within `PATH_PICK_PX`, which selects its ship. The trajectory layer records each drawn piece by reference (its own float32 scene vertices, no copy) and `render/pathScreen.ts` projects them into `frame.pathScreen` (ship ids, offsets, counts and one shared `xy` array, grown, never shrunk) only when a frame's first pick needs it, so a frame without a pick pays nothing. Paths don't know occlusion: a path in front of a disc picks the body. The `contextmenu` handler checks the ghost first, for its own menu (a `path-time` context target). Map input uses DOM listeners on the canvas. The node gizmo's handles are real meshes, hit with a `Raycaster` from the same listeners, which claim gizmo and node drags (`stopImmediatePropagation`) before the camera input sees them (decision 127).
- **Bodies** (`render/layers/BodyLayer.ts`, sprint 8b): each sphere starts flat in its surface tint and takes its equirectangular map from `public/textures/` the first time its disc is 6 px across (the Sun's at once), through one cache per renderer (`render/bodyTextures.ts`) that loads each URL once and keeps it. A body with no map of its own takes a generic map by type, tinted. In a generated system (S13-29) a star's colour comes from its `StarInfo.temperature` (`bodyStyle.ts`: a blackbody colour over the Sun's, so the Sun keeps its own), a generated star borrows the Sun's map, multiplied by that ratio and greyed for hotter stars (`render/starMaterial.ts` patches the map lookup), and the point light takes the star's colour. Generated planets' and large moons' looks come from their present-day surface and air, `Body.world`, which the save keeps (sprint 15, S15-33 to S15-35): `bodyStyle.ts`'s `worldSurface` picks a generic map and a tint by `world.surface` and `world.temperature` (a gaseous planet's map by its mass: gas giant, ice giant or, under 10.5 M⊕, a sub-Neptune), and `worldAtmosphere` the shell's colour by the main gas, with a haze in thick air; no air, no shell. Nothing runs the generator again for the map. Since sprint 16d that is the fallback, with Surface detail on Low: otherwise each generated planet and large moon wears maps of its own (`render/surfaceTextures.ts`; see [Generated surfaces](#generated-surfaces)). Three generic maps are in colour (ocean, continental, lava) and are multiplied by a near-white instead of the tint. Every frame a sphere is turned to its body-fixed frame at the map's time (`model/system/orientation.ts`: local +Y on the IAU pole, +X on the prime meridian at W(t)), so it spins, also in a preview. Rings (`render/planetRings.ts`: Saturn's on their own map, others on a strip made from the planet's ID), Earth's clouds and the atmosphere shells are children of their sphere. Rings are unlit materials: a flat sheet has one brightness all over, so `lightRings` works it out once a frame instead of for each pixel (S16b-65). Each companion star adds a dim `PointLight` (decision 655). Belts are flat additive bands drawn before everything else (`layers/BeltLayer.ts`). Two things are added to the Lambert shader where a body has them (`render/bodyLight.ts`, sprint 16d): airless loose ground scatters light as dust does (Lommel-Seeliger where it is dark, near Lambert where it is bright ice), and open water mirrors each star (Cox and Munk's sea slopes), by a water mask in a generated map's alpha or by the colour of the real Earth's map. Earth's night lights (`render/earthMaterial.ts`) and hot ground's glow (`render/glowMaterial.ts`) patch the same shader, all through `render/shaderPatches.ts`, and the atmosphere shells are an additive `ShaderMaterial` (`render/atmosphereMaterial.ts`) that reads the Sun's direction and the body's centre in view space before each draw. Aurorae (`render/auroraMaterial.ts`, from the facts of `model/surface/aurora.ts`) are two bands of an additive shell round the magnetic poles, whose shader follows each line of sight through the shining air; they are left out by day, behind the body, on small discs and on Generic. The whole folder is about 4.7 MB.
- **Trajectory lines** use one `ShaderMaterial` (`render/trajectoryMaterial.ts`, with the logdepthbuf, tone-mapping and colour-space chunks). The planned path after the first node is dashed from a per-vertex `lineDistance` in px computed on the CPU (decision 124, changed in sprint 12): each vertex carries its **arc length in space** from the polyline's first sample (`SegmentPolyline.arc`), and `steadyDashDistancesInto` (`render/screenDash.ts`) scales it by 2^level px per km, where the level is the whole log2 of the screen scale at the piece's geometric-mean vertex depth, kept per piece until the scale is 0.65 octave away. So the dash pattern is fixed to the path while the camera follows a ship or time passes, and re-lays only once an octave of zoom or depth; the period on screen is 14 px within a factor of about 1.6. (Laying dashes out by screen length, as before, made them crawl and strobe whenever the camera moved.) The tool draft uses the same. A burn's ribbon (`render/thrustRibbon.ts`) is decimated on screen before it is built: a point closer than 3 px to the last one kept is dropped (`decimateOnScreen`), so sub-pixel integrator steps don't fold the ribbon's edges; `frame.paths` gets the same polyline.
- **Bodies on screen:** true-size spheres, a fixed-size marker below 3 px of disc radius, and a body within 6 px of its parent's centre merges into it (decision 79). **Ships** are 7 px triangles in their palette colour; a ship near its parent's centre merges the same way unless it is focused or selected (decision 110).
- **Labels are a custom DOM overlay** with priority decluttering, positioned every frame by the labels stage (decision 83). Ship labels rank below dwarf planets and above moons; a ship label that would overlap its parent's merges into it, one pick target per name (decision 168). Trajectory marker texts are placed after the labels and give way to them (decision 109). Overlays behind a nearer body's disc are dimmed, through the shared test in `render/occlusion.ts` (decision 166).

## Celestial bodies

- **World frame:** heliocentric, ecliptic and mean equinox of J2000 (the frame Horizons calls "ecliptic"). The Sun is the root, fixed at the origin. Every body frame is non-rotating and parallel to the world frame, so changing frame is a translation of position and velocity (decision 54).
- **Time:** sim time `t` is TDB seconds from the scenario epoch, which is stored as a Julian date (`epochJd`). There is no UTC (decision 55).
- A **body tree**: star → planets → moons (`system/body.ts`). A body stores `mu` (GM, not mass), its mean radius, an atmosphere height, its orbit relative to its parent, and its spin pole and prime meridian. `buildBodySystem` derives `major`, `soiRadius` (Laplace: `a·(m/M)^(2/5)`) and `childIds` once and stores them, so a `BodySystem` is plain, self-contained data (decisions 62, 63, 69).
- **A second star** (sprint 16b, decision 651) is an ordinary major body of class `'star'`, a child of the root with `star` info, on rails like any other. Laplace's formula fails for masses alike (for equal masses it reaches the main star), so a non-root star's SOI is the smaller of Laplace's and its **Hill radius at periapsis**, `a(1−e)·(m/3M)^(1/3)` (`hillAtPeriapsis`). No other body's SOI is capped. The main star stays fixed at the origin: its drift about the barycentre and the companion's tidal pull are ignored, as all n-body terms are. Anything that bounds a body's speed uses `peakOrbitSpeed`, not the parent's μ alone, and nothing may assume one star.
- **Rings and belts** (sprint 16b, decision 654) are plain data on the model, saved with it: `Body.rings` (planets only: edges, bright or faint, make-up, mass, optical depth) and `BodySystem.belts` (each a region round a star, with its mass, counts by size, mix and typical e and i; `buildBodySystem`'s third argument). Neither has any effect in the sim. The real system's are in `scenarios/data/`. `BodySystem.background` (sprint 16c, decision 676; the fourth argument) holds the asteroids outside the belts in the same way: groups of `drifters`, `trojans` (each with its planet) and `scattered` bodies.
- **A generated body's present day** (`Body.world`, `WorldFacts`; decisions 636 and 657) is plain data, saved with it: surface, temperature, air by gas, ice, ocean, volcanism, life, and since sprint 16c the surface's age, `cratering`, `traits` and what is `ongoing`, and since sprint 16d what its surface is made from (see [Generated surfaces](#generated-surfaces)). `WORLD_TRAITS` and `ONGOING_PROCESSES` in `system/body.ts` list what may be there, in the order it is shown. Nothing in it changes during play. The real system's bodies have none.
- **Major vs. minor:** a body under 10¹⁹ kg is **minor**. Minor bodies have no SOI, so patched-conic frame switches never involve them. They are treated as rendezvous targets, like ships. This keeps SOI checks cheap with hundreds of asteroids (decision 61).
- **Orbits on rails:** a body's orbit is a set of **mean elements**: elliptic elements at `t = 0`, a mean motion `n` and optional linear rates for `a`, `e`, `i`, `Ω` and `ω`, relative to a reference plane given by its pole (the ecliptic if absent). The state at `t` comes from the elements at `t` through Kepler's equation (Newton's method). Its velocity uses `μ_eff = n²a³` plus the rates' contributions, so it is the derivative of the position (decisions 58, 59).
- **Position at `t`:** world position = the sum up the tree. A state is moved between body frames through their **lowest common ancestor**, so Earth ↔ Moon never touches heliocentric magnitudes. There is no n-body perturbation (decision 64).
- **Ship orbits** are propagated with universal variables, for any conic (decision 65). `orbital/elements.ts` converts between state vectors and elements that use the semi-latus rectum and the true anomaly, so one type covers ellipses, parabolas and hyperbolas (decision 66).
- **No Lagrange points:** patched conics can't reproduce their dynamics, so an object "at an L-point" on rails would behave in ways that don't match real L-points. They are left out of the game (decision 298). If they return, it would be with a restricted three-body model, not patched-conic rails.
- **Real-system data** (`scenarios/realSystem.ts`, for epochs from 3000 BC to 3000 AD): the planets from JPL's "Keplerian Elements for Approximate Positions of the Major Planets", Tables 2a/2b, evaluated at the epoch (decision 56). Earth sits on the Earth–Moon barycentre's orbit, about 4,700 km from the true Earth, and the Moon orbits Earth (decision 57). Moons come from JPL's planetary satellite mean elements, used as given (decision 71). Physical data and spin come from JPL, DE440 and the IAU (decisions 62, 69). The source tables are typed data files in `scenarios/data/`, transcribed verbatim in their own units (decision 68).
- **Asteroids** (decisions S8-20 to S8-23): 500 real asteroids from JPL's Small-Body Database, as bodies around the Sun, 499 of class `'asteroid'` and Ceres as a dwarf planet: 30 curated ones, and since sprint 10 (S10-16) the largest of the main belt, the brightest near Earth and more Jupiter trojans. The sandbox has 531 bodies in all: osculating elements at their epoch, used as mean elements with no rates; μ from SBDB's GM, else the diameter at 2.0 g/cm³. The major/minor threshold applies as to any body, so 19 of them and Ceres have SOIs. They are drawn as minor-body markers, with orbit lines only for the focus, the selection, the hovered body and the target (or with the Asteroid and comet orbits layer).
- **Accuracy is not a goal:** the game needs a plausible solar system, not an ephemeris. Comparisons with Horizons catch implementation errors, and some moons drift from their real positions (decisions 60, 70, 71).

## Generated surfaces

How a generated planet or large moon looks is worked out from its saved facts, in `model/surface/` (sprint 16d; decisions 678 to 683; a guide is in [guides/surface.md](guides/surface.md)).

- **From facts alone.** `surfaceInputOf(system, id)` takes from the saved system all that a surface may read: the present-day world, its deposits, its size, spin and star. It never sees the generator or a body's history. What it needs is therefore on `WorldFacts` and `Cratering` (since `SAVE_VERSION` 8): a `seed` for everything placed by chance, the seas' or ice's depth and cover, the polar caps' edge, traces of dried seas, the dated basins and the share under lava. The same save always gives the same world.
- **What a world is stays apart from how it is seen** (decision 683). First come placed **features** (basins, seas, volcanoes, caps, storms), then **physical layers** over the sphere (height, kinds of ground, wear, temperature, molten rock) and a **make-up** for the whole world (what its rock, dust, ice, sea and air hold). Whatever a player could find out is decided there. Only then does `paint` turn them into colours, as one reading for one kind of eye. Other detectors, wavelengths, filters and exposures would be other readers. The [notes on step 13](../planning/sprint-16d.md#step-13-notes-performance) list where the code still mixes the two.
- **On the globe, not on a map.** Features have places, sizes in km and shapes defined at any width, and noise is sampled on the sphere: no seam, no pinched pole, and a small map is the large one with less detail. So closer views can follow.
- **Maps** are made in a worker of their own (see [Threads](#threads)), at 128, 1,024 and 2,048 pixels wide, asked for as the disc passes 6, 48 and 500 px across. They are kept in memory until the system changes, the largest for two worlds only. All of a system's are made in the background when it is opened. They are not in a save, but the last 5 systems opened have theirs, and their records, in a **disk cache** (`store/surfaceCache.ts`, S16e-3, S16e-6): an IndexedDB database of its own, in a storage bucket that the browser may clear where there are such (Chromium browsers), about 64 MB a system when every map is there, packed in the worker. Another version of the generator or of the maps empties it. It is never needed: whatever fails, maps are made live. A map is colours, with the share of open water in the alpha for the glint, and where there is any the ground's slopes, its heat (from which the glow of hot ground is drawn) and the wind over the seas.
- **Clouds** (`clouds.ts`, on the winds of `weather.ts`) are apart from the ground, drawn as a shell of their own. Thick air hides the ground, whose map is then not made until the developer setting that hides clouds and air bares it (decision 681). They don't change during play, but drift.
- **Air, cloud shadows, glint and glow** are drawn in the shaders of `render/` (`bodyLight.ts`, `cloudMaterial.ts`, `atmosphereMaterial.ts`, `glowMaterial.ts`), from the same facts.
- **A deposit's place** is worked out by `surfaceSurvey`, never stored (decision 680). It may lie buried under newer ground.
- **What it costs.** A largest map takes about 1 to 5 s of the worker, up to 7 on battered young ice, and never holds up a frame. Graphics memory is 17 to 21 MB for a world close up, and about 4 MB for each further one seen. Surface detail (Low, or Medium, the default) is the way out for slow computers (decision 640), which a test on integrated graphics has yet to confirm.

## The sensors view

What a telescope on a ship sees (sprint 16e; decisions 692 to 703). How each part works is in [world-rendering.md](guides/world-rendering.md#the-same-worlds-in-real-units-the-sensors-view), and how it looks to the player in [interface.md](interface.md#sensors-view).

- **The rules are in `model/sensing/`,** pure and in real units: a star's light on a body and what it sends back or gives off, the optics' blur and halo, electrons and noise by the camera's real pixels, the automatic exposure (`auto.ts`), exposures in game time (`stack.ts`), smear, the stretch, heat, and the eye. It imports only `math/`, `content/`, `system/` and `surface/`. It knows no ships, no clock and no screen: a viewer's place is a vector, and times are seconds since an exposure began. The telescopes, sensors and filters are data (`content/telescopes.ts`), each telescope's figures with their source.
- **A second renderer** (`render/sensor/SensorRenderer.ts`) is made when the view opens and freed when it closes, with a WebGL context and a loop of its own. It draws the same bodies through the map's own materials with an option, `real`; without it they draw as ever. Meanwhile the map stays mounted and draws nothing: `MapRenderer.runHidden` only runs the clock. So one renderer draws at a time, and only the map's advances the game.
- **A picture** is 1,024 pixels high at every size of window: the scene in half-floats as W/m²/sr, for three bands or for heat; the optics; points; electrons, noise and the full well; then the stretch. The eye takes the light after the points instead. Each body has a camera and a depth range of its own, and is put over what is farther.
- **The exposure's clock is the game's.** `SensorRenderer.expose` is the only part that looks at it: it begins an exposure, adds the light of the game time since the last picture, or leaves it as it is. Whatever passed between two pictures is one slice of light, so the count doesn't depend on the computer's speed or the warp: a slow computer adds fewer and longer slices. A pause holds it. The sum is the renderer's, in float32s, and isn't saved: an exposure ends with the view. The eye goes by real seconds instead.
- **State** is in `store/useSensors.ts`, apart from `useView`, and dropped with the world. The renderer writes back what it measured at most four times a second.
- **Shaders have twins** in TypeScript, and `test/smoke/shaders.mjs` compares the two, and holds the map to six recorded pictures.
- **What it costs** was measured in software rendering only: some 0.4 s for a picture, more with smear or thick air. A picture that takes over 50 ms is followed by a rest as long, so that the panels answer. No figure has been taken on a graphics card.

## Ships, stations and stacks

- A ship or station is **a set of module instances** (as built, plus one backbone), each referencing a content definition by ID, plus stockpiles, crew and (for ships) a trajectory plan.
- **No caps:** as built, a backbone carries a maximum mass and volume. In milestone 2 it is replaced by a structural mass derived from the ship's size and thrust (decision 605). Later, capability checks (thrust and structure for the gravity, landing gear, landing-incompatible modules, aerodynamic envelope) decide whether a design can land or fly in an atmosphere.
- **Derived stats** are computed from the modules and the current stockpiles, and cached until either changes:
  - dry, wet and structural mass, thrust and Isp per engine, Δv;
  - power and heat balance;
  - shielding factor.
- **Targets** (`sim/target.ts`; decisions 224–231): `Ship.target: { kind: 'body' | 'ship'; id } | null` is sim state, saved with the world, set only for the active ship from the UI. `targetRelative(world, shipId, t)` gives distance, relative velocity and range rate in the frame of the common ancestor of the two parents, never from heliocentric magnitudes; a ship target is placed from its trajectory, so the values hold in a preview. A ship's destruction clears every target naming it.
- **Stacks** (`sim/stack.ts`; decisions S9-11 to S9-15): docked ships form a stack that propagates as one object with summed mass, **flown by the ship that docked**: its plan, engines and tanks fly the stack, at the stack's total mass. Stacks are **flat**: `Ship.dockedTo` names the stack's **root** (`null` for the root itself) and `dockOrder` the order the members joined in. Members have status `'docked'`: no trajectory, no plan, no events; they are drawn and placed at their root. `ShipStatus` is `'coasting' | 'docked' | 'anchored' | 'destroyed'`, and code asks `isFlying` (coasting: has a trajectory, can plan) or `isAlive` (not destroyed) rather than comparing statuses. A flying root may be **burning** (`isBurning`: its current segment is a thrust segment, `ship.burn` set); docking, undocking and arming wait for either side's burn to end (decision 456).
  - **Docking** A with B (`dock`): B's whole stack (B's root, if B is a member) joins A's, after A's members. A's orbit becomes the **mass-weighted** state of the two stacks at the docking time (momentum is conserved), A's later nodes are kept and its trajectory is recomputed at the stack's mass; members' plans and their plan-item alarms are deleted, and a target now in A's own stack is cleared.
  - **Mass and Δv** (`stackStats`): the total mass is the members' summed wet mass; engines, Isp, mixture and usable propellant are the root's; Δv and acceleration are at the total mass. `planBudget`, `budgetAt` and `burnPropellant` take the rest of the stack's mass (`stackExtraMass`).
  - **Undocking** (`undock`, active ship only in the UI) adds **no impulse**: every ship involved gets the stack's state exactly, so they fly the same path and stay in rendezvous until one burns; the undocking ship targets the root it left (the new root, when it was the root), S10-30. A member leaves with an empty plan; a root leaves with its plan and the first-docked member roots the rest.
  - **Anchoring** (S9-14): docking with a minor body makes the root `'anchored'` (`anchoredTo`), on the body's rails, with no trajectory and its plan dropped. A ship that docks with an anchored stack roots it and stays anchored. Undocking the anchored root takes the whole stack off the body, coasting on its state, with the root targeting the body (S10-30) so the two stay in rendezvous.
  - A destroyed root destroys its members. A target naming a member resolves to its root.
  - Towing is just a stack flown by a tug's engines. Stations (later) are stacks with no engines, held on rails.

## Trajectories

A trajectory is an ordered list of segments. Every segment has a `kind` discriminant, and every consumer switches on it exhaustively (with a `never` check), so adding a segment kind makes the compiler list every place that must handle it.

```ts
type Segment = ConicSegment | ThrustSegment;

interface ConicSegment {
  // coasting, analytic
  kind: 'conic';
  parentId: BodyId;
  r0: Vec3;
  v0: Vec3; // state at tStart, in the parent frame
  tStart: number;
  tEnd: number;
  endEvent: 'soi-exit' | 'soi-enter' | 'impact' | 'horizon' | 'thrust-start';
  endTargetId?: BodyId; // the body entered, exited to, or impacted
  endNodeId?: NodeId; // the node whose burn starts at the end ('thrust-start')
}

interface ThrustSegment {
  // engine on, numerically integrated: one piece of a burn in one frame
  kind: 'thrust';
  parentId: BodyId;
  tStart: number;
  tEnd: number;
  endEvent: 'thrust-end' | 'soi-exit' | 'soi-enter' | 'impact';
  endTargetId?: BodyId;
  nodeId: NodeId;
  burnStart: number; // the whole burn, across its segments
  burnEnd: number;
  dir: Vec3; // unit thrust direction, world axes
  thrust: number; // N
  m0: number; // kg at this segment's tStart
  mdot: number; // kg/s
  dvApplied: number; // km/s, the whole burn's Δv
  ref?: { parentId: BodyId; r: Vec3; v: Vec3 }; // the reference state at node.t; first segment only
  late?: boolean; // the burn started late; first segment only
  samples: Float64Array; // [t, rx, ry, rz, vx, vy, vz, ax, ay, az] per integrator step
}
```

A conic segment stores its starting state vector, because universal-variable propagation works from it directly and stays robust for hyperbolic and near-parabolic orbits. Orbital elements (Pe, Ap, inclination, …) are derived from it for display. `segmentStateAt` evaluates either kind; `segmentStart` gives a segment's first state, and `isConic` / `isThrust` narrow.

**Coasting propagation** (`sim/trajectory.ts`, decisions 97, 98):

1. Universal-variable Kepler propagation, which handles elliptic, parabolic and hyperbolic orbits in one formulation.
2. Find the earliest of these events: the start of the next enabled node's burn (or, in milestone 3, arc), impact (`|r| = radius + atmosphere height`, inbound) and SOI exit (`|r| = soiRadius`, outbound), both solved in closed form from the conic (`orbital/soi.ts`, `timeToRadius`), and SOI entry into a major child body whose radial band overlaps the ship's. Entry is found by **conservative advancement** on `f(t) = |r_ship − r_child| − R_soi`, stepping `f / v_rel,max` (never less than `R_soi / (100·v_rel,max)`), then Brent on the first sign change, so an entry can't be stepped over (a graze shallower than about 1% of the SOI may be missed). Ties go to a burn's start, then impact, then exit, then entry. A segment that starts on an SOI boundary never ends less than 1 s later, except one that starts on its parent's SOI radius moving outward (a burn tied with the exit), which exits at once.
3. At the event: transform the state to the new frame, or start the burn's thrust segments.
4. Stop after **5 segments** or at the **10-year horizon** from the trajectory's start. Neither `'thrust-start'` conics nor thrust segments count, so five patches are computed after the last burn; a node past the end is **not reached**, and is neither drawn nor executed (decision 116).

**Burns** (`sim/burn.ts`, decisions 443–453). Every enabled node is flown as a finite burn of all the ship's engines at full thrust; there is no impulsive execution (decision 443, open question 13).

- **Duration and timing:** the trajectory spends the ship's Δv node by node: every engine fires together at the combined Isp, so Δv adds up, and a node that asks for more than is left gets what's left, in its own direction (decision 117). The burn delivering that Δv lasts `D = m·(1 − e^(−Δv/ve))/ṁ` from the flying mass `m` (the stack's) after the earlier burns, with `ve = Isp·g0` and `ṁ = ΣF/ve`, so the propellant and Δv spent are the impulsive node's. It is placed so that **half its Δv has been delivered at the node's time** (`burnWindow`; decision 444): `tStart = node.t − t½` with `t½ = D/(1 + e^(−Δv/2ve))`, about D/2 for a short burn.
- **Steering:** fixed in inertial space (decision 445). The direction is the node's Δv in the local orbital frame (prograde `v̂`, normal `ĥ`, radial out `v̂ × ĥ`) of the **reference state**: the coasting state at `node.t`, propagated without thrust from the conic in which the burn starts. It is fixed in world axes, so unchanged across an SOI boundary (decision 54). Burns that track the local frame are milestone 3's.
- **Integration** (`orbital/integrate.ts`, decision 450): two-body gravity plus thrust, with the mass falling linearly at full thrust, `a = −μr/|r|³ + F·û/m(t)`, by Dormand–Prince 5(4) with dense output, relative tolerance 1e-11 and absolute 1e-6 km and 1e-9 km/s. Impact, SOI exit and SOI entry into each reachable major child are event functions, checked at every accepted step and refined with Brent; the step is capped so an entry can't be stepped over (decision 451). After an SOI change the burn continues in a new thrust segment in the next frame, with the same direction and mass law. Each accepted step's `t, r, v, a` is kept, at least 16 intervals a segment, and `segmentStateAt` interpolates them by quintic Hermite (`hermite5`, within 1 m of re-integration). Deterministic: no wall clock, a fixed order of operations.
- **Late starts:** `computeTrajectory` never fails. The rules refuse overlapping burns and burns in the past (decision 455), but a docking can lengthen a burn afterwards: a burn that would start before the previous one's end, or before the trajectory's start, starts late at the later of those, keeps its duration, and is flagged `late` (decision 453).
- **The running burn:** at ignition the burn's numbers (window, direction, thrust, `ṁ`, `m0`, Δv, and the root's propellant and mixture) are frozen as `ship.burn: ActiveBurn | null` (saved). A trajectory that starts inside it (after an SOI change in the burn, a load, a re-base) continues from these numbers, never from the plan, so its end can't move once the engines are lit (decision 448). A ship whose current segment is a thrust segment is **burning** (`isBurning`); its `status` is still `'coasting'`.
- **Mass after each burn** is re-summed from the stock the burn leaves (`Propulsion.stock`, decision 489), exactly as execution will, so later burns are predicted number for number.
- **Planning only:** `computeTrajectory`'s `impulsive` option applies the listed nodes as an instant Δv at `node.t` (a zero-length thrust segment with the states before and after). Only `planning/` sets it, for the tools' own solutions (decision 462).

Execution (decisions 118, 457) flies exactly these numbers: `burn-start` freezes `ship.burn` and re-bases the orbit at the burn's start, `burn-end` re-bases on the integrated end state and sets the propellant from the ignition stock less `ṁ·D`, so the executed orbit is the predicted one.

A ship's `orbit` is the state at the start of its **current** segment: it is re-based at every SOI event, at the start and end of every burn and at the horizon, so the current segment is always segment 0, and up to five patches are always computed ahead (decision 96). During a burn, `orbit` and `propellant` are both at `orbit.t` (decision 478).

**Plan representations:**

```ts
interface ManeuverNode {
  // a burn; stored on its ship as `ship.plan`, sorted by t
  id: NodeId; // `node-<n>`, unique across ships
  t: number; // when half the burn's Δv has been delivered
  enabled: boolean;
  dv: { prograde: number; normal: number; radial: number }; // km/s, the burn's Δv, local orbital frame of the reference state
}

interface ThrustArc {
  // explicit low-thrust burn (milestone 3)
  id: ArcId;
  shipId: ShipId;
  enabled: boolean;
  tStart: number;
  duration: number;
  steering: SteeringMode;
  throttle: number; // 0–1
  engineId: ModuleId;
}
```

A node *is* its burn: it has no impulsive notion and no `execution` field (decision 461). Its start, end and duration are shown, and a burn long compared with the orbit period is flagged. `planBudget` gives each node's burn window, whether it started late and whether it is running. Thrust arcs (milestone 3) will reuse thrust segments with steering modes, a throttle and power-limited thrust: `F = throttle × F_max(power available)`, with solar-electric `F_max` ∝ 1/r².

**Caching:** each trajectory carries a key of its inputs: the ship's status and orbit, its enabled nodes, the Δv available, the propulsion (flying mass, total thrust, combined Isp and the propellant stock) and the running burn, with numbers written exactly. A ship whose key is unchanged isn't recomputed, and the last 4 trajectories of each ship are kept by key in `world.derived` (not saved), so undoing an edit is a cache hit (decisions 121, 454). Only the active ship's plan can be edited, so interactive recomputation only ever affects one ship, and a gizmo drag applies at most one edit per animation frame. An edit's trial trajectory (for the burn rules) goes through the same cache, so the refresh after it is a hit (decision 482). A chemical burn costs well under a millisecond to integrate, so drags need no coarse preview; thrust arcs (milestone 3) may.

## Closest approach and docking detection

- **Closest approach** (`orbital/approach.ts`): over a relative-state callback (B's state relative to A in one frame local to the pair), a sieve samples `r_rel · v_rel` and brackets each sign change from − to +, and Brent's method refines it. `separationIntervals` gives the intervals within range and speed, by Brent on the crossings between consecutive minima, the speed test sampled 16 times per piece. Relative states are always computed in the window's parent frame, never from heliocentric magnitudes (decision 64), which keeps metre accuracy at 5 AU.
- **Rendezvous** (decisions S9-1 to S9-5, narrowed by S10-30): two objects are **in rendezvous** while their separation is at most 500 m (`RENDEZVOUS_RANGE`) and their relative speed at most 2 m/s (`RENDEZVOUS_SPEED`), around the same parent. The objects are **stack roots** and **minor bodies**; a minor body's separation is measured from its surface, clamped at 0 (no impacts with minor bodies). An anchored root pairs like its body. **Only target pairs are searched** (S10-30): a pair exists while one side targets the other (a ship's stack root with its target ship's root, or with its minor-body target), whichever side targets; two ships targeting each other share one pair. A random rendezvous with an untargeted object is vanishingly unlikely, and the all-pairs search left almost no headroom with 500 asteroids. `sim/proximity.ts` keeps, in `world.derived.proximity`, each pair's rendezvous intervals and every local minimum over a **span** from now: for each window where both are around one parent, the sieve at `P_min / 36` on fixed grid-anchored blocks (S10-11) and Brent on each minimum. The span ends at the windows' end or at a block end of 2,048 sieve steps; one `proximity-horizon` event at the earliest span end searches those pairs again. A pair is searched again only when one of its trajectory versions changes (and during a node drag, only the ship–target pair). Setting, changing or clearing a target adds or drops pairs (`refreshApproaches`) and re-schedules the alarms of both ships.
- **Approach lists** (S9-9): a ship whose target is a ship or minor body has `world.derived.approaches[shipId]`: every local minimum of the separation on its path from now to the span's end, with the distance, the relative speed and whether it is in rendezvous. They give the CA markers and the `approach` upcoming event. `approachesOn` runs the same search on any path, for tool drafts and the rendezvous tools.
- **Docking is intentional** (S9-1, S9-6): being close is never enough. The player docks with **Dock** while in rendezvous with the ship's **target** (`dockWith` refuses anything else, S10-30), or **arms** the ship (`Ship.dockArmed`) to dock with its target. For an armed ship, a `dock` event is queued at the **start of the next rendezvous** with its target (or now, if one is in progress), so the docking happens exactly at the predicted time, even at ×10⁷, and never by checking each frame. Arming is cleared by docking, undocking, a new target and destruction. Rendezvous don't drop the warp or notify by themselves: the player sets `approach`, `rendezvous` or `dock` alarms.
- **Pair pruning:** only target pairs (S10-30), with at least one coasting ship and a window around one parent, are kept: at most one pair per ship, so a ship's change searches at most its own target pair and those of ships targeting it, and no band or orbit filter is needed. **Undocking** sets the undocking ship's target to what it left (the root of the stack it left, the new root when it was the root, or the body it was anchored to), so the two keep their pair and stay in rendezvous until one burns.

## Planning tools

Each tool in `planning/` is a pure function `(world, shipId, params) → ToolResult` (decisions 234–241): `{ ok: true; nodes: PlannedNode[]; info; burns }` or `{ ok: false; error }`. A `PlannedNode` is `{ t, dv, label }`, an ordinary node without an ID, which `game/actions.ts` assigns when it adds it (the world's sequence isn't the tool's to advance); `info` holds readouts and warnings, and `burns` each node's burn start, end, duration, Δv and finite correction (decision 464). All tools go through one `runTool(world, shipId, params)` (`planning/tools.ts`), which calls the exhaustive `solveTool` (switching on `params.tool`) and then corrects the result for finite burns.

- **Where a tool starts:** on the path after the plan, from the end of the last enabled, reached burn (or now; decision 475), as "Add node ▾" does, so tools chain (`planning/path.ts`). A burn time is resolved on that path, so a burn after an SOI change is computed around the new parent.
- **Burns** are computed as Δv vectors in the pre-burn state's parent frame and converted to the node's local orbital frame with the basis the burn is steered by (the reference state's, decision 445), so the burn points where it was computed (`planning/burn.ts`). Inclination, LAN, AN and DN are against the parent's equator (the ecliptic for the Sun).
- **The tools so far:** Change Pe and Change Ap (a burn along the velocity, solved with Brent), Circularise, Change inclination and Change LAN (`basic.ts`), Match planes with target (`plane.ts`), Hohmann to target (`hohmann.ts` for the math, `transfer.ts` for the tool): a window search on the target's phase at arrival, for a target orbiting the ship's parent, or by ejection from a parking orbit to a target orbiting the parent's parent, refined on the patched-conic path, with an optional capture node; Intercept at time and the porkchop planner (`lambertTransfer.ts`, `porkchop.ts`), Bi-elliptic (`biElliptic.ts`) and Return from moon (`transfer.ts`). The Rendezvous tools (`rendezvous.ts`, S9-16 to S9-19) need a ship or minor-body target around the plan start's body: Match velocity at closest approach (one node cancelling the relative velocity at the approach, or a lead before it), Fine-tune closest approach (a correction bringing the approach to a chosen distance: a Lambert first guess, then Newton on the miss vector at the re-searched approach) and Intercept target (a 48 × 32 same-SOI porkchop grid computed in process, arcs through the parent masked, golden-section refinement, then the Lambert transfer with an optional velocity match).
- **Lambert transfers** (decisions S8-4 to S8-10): the arc (`orbital/lambert.ts`, Izzo's algorithm) runs from the ship, or for an ejection from its parent body, to an **aim point** at the arrival: the target itself for a ship or a minor body, or for a body with an SOI an offset by the impact parameter giving the chosen arrival periapsis, on the side that makes the arrival prograde. An ejection burn sits at the departure hyperbola's periapsis on the parking orbit (`ejection.ts`), refused when v∞ is too far out of its plane. The burn is then corrected on the patched-conic path by Newton's method on its three components: first to the aim point, then to the B-vector of the arrival hyperbola at SOI entry. Each runs at most 16 passes, with a trust region of 0.5 km/s a pass: from a wide parking orbit, such as a tenth of a giant's SOI, the ejection's first guess can miss by AU, since the giant's pull at the SOI's edge is not small next to v∞. An encounter still more than 10 km of B from the asked periapsis is refused, not kept ("The correction misses the arrival periapsis (375,973 km, not 1,100 km)"); an aim point missed with no encounter stays a warning. With capture, the arrival circularises at the encounter's periapsis, or matches the target's velocity. Hohmann to target aims for an arrival periapsis the same way, by a secant on its burn.
- **The porkchop grid** is plain data (`porkchopSpec`: the body system, the mover and target as bodies or path segments, the parking orbit, the axes), computed by rows in the job worker; a cell's value is the Δv the ship would spend (the departure or ejection burn, in closed form, plus the capture or velocity match). Picking a cell runs the refined Lambert transfer as the tool's draft.
- **Finite burns** (decisions 460–463, 493–503). The tools' algorithms are impulsive: `solveTool` returns a `ToolSolution`, the nodes as instant burns (flown with `computeTrajectory`'s `impulsive` option in `pathWith`) and, per node, a **`BurnGoal`**: what the tool promises, as residuals measured on the **finite** path with the tool's own tolerances (Change Pe/Ap and Bi-elliptic an apsis; Circularise and captures the eccentricity vector; plane changes the orbit normal; Hohmann, Intercept, the porkchop's cell and Return from moon the encounter periapsis, B-vector, far apsis or aim point; Match velocity the relative velocity at the burn's end; Fine-tune the approach distance). `planning/finite.ts` `correctPlannedNodes` then corrects the nodes in time order, each on the path with the earlier ones corrected: a node placed at a passage of the tool's own path moves to that passage first (`passageRetime`), a goal lost on the uncorrected burn is reached through a coarser `fallback`, and `correctBurn` runs Newton on the node's Δv (and its time, for plane goals only) from the impulsive solution, with a finite-difference Jacobian, minimum-norm steps and a trust region. The corrected nodes are ordinary burns, with no trace of the correction. A correction that doesn't converge, or needs more Δv than is left, makes the tool refuse ("This burn is too long for the tool to correct (the Ap is 12 km off)"). A tool's `{ after }` time means its first **burn** starts then (decision 463). Correction costs a few dozen short integrations a node, about 10–20 ms for a Hohmann to the Moon with capture, so it runs live in the draft; the porkchop grid stays impulsive and only the picked cell is corrected.
- **Rules:** tools don't check game rules such as target knowledge. `game/actions.ts` does, in `previewTool` (the result plus the rule checks, without changing the world) and `applyTool` (reruns the tool against the current world and adds its corrected nodes, all or none), with the burn rules (decision 455) on the proposed burns.
- **Drafts:** while a tool's panel is open, its parameters are view state (`useView.toolDraft`); `store/toolDraft.ts` computes the draft's corrected nodes and the ship's finite trajectory through them, never writing to the world, and the map draws it from its first burn's start. It is recomputed when the parameters or the trajectory change, and at most four times a second while only the clock moves.

Supporting math lives in `orbital/` and `planning/`: Hohmann and phase-angle calculations, the bi-elliptic transfer and the Lambert solver (Izzo's algorithm) now, Edelbaum estimates later.

## Environment

- Every model is analytic in position and time, so it can be evaluated cheaply at any warp:
  - background radiation is a function of distance from the star;
  - radiation belts are tori per body;
  - solar storms are expanding shells, with seeded onset times;
  - solar flux ∝ 1/r².
- **Dose** = ∫ (rate × shielding factor) dt along a trajectory. It is computed by quadrature per segment and cached with the trajectory.
- **Power and heat** are a static balance per stack, re-solved when modules, stockpiles or solar flux change enough to matter. Shortfalls throttle consumers in a fixed priority order.

## Knowledge (true vs. known world)

The world holds the **true** state. Each body also has a knowledge record. The UI and the map read bodies through a known-world selector (`knowledge/display.ts`), which hides undetected bodies and shows estimates in place of true values. This is a presentation rule, not a security boundary: it is a single-player game.

```ts
interface BodyKnowledge {
  orbitSigma: number; // position uncertainty, km; Infinity = undetected
  composition: 'unknown' | 'spectral-estimate' | 'assayed';
  compositionEstimate?: Record<ResourceId, [low: number, high: number]>;
  radiationBeltsMapped: boolean;
}
```

- Survey campaigns produce observations at deterministic times, as events. Each observation updates the knowledge record.
- **Displayed orbit:** the true elements, offset by seeded noise scaled by `orbitSigma`, computed on demand and drawn with an uncertainty band. Nothing extra is stored, and the estimate converges on the true orbit as sigma shrinks.
- **Planning uses true elements.** `game/actions.ts` refuses transfer targets whose `orbitSigma` is above a threshold, so predicted encounters never drift as estimates improve.

## Economy

Ship and station stockpiles, facilities, crew and construction are advanced in **fixed sim-time steps** (proposed: 1 hour of sim time). In each step, the economy:

1. resolves the rates at each location, limited by inputs, power, crew and storage, with facilities served in priority order;
2. applies those rates for the step;
3. raises events when a stockpile empties or fills, construction completes, or a threshold is crossed. These are accurate to one step.

- At ×10⁷ warp this is about 2,800 steps per real second. Each step is a small amount of arithmetic per location, which is cheap for dozens of stations.
- Fixed steps put no constraint on the shape of the models, so the ecosystem and population model (still open) can be non-linear.
- **Forecasts** ("water runs out in 41 d", alarm lead times) extrapolate from the current rates, and are recomputed when rates change.
- Docked transfers are rates with a completion event, like construction.
- **If profiling shows the steps are too costly,** stretches where every rate is constant can be solved analytically between events instead. The rate resolution code is the same either way.

## Logistics routes

`routes/` runs a route as a **program of steps**, written as a short text script ([draft](../planning/notes/route-script-syntax.md), decision 589). Planning steps ("Hohmann to B", "match velocity") call the planning tools, each evaluated against the predicted state at the end of the step before it. Economy steps ("unload volatiles") act on stockpiles. A step that fails (no window, too little propellant, destination full) stops the ship and raises an alarm.

## Clock and event queue

- `clock` holds `t`, the warp step, `resumeWarpIndex` (the warp Space returns to from ×1) and `dropOn` (which event types drop the warp to ×1: a burn's start by default, SOI changes and impacts on request; decisions 120, 458). There is **no pause in the sim** (S10-1): the clock always runs at a warp step, ×1 … ×10⁷. The only true pause is the **game menu**, which is app state (`useView.menu`): the clock stage skips `advanceWorld` while it is open, and the 0.25 s frame cap absorbs the wall time on resume. Each frame, `advanceWorld` (`sim/world.ts`) aims for `t + min(dt_wall, 0.25 s) × warp`; while the next event in the **priority queue** is due by then, it sets `t` to the event's time exactly and dispatches it. Handlers may queue events, which run in the same frame if due. At most 256 events run per frame; past that, `t` stays at the last one and time runs slower rather than skipping events (decision 99). Economy steps run for the sim time that passes.
- Each ship has **at most one pending ship event**: the end of its current segment (`burn-start` at a `'thrust-start'` conic's end, `burn-end` at a `'thrust-end'` thrust segment's, `soi-change`, `impact` or `trajectory-horizon`; decision 457). `burn-start` freezes the running burn (`ship.burn`) and re-bases the orbit at its start; `burn-end` sets the propellant, removes the node and its alarms, clears the burn and re-bases on the integrated end state; an SOI change or impact inside a burn sets the propellant to that time. **Stop burn** (decision 456) ends a running burn at now the same way. An event carries the trajectory version it was queued for, and a handler ignores a stale one (decisions 99, 100). **Alarm events** (`alarm`) are queued beside them, one per alarm and covered ship (see [Alarms](#alarms)). **Proximity events** (S9-7): one `dock` event per armed ship, at its docking time, carrying the pair's version (a stale one is ignored), and one `proximity-horizon` event at the earliest end of a pair's search span (see [Closest approach and docking detection](#closest-approach-and-docking-detection)). A rendezvous start is not a queue event: it reaches the player through `sim/upcoming.ts` and alarms.
- The queue orders events by time, then by a **rank**, then by a **tie key**, then by insertion (`math/pqueue.ts`): alarm events have rank −1, so an alarm at the same time as its event runs first (decision 198); ship events rank 0; proximity events rank 1, so a docking at the same time as a burn's event runs after it; an armed docking inside either side's burn moves to the burn's end (decision 480). The tie key (S10-12: `ship:<seq>`, `alarm:<alarmSeq>:<shipSeq>`, `dock:<shipSeq>`, `horizon`, numbers zero-padded) fixes the order of equal times and ranks by the world, not by the history of pushes, so a queue rebuilt after a load runs in the same order.
- **Derived data:** the trajectories and the event queue live in `world.derived`, and `rebuildDerived(world)` recomputes them from the ships. Saves strip `derived` and rebuild it, so the queue is never saved (decision 101).
- Event sources:
  - plans: the start and end of burns, and of arcs;
  - trajectories: SOI changes, impact, and from the proximity search, armed dockings and the search's span ends;
  - the economy: stockpile limits, construction completion, ecosystem and population thresholds;
  - knowledge: survey results;
  - the environment: storm warning and onset;
  - alarms, and scenario events.
- Handlers are registered by event type in an `EventRegistry` object passed to `advanceWorld` (`sim/events.ts`), so the queue doesn't import higher layers and no module-level state is shared. The store creates the registry with the ship handlers.
- At each event, the handler decides whether to **drop to ×1** or continue (S10-2). A handler that acts on an event of a type ticked in `dropOn`, or any firing alarm, asks to drop; `advanceWorld` then sets the warp to ×1 (`dropToX1`, which remembers the warp it dropped from in `resumeWarpIndex` and cancels a warp-to), with `t` at that event's time exactly, and handles nothing more that frame, so nothing runs on at the old rate (decision 199). `AdvanceResult.dropped` says why: `'event'`, `'alarm'`, `'arrival'` or null. **Space** (and the timeline's ×1 button) drops to ×1 from above it, and at ×1 returns to `resumeWarpIndex`, or ×10 if there is none (`toggleX1`, S10-4).
- **Warp-to** (decisions 138–140): `clock.warpTo` (`{ t, kind, shipId, label }`) caps each frame's target at its stop, at an eased rate `clamp((stop − t) / 0.1 s, ×100, ×10⁷)`, so the clock slows into the stop over about a second. Events on the way are handled as usual; reaching the stop clears the warp-to and drops to ×1 exactly there (S10-2), so Warp to node arrives a minute before the burn's start and the burn starts a minute later unless the player warps; a Drop to ×1 on event, an alarm, the ×1 toggle or a warp change cancels it. "Warp to node" stops 60 s before the burn's start (at its end, for a running burn); "warp to next event" stops there for a burn, and exactly at any other event, just after it is handled (decision 458). `sim/upcoming.ts` lists a ship's upcoming events from its trajectory, for the timeline and for warp-to.
- There are **no automatic warp drops** at events (decision 136): the event-driven clock already stops at every event exactly. Drop to ×1 on, alarms and warp-to arrivals are the only automatic stops, and each drops the warp to ×1.
- Physical state changes only at events: the start and end of burns (and Stop burn), docking, undocking, construction completion. **Preview time** is view state only (`useView.preview`). Rendering reads `viewTime`; the sim only advances `t`.

## Alarms

Alarms are sim state, in `world.alarms`, saved with the world (`sim/alarms.ts`; decisions 195–201).

```ts
interface Alarm {
  id: AlarmId; // `alarm-<n>`
  seq: number;
  scope: { kind: 'ship'; shipId: ShipId } | { kind: 'fleet'; fleetId: FleetId } | { kind: 'global' };
  // (station scope arrives with stations)
  trigger:
    | { kind: 'plan-item'; itemId: NodeId } // ship scope; leads the burn's start; an arc's start in milestone 3
    | { kind: 'event-type'; type: AlarmEventType; targetId?: BodyId; withRef?: ProxRef; once?: boolean }
    | { kind: 'time'; t: number }; // global scope
  leadTime: number; // seconds before the event
  enabled: boolean;
  fired: Record<ShipId, number>; // per ship, the last occurrence fired for
  isDefault?: boolean;
}
type AlarmEventType =
  | 'node' // a burn's start (decision 459)
  | 'soi-change' | 'soi-enter' | 'soi-exit' | 'impact'
  | 'approach' | 'rendezvous' | 'dock'; // sprint 9 (S9-8)
```

- Every trigger is keyed by something that stays stable when the player replans: a plan item's ID, an event type (optionally narrowed to a body: the one entered, left or hit), or a time. There is no matching of individual predicted events across replans.
- **Scheduling:** alarms are fired by the event queue, never checked per frame. For each enabled alarm and each coasting ship in its scope, the next matching event from the ship's prediction (`upcomingEvents`) after `fired[ship]` gives one `alarm` event at `max(t − leadTime, now)`. Schedules are **rebuilt, never patched**: a ship's when its trajectory version changes or it changes fleet, an alarm's when it is added, edited or fires, and all of them in `rebuildDerived`. So no alarm event is ever stale.
- **Fleet scope** is resolved when the schedule is built, from the ship's current `fleetId`, so it covers ships added to the fleet later.
- **Firing** records the occurrence, appends a notification to `world.notifications` (its text built then: "Kestrel: Moon SOI entry in 10 min"), and drops the warp to ×1 (every alarm does; S10-3). Once, plan-item and time alarms are deleted after firing; repeating event-type alarms are re-scheduled.
- Setting an alarm "on this event" from the timeline or a trajectory marker creates a `plan-item` trigger for a node, and otherwise a once `event-type` trigger for that ship narrowed to the event's body ("next SOI entry into the Moon").
- An alarm on a deleted or executed node is deleted with it; a ship's alarms go when it is destroyed, and a fleet's when it is deleted.
- **Fleets** (`sim/fleet.ts`) are sim state too, because alarms resolve fleet scope in `sim/`: `world.fleets` and `Ship.fleetId` (null = Unassigned).
- The sandbox and generated scenarios add a default alarm: global, impact, 1 h before.
- **Rendezvous alarms** (S9-8, S10-30): `approach` (the target's next closest approach), `rendezvous` (the start of a rendezvous of one of the ship's target pairs: with its target, or with a ship targeting it; or only with the object in `withRef`) and `dock` (an armed docking) take their occurrences from `upcomingEvents` like the others. Both ships of a pair get the rendezvous, so when either's trajectory or target changes the proximity refresh re-schedules the alarms of both. There is no default rendezvous or dock alarm, and no drop on rendezvous: without an alarm, a rendezvous neither drops the warp nor notifies.

## Generation pipeline

- A seeded PRNG (e.g. `sfc32`) with **one sub-stream per subsystem** (`rng.fork('planets')`), so that adding a feature doesn't reshuffle existing seeds.
- **Fictional system** (milestone 2; decisions 591 and 592): a staged history, whose rules are in [features.md](features.md#world-generation). Each stage takes the working bodies of the one before and changes them:
  1. Cloud collapse → the star, the mix of elements.
  2. Disk → temperature profile and ice lines.
  3. Planet cores, by recipe for their part of the disk (stability check of ≥ ~10 mutual Hill radii).
  4. Migration, scattering or removing smaller bodies.
  5. Bombardment, moons inside each planet's Hill sphere, and the minor bodies left over (belts, comets).
  6. Individual evolution, stepped forward in time, which leaves each body's present day, and last places the deposits.
  7. Conversion to the `system/` model, with composition and deposits per body.

  Built (sprints 13 to 16c, `generation/systems/`): stages 1 to 6 and the conversion. `generateSystem({ seed, epochJd })` returns `{ system, record }`: an ordinary `BodySystem` (the star, with `StarInfo`, and its planets, named "Tavira I", "Tavira II"… outward; IDs `gen-star`, `gen-p1`… in order of creation), and the **record** of how it was made (`SystemRecord` in `model/system/record.ts`, S16e-7 in `planning/sprint-16e.md`): a summary of the star, disk, migration and each planet's kind, ingredients and temperature, and each body's log. The record's types are in `model/`, so that any layer above can read one. Each stage, the conversion and the names draw from their own stream, and each body from a stream forked from it. The disk's plane is the map's, and stays the reference plane; the star's pole is tilted a few degrees from it, widely after a hot giant's migration (decision 641). Stage 4 ends by settling eccentricities (`settleEccentricities`): widened in quiet systems of three planets or fewer, and damped, without moving a planet, wherever neighbours' whole orbits would come within 8 mutual Hill radii (decision 641). Inner planets are tidally locked when their locking time is shorter than the star's age.

  Stage 5 (sprint 14, S14-1 to S14-24; bombardment since sprint 16c, below) sets the system's rate of impacts, delivers water, dates the blows of planet-sized bodies and each body's largest basins (for stage 6 to use), and adds moons, belts and comets. It **never changes a planet's mass or orbit**, to the last bit, so the spacing rule holds after it. Moons (`gen-p3-m1`, "Tavira III a") and small bodies (`gen-a1`, "Tavira A-1"; `gen-c1`, "Tavira C-1", of class `'comet'`) are lists of their own beside the planets. A disk moon's orbit is relative to its planet's pole; the others' are in the map plane. The **origin** of a moon is in the summary, not in the `BodySystem`, but can be told from its orbit and density there. A system has at most 60 small bodies (decision 630), and at least 5; the named strays are held to the drifters' numbers and sizes at the stage's end (`drifters.ts`, decision 677).

  Stage 6 (sprint 15, S15-1 to S15-33; decisions 635 and 636), in `generation/systems/evolution/`: every planet and every moon above the major-body mass is stepped through 30 steps spaced evenly in log(time), from 10 Myr to the star's age (`evolve.ts`); a body joins at the first step after it formed. Its state (`state.ts`, `BodyStateValues`: heat, melt, volcanism, tectonics, water and its state, years wet, ocean under ice, oxidising water, air by gas, the hydrogen envelope, surface temperature, runaway greenhouse, craters, the date its surface was last made anew, mass lost, impacts applied, ice) is moved at each step first by **processes** (`processes.ts`: pure, steady changes in a fixed order, drawing nothing; the star's brightening and XUV are in `star.ts`), then by **rules** (`rules/`: typed tables of id, who it applies to, condition, odds, effect and log line, with the odds as named numbers; `rule.ts` is their shape). Each rule draws from its own stream per body, so adding a rule moves no other's draws. The log records each rule that fires and each threshold a process crosses, with the values it changed (`changes`), so replaying a body's entries over its starting state gives exactly its last state (`replay.ts`, checked for a thousand seeds); `ruleText(event)` gives an entry's line. Stage 3 gives cores of 2 to 10 M⊕ that finish in the gas a thin hydrogen envelope (sub-Neptunes; their radius after Lopez and Fortney 2014), which stage 6's escape may strip. Stage 6 changes no orbit, except round a red giant (below), and mass only by that, by ices and water lost and by a mantle an impact stripped (decision 659). Small bodies get one pass (`smallBodies.ts`): their melt, and broken iron cores in the belts. A tenth of belt bodies are first-generation planetesimals of the dry inner disk, scattered out into the belt in stage 5 (logged `scattered-out`), and a partly melted body that isn't icy breaks to a bare core at odds 0.5, so about half of belt systems have a metal asteroid (decision 648). `presentDay.ts` turns each body's last state into its `WorldFacts`, which the conversion puts on the `Body` as `world` (`model/system/`; saved, decision 636), and on `PlanetFacts` and `MoonFacts`; atmosphere heights come from the present air (a scale height times ln(P / 10⁻⁶ bar)), and a planet's kind is its present one. Hidden life under ice is only in the summary's `hidden` (S15-27). `GENERATOR_VERSION` (`types.ts`, now 14) is raised whenever a seed's system would change; generated scenarios' params record it, and what is made again from a seed (the history) is shown only while it matches. Tidal rounding of close-in orbits runs at the end of stage 4 (decision 643).

  Deposits (sprint 16, S16-3 to S16-19; decisions 645 and 647), in `evolution/deposits/`. Stage 1 draws the **element mix** (`StarFacts.elements`: phosphorus, sulfur, C/O, uranium with thorium against the Sun's) from a stream of its own, so the star's other draws are unchanged. The last step of stage 6, `depositStep`, runs after the present day and the small bodies' pass, draws only from its own streams and changes nothing but the deposits, so apart from them and the mix a seed's system is what it was before sprint 16. For each planet and moon with a surface (giants, and envelopes over a core, hold nothing in reach) and every small moon and small body, it works out the body's **chemistry** (`chemistry.ts`: the system's ratios, phosphorus, sulfur and uranium measured against rock (over the star's metals), times the body's own scatter, and its ices split into water, carbon dioxide, ammonia, methane and nitrogen by the ice lines inside its formation distance), and its **past** (`past.ts`, `pastOf`: melt, volcanism, plates ever, years wet and how the water went, oxidising water, the most life reached, impacts, a broken core), each fact with the log entries it rests on. Then it runs the **deposit rules** (`rules/`: typed tables, one row per row of the [deposit rules](../planning/notes/deposit-rules.md), in `ices.ts`, `rock.ts` and `history.ts`): who it applies to, condition, rarity, grade, setting, size and the facts it rests on. A rule whose conditions hold always places its deposit (sprint 16c, S16c-35): the odds it had became the median of a hidden rarity, which scales the tonnes. Each rule draws from its own stream per body (rarity, hidden number, size, in that order), so adding a rule moves no other's draws; a rule may read deposits an earlier rule placed (lean uranium reads rare earths). The element ratios move rarities, hidden numbers (`scale`; a rich rule's ore whose number falls out of the rich band is lean) and three conditions (sulfur for nickel and impact sulfides, phosphorus for volcanic phosphate). Sizes are tonnes within reach, estimates (`size.ts`): a small body's whole mass times the material's share, or for a planet or moon its area times a depth and a share by setting. The conversion puts the lists on `Body.deposits` (saved) and on the planets', moons' and small bodies' facts.

  Binaries, red giants, belts and rings (sprint 16b, [sprint-16b.md](../planning/sprint-16b.md); decisions 651 to 654). Each draws from streams of its own, so a system without them is unchanged:
  - **The companion** (`companion.ts`) is drawn last in stage 1 and is on `star.companion`. Stages 2, 4 and 5 read only `stableReach`, 0.9 of Holman and Wiegert's stable limit: the disk ends there, and no planet, belt or comet may reach past it. The last steps of stage 4 but the tidal rounding hold planets inside it and apply the Kozai effect to the outermost.
  - **An evolved star** (`lateStar.ts`) is also drawn in stage 1. `StarFacts` keeps the main-sequence star, which the disk, cores and moons saw; `star.late` has today's, read only through `todayStar`, `lateOrbitScale` and stage 6's step contexts. Stage 6 then has 8 more steps from turnoff to today, in which the star swallows what it reaches (`ws.swallowed`). At its end, orbits, belts and the companion's orbit widen by the mass the star lost, and icy small bodies dry out.
  - **Belts and rings** (`evolution/belts.ts`, `evolution/rings.ts`) are two steps between that and the deposits, which change nothing else. Between them, `evolution/background.ts` (sprint 16c, decision 676) counts the asteroids outside the belts from the impact rate, the giants and the debris.

  A second level for each body (sprint 16c, [sprint-16c.md](../planning/sprint-16c.md); decisions 657 to 673):
  - **Moons:** a giant's disk moons may form a **resonant chain** at exact period ratios (`resonance.ts`), whose forced eccentricities heat them, and take their ices from the giant's own disk (`giantDisk.ts`).
  - **A body as it is now:** mass, radius, gravity and make-up are read in stage 6 only through `bulkOf(fixed, values)`, which takes off what the body has lost. With nothing lost it gives the starting facts back, to the bit.
  - **Bombardment** (`impactRate.ts`, `evolution/craters.ts`) is a rate over time, integrated exactly over any step, so craters don't depend on the steps. Basins are numbers, with the three largest dated.
  - **Episodes** (`evolution/episodes.ts`): snowballs and overturns are dated events with a length, run before a step's processes. Frequent short processes are drawn once, at the present day.
  - **Life** (`evolution/rules/life.ts`) is worked out last, from the body's finished log, so it doesn't depend on the steps and nothing in stage 6 can depend on it. It draws nothing, but for how long sentient life takes.
  - **Traits** (`evolution/traits.ts`) are read off the last state and the neighbours, and change nothing.
  - **The baseline fixture** (`fixtures/generator15.json`) holds hashes of 300 whole systems, so a change that moves a seed's system by accident fails a test (S16b-63).

  Comparing systems (sprint 14, S14-38, S14-39): `rowOf(summary)` in `stats.ts` makes one flat `SystemRow` per system. The system browser (through the `systemRows` job), `npm run systems` and the thousand-seed tests all use it, so a number means the same in each.

  Played (sprint 13, S13-26): `ScenarioParams` `{ kind: 'generated', seed, epochJd, generator }` (the generator's version since sprint 15, S15-5) builds the system and one ship, a **stand-in mothership** (`scenarios/generatedScenario.ts`): the `stand-in-mothership` design (20.5 km/s from gas-core nuclear engines, so a full capture at a neighbouring planet fits; S13-33) in a circular orbit in the map plane (the disk's, so transfers leave in plane; step 6) 200 km (or 5% of the radius, if more) above the atmosphere of the innermost rocky planet of at least 0.3 Earth masses, else the most massive planet, choosing only planets where that orbit is within a quarter of the sphere of influence (close to a red dwarf, many inner planets have too small a one) and from which an estimated trip to a neighbour (a Hohmann transfer plus a circular capture, `neighbourTripDv`) fits the stand-in's 20.5 km/s, which leaves out hot giants; if no planet has such a trip, among all with room (S13-35). Around a gas or ice giant it prefers a tenth of the sphere of influence instead, if that is higher, since leaving a giant's low orbit costs more than the stand-in carries (S13-34). Round any planet its orbit must lie in a gap among the moons, clear of each moon's whole orbit and twice its sphere of influence, and above the atmosphere: the clear radius nearest the preferred one (`standInHome`, decision 641; the generator no longer keeps a band empty for it). If no planet has room, it orbits the most massive major moon with room, and if none, the star, near the preferred planet's distance but clear of every planet's orbit by three of its spheres of influence. Sprint 18 replaces it with the real mothership and its arrival. A save holds the whole system, so a generated world carries on identically after a load; the record isn't saved. `store/systemRecord.ts` has the current game's: a new game keeps the one made with its world, and a load makes it again from the seed, in the job worker, when the generator's version matches (S16e-7). The developer setting only says whether the inspector shows the histories (decision 637).

- **Composition starts at stage 1** and is carried through. It isn't added at the end. The mix of elements is drawn at stage 1, the ice lines at stage 2 and each body's place of formation at stages 3 to 5; a body's chemistry is fixed by them, and is worked out from them when deposits are placed rather than carried on the working bodies, since nothing before then reads it (S16-4).
- **Each body keeps a log of its history,** for survey clues and for debugging the rules. Stage 6's rules are typed tables in `evolution/rules/` (decision 635).
- **The arrival** is checked when the scenario is built: the mothership's hyperbolic trajectory is drawn at random and kept only if its Δv covers a capture, with a margin (decision 610). This belongs in `scenarios/`, since `systems/` knows no ships.
- **No difficulty rating for now** (decision 606). A tool to generate and compare many seeds comes first; the generator can already run without a game (decision 525).
- **Real system:** a placeholder for play testing, built from catalog data in `scenarios/`. It is not a stage or an input of this pipeline (decision 526).

## State management and persistence

- **The world** is the plain-data object described above. `store/useWorld.ts` holds it and a version counter, which is bumped after each frame in which the world changed and after each player action. React panels subscribe to the counter, through selectors, and re-render when it changes.
- **Player actions** (`addNode`, `editArc`, `setAlarm`, `assignRoute`, `queueConstruction`, …) are calls into `game/actions.ts`.
- **`view`** (zustand): active ship, selection (a map object or a fleet), camera requests, the reference frame, the timeline's Show ▾, the Filters panel's state (`store/mapFilters.ts`, whose `visibleSet` the map and the lists share), the open context menu and alarm form, the inspector's tab (★ or Selection, sprint 12) and the reveal of the active ship's Plan, preview time, and the open screens. It is not saved, except for a view hint (below).
- The renderer reads positions from the world every frame, not through React state. Panels that show changing values use `useSimTime` (10 Hz).
- **`view`** also holds the **game menu** (`useView.menu`, S10-5), the true pause: while it is open the clock stage skips `advanceWorld` and the app root is `inert`.
- **The system's record** (`store/systemRecord.ts`, S16e-7; decision 689): how a generated system was made, its summary and every body's history. Not saved: it is read from the disk cache, or made again from the seed in the worker, and there is none for a save of another generator version. `model/system/recordFacts.ts` has what is worked out from it.
- **Settings** (`store/settings.ts`, S10-22): the units, the inspector's open sections, how detailed generated worlds' surfaces are (S16d-24) and the developer setting, in localStorage (`space-game.settings`), read defensively (a missing, throwing or corrupt storage falls back to the defaults). They are never part of a save. `render/` reads the units for its labels through `ViewSnapshot.units`.
- **Saves** (S10-6 to S10-15): a `SaveFile` is `{ version, seed, scenarioParams, world, view }` (`game/save.ts`). `world` is the `World` without `derived`: the full true world, including the bodies. Nothing is regenerated from the seed on load, so changes to the generators don't break saves. `scenarioParams` is what the scenario was made from (`scenarios/scenario.ts`), kept by `useWorld` beside the world; a generated system's text seed is there, and the file's numeric `seed` is 0 for it. A new game has no hint: it looks at Earth, or in a system with no Earth at the first ship's planet, with that ship active (`store/viewHint.ts`, S13-28). `view` is a **view hint** (active ship, selection, focus, frame, Show ▾, the left tab and the camera pose); on a load any ID that no longer resolves falls back to a default, and the preview, the tool draft, popovers and running jobs are cleared.
  - **The version** (`SAVE_VERSION`) is bumped by hand when the saved shape changes (9 since sprint 16e added worlds' magnetic field, their oceans' salt and whether they were once molten; 8 was sprint 16d's facts a surface is made from, 4 sprint 15's `world` on bodies); a change to the generator alone doesn't bump it, since a save holds its whole system (decision 636). A schema test walks a kitchen-sink world into a shape description and compares it with `game/save.schema.json`, and also checks the world is plain data. While the game is in development, a save with another version is refused with a message and the current game is untouched. Version 8 is the exception: `game/migrate.ts` makes the seed's system again and, if every world comes out as saved, copies its three new facts over (S16e-8).
  - **Encoding:** IndexedDB (`store/saveDb.ts`: object stores `meta` and `files`, so listing never loads a world) keeps the file by structured clone, which keeps −0, ±Infinity and NaN. Export writes JSON with those values tagged, and import revives them, so a round trip is bitwise exact. `fromSave` checks, copies, attaches an empty `derived` and calls `rebuildDerived`.
  - **Identical state** (S10-10): a reloaded world has the same trajectories number by number, the same queue order, upcoming events, approaches and rendezvous, and stays equal over 600 frames at ×10⁷. This needed the queue's tie keys and grid-anchored proximity searches (S10-11: sieve samples and span blocks anchored at each window's start, never at now), so a search's results don't depend on when it ran.
  - **The store** (`store/saves.ts`): the save list, the current slot (Save and Ctrl+S overwrite it), Save as, Load, Delete, Export and Import, and one Autosave slot written every 5 minutes of wall time when the world changed, and before a load or a new game replaces unsaved changes. Storage failures are results shown in a toast and the menu, never throws into the frame loop. Saves share the browser's room with the cached maps, so a save refused for lack of it deletes those and is tried once more (sprint 16e). The player's first save asks the browser to keep the saves when the disk runs low (`store/keepSaves.ts`).

## Tooling and testing

- **Vite** (with worker bundling, for the job worker), **Vitest**, ESLint import rules.
- **Physics tests:**
  - Kepler textbook cases, Earth→Mars Hohmann Δv, Lambert test cases;
  - planet positions at a reference epoch;
  - closest-approach accuracy at docking scale;
  - the burn integrator against Kepler while coasting, the rocket equation in free space, Hermite interpolation against re-integration (1 m), and determinism; finite burns flown to the predicted orbit (`game/finiteBurns.done.test.ts`); later, low-thrust spirals against Edelbaum estimates.
- **Content tests:** ID uniqueness, module-ID cross-references, value sanity (see [Content files](#content-files)).
- **Economy tests:** conservation of mass; results stable as the step size is reduced.
- **Save tests:** a saved and reloaded world gives the same trajectories and event times, and the same future (`game/reload.done.test.ts`); the saved shape matches the recorded schema for `SAVE_VERSION`.
- **Performance:** `npm run perf` (Vitest over `src/**/*.perf.ts`, separate from `npm test`) runs the stress scene headless for 2 sim years at ×10⁷ and asserts the sim budgets, and times the generator, the browser's rows and the surface maps; `test/smoke/perf.mjs` reports the browser's frame times, with `PERF_SENSORS=1` the sensors view's.

## Later features

- **Landing and atmospheric flight** (milestone 3: decision 608): a planned maneuver at a site on the body's surface map, not a flight simulation. A planning-tool-like function checks the ship's capability flags, then computes the resource and Δv cost from its mass and the body's gravity (and atmosphere). The result is executed as an event that moves the ship between orbit and a surface location. A surface location is a stockpile location attached to the body, so the economy needs no special case.
- **VR:** three.js supports WebXR through `renderer.xr`. Map picking is screen-space today; VR would add ray-based picking from a controller, alongside the raycasting the node gizmo already uses. Keep map interactions in the 3D scene where practical, so that they can work with a controller ray.
