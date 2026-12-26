# Sprint 15 — Histories: detailed plan

This expands [sprint 15](milestone-2-sprints.md#sprint-15--histories) of milestone 2. It follows "World generation" in [features.md](../docs/features.md#world-generation), [Generation pipeline](../docs/architecture.md#generation-pipeline) and the values the [deposit rules](notes/deposit-rules.md#what-the-generator-must-track) need.

**Status:** complete. Steps 1 to 10 (with 7b and 7c, added during the sprint) are built; how it differs from the plan, the measurements and what was left are under [As built](#as-built).

**Goal:** each body lives through its past, and the past can be read. By the end, stage 6 steps every planet and large moon from its formation to the star's present age, through rules kept in data tables. Each body ends with a present-day surface, atmosphere, ice and temperature, which set its look on the map. Sub-Neptunes and Hycean worlds exist. A developer can read any body's history in the inspector and in the system browser.

**Out of scope:** deposits and the 15 materials, and tuning life to 1 system in 20 (sprint 16); hiding what the player shouldn't know (17); radiation belts and magnetic fields (milestone 3); each body's own generated surface (sprint 16c, decision 639; this sprint adds six generic maps, S15-34); the history as a story for the player (gameplay-ideas, "tell the story").

## Settled before the sprint

| Question | Answer |
| --- | --- |
| How long are the time steps? | Spaced evenly in log(time): about 30 steps from 10 million years to the star's present age, so short early and about 0.5 billion years apart late (S15-7) |
| How detailed must a history be? | The values in the deposit rules' table, tracked at every step. The log records only rules that fire and thresholds that are crossed, not every step (S15-9) |
| Where do present-day results live? | On `Body`, in an optional `world` field of `model/system/`, so they are saved with the system. The log is not saved (S15-3) |
| Should a change to the generator bump the save version? | No. `SAVE_VERSION` is about the shape of a save. A save holds its whole system, `world` included, so it stays true to itself whatever the generator later does. What can drift is only what the app makes again from the seed: the history (S15-5) |
| How literal are "rules in data files"? | Typed TypeScript tables: id, condition, odds, effect and log line, with the odds as named numbers (S15-11) |
| What happens to version 3 saves? | Listed greyed, with Delete only, as for any other old version (S15-4) |
| Who sees the history during play? | Only with a developer setting on. The browser keeps showing everything, as decision 632 allows (S15-38) |

Once agreed, these go in `docs/decisions.md` as 635 (time steps and detail), 636 (`world` on `Body`; generator changes don't bump the save version) and 637 (the history behind a developer setting).

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | `WorldFacts` on `Body`, the new types of `generation/systems/`, `GENERATOR_VERSION`, the save | |
| **A. Envelopes**, `generation/systems/` stage 3 and `physical.ts` | Sub-Neptunes' thin hydrogen envelopes, and their radius | stage 3 as built |
| **B. Stage 6**, `generation/systems/` | The engine, the processes, the rule tables, the present day, the conversion | `math/`, `orbital/`, `content/`, `model/system/` |
| **C. Looks**, `app/render/` | Surfaces and atmospheres from `world` | `Body.world` only |
| **D. Developer view**, `app/store/`, `app/ui/` | The setting, the inspector's History, the browser's detail and filters | `GeneratedSystem.history`, `ruleText`, `SystemRow` |

C and D need only the interface, and can start from a hand-made `world` and log. A comes first in B's order, because stage 6 strips the envelopes stage 3 makes.

## Interface

```ts
// model/system/body.ts
/** A body's present-day surface and air, as the generator left them (S15-3). Optional: the real
 *  system and older saves have none. Plain data; never changes during play (decision 524). */
export interface WorldFacts {
  surface: SurfaceType;
  /** K, mean, at the surface (or at 1 bar for a giant). */
  temperature: number;
  atmosphere: {
    /** bar at the surface; 0 for none. Giants and envelopes: undefined (no surface). */
    pressure?: number;
    main: AtmosphereGas;            // 'none' for airless bodies
    /** Oxygen present (made by life). */
    oxygen: boolean;
  };
  ice: { polar: boolean; subsurface: boolean; global: boolean };
  ocean: 'none' | 'surface' | 'under-ice' | 'under-hydrogen';
  /** Volcanoes active today. */
  volcanic: boolean;
  /** Surface life today; life under ice is hidden and recorded only in the summary (S15-27). */
  life: 'none' | 'simple' | 'oxygen-making';
}
export type SurfaceType =
  | 'gaseous'      // a giant, or a sub-Neptune's envelope: no surface to see
  | 'molten'       // a lava world
  | 'volcanic'     // young plains, active or recent volcanism
  | 'cratered'     // old, airless rock
  | 'desert'       // rock under air, dry
  | 'ocean'        // mostly liquid water at the surface
  | 'continental'  // oceans and land
  | 'icy'          // a frozen surface, perhaps over an ocean
  | 'hycean';      // an ocean under a hydrogen atmosphere
export type AtmosphereGas = 'none' | 'hydrogen' | 'carbon-dioxide' | 'nitrogen' | 'methane' | 'water' | 'rock-vapour';

export interface BodyInput { /* …as built, plus */ world?: WorldFacts }
// validation: temperature > 0 and finite, pressure ≥ 0; a body with world.atmosphere.main 'none'
// has atmosphereHeight 0.

// generation/systems/types.ts: public
export const GENERATOR_VERSION: number;      // raised on any change that alters a seed's system (S15-5)
export interface HistoryEntry {
  stage: … | 'evolution';                    // one new stage name
  // …as built. For stage 6, `event` is a rule's or a threshold's id (S15-10).
  changes?: Partial<BodyStateValues>;        // stage 6 only: the values this entry set
}
export type PlanetKind = 'rocky' | 'icy' | 'sub-neptune' | 'ice-giant' | 'gas-giant';
export interface PlanetFacts {
  // …as built; kind is now the present-day kind (a stripped sub-Neptune is 'rocky' or 'icy'), plus:
  /** Hydrogen held at the end, as a share of the mass (S15-14). */
  envelope: number;
  world: WorldFacts;
}
export interface MoonFacts { /* …as built, plus */ world?: WorldFacts }   // moons above the major-body mass
export interface SmallBodyFacts { /* …as built, plus */ melt: Melt; brokenCore: boolean }
export interface SystemSummary {
  // …as built, plus:
  /** Stage 6's results that aren't on a Body: hidden life under ice, by body (S15-27). */
  hidden: Record<BodyId, { lifeUnderIce: boolean }>;
}
export type Melt = 'none' | 'partial' | 'full';

/** The log line of a stage 6 event, for the developer view (S15-11). */
export function ruleText(event: string): string;

// private to generation/systems/: evolution/state.ts
/** What stage 6 tracks for one body (the deposit rules' table, S15-8). */
export interface BodyStateValues {
  melt: Melt; meltTime?: number;
  /** Interior heat, relative to Earth's today. */
  heat: number;
  volcanic: boolean; volcanicStart?: number; volcanicEnd?: number;
  tectonics: 'stagnant' | 'plate';
  /** Earth oceans (1.4e21 kg) of water at or near the surface, and in what state. */
  water: number; waterState: 'none' | 'ice' | 'liquid' | 'vapour';
  /** Years of liquid surface water so far, and whether it was lost. */
  wetYears: number; driedAt?: number;
  subsurfaceOcean: boolean; oceanSince?: number;
  oxidising: boolean;
  /** bar, by gas; the hydrogen envelope as a share of mass for sub-Neptunes. */
  air: Partial<Record<Exclude<AtmosphereGas, 'none'>, number>>;
  envelope: number;
  surfaceTemperature: number;               // K
  runaway: boolean;
  life: 'none' | 'simple' | 'oxygen-making'; lifeUnderIce: boolean; lifeEnded?: number;
  /** Large impacts already applied (from `ws.impacts`). */
  impactsApplied: number;
}
export interface BodyState { id: BodyId; values: BodyStateValues; fixed: BodyFixed }
/** What doesn't change during stage 6: mass, radius, gravity, distance from the star (or the
 *  planet), formation time and place, ingredients, tidal heating, axial tilt, locked. */
export interface BodyFixed { /* … */ }
/** The context a rule sees at one step. */
export interface StepContext {
  time: number;                             // years after collapse
  dt: number;                               // years since the last step
  luminosity: number;                       // the star's, at `time` (S15-15)
  xuv: number;                              // relative to the Sun's today
  star: StarFacts; disk: DiskFacts;
}

// evolution/rules.ts: the rule tables' shape
export interface Rule {
  id: string;                               // also the history entry's `event`
  /** Who the rule applies to at all, checked once. */
  applies?: (f: BodyFixed) => boolean;
  when: (s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext) => boolean;
  /** Per step: a chance, or the chance for this step from dt (`perGyr`). 'once' rules stop after firing. */
  odds: number | { perGyr: number } | ((s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext) => number);
  once?: boolean;
  effect: (s: Readonly<BodyStateValues>, f: BodyFixed, c: StepContext, rng: Rng) => Partial<BodyStateValues>;
  /** The line the developer view shows, e.g. 'Oceans boiled away in a runaway greenhouse'. */
  log: string;
}
```

**The working system** gains `states: Record<BodyId, BodyStateValues>` (stage 6's last values) and `envelopes` stay in the body's `mass.gas`. Stage 6 never changes a planet's or moon's orbit, nor any mass except a sub-Neptune's gas (S15-16) and a broken small body's make-up (S15-30).

## Decisions made for this sprint

### Saves and versions

| # | Decision |
| --- | --- |
| S15-1 | Stage 6 is one stage, `evolution`, with its own stream, after `bombardment`. Its code is in a folder of its own, `generation/systems/evolution/`, because it is larger than the other stages together. |
| S15-2 | It runs for every planet, every moon above the major-body mass, and, in one short pass, every small body (S15-29). Moons below it get no `world`. |
| S15-3 | Present-day results go on `Body` as an optional `world` (decision 636). The map, the inspector, sprint 16's deposits and sprint 17's knowledge all read the body, not the summary. The log stays unsaved, as S13-7 decided. |
| S15-4 | `SAVE_VERSION` goes from 3 to 4, because a save gains a field it must keep. Version 3 saves are listed greyed with Delete only, as S10-7 does for any other version. A version 3 generated world would have sprint 13's placeholder atmospheres and no surfaces, so it isn't loaded without its `world` (agreed with you before the sprint). |
| S15-5 | **A generator change doesn't bump `SAVE_VERSION`.** A save holds its whole system, so it stays true to itself. Instead `GENERATOR_VERSION` (in `types.ts`) is raised whenever a seed's system would change, and the generated scenario's params record it (`{ kind: 'generated', seed, epochJd, generator }`). Whatever is made again from the seed, today only the history, is shown only when the versions match. Otherwise the developer view says "The generator has changed since this save, so its history can't be shown". `planetLooks`' re-generation and its fallback by mass and density go away, since the kind and the look now come from `world` (S15-33). |
| S15-6 | The recorded seeds in `generate.test.ts`, and sprint 13's stand-in checks, change on purpose in this sprint, twice: once for envelopes (step 2), once for atmosphere heights (step 6). |

### Time and detail

| # | Decision |
| --- | --- |
| S15-7 | **Steps:** the step times are fixed for a system: 30 steps evenly in log(time) from 10 million years to the star's age (`STEP_COUNT`, `FIRST_STEP`). A body joins at the first step after it formed. The last step ends exactly at the star's age. For a 4.6 billion year old star, steps are about 2 million years long at the start and 0.9 billion at the end; for a young star, closer together. |
| S15-8 | **The state** is the deposit rules' table, plus what is needed to work it out: heat, melt, volcanism, tectonics, water and its state, years wet, ocean under ice, oxidising water, air by gas, the hydrogen envelope, surface temperature, runaway greenhouse, life and large impacts (`BodyStateValues`). No magnetic field: nothing in milestone 2 reads it. |
| S15-9 | **What is logged:** every rule that fires, and every crossing of a threshold by a process (the surface water freezes, the volcanoes stop, the envelope is gone). Not every step. Most bodies get 3 to 12 entries. |
| S15-10 | **Every entry lists what it changed** (`changes`). So replaying a body's stage 6 entries over its starting state gives exactly its last state. This is how "every present-day feature can be traced to a line in the log" is tested, rather than by matching words. |

### The engine

| # | Decision |
| --- | --- |
| S15-11 | **Rules** are typed tables in `evolution/rules/`, in the spirit of "content as data": id, who it applies to, condition, odds, effect and log line. Odds and thresholds are named constants at the top of each file. `ruleText(event)` gives the log line for the developer view, so the line lives beside its rule while the entry stays plain data (S13-6). |
| S15-12 | **Processes** are what changes steadily, not by chance: the star's brightening, cooling, the surface temperature, escape of air and the hydrogen envelope, water freezing or boiling. They are pure functions of the state and the step, run before the rules at each step, in a fixed order. Rules are for events that may or may not happen: plate tectonics starting, life, oxidising water, a magma ocean's lava plains. |
| S15-13 | **Streams:** each rule draws from its own stream per body (`purposeRng(stage, body, rule.id)`), and processes draw nothing. Adding a rule, or a draw to one, changes no other rule's draws. Its effects can still change what later rules see; that is the point. |

### Envelopes, sub-Neptunes and Hycean worlds

| # | Decision |
| --- | --- |
| S15-14 | **Stage 3:** a core of 2 to 10 Earth masses (`ENVELOPE_MIN_CORE` to `CRITICAL_CORE_MASS`) that finishes growing while the disk still has gas keeps a hydrogen envelope: log-uniform from 0.1 to 5% of its mass (`ENVELOPE_MIN`, `ENVELOPE_MAX`), less the later it finishes (scaled by the gas left, 1 − t/lifetime). One more draw, made last in `drawCore`, so a body's other draws don't move. The kind is `'sub-neptune'` while its envelope is over 0.1%. |
| S15-15 | **The star brightens:** L(t) = L_now / (1 + 0.4 (1 − t/age)), the faint young Sun's rule, so a star was about 70% as bright at the start. Its XUV is saturated for its first 100 million years (a G star) to 1 billion (an M dwarf), then falls as t^−1.2. The constants follow the usual fits; they are to be checked against a source during step 4 and given in the code. |
| S15-16 | **Escape strips envelopes:** energy-limited loss, the rate ∝ XUV / (density), with an efficiency of 0.1, applied at each step. Planets close to the star lose their envelope in the first few hundred million years and become bare rocky or watery cores. An envelope's mass is the only planet mass stage 6 changes. The spacing rule holds, since a lighter planet needs less room (a test checks it). |
| S15-17 | **Radius with a thin envelope:** the core's solid radius plus the envelope's thickness, after Lopez and Fortney (2014): ΔR ≈ 2.06 R⊕ (M/M⊕)^−0.21 (f/5%)^0.59 (F/F⊕)^0.044 (age/5 Gyr)^−0.11. `radiusOf` uses it for gas shares from 0.1% up to `ENVELOPE_GAS_FRACTION`, which moves to 10%, and joins the Neptunian curve smoothly there (a test checks it doesn't jump). The radius is taken at the present day, in the conversion. |
| S15-18 | **A Hycean world** is a sub-Neptune that keeps its envelope, whose solids are at least 10% water, and whose surface under the hydrogen is between 273 and 400 K. Its surface is `'hycean'`, its ocean `'under-hydrogen'`. They will be rare (the sprint list's estimate: 18 watery temperate planets in 5 000 systems); nothing forces them (decision 620's rule, applied here too). |

### Processes

| # | Decision |
| --- | --- |
| S15-19 | **Heat and melting.** A body's starting heat comes from its size, and for bodies that formed early from aluminium-26 (`earlyHeat` of the star, and formation time: half-life 0.72 Myr). Planets and moons over about 0.01 Earth masses melt fully (a magma ocean); smaller ones by the deposit rules' sizes. Heat then falls with time, slower for larger bodies (∝ radius), and tidal heating adds a constant floor for close moons (S15-24). |
| S15-20 | **Volcanism** lasts while heat is over a threshold. Its lifetime rises with mass up to about 3 Earth masses and then levels off (the deposit rules), so Mercury and the Moon stop within 1 to 3 billion years, Mars by about 3 to 4, and Earth and Venus go on. While active, it adds carbon dioxide and nitrogen to the air. |
| S15-21 | **Surface temperature:** equilibrium temperature from the brightening star and an albedo by surface, plus a greenhouse term from the air's pressure and gases (a simple fit through Mars, Earth, Venus and Titan). **Runaway greenhouse:** past the threshold flux for a wet planet (about 1.1 times Earth's today, scaled a little with gravity), water goes to vapour and is lost over a few hundred million years by escape, leaving the carbon dioxide. Because stars brighten, this can happen late. |
| S15-22 | **Keeping air:** the "cosmic shoreline" of Zahnle and Catling (2017): a body keeps air while its escape speed to the fourth power is above a constant times the XUV it has received. Below it, air is lost over a few steps. So Mars's thin air, Titan's thick one and the Moon's none come from the same rule. Air is also locked into rock where there is liquid water and plate tectonics (the carbonate cycle, which holds Earth's carbon dioxide down), and freezes out where it is cold enough (nitrogen and methane on the coldest bodies). |
| S15-23 | **Water:** a body starts with its `water` ingredient. Rocky planets put a share of it at the surface (most stays in the mantle). It is liquid between the freezing and boiling point at the surface pressure, ice below, vapour above. Years wet are counted while it is liquid. Icy bodies with enough heat inside keep an **ocean under ice**. |
| S15-24 | **Tides:** disk moons of giants get a tidal heat from the planet's mass, the moon's radius and its distance in planet radii, tuned so an Io-like moon stays volcanic, a Europa-like one keeps an ocean under ice and a Callisto-like one does neither. Small captured moons get none. |

### Rules

| # | Decision |
| --- | --- |
| S15-25 | **Plate tectonics** may start on a rocky planet of 0.5 to 5 Earth masses with liquid surface water and enough heat (~ 30% per billion years), and stops when the water or the heat goes. Venus-like and Mars-like starts should rarely get it. |
| S15-26 | **Oxidising water:** with oxygen-making life, always; otherwise ~ 10% for a planet wet for over a billion years (the deposit rules). |
| S15-27 | **Life**, by the deposit rules' table, with its odds as placeholders: simple life after a surface ocean of a billion years (~ 20%), life under ice (~ 5%, hidden), oxygen-making life after two billion more (~ 50%), and life dying out when the ocean goes. Hidden life under ice is not on `Body` (it would show on the map's data); it is in the summary's `hidden`, for sprint 20's geyser samples. Tuning to 1 system in 20 is sprint 16's; this sprint only reports the share. |
| S15-28 | **Large impacts** from stage 5 are applied at their dates: a crater over ~ 100 km on a body with a crust may start hot water there for a while, and a large enough one on a small body melts or breaks it. They are logged with the crater's width, for sprint 16's impact ores. |
| S15-29 | **Lava plains:** a body that had a full magma ocean and then volcanism gets later lava plains (~ 40%, the deposit rules' light-metal line), logged for sprint 16. |
| S15-30 | **Small bodies:** one pass, no steps. They melt by the deposit rules' sizes and early heat (none, partial, full). A fully melted one that took a large impact, or is in a belt, may be a **broken core** (~ 20% of melted belt bodies), which becomes iron-rich; this is the metal asteroid S14-20 left to this sprint. Its make-up changes, so its density and radius do too. It lists `melt` and `brokenCore` in `SmallBodyFacts`, and gets a short log. |

### The present day and the conversion

| # | Decision |
| --- | --- |
| S15-31 | **`world`** is made from the last state by `presentDay(state, fixed)`: the surface by a fixed order of tests (gaseous, molten, hycean, ocean, continental, icy, volcanic, desert, cratered), the main gas by the largest pressure, and the ice flags by the deposit rules' water-ice lines (polar ice on an airless rocky body with a small tilt, ~ 60%; ice under the soil on a once-wet, now-cold one, ~ 80%). |
| S15-32 | **Atmosphere heights** come from the present air, replacing sprint 13's placeholders (S13-24): the scale height times ln(P / 10⁻⁶ bar), which gives about 120 km for Earth, 100 km for Mars, 290 km for Venus and 570 km for Titan. Giants keep 1 000 km. The stand-in's home height follows (sprint 13's 200 km above it), so its checks are run again. |
| S15-33 | **The kind** in `PlanetFacts` is the present-day one, and `world.surface` carries what the map needs. `planetLooks` is removed; `bodyStyle` reads `body.world` when it is there and falls back on `genericLook` when it isn't (the real system). |

### The map

| # | Decision |
| --- | --- |
| S15-34 | **Looks from `world`** (as built in step 8, decision 639): the five generic maps of sprint 8b stay, and six more are made by a script from seeded noise, with no licensed source (`scripts/textures/generic.py`; ocean, continental, desert, volcanic, lava, banded). The surface picks one and a tint by its temperature: ocean and continental their own maps, in colour (blue water, barren land) under a near-white; molten the lava map, in colour; volcanic its map, dark with red when hot, sulphur yellow when cold (Io); desert its map, ochre to rust; cratered sprint 8b's, grey to scorched; icy sprint 8b's, frost white; a gaseous planet by mass: over 50 M⊕ the gas giant's map, from 10.5 M⊕ the ice giant's, under it a sub-Neptune, on the banded map in grey-blue; Hycean the banded map in pale teal. A large moon's icy and cratered surfaces keep sprint 14's tint by density. Every tint is varied a little by the body's ID. |
| S15-35 | **Atmosphere shells** take their colour from the main gas (carbon dioxide pale yellow, nitrogen blue, methane orange haze, hydrogen pale; as built, also water white and rock vapour orange, and a giant's or an envelope's in its own tint), with a haze for thick air (from 10 bar, rising with log P to its most at 100 bar; methane always hazy). A body with no air has none. |

### The developer view

| # | Decision |
| --- | --- |
| S15-36 | A developer setting, **Settings → Developer → Show generator history** (off by default), kept with the other settings. |
| S15-37 | With it on, a generated body's inspector gains a **History** section, collapsed at first, after its facts: one line per entry, oldest first, with the time ("1.2 Gyr") and the rule's line, and the values it changed in small text. The star's history appears too (S13-30 left a note for this). The present-day `world` rows (surface, air and pressure, temperature, ice, ocean, volcanism, life) show for everyone, since they are what anyone could see on arrival; sprint 17 decides what is known. |
| S15-38 | The history comes from running the generator again on the scenario's seed, once per game, kept beside the world, only when the setting is on and `GENERATOR_VERSION` matches (S15-5). |
| S15-39 | **The browser** (everyone, decision 632): the detail pane shows each planet's and large moon's surface, air and temperature, and a History expander per body with the same lines. The table gains columns for **surface oceans**, **sub-Neptunes** and **life**, and filters for "has a surface ocean", "has a Hycean world" and "has life". `SystemRow` gains `oceans`, `subNeptunes`, `hycean`, `living`, `runaway`, and the diagram colours planets by surface. |

## Files

| Area | Create | Change |
| --- | --- | --- |
| `model/system/` | | `body.ts` (`WorldFacts`, validation), `CLAUDE.md` |
| `generation/systems/` | `evolution/evolve.ts` (the stage, the steps, the runner), `evolution/state.ts` (the state, `BodyFixed`, the starting state), `evolution/star.ts` (brightening, XUV), `evolution/processes.ts` (heat, volcanism, temperature, escape, water, tides), `evolution/rules/` (`interior.ts`, `water.ts`, `life.ts`, `impacts.ts`, `index.ts` with `RULES` and `ruleText`), `evolution/presentDay.ts`, `evolution/smallBodies.ts`, `evolution/replay.ts` (test support: replay a log), and tests beside them; `analogues.test.ts` | `types.ts`, `generate.ts`, `cores.ts`, `physical.ts`, `convert.ts`, `stats.ts`, `seeds.test.ts`, `generate.test.ts`, `CLAUDE.md` |
| `generation/scenarios/` | | `scenario.ts` (params carry `generator`), `generatedScenario.ts`, its tests |
| `gameplay/game/` | | `save.ts` (`SAVE_VERSION` 4), `generated.done.test.ts` |
| `app/store/` | `generatedHistory.ts` (the history for the current game, when wanted) | `settings.ts`, `systemBrowser.ts`, `CLAUDE.md` |
| `app/render/` | | `bodyStyle.ts`; remove `planetLooks.ts` and its uses |
| `app/ui/` | `panels/HistoryList.tsx`, `historyText.ts` (pure: times and changes in words) | `panels/BodyInspector.tsx`, `panels/bodyDetails.ts`, `systems/SystemDetail.tsx`, `systems/SystemTable.tsx`, `systems/SystemDiagram.tsx`, the settings panel, `CLAUDE.md` |
| Repository | | `scripts/systems/report.mjs` if new columns need it, `test/smoke/generated.mjs`, `test/smoke/systems.mjs`, `docs/` (features, architecture, interface, decisions), the `run-app` skill if a check moves |

## Steps

Each step ends with the usual checks passing and a commit.

1. **Interface.** `WorldFacts` on `Body` with validation, the save at version 4, `GENERATOR_VERSION` in params, the new types, and an `evolution` stage that does nothing yet.
2. **Envelopes.** Stage 3's thin envelopes, the `'sub-neptune'` kind and the radius rule. Then check the known transfers (seeds 5, 42 and 85), the stand-in's home, and the mix of systems with `npm run systems`, before and after. Record what moved.
3. **The engine.** Steps, the state, the starting state from each body, the runner with processes and rules, per-rule streams, the log with `changes`, and `replay`. Tested with two toy rules.
4. **Processes.** The star's brightening and XUV, heat and melting, volcanism, temperature and the runaway greenhouse, escape of air and envelopes, water, tides.
5. **Rules.** Tectonics, oxidising water, life, impacts, lava plains; the small bodies' pass and broken cores.
6. **Present day and conversion.** `presentDay`, `world` on each body, atmosphere heights, present kinds, the summary. The thousand-seed checks. The stand-in's checks again.
7. **Analogues and tuning.** The five analogues (below) until they pass; `stats.ts`' new features and `npm run systems`; record the measurements.
8. **On the map.** Looks and atmosphere shells from `world`; remove `planetLooks`. Open several systems and look.
9. **The developer view.** The setting, the inspector's History and world rows, the browser's detail, columns and filters.
10. **Close.** Smoke checks, documents, decisions, and screenshots of three systems and the history view.

## Tests

- **Stage 3:** a 5 Earth-mass core finished early holds an envelope in range, a late one less or none, one under 2 Earth masses none; a body's other draws are the same as before the envelope draw was added.
- **Radius:** the envelope radius joins the Neptunian curve without a jump at `ENVELOPE_GAS_FRACTION`; a 5 M⊕ planet with 1% hydrogen comes out near 2 to 2.5 R⊕.
- **Steps:** 30 steps, increasing, from 10 Myr to exactly the star's age; a body joins after it formed.
- **Engine:** a toy rule fires at its odds over many streams; a `once` rule fires once; adding a second rule leaves the first's draws unchanged; stage 6 leaves its input unchanged.
- **Traceability:** for every body of every system in the thousand seeds, replaying its log over its starting state gives its last state exactly, and every `world` field that isn't its default has an entry that set it.
- **Processes alone:** brightening gives 70% at the start and 100% at the star's age; an envelope close to a G star is gone within a billion years and one at 1 AU round it survives if over ~ 1%; the shoreline keeps air on a Titan-like body and none on a Moon-like one; tidal heat makes an Io-like moon volcanic and a Callisto-like one not.
- **The analogues** (`analogues.test.ts`): hand-made starting states for Mercury, Venus, Earth, Mars and the Moon around a 4.6 billion year old Sun, each evolved over 200 streams. "Usually like them" means at least 70% of runs give:
  - **Mercury:** airless, dry, cratered or volcanic, volcanism over before 3 Gyr.
  - **Venus:** a runaway greenhouse, thick carbon dioxide (over 30 bar), no surface water, over 500 K.
  - **Earth:** surface water liquid today and for over 3.5 billion years, nitrogen air near 1 bar, temperate, plate tectonics. (Life isn't required: its odds are sprint 16's.)
  - **Mars:** air under 0.1 bar, once wet and now dry or frozen, ice under the soil, volcanism over.
  - **The Moon:** a magma ocean, lava plains, airless, volcanism over before 3 Gyr.
- **Hycean:** a hand-made watery 5 M⊕ planet with 1% hydrogen at a temperate distance from a K star becomes Hycean; the same at 0.1 AU is stripped.
- **A thousand seeds:** validation passes (including `world`); no `NaN`; the spacing rule still holds after stage 6; stage 6 changes no orbit, and no mass except envelopes and broken cores; at least one sub-Neptune in 20% of systems; Hycean worlds appear at least once in the run of `npm run systems -- --count 5000`, and in under 2% of systems. The run stays within its time limit.
- **Saves:** a generated world with `world` survives a save and a load; a version 3 save is listed greyed; a save made with another `GENERATOR_VERSION` loads, and its history view says why it is empty.
- **Rows:** the new row fields against a hand-made summary.
- **App** (jsdom): the History section shows only with the setting on; the world rows show; the browser's new filters and the count.
- **Performance** (`npm run perf`): 500 rows still under 3 seconds and 3 ms per system on average. Stage 6 is the risk here (S15-7: 30 steps × ~ 15 bodies × the rules), so the perf check runs at the end of step 6, not step 10.
- **Smoke:** open a generated system and check an atmosphere and a surface look; turn on the setting and read a history; in the browser, filter by "has a surface ocean" and open one.

## Done when

1. Starting conditions like Mercury's, Venus's, Earth's, Mars's and the Moon's evolve into something like them in at least 70% of runs.
2. Every present-day feature can be traced to a line in the log: the replay test passes for a thousand seeds.
3. Sub-Neptunes exist, close ones are stripped, and Hycean worlds appear, rarely.
4. A body's look on the map comes from its present-day surface and air.
5. A developer can read any generated body's history in the inspector and the browser.
6. The known transfers still fly, and the stand-in still has a home in a thousand seeds.
7. `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run perf` and `npm run smoke` pass.
8. `features.md`, `architecture.md`, `interface.md`, the `CLAUDE.md` files and the decision log are up to date, and `gameplay-ideas.md`'s two questions under "Generation" are moved out.

## Risks

- **The sprint is large.** Two new kinds of planet, a stage bigger than the others together, and a developer view. If it runs long, cut in this order: the browser's new columns and filters, the atmosphere colours by gas, the small bodies' pass (back to sprint 16, which needs it for metal asteroids).
- **Analogues can be tuned to pass without the rules being sound.** Keep the five analogues as checks, but judge the spread in `npm run systems` too: if every temperate planet becomes an Earth, the rules are too narrow.
- **Envelopes move planets.** Adding mass to cores changes spacing, so many seeds change, as decision 633 did. Step 2 measures it before anything is built on top.
- **Rules read each other's results.** Order matters, and a change to one rule can shift another's outcomes even though its draws stay the same. The replay test and the analogues catch the worst of it.
- **The physics fits are from memory.** The brightening, XUV, shoreline and Lopez–Fortney constants are to be checked against sources in step 4 (arXiv papers download from `export.arxiv.org`; `arxiv.org` itself and Wikipedia are blocked here), and cited in the code.

## As built

**Deviations from the plan**

- **The stand-in may start round a sub-Neptune** (decision 638), and with no planet with room, round a large moon or the star (641).
- **Generated orbits were revised** at the user's request (step 7b, decision 641): S14-13's empty band round giants dropped, hot giants in 3% of systems (were ~10%), wider eccentricities and tilts with an 8-Hill-radius gap between whole orbits, and a star tilted from the disk. **Tides round close-in orbits** (step 7c, decision 643), replacing the hot giant's fixed damping. `GENERATOR_VERSION` went from 1 to 8.
- **Two sprints were added:** 16b, wide binaries and red giants (642), and 16c, each body's own generated surface (639); this sprint made six procedural generic maps instead of finding licensed ones (S15-34). Integrated graphics became a technical constraint (640).
- **The Lambert tool's arrival correction could miss without a warning** (found in step 7b with seed 85): first moved to sprint 18, then fixed in a separate session and merged with pull request 19 (`lambertTransfer.ts` finishes the correction from a wide orbit, and refuses an encounter it misses). `generated.done.test.ts` flies seed 85 again, beside seed 1577.
- **Rules and processes** changed in tuning (step 7): magma oceans breathe out an early atmosphere, heat comes from rock, lava plains are certain after a lasting magma ocean (the deposit rules' 40% is sprint 16's ore roll), disk moons form late, icy bodies don't melt through, life under ice needs its ocean on rock, and the two ice chances are rules rolled at the star's age. Titan's atmosphere comes out 293 km high, not the plan's 570.
- **The history view** shows each large impact once, as stage 6 applied it (the generator logs it twice), and leaves out of the small text what the line already says (step 10). The browser's new columns are headed Ocean, Sub-N. and Life, and a compact chain reads "Chain", so the table fits a 1 400 px window.
- Nothing from the "cut in this order" list was cut.

**Measurements** (a cloud machine without a GPU; seeds seed-1 to seed-1000, generator 8)

| What | Result |
| --- | --- |
| Analogues, 200 runs each (target 70%) | Mercury 100%, Venus 100%, Earth 86%, Mars 79.5%, the Moon 100%; Io, Europa and Callisto 100% (every run asked) |
| 500 rows (`npm run perf`) | 1 123 ms, 2.25 ms each (limits 3 s and 3 ms; 1.45 ms at the end of sprint 14) |
| Systems with a surface ocean | 36.5% |
| …surface life (sprint 16's target 5%) | 11.1% |
| …life under ice (hidden) | 4.6% |
| …a runaway greenhouse | 54.4% |
| …a sub-Neptune | 75.3% (1.8 a system) |
| …a Hycean world | 0.1% (all round M dwarfs; 0.1% over 5 000 seeds at step 7) |
| …a temperate planet (by equilibrium temperature) | 50.3% |
| Migration: none, chain, hot giant, grand tack | 64.6, 21.8, 3.0, 10.6% |
| Planets' surfaces (9 282) | gaseous 3 240, icy 2 322, volcanic 1 778, cratered 1 252, continental 438, desert 104, molten 100, ocean 47, Hycean 1 |
| Large moons' surfaces (5 793) | icy 5 173, volcanic 329, cratered 289, continental 1, desert 1 |
| Stage 6 entries per body | median 6, 90% at most 9, at most 14 (step 6) |

**Done when**

1. **Analogues:** met. Mercury, Venus, Earth, Mars and the Moon pass in 100, 100, 86, 79.5 and 100% of 200 runs (`analogues.test.ts`), and Io, Europa and Callisto in every run.
2. **Traceability:** met. `seeds.test.ts` replays every stepped body's stage 6 entries over its starting state to its last state, for a thousand seeds, and checks that every categorical `world` field has an entry that set it.
3. **Sub-Neptunes and Hycean worlds:** met. Sub-Neptunes are in 75% of systems; 235 close ones were stripped when stage 6 came in (22 of 23 above 100 F⊕); Hycean worlds are in 0.1% of systems.
4. **Looks from `world`:** met. `bodyStyle` reads `Body.world` (map, tint and shell); `planetLooks` is gone; `generated.mjs` checks a surface and a shell.
5. **The developer view:** met. The inspector's History (with the developer setting) and the browser's History expanders, both checked by `systems.mjs` (8b, 11).
6. **Transfers and the stand-in's home:** met: seeds 5, 42 and 85 fly (85 after the Lambert fix of pull request 19), and seed 1577 joins them as a second wide-giant case. Every seed of the thousand has a home.
7. **Checks:** met. `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run perf` and `npm run smoke` pass.
8. **Documents:** met. `features.md`, `architecture.md`, `interface.md`, the `CLAUDE.md` files and the decision log (635 to 643) are up to date, and the two "Generation" questions are gone from `gameplay-ideas.md` (with the rule-format proposal decision 635 settled).

**Known and left**

- **Surface life is in 11% of systems,** against the 1 in 20 sprint 16 is to tune it to; Mars-like planets now stay wet for billions of years.
- **Volcanic surfaces are common** (1 778 planets): airless close-in or Venus-like planets of 0.3 to 3 M⊕ stay active to today, as "Earth and Venus go on" gives. "Recent" volcanism isn't counted, since `presentDay` has no clock.
- **Titan's atmosphere** comes out 293 km high, not 570: the warmer upper air and falling gravity aren't modelled.
- **Sub-Neptunes and ice giants** are told apart on the map by mass (10.5 M⊕), since `world` has no kind; the few between take the other's tint.
- **The banded map** (sub-Neptunes, Hycean worlds) shows rings near the poles when seen from above.
- **Q'ₚ** for tidal rounding (100 for solid planets, 10^5.5 for giants) is one value each; real planets vary by an order of magnitude or more.
- **Small bodies** have no impacts of their own, so only belt bodies become broken cores; stepped bodies are never broken.
- **Thick carbon dioxide on temperate worlds:** many continental worlds sit under 5 to 30 bar; the haze starts at 10 bar so they don't all look grey-yellow.
- **The inspector's stacked headers:** when a section is scrolled under the stuck headers above it, a sliver of its last line can show below them (seen in step 9's screenshot under Orbit, which was open). It is the sticky layout, not a closed section leaking, and was left.

### Step notes

**Step 2 (envelopes).** `GENERATOR_VERSION` 2. Lopez & Fortney's equation 3 checked against arXiv:1311.0329: 2.06 R⊕, M^−0.21, (f/5%)^0.59, F^0.044; the printed age exponent (−0.18) is for enhanced opacity, and −0.11 (solar metallicity, their text) is used. Their equation 2's radiative atmosphere is added to 1 bar (ln 100 ≈ 4.6 scale heights). From 5% of gas the radius moves to the Neptunian curve, met at 10%: with no blend, L&F gives about 3.8 R⊕ for 5 M⊕ at 10% against the curve's 1.9. Tides keep sprint 13's 2% line, and a sub-Neptune locks as its bare core, so no planet's locking changed. Water delivery and large impacts treat a sub-Neptune as its core. The stand-in's home: innermost rocky ≥ 0.3 M⊕, then the innermost sub-Neptune, then the most massive.

Measured on seeds seed-1 to seed-1000, before and after:

| | Before | After |
| --- | --- | --- |
| Systems changed in any way | | 828 |
| Planets (all systems) | 8 920 | 8 920 (no system's count changed) |
| Gas giants, ice giants | 754, 729 | 754, 729 |
| Rocky, icy | 4 061, 3 376 | 3 145, 2 447 |
| Sub-Neptunes | | 1 845 (20.7% of planets; in 72% of systems) |
| Sub-Neptunes' envelope, median (10–90%) | | 0.66% (0.15–3.1%) |
| Sub-Neptunes' radius, median (10–90%) | | 2.3 R⊕ (1.8–3.0) |
| Systems with a temperate planet | 62.6% | 45.7% (sub-Neptunes aren't solid) |
| Stand-in's home: rocky, icy, sub-Neptune, giant | 745, 165, 0, 90 | 693, 128, 97, 82 (94 homes moved) |

Seeds 5, 42 and 85 still fly (seed 5's two inner planets are now sub-Neptunes; it starts at the innermost). Stage 6 will strip the close envelopes (step 4).

**Step 3 (the engine).** In `evolution/evolve.ts`, `state.ts`, `processes.ts` and `replay.ts`, tested with toy rules; `RULES` and `PROCESSES` stay empty, so no seed's system, summary or history changed and `GENERATOR_VERSION` stays 2 (only `ws.states` is new, holding each body's starting values). Choices made: a rule draws one number every step its condition holds, whatever the odds, so tuning odds never moves its stream; `{ perGyr: p }` is 1 − (1 − p)^(dt / 1 Gyr); a body's first step counts its `dt` from its formation. Processes return values they move steadily (`set`, not logged) and thresholds crossed (logged); so that replay stays exact, what moved steadily since its last entry is logged once at the star's age as `present-day` ("Slow changes up to the present day"). A temperature, say, is then traced to that entry, not a threshold: step 6's traceability check should keep it to continuous values. `BodyFixed` gained `kind`, a moon's `origin` and `planetMass`, and `impacts`; its radius is the solid surface's (a sub-Neptune's core), and its tilt is the conversion's own, re-derived from the body's `conversion` stream without advancing it (0 when locked and for moons). The thousand seeds check the replay. `npm run perf`: 500 rows in 0.75 to 0.82 s (0.75 to 0.78 s before).

**Step 4 (processes).** `GENERATOR_VERSION` 3. `evolution/star.ts` and six processes in `evolution/processes.ts` (heat, volcanism, envelope escape, air, temperature, water), with physical starting values in `state.ts`; `withEnvelope` puts the envelope left back in each sub-Neptune's mass, so a stripped one is converted as its bare `'rocky'` or `'icy'` core. Checked against sources: Gough (1981) as planned; the XUV decay is Ribas et al. (2005)'s t^−1.23 (the plan said −1.2), saturated before 0.1 Gyr; Jackson et al. (2012, arXiv:1111.0031) find FGK saturation times of 10^7.8–10^8.3 years, so K stars get 0.2 Gyr and M dwarfs keep the plan's 1 Gyr; the Sun's XUV today is 4.6 erg s⁻¹ cm⁻² at 1 AU. Energy-limited escape is Zahnle & Catling's eq. 28 with η = 0.1. The shoreline's constant is read off Zahnle & Catling's Fig. 2 (arXiv:1702.03386): I_xuv/I⊕ = (v_esc / 6.32 km/s)⁴, Mars on the line; past it air falls with an e-folding time of 20 Myr / (x − 1). The runaway greenhouse is Kopparapu et al. (2014, arXiv:1404.5292): 0.99, 1.107 and 1.188 F⊕ for 0.1, 1 and 5 M⊕ (the plan's "about 1.1"; Kopparapu 2013's 1 M⊕ value was 1.0512), with their fit in the star's temperature. Choices: the greenhouse is grey, τ = Σ k (P^0.3 + P^1.2)/2 (a single power law through Mars and Venus made 1 bar of CO2 on Mars 140 K too warm); methane over 0.01 bar gives Titan's haze albedo; carbonates lock only with liquid water and plate tectonics, as the plan says (so until step 5 no planet locks any); a rocky body puts 30% of its water at the surface; a giant's (and an envelope's) temperature is 1.5 times its equilibrium temperature, at 1 bar; under an envelope water is liquid from 273 to 400 K. Tides: 5 times Earth's heat for an Io, ∝ M_p^2.5 R³ a^−7.5, so Europa ≈ 0.1 (an ocean under ice) and Callisto ≈ 2e-4.

Processes alone, on hand-made Sun-system bodies (4.6 Gyr): Mercury airless, dry, volcanoes silent at 2.4 Gyr; Venus a runaway greenhouse, 87 bar CO2, 730 K; Earth without plate tectonics boils (116 bar CO2, 680 K; with them it stays at 291 K, 1.4 bar N2, wet 4.5 Gyr); Mars 0.007 bar, frozen, volcanoes silent at 3.7 Gyr, but never wet; the Moon airless, silent at 1.6 Gyr; Io volcanic, Europa and Ganymede with oceans under ice, Callisto neither; Titan keeps 0.8 bar N2 (some froze out under the faint young Sun). Step 7 has Mars's wet past and Earth's tectonics to tune.

Measured on seeds seed-1 to seed-1000, before and after: sub-Neptunes 1 845 (20.7% of planets, in 72.3% of systems) → 1 610 (18.0%, 69.5%): 235 stripped, 22 of 23 above 100 F⊕, 147 of 274 at 10–100, 61 of 366 at 1–10, 5 of 1 182 below. Systems with a temperate planet 45.7% → 46.5%. The stand-in's home: rocky, icy, sub-Neptune, giant 693, 128, 97, 82 → 719, 128, 71, 82 (34 homes moved); seeds 5, 42 and 85 still fly. Stage 6 entries per body: median 3, 90% at most 5, at most 8. 161 solid planets (in 15.6% of systems) end with liquid surface water, 734 in a runaway greenhouse. `npm run perf`: 500 rows in 1.0 to 1.2 s (0.7 to 0.8 s before), after `systemRows` stopped copying the history it doesn't use.

**Step 5 (rules).** `GENERATOR_VERSION` 4. Four tables in `evolution/rules/` (`impacts.ts`, `interior.ts`, `life.ts`, `water.ts`) and the small bodies' pass in `evolution/smallBodies.ts`. The engine gained three optional fields on `Rule`: `again` (fire more than once in a step, for stage 5's impacts, two of which can fall in one step), and `time` and `data` (an entry's own date and data: an impact is logged at its date with `craterKm`). One-off chances (simple life, oxygen-making life, life under ice, oxidising water without life, lava plains) are rolled once, at the step their condition is first met (`reachedThisStep`), not every step. Choices: plate tectonics start at 0.3 × heat per Gyr (heat relative to Earth's today, capped at 0.9), so ~30% a Gyr at Earth's present heat and more while young; at a flat 30% a Gyr, an Earth-like start would get plates before its CO2 boils its oceans (liquid from 0.07 to 1.98 Gyr without plates) only about half the time. Plates need a rocky, non-icy planet of 0.5 to 5 M⊕ of solids, liquid water and heat ≥ 0.5, and stop when either goes. Hot water at an impact needs a crater ≥ 100 km, a crust (no envelope, surface under 1 400 K) and water in the body, and is deterministic (`hotWater: 1` on the entry; sprint 16 rolls its ores). An impact melts a body under 1 000 km through when its crater is at least half the radius; stepped bodies are never broken (that would change their mass). Lava plains and hot water change no value; they are entries for sprint 16. Surface life dies when the surface water stops being liquid (a freeze too); life under ice when its ocean goes. Broken cores: only fully melted bodies of the two belts (not strays or comets; small bodies have no impacts of their own), 20%, keeping their iron and rock to 85% iron, so smaller and denser; a few dwarf planets become asteroids that way (seed 1 lost two). The summary's `hidden` is filled (`hiddenOf`).

Informal analogues, 200 streams each (hand-made Sun-system starts, all rules): Mercury 100%, Venus 100% (never wet, so never plates), Earth 95.5% (191 of 200 got plates; 9 boiled first), Mars 0% (never wet: unchanged by the rules, step 7), the Moon 45.5% (lava plains at their 40%; step 7). Measured on seeds seed-1 to seed-1000: systems with surface life today 5.1% (6.0% ever), oxygen-making life 2.0%, life under ice 16.7%, oxidising water 6.0%, plate tectonics today 14.2% (25.7% ever), lava plains 93.3%, a metal asteroid 16.3% (223 broken cores of 34 218 small bodies; melt none 24 877, partial 7 980, full 1 361; about 6% of comets melted partly). Seeds 5, 42 and 85 still fly and every seed has a stand-in home. `npm run perf`: 500 rows in 1.15 s, 2.3 ms each (2.0 to 2.4 before).

**Step 6 (present day and conversion).** `GENERATOR_VERSION` 5. `evolution/presentDay.ts`: `presentDay(values, fixed)` → `WorldFacts`, pure, by S15-31's order of tests (molten from 1 400 K, the crust line impacts already used; ocean from 5 km of global water, continental from 0.1 km; icy; volcanic while active, since `presentDay` has no clock, so "recent" volcanism isn't counted; desert from 1 mbar; else cratered). Hycean per S15-18 (`isHycean`). Each planet and each moon above the major-body mass gets its `world` in `ws.worlds` from stage 6, which the conversion puts on the `Body`, `PlanetFacts` and `MoonFacts`; `placeholderWorld` and the S13-24 placeholder heights are gone, and the conversion throws for a planet without a present day. `PlanetFacts` gained `runaway` (for the statistics; `world` has no field for it). Choices: the two ice chances are rules (`rules/ice.ts`, `polar-ice` 60% under a 10° tilt, airless and under 500 K; `ground-ice` 80%, once wet, now under 273 K and not boiled), rolled at the last step only, on their own streams (`purposeRng(stage, body, rule.id)`) and logged; they set the new state values `polarIce` and `groundIce`. So that the traceability check holds for categorical fields, three thresholds were added to the processes: `surface-melted` and `surface-set` (the 1 400 K line, in `temperature`) and `air-gathered` and `air-lost` (a last process, `airCover`, at 10⁻⁶ bar, with a new state value `airless`; `presentDay`'s main gas is `'none'` exactly when it is set). Hot water at an impact (S15-28) now needs seas, ice or an ocean under ice at the impact's date, read from the values at the start of its step (`Rule.data`'s new `start`), not water lost to space or kept in the mantle; and a body's stage 6 entries are sorted by time (stably; replay is unchanged, since no entry dated inside a step sets a value an earlier one in it set). Comets never melt (they form late and far out). Atmosphere heights are H × ln(P / 10⁻⁶ bar) with H = RT/(μg) at the surface, μ the main gas's, capped at 1 000 km; giants and envelopes keep 1 000 km. This gives Earth 118, Mars 93 and Venus 287 km, but Titan 293 km, not the plan's 570 (which needs the warmer upper air or falling gravity; neither is modelled). The rule engine forks each body's stream once for all its rules (same streams, half the hashing), which paid for the step's cost.

Measured on seeds seed-1 to seed-1000: planets' surfaces gaseous 3 092, icy 2 551, volcanic 1 984, cratered 878, continental 215, molten 105, desert 71, ocean 23, Hycean 1 (of 8 920); large moons icy 4 972, cratered 324, volcanic 258, desert 2. Systems with a surface ocean 23.2%. Solid bodies with air: 3 257, heights 6 km (10%), 67 (median), 304 (90%), 657 at most, none capped. Stage 6 entries per body: median 6, 90% at most 9, at most 14; `air-gathered`/`air-lost` about one a body. Over 5 000 seeds (`npm run systems -- --count 5000`): a surface ocean 22.3%, a sub-Neptune 69.7%, a Hycean world 0.1% (0.2% round M dwarfs, under 0.05% round the others), surface life 5.5%, a runaway greenhouse 51.4%. Many airy rocky planets stay volcanic to the present day (the heat process's lifetimes), so deserts are few; step 7's tuning. Seeds 5, 42 and 85 still fly and every seed in the stand-in check has a home. `npm run perf`: 500 rows 2.67 to 2.84 ms each, against 2.89 to 2.96 for step 5 measured on the same (slower than before) machine.

**Step 7 (analogues and tuning).** `GENERATOR_VERSION` 6. `analogues.test.ts`: hand-made Mercury, Venus, Earth, Mars and the Moon round a 4.6 Gyr Sun, and Io, Europa and Callisto round a Jupiter (formed at 4 Myr), each over 200 streams with every rule. Pass rates: Mercury 100%, Venus 100% (88 bar CO2, 734 K), Earth 86% (the rest boil before plates start), Mars 79.5% (capped by ground ice's 80%), the Moon 100%; Io, Europa and Callisto 100% (the test asks for every run). The tuning, each change with its reason:

- **Magma oceans breathe out an early atmosphere** (`MAGMA_OCEAN_CO2`, 50 bar per M⊕ of rock and iron times g/R², and `OUTGAS_N2` of it; Elkins-Tanton 2008). A body that melted through starts under thick CO2, as models of Earth's and Mars's magma oceans give; the volcanoes' `OUTGAS_CO2` falls from 11 to 6 so Venus's total stays near 90 bar. This is Mars's wet past: ~7 bar warms it above freezing from ~0.1 Gyr until the shoreline strips the air at ~3 Gyr, leaving it frozen under ~0.01 bar. Earth starts as a hot (~500 K) ocean under ~50 bar until plates lock the CO2 away (~0.3 Gyr), the Hadean of Sleep & Zahnle (2001).
- **Freezing out uses the temperature the air gives.** It had used the last step's temperature, which at the start is the airless one, so a magma ocean's CO2 froze out at once and was deleted for good.
- **Water covers part of the ground** (`COVER_FULL_DEPTH`, 3.8 km of global layer, Earth's 2.7 km covering 71%): a little ice brightened a whole planet to the ice's albedo, which kept Mars a snowball under any air.
- **Heat comes from rock** (`heatSize`: rock over `EARTH_ROCK`, per area, capped at 3 M⊕), not the radius: iron and ice make no radioactive heat. `VOLCANIC_HEAT` 0.25 → 0.3. Volcanism ends: the Moon ~1 Gyr, Mercury ~1.3, Mars ~3, 0.22 M⊕ at ~4 to 4.5 (Siasaso III, Tavira1 gen-p3, now stops at its last step, 4.3 Gyr: any rule in which lifetime rises with mass puts twice Mars's mass about 1.3 times Mars's lifetime), 0.5 M⊕ and up past 5. Earth's heat today is unchanged. Planets volcanic today 4 521 → 3 099 of 5 827 solid ones; with a volcanic surface 1 984 → 1 674, nearly all of 0.3 to 3 M⊕, airless close-in or Venus-like: what "Earth and Venus go on" gives, so not cut further.
- **Lava plains are certain** after a full magma ocean and `LAVA_PLAINS_AFTER` (0.3 Gyr) of volcanism, and never on icy bodies (S15-29 changed): the deposit rules' ~40% is the chance of titanium-rich ore in such plains, for sprint 16 to roll; the plains themselves follow from lasting volcanism. Icy bodies with lava plains 1 660 → 0.
- **Disk moons form late** (`DISK_MOON_TIME`, from half to all of the time from the planet's forming to the gas's end, at least 0.1 Myr after it; Canup & Ward 2006: the surviving moons are the disk's last), and **icy bodies don't melt through** below `ICY_FULL_MELT_MASS` (0.1 M⊕): accretion and aluminium-26 melt their ice, not their rock (at most `'partial'`; a large impact the same). Moons fully melted 3 131 → 402 of 5 556 (251 rocky inner disk moons, Io-like).
- **Tides:** `TIDAL_IO` 5 → 10 (Io's measured heat flow is ~25 times Earth's): the largest round value that keeps a Europa-like moon (0.19) under the volcanic line, so Tavira19 gen-p5's moon a (964 km at 6.7 radii, 0.92 M_J) now stays volcanic (tides 0.45). It keeps its ocean under ice: it is 12% water, so an icy surface over an ocean over an active rocky interior, which is consistent (left as is).
- **Life under ice needs its ocean on rock** (`oceanOnRock`: the water's weight under 0.35 GPa, past which high-pressure ice parts ocean from rock: Europa yes, Ganymede and Titan no). The deposit rules ask for it and the rule had missed it, so every large icy body with an ocean counted. Systems with life under ice 16.7% → 4.4%.

Speed, without changing any system (the generator's output for 300 seeds hashed the same before and after each change): a certain rule (odds 1) draws nothing and makes no stream unless its effect takes one; `Rule.data`'s `start` is copied only on steps where its condition already holds; the state keeps one shape (its optional values present, undefined); `isGiant` compares strings; the greenhouse's inverse follows Newton's root, evaluating only the bisection's steps near it, and stops when the albedo repeats; the conversion stream is made once per system; `systemRows` doesn't copy the summary's lists (`summaryOf`'s `copy`); and `buildBodySystem` copies its plain inputs by hand rather than with `structuredClone`. `npm run perf`: 500 rows 1.96 to 2.22 ms each, against 2.77 to 2.95 for step 6's code measured alongside on the same machine.

Measured on seeds seed-1 to seed-1000, before (step 6) and after:

| | Before | After |
| --- | --- | --- |
| Planets' surfaces: gaseous, icy, volcanic, cratered | 3 092, 2 551, 1 984, 878 | 3 092, 2 313, 1 674, 1 217 |
| continental, molten, desert, ocean, Hycean | 215, 105, 71, 23, 1 | 401, 88, 99, 35, 1 |
| Large moons: icy, cratered, volcanic, desert | 4 972, 324, 258, 2 | 4 966, 273, 314, 2 (and 1 continental) |
| Systems with a surface ocean | 23.2% | 33.2% |
| …surface life | 5.1% | 10.1% |
| …life under ice | 16.7% | 4.4% |
| …a runaway greenhouse | 50.9% | 50.7% |
| …a sub-Neptune, a Hycean world | 69.5%, 0.1% | 69.5%, 0.1% |
| …a temperate planet (by equilibrium temperature) | 46.5% | 46.5% |
| Temperate solid planets (654): continental, volcanic, cratered, icy, desert, ocean | 210, 228, 67, 97, 29, 22 | 197, 218, 103, 74, 41, 20 |

Temperate planets don't all become Earths: 30% have surface seas, as before. Surface life doubles, because Mars-like planets are now wet for billions of years; sprint 16 tunes life's odds. Over 5 000 seeds: a surface ocean 32.6%, surface life 10.0%, a Hycean world 0.1%. Seeds 5, 42 and 85 still fly, every seed in the stand-in check has a home, and the replay and order checks pass. Not changed: small bodies still melt by `meltOf` without `icy` (icy belt bodies can still melt through and become broken cores).

**Step 8 (on the map).** `render/planetLooks.ts` and its test are gone; `bodyStyle(body)` takes no look. A body with a `world` gets its map and tint from `worldSurface` and its shell from `worldAtmosphere` (S15-34, S15-35, as revised above); the rest (the real system, generated small bodies) is as before. `world` has no kind, so a gaseous planet is told by its mass: a sub-Neptune's core is under 10 M⊕ with at most 5% of gas (at most 10.53 M⊕), an ice giant's at least 10 M⊕ with at least 5% more (10.5 M⊕), so `SUB_NEPTUNE_MAX_EARTH_MASSES` is 10.5 and the few between take the other's tint. The giants' tint stops are sprint 13's times 1.5, since `world.temperature` is at 1 bar. The haze was first planned from 1 bar, but the many temperate continental worlds under 5 to 30 bar of carbon dioxide then looked grey-yellow, so it starts at 10. Maps: the six procedural ones of `scripts/textures/generic.py` (numpy and Pillow, fixed seeds; the same bytes on a second run), reviewed and kept as they were; `ocean`, `continental` and `lava` are in colour, so `BodySurface.mapColor` (until now a borrowed star map's) also multiplies a generic map in colour, and the tint is the flat sphere's colour before it loads. They are credited in `public/textures/CREDITS.md` as made for the game; `test/textures.test.ts` checks all eleven generic maps. The SOI rings, approach ghosts and orbit lines now read `bodyColor` (the marker's colour alone) rather than the whole style.

Integrated graphics (decision 640): nothing new runs per frame. `bodyStyle` is called when the layers are built and when a body's map is first asked for, as before; the one per-frame caller (the SOI rings) now calls the cheaper `bodyColor`. The six maps are 1024×512 WebP (186 KB together), loaded lazily the first time a disc is 6 px across, like the others; materials are the same Lambert ones, and the shells the same shader, one per body with air, as before (generated bodies with air already had a shell). `public/textures` is 4.7 MB.

Looked at in the browser (SwiftShader, 1200 × 800): seed 12 (an ocean world and a continental one under 12 and 32 bar of CO2, a lava world, a sub-Neptune, a gas giant with icy moons, an ice giant) and seed 18 (a Venus-like volcanic world under 61 bar of CO2 at 685 K, a continental world). The smoke check `generated.mjs` gains seed 42's gen-p2 in the icy map with no shell (airless), and gen-p4's blue nitrogen shell; the debug handle's `bodySphere(id)` gives `generic` and `atmosphereStyle`.

**Step 9 (the developer view).** Settings → Developer → **Show generator history** (`settings.ts`'s `developer.generatorHistory`, off, sanitised, kept with the units). `store/generatedHistory.ts`: `historyOf(params)` is `none` for the sandbox and stress scene, `changed` when the params' `generator` isn't `GENERATOR_VERSION`, else `ready`, from `generateSystem` on the seed and epoch, kept for the last seed (so once per game, and a reload of the same game doesn't run it again); `useGeneratedHistory()` is null, and runs nothing, while the setting is off. The inspector: a **World** section after Physical for every generated planet and large moon (`panels/worldText.ts`; new `formatTemperature` and `formatPressure`, and `K`, `bar` and `mbar` dim as units in readouts), and with the setting on a **History** section last, closed at first, for any generated body, the star included (S13-30's note is gone). `panels/HistoryList.tsx` draws the lines; `ui/historyText.ts` words them: `timeText`, stage 6 by `ruleText`, stages 1 to 5 by `STAGE_EVENTS` (all 22 of their events; the test reads the generator's source for the events it logs and fails on one without a line, and puts every entry of 120 seeds into words), and `changesText` for a stage 6 entry's changes and data. The browser: columns Oceans, Sub-N. and Life (between Temp. and Migration, so the smoke check's first eleven cells are unchanged), filters "Has a surface ocean", "Has a Hycean world" and "Has life", each planet's and large moon's `worldLine`, a History expander for the star, each planet and each moon (drawn only while open), and the diagram and the detail pane's dots coloured by `lookOf` (the surface, or the kind for a gaseous planet; `rowOf`'s diagram gained each planet's `surface`; eleven `--color-surface-*` and `--color-planet-*` tokens replace rocky and icy). Choices: each stage appends its entries, so stage 6's start again from the body's forming; `HistoryList` sorts a body's entries by time (stably), so "oldest first" holds across stages, and stage 5's large impacts appear twice, once as drawn (stage 5) and once as applied (stage 6, with what they changed). Lines for stages 1 to 5 hold their numbers in the line; only stage 6 entries have the small text. A body removed during generation is "another planet" in a line. The table's minimum width rose from 940 to 1 040 px (the new columns 44, 44 and 36 px, migration 116 → 104, the diagram's least 200 → 180), so at 1 400 × 800 the diagram's right part needs a sideways scroll. Smoke (`systems.mjs`): 8b turns the setting on in Settings and reads the planet's World rows and History in the inspector; 11 filters 1 000 systems by a surface ocean against `npm run systems -- --csv` and opens a planet's History in the detail pane (screenshots `systems-6-history.png`, `systems-7-browser-history.png`).

**Step 10 (close).** From the lead's review of step 9's screenshots: `historyEntries` (`ui/historyText.ts`) shows each large impact once, as stage 6 applied it ("A large impact left a crater 707 km across"), dropping stage 5's entry of the same date and crater (display only); `changesText` leaves out what an entry's line says (`SAID`, by event: "water liquid" under a thaw, "impacts 1" under an impact), reads zero water and envelope as "none", water's amount and state as one value, and repeats no part; a broken core's mass reads "mass 1.82e-6 M⊕". The browser's table: columns narrowed (minimum width 1 040 → 920 px; Ocean, Sub-N. and Life headers; "Chain" for a compact chain), measured in Chrome at 1 400 × 800 with 1 000 rows: no sideways scroll and no cell cut, and at 1 000 and 1 200 px likewise (the narrow layout's grid had kept 13 columns for 16 cells, now fixed). The stray line under Orbit in step 9's inspector screenshot was the open section's last row scrolled under the stuck headers, not a closed section leaking (left).

### Revised during the sprint

**Step 7b (generated orbits revised).** `GENERATOR_VERSION` 7; decision 641. Each change was asked for by the user, after reviewing which choices skew generation away from observed systems:

- **S14-13, the empty band, is dropped.** Small captured moons may now come in to 7% of a giant's sphere of influence (`INNER_REGION`, the disk moons' own limit); the band from 7 to 15% was kept empty only for the stand-in, which now finds a gap among moons instead.
- **Decision 638's home, extended.** The stand-in's orbit round a planet sits in the gap among its moons nearest the preferred height (a tenth of a giant's SOI, S13-34; else the low orbit), clear of each moon's whole orbit (periapsis to apoapsis) by twice its SOI (at least its radius and 200 km), above the atmosphere and within a quarter of the planet's SOI. With no planet with room, a low orbit of the most massive major moon with room; with none, a circular orbit round the star at the chosen planet's distance, just outside three of its SOIs over its whole orbit (or the nearest radius clear of every planet that way). The preference order is unchanged.
- **S13-19, hot giants in 3% of systems** (were ~10%; observed round about 1% of Sun-like stars, fewer round M dwarfs). With a gas giant the odds are chain 0.072, hot giant 0.065, grand tack 0.265 (were 0.06, 0.22, 0.22): the other events took up the odds in proportion; chains keep their boost round M dwarfs. Falling back to `none` where the event can't happen, the realised share is 3.0% over seed-1 to seed-1000 (2.9% over 4 000).
- **S13-21, eccentricities.** Since planets' dynamics aren't modelled, they vary more: Rayleigh 0.05 (was 0.025); quiet systems (no event) of three planets or fewer 0.12 (the draw rescaled, no new draw); a moving giant's kick 0.1 (was 0.06); at most 0.3 (was 0.25). So that no system is caught in an actively unstable state, neighbours' whole orbits stay 8 mutual Hill radii apart (outer periapsis against inner apoapsis, `spacing.ts`), besides the 12 between semi-major axes: where a draw breaks it, both eccentricities are damped by one factor, inner pair first, never moving a planet (`settleEccentricities`, the end of stage 4). Moons' and small bodies' limits read the final periapses and apoapses, and the thousand-seed checks still pass.
- **S13-21 and S13-25, inclinations and the star's spin.** Rayleigh 2° (was 1°), one planet in ten 5°, picked by a new last draw in `drawCore`. The star's pole is tilted from the disk's by Rayleigh 5° (the Sun's is 7°), or 40° capped at 180° after a hot giant's migration (drawn after its day and w0); the disk stays the reference plane.
- **Small bodies' melting** (step 7's leftover): asteroids and strays follow the icy rule (`isIcy`), so icy belt bodies melt at most partly and are never broken cores.

Measured on seeds seed-1 to seed-1000, before (step 7) and after:

| | Before | After |
| --- | --- | --- |
| Systems changed in any way | | 1 000 |
| Migration: none, chain, hot giant, grand tack | 58.9, 21.5, 9.5, 10.1% | 64.6, 21.8, 3.0, 10.6% |
| Planets' e: median (10–90%), max; share over 0.1 | 0.031 (0.012–0.065), 0.215; 3.1% | 0.057 (0.022–0.113), 0.30; 15.6% |
| Quiet systems of ≤ 3 planets (13 planets): median e | 0.039 | 0.19 |
| Pairs damped to the 8-radii gap | | 512 of 8 282, in 401 systems |
| Planets' i: median (10–90%), max; share over 5° | 1.3° (0.5–2.7°), 11°; 3.2% | 2.7° (1.0–5.5°), 22°; 13% |
| The star's tilt: median (10–90%) | 0° | 6.1° (2.2–10.8°); after a hot giant (30 systems) 38° (7–76°), at most 126° |
| Stand-in homes: rocky, icy, sub-Neptune, gas giant, ice giant | 719, 128, 71, 45, 37 | 774, 122, 73, 22, 9 (63 homes moved, mostly off hot giants) |
| …round a planet, a moon, the star | 1 000, 0, 0 | 1 000, 0, 0 (16 moved from the preferred height into a gap among moons) |
| Systems with a temperate planet, a surface ocean | 46.5%, 33.2% | 50.3%, 36.5% |
| …a sub-Neptune, surface life, a runaway greenhouse | 69.5%, 10.1%, 50.7% | 75.3%, 11.1%, 54.4% |

The moon and star fallbacks are tested on a seed with made-up thick atmospheres; no seed in the thousand needs them. Seeds 5 and 42 still fly. Seed 85's transfer (the wide giant orbit's case) now fails: the porkchop's cheapest cell (2.66 km/s out, 5.90 km/s capture, 8.6 of 20.5 km/s) plans an encounter periapsis of 376 000 km instead of the 1 100 km asked, without a warning. That is the Lambert tool's encounter correction, not the new tilts: under generator 6 the same system fails the same way when the stand-in starts at 0.7 to 0.95 of its tenth of the SOI. The test's wide-giant case is now seed 1577 (a red dwarf, from a gas giant at 2.6 AU, at 0.1 of its SOI, in to an icy planet at 1.1 AU, ~4 km/s). `npm run perf`: 500 rows 2.17 to 2.39 ms each, against 2.01 to 2.27 for step 7 measured alongside.

**Step 7c (S13-21: tides round close-in orbits).** `GENERATOR_VERSION` 8; decision 643, approved by the user. The tides raised in each planet by its star damp its eccentricity: e is multiplied by exp(−age/τₑ), τₑ = (4/63) Q'ₚ (mₚ/M★) (a³/G M★)^½ (a/Rₚ)⁵ (`circularisationTime` in `tides.ts`; Goldreich & Soter 1966, Jackson, Greenberg & Barnes 2008), with Q'ₚ 100 for solid planets and 10^5.5 for giants (a sub-Neptune at its core's radius, as for locking). `roundCloseOrbits` runs last in stage 4, after the stirring and `settleEccentricities`, without draws; it changes e only where it falls by more than 1% (so far planets keep theirs to the bit), sets an e under 0.001 to 0, and logs `rounded` (`from`, `to`, `timescale`). a stays, so both spacing checks still hold (strictly the orbit would shrink to a(1 − e²); not modelled). The hot giant's fixed damping to a fifth (`HOT_GIANT_DAMPING`) is gone: the rule covers it, and rounds 16 of the 30 hot giants fully. The recorded planets in `generate.test.ts` now show e. Over seed-1 to seed-1000: 1 166 planets rounded fully and 1 079 partly (2 245 of 9 282; 1 800 rocky, 302 icy, 112 sub-Neptunes, 31 gas giants), in 736 systems, the 736 that changed; fully rounded planets lie at a median 0.035 AU (at most 0.107), partly damped ones at 0.115 (at most 0.25), keeping a median 86% of e. Planets inside 0.1 AU (1 562): median e 0.042 before, 0 after (1 165 round, 397 partly damped); 0.1 to 0.2 AU: 0.057 to 0.052. All planets' median e 0.057 to 0.052. `npm run systems` barely moves (belts within half a point, as moons and belts read periapses). Seeds 5, 42 and 1577 still fly, every seed in the stand-in check has a home, and the replay, order, spacing and analogue checks pass. `npm run perf`: 500 rows 1.95 ms each.
