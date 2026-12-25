# Sprint 14 — Moons, small bodies and comparing seeds: detailed plan

This expands [sprint 14](milestone-2-sprints.md#sprint-14--moons-small-bodies-and-comparing-seeds) of milestone 2. It follows "World generation" in [features.md](../docs/features.md#world-generation) and [Generation pipeline](../docs/architecture.md#generation-pipeline).

**Status:** complete. Steps 1 to 8 are built; how it differs from the plan, and the measurements, are under [As built](#as-built).

**Goal:** complete systems, and a way to look at many of them. By the end, a generated system has moons, belts and comets on the map, and the game menu has a **system browser** that lists hundreds of seeds with a small diagram of each, to sort, filter and open.

**Out of scope:** how bodies evolve, so real atmospheres, surfaces and melting (sprint 15); deposits and types of asteroid (16); hiding what the player shouldn't know (17); ring systems; moons of moons; double asteroids; a difficulty rating (decision 606).

## Settled before the sprint

| Question | Answer |
| --- | --- |
| How many small bodies does a system have? | About 40, at most 60, counting asteroids, dwarf planets and comets (decision 630) |
| What are they called? | Letters and numbers: Tavira III a for a moon, Tavira A-1 for an asteroid, Tavira C-1 for a comet (631) |
| Who is the browser for? | Everyone for now, from the game menu. Sprint 17 decides whether to hide or limit it (632) |

The real-system sandbox already runs with 531 bodies (500 of them asteroids), so 630 is a choice about play, not a performance limit. The median and maximum are two constants.

## The layers it touches

| Area | Work | Needs |
| --- | --- | --- |
| **Interface** (step 1) | The new types, and the `'comet'` body class | |
| **A. Generator**, `generation/systems/` | Stage 5, conversion, names, row statistics | `math/`, `orbital/`, `content/`, `model/system/` |
| **B. New bodies on the map**, `app/` | Comets, and the look of generated moons and small bodies | `BodySystem` only |
| **C. System browser**, `app/store/`, `app/ui/` | The job, the screen | `systemRows`, `generateSystem`, `SystemRow` |
| **D. Report**, `scripts/` | The command-line report | `systemRows`, `aggregateRows`, `reportText` |

B, C and D don't depend on each other. C and D can start from the interface with made-up rows.

## Interface

```ts
// model/system/body.ts
export type BodyClass = 'star' | 'planet' | 'dwarf-planet' | 'moon' | 'asteroid' | 'comet';

// generation/systems/types.ts: public
export interface HistoryEntry { stage: … | 'bombardment'; … }       // one new stage name
export type MoonOrigin = 'disk' | 'capture' | 'impact';
export type SmallBodyGroup = 'inner-belt' | 'outer-belt' | 'stray' | 'comet';

export interface MoonFacts {
  id: BodyId; name: string; planetId: BodyId; origin: MoonOrigin;
  mass: Record<Ingredient, number>;            // Earth masses
  radius: number;                              // km
  a: number;                                   // planet radii
}
export interface SmallBodyFacts {
  id: BodyId; name: string; group: SmallBodyGroup;
  class: 'asteroid' | 'dwarf-planet' | 'comet';
  mass: Record<Ingredient, number>;
  radius: number;                              // km
  a: number; e: number;                        // AU
}
export interface BeltFacts { group: 'inner-belt' | 'outer-belt'; inner: number; outer: number } // AU

export interface SystemSummary {
  // …as built, plus:
  moons: MoonFacts[];                          // by planet, then outward
  belts: BeltFacts[];
  smallBodies: SmallBodyFacts[];               // the A numbers in order, then the C numbers
  counts: { /* …as built, plus */ moons: number; asteroids: number; dwarfPlanets: number; comets: number };
}

// generation/systems/stats.ts: public
export interface SeedRange { prefix: string; from: number; count: number }   // seeds prefix+from …
export function seedRangeProblem(r: SeedRange): string | null;
export function seedsOf(r: SeedRange): string[];

/** One line of the browser and the report: flat, small, plain data. */
export interface SystemRow {
  seed: string; name: string;
  starType: StarType; starMass: number; luminosity: number; age: number; metallicity: number;
  migration: MigrationKind;
  planets: number; gasGiants: number; iceGiants: number; temperate: number;
  moons: number; diskMoons: number; capturedMoons: number; impactMoons: number;
  asteroids: number; dwarfPlanets: number; comets: number;
  innermost: number; outermost: number;        // AU
  waterLine: number;                           // AU
  diagram: { planets: { a: number; radius: number; kind: PlanetFacts['kind']; moons: number }[]; belts: BeltFacts[] };
}
export function rowOf(summary: SystemSummary): SystemRow;
export function systemRows(seeds: readonly string[]): SystemRow[];
export function aggregateRows(rows: readonly SystemRow[]): SystemStatistics; // shares, and quantiles per number
export function reportText(s: SystemStatistics): string;

// private to generation/systems/
interface WorkingMoon {
  id: BodyId; planetId: BodyId; origin: MoonOrigin;
  mass: Record<Ingredient, number>;
  a: number; e: number; i: number;             // AU, rad; i from `plane`
  plane: 'equator' | 'map';
  formedAt: number; formedTime: number;        // AU from the star; years
}
interface WorkingSmallBody { /* id, group, mass, a, e, i, formedAt, formedTime */ }
interface Impact { time: number; craterKm: number }
interface WorkingSystem {
  // …as built, plus:
  moons: WorkingMoon[]; belts: BeltFacts[]; smallBodies: WorkingSmallBody[];
  impacts: Record<BodyId, Impact[]>;           // large impacts, for sprint 15
}
```

`SystemRow` carries no name or number that the summary doesn't. For one system's details the browser runs `generateSystem` again (0.25 ms before this sprint), so rows stay small.

## Decisions made for this sprint

### Structure

| # | Decision |
| --- | --- |
| S14-1 | Stage 5 is one stage, `bombardment`, with its own stream. It does four things in order: water delivery, large impacts, moons, small bodies. Each is a function in its own file, tested alone. |
| S14-2 | **Stage 5 never changes a planet's mass or orbit.** So the spacing rule still holds, and the stand-in's home and trips stay as tuned in sprint 13. A recorded-seed test compares planets' μ and orbits before and after. |
| S14-3 | Moons and small bodies are lists of their own in the working system, not entries in `bodies`. Stages 1 to 4 and the spacing rule go on seeing planets only. |
| S14-4 | IDs, in order of creation: `gen-p3-m1` for a moon, `gen-a1` for a belt body or stray, `gen-c1` for a comet. Each body draws from a stream named after it, as in S13-3. |
| S14-5 | `BodyClass` gains `'comet'`. The saved shape doesn't change (a class is a string), so `SAVE_VERSION` stays 3. An older generated save still loads. Where a planet's radius has changed slightly (S14-7), its look falls back on mass and density, as S13-31 already allows. |
| S14-6 | `lockingTime` and `isLocked` move from `convert.ts` to a new `tides.ts`, because stage 5 needs them too. |

### Bombardment

| # | Decision |
| --- | --- |
| S14-7 | **Water delivery.** A rocky planet inside the water line swaps a share of its rock for water: log-uniform from 10⁻⁵ to 10⁻³ of its mass, three times more with a cold gas giant, and three times more again after a grand tack, at most 0.5%. (Earth's oceans are about 0.02% of its mass.) Swapping rather than adding is what keeps S14-2. Its radius grows by a fraction of a percent. |
| S14-8 | **Large impacts.** Each solid planet, and each moon above the major-body mass, gets 0 to 3 large impacts, each with a date and a crater width (100 to 2 000 km, never wider than the body's radius). Most fall in the first billion years. They go in `impacts` and the history, and change nothing until sprint 15 reads them. |

### Moons

Distances use the planet's radius R, its sphere of influence, and its Hill radius taken at the planet's closest approach to the star.

| # | Decision |
| --- | --- |
| S14-9 | **From a disk:** gas and ice giants whose inner 7% of the sphere of influence reaches at least 8 R. Moons are placed outward from 5 to 8 R, each gap a ratio around 1.6 and at least 12 mutual Hill radii (`spacing.ts`, with the planet in place of the star), out to 7% of the sphere of influence or 40 R. That gives up to 6 moons. Together they weigh about 10⁻⁴ of the planet. They are nearly round and lie in the planet's equator, icier further out. A giant that formed inside the water line has rocky ones. |
| S14-10 | **From a giant impact:** 10% of solid planets that aren't locked to the star and have room. One moon at most, of 0.3 to 3% of the planet's mass, at 10 to 60 R and within 0.4 Hill radii. It is tilted up to 15° from the map plane. It is made of the planet's outer layers, so it has a fifth of the planet's iron share. |
| S14-11 | **Captured, small:** 0 to 4 round each giant with room, and 1 or 2 round 15% of solid planets that have no other moon and aren't locked. Radius 5 to 120 km, e 0.1 to 0.5. About half go backward (120° to 175°); the rest are tilted 25° to 60°. They stay beyond 15% of the sphere of influence and 8 R at closest. At farthest they stay within 85% of the sphere of influence and 0.4 Hill radii (0.6 if backward). Their make-up is an asteroid's. |
| S14-12 | **Captured, large:** 10% of ice giants and 5% of gas giants hold one Triton-like moon on a round, backward orbit at 10 to 20 R, within 7% of the sphere of influence, and then have no disk moons. |
| S14-13 | **Round a giant, the band from 7 to 15% of the sphere of influence stays empty**, because the stand-in orbits giants at 10% (S13-34). |
| S14-14 | Planets locked to their star have no moons: tides would have removed them. Hot giants have none either, for lack of room. |

### Belts and comets

| # | Decision |
| --- | --- |
| S14-15 | **Inner belt.** It fills a gap between two planets, kept 5 Hill radii clear of each, where the outer end is at least 1.5 times as far out as the inner. The gap just inside the innermost giant beyond the water line is used in 80% of cases. With no such giant, or too little room inside it, the widest gap is used in 40%. A very wide gap keeps only its outer part, a factor of 2.5. |
| S14-16 | **Outer belt.** From 5 Hill radii beyond the last planet to twice that distance or the disk's edge, whichever is nearer. It needs a factor of 1.2 of room, and appears in 70% of cases. |
| S14-17 | **Numbers.** One total per system: log-normal around 40, from 10 to 60 (`SMALL_BODY_MEDIAN`, `SMALL_BODY_MAX`). Of these, 10 to 25% are comets, and about 10% of the inner belt's share are **strays** on orbits that cross the inner planets. The belts share the rest. With no belt, the total is at most 15, all comets and strays. |
| S14-18 | **Sizes.** Radius from 5 to 700 km, with the number larger than r falling as r^−0.7. That is much flatter than reality, because only the notable bodies are made. From 400 km up, a body is a dwarf planet. Comets are 1 to 20 km. |
| S14-19 | **Orbits.** Belt bodies have e around 0.1 and i around 6°. Comets come in to between 0.3 and 2 times the water line, and go out past the last planet, or as far as e = 0.97 allows. One comet in five comes from any direction. |
| S14-20 | **Make-up** follows the ice lines at the place of formation, as for cores. After a grand tack, half of the inner belt formed beyond the water line. Broken cores, and so metal asteroids, wait for sprint 15, which knows what melted. |

### Conversion and names

| # | Decision |
| --- | --- |
| S14-21 | Moons and small bodies get their radius from a density, not from the planets' curve, which is fitted to planets of around an Earth mass and makes a 10¹⁹ kg body about 450 kg/m³. The density mixes iron 7.8, rock 3.3, water ice 0.95 and other ices 1.0 g/cm³, and bodies under 10¹⁹ kg are 20% hollow. |
| S14-22 | A disk moon's orbit uses `MeanElements.plane`, set to its planet's pole. `BodyRotation` always points the pole north, so when the planet's `wRate` is negative the moon's inclination is 180° minus the drawn one. That way it goes round with the planet's spin. |
| S14-23 | Disk and impact moons, and large captured ones, are locked to their planet. Small captured moons, belt bodies and comets spin every 4 to 20 hours about a random axis. No atmospheres. |
| S14-24 | Moons are lettered outward from their planet: "Tavira III a". Asteroids and dwarf planets share the A numbers, largest first; comets have C numbers, also largest first. |

### The map and panels

| # | Decision |
| --- | --- |
| S14-25 | Comets behave like asteroids everywhere: a Comets group in the System tab, a Comets filter, orbit lines on demand (the existing layer becomes "Asteroid and comet orbits"), and the lowest label priority. No tails. |
| S14-26 | Generated moons and small bodies take their generic look from density, as `genericLook` does now, with a paler tint for ice and a darker one for rock. Nothing needs the generator run again. |
| S14-27 | The body inspector gains a **Density** row. With the inclination to the parent's equator, already shown, it lets a person tell the three kinds of moon apart. Moons also get a **Direction** row (with or against the planet's spin), because the angle alone misleads round a planet that spins backward. The origin itself appears only in the browser. |

### The browser

| # | Decision |
| --- | --- |
| S14-28 | **Game menu → System browser…** opens a wide page of the menu, so the game is truly paused behind it. Esc or Back returns to the menu. |
| S14-29 | The range is a prefix, a first number and a count: 200 by default, at most 1 000. "Tavira" from 1 gives Tavira1, Tavira2… A dice button picks a random prefix. |
| S14-30 | The rows are made in the job worker, 20 seeds to a chunk, with a progress bar and Cancel. The table appears when the job is done. |
| S14-31 | The table draws only the rows in view, plus a few, from a fixed row height. |
| S14-32 | Columns: seed, star's name, star type, mass, age, metals, planets, giants, moons, small bodies, temperate planets, migration, diagram. Clicking a header sorts; again reverses. Ties go by the order of seeds. |
| S14-33 | Filters: star types, migration, at least n planets, giants and moons, has an impact moon, has a temperate planet. The count reads "37 of 200". |
| S14-34 | **Temperate** means a rocky or icy planet with an equilibrium temperature of 200 to 300 K, roughly from Mars to Venus. It is only for browsing, not a game rule. |
| S14-35 | The diagram puts planets on a logarithmic scale from 0.01 to 100 AU, the same for every row, sized by radius and coloured by kind. Belts are bands and the water line is a tick. It has a text alternative. |
| S14-36 | Selecting a row shows a detail pane: the star, then each planet with its kind, distance, mass and temperature, its moons with their **origin**, orbit and make-up, then the belts and the largest small bodies. |
| S14-37 | **Open on the map** starts a new game with that seed, asking first if there are unsaved changes, and closes the menu. The range, rows, sort, filters and selection are kept until the page is reloaded, so coming back carries on where you were. |

### The report

| # | Decision |
| --- | --- |
| S14-38 | `npm run systems -- --count 1000 --from 1 --prefix seed-` prints the statistics; `--csv` prints one line per system instead. The script loads the TypeScript through Vite's `runnerImport`, tried and working here, so it needs no new dependency. |
| S14-39 | The browser, the report and the tests share `rowOf`, so a number means the same in all three. |

## Files

| Area | Create | Change |
| --- | --- | --- |
| `model/system/` | | `body.ts`, `CLAUDE.md` |
| `generation/systems/` | `bombardment.ts` (the stage, water, impacts), `moons.ts`, `smallBodies.ts`, `tides.ts`, `stats.ts`, and tests beside them | `types.ts`, `generate.ts`, `convert.ts`, `names.ts`, `physical.ts`, `seeds.test.ts`, `CLAUDE.md` |
| `generation/scenarios/`, `gameplay/game/` | | `generatedScenario.test.ts`, `generated.done.test.ts` |
| `app/store/` | `systemBrowser.ts` (range, rows, sort, filters, selection), and its test | `jobTable.ts`, `useView.ts` (`MenuPage`), `CLAUDE.md` |
| `app/ui/` | `systems/SystemBrowser.tsx`, `SystemTable.tsx`, `SystemDiagram.tsx`, `SystemDetail.tsx`, `SystemBrowser.module.css`, `systemText.ts` (pure), and tests | `menu/GameMenu.tsx`, `panels/SystemTree.tsx`, `panels/BodyInspector.tsx`, `panels/bodyDetails.ts`, `filters/FiltersPanel.tsx`, `theme.css`, `CLAUDE.md` |
| `app/render/` | | `bodyStyle.ts`, `viewFilters.ts`, `overlays/declutter.ts` |
| Repository | `scripts/systems/report.mjs`, `test/smoke/systems.mjs` | `package.json`, `eslint.config.js` (Node globals for `scripts/`), `test/smoke/run.mjs`, `test/smoke/generated.mjs`, the `run-app` skill |

## Steps

Each step ends with the usual checks passing and a commit.

1. **Interface and bombardment.** The types, the `'comet'` class with every `Record` over classes filled in, `tides.ts`, the densities, and stage 5 with water and impacts only.
2. **Moons.** `moons.ts`: the three origins, from hand-made planets.
3. **Belts and comets.** `smallBodies.ts`: zones, numbers, sizes, orbits.
4. **Conversion.** Orbits, planes, spins, names, the summary, and the thousand-seed checks. Fix the two tests that treat the star's children as planets (`generated.done.test.ts`, and step 4 of `generated.mjs`).
5. **On the map.** Comets in the tree and filters, looks, the Density row. Open several systems and look at them.
6. **Rows and report.** `stats.ts` and the command. Then tune to the targets below.
7. **The browser.** The job, the store, the page, the table, the diagram and the detail pane.
8. **Close.** The smoke check, documents, and screenshots of the browser and three different systems.

## Tests

- **Stages alone:** water keeps a planet's mass; each kind of moon round a hand-made Jupiter, Neptune, Earth and Mars; no moons round a hot giant or a locked planet; belts in the right gaps of a Sun-like system.
- **Planets untouched:** for the recorded seeds, every planet's μ and orbit are exactly as before stage 5.
- **Streams:** an extra draw for one moon changes no other body.
- **A thousand seeds:** validation passes; no `NaN`; at most 60 small bodies; every moon obeys its origin's limits; the band of S14-13 is empty; names and IDs are unique. The run still finishes within its 5 seconds.
- **Mix targets, over the same seeds:** a median of 30 to 45 small bodies; every giant with room has a moon; 20 to 45% of systems have an impact moon; every origin and both belts appear.
- **Fingerprints:** a small classifier in the test reads only the `BodySystem` (inclinations, eccentricity, density, mass ratio) and names the origin correctly for at least 95% of moons.
- **Orientation:** round a planet that spins backward, disk moons go round with its spin.
- **Comets:** positions stay finite and accurate at e = 0.97.
- **Stand-in:** sprint 13's checks still hold, and its transfers from seeds 5, 42 and 85 still fly.
- **Saves:** a full generated world survives a save and a load.
- **Rows:** `rowOf` against a hand-made summary; the job's rows equal `systemRows` called directly; a bad range is refused with a reason.
- **Browser** (jsdom): sort, filter, the count, Cancel, the row window, the detail pane, the unsaved-changes question, and state kept on reopening.
- **Performance** (`npm run perf`): 500 rows in under 3 seconds, and under 3 ms per system on average.
- **Smoke:** open the browser, make 300 seeds and use a control while it runs, sort, filter, open one on the map, and find a moon and a comet in the System tab.

## Done when

1. A few hundred seeds can be compared in the browser without freezing it: the page answers clicks while the job runs, and scrolling 1 000 rows stays smooth.
2. The three kinds of moon can be told apart by their orbits and make-up: by the fingerprint test, and by a person using the inspector.
3. A thousand seeds pass validation, the limits and the mix targets.
4. Planets are exactly where sprint 13 put them, and the stand-in still flies its transfers.
5. `npm run systems` prints the same numbers as the browser for the same seeds.
6. `npm test`, `npm run lint`, `npm run build`, `npm run format:check`, `npm run perf` and `npm run smoke` pass.
7. `features.md`, `architecture.md`, `interface.md`, the `CLAUDE.md` files and the decision log are up to date. This includes `architecture.md`'s line on asteroids, which still says 30 where there are 500.

## Risks

- **Moons can interrupt flights.** Entering a moon's sphere of influence adds a segment, and a trajectory has at most 5 (`MAX_SEGMENTS`). Most captures and departures won't meet one, but step 4 should fly the three known transfers before anything is built on top.
- **Odds are guesses.** The shares of moons and belts are chosen for play, not taken from a survey. Only the targets above must be met here; the browser and sprint 16's checkpoint are where taste comes in.
- **The browser could swallow the sprint.** If it runs long, cut in this order: the detail pane's small bodies, the filters beyond star type and counts, the dice button.
- **Spoilers.** The browser shows everything. That is accepted until sprint 17 (decision 632).

## As built

**Deviations from the plan**

- **Planets are not all where sprint 13 put them (done when 4).** Stage 5 itself moves none: over the same 1 003 seeds, no planet differed until two later fixes to stages 3 and 4, both asked for or needed during the sprint. Decision 633 (ice giants stay near Neptune's size) changed a planet's mass or orbit in 591 of the seeds, and which planets there are in 81. Decision 634 (at least two planets, each with a usable sphere of influence) changed one, which threw before. Of the seeds whose transfers are flown, 5 and 85 changed and 42 did not; all three still fly.
- **The browser** also has a search in seeds and stars' names, keyboard control of the table, and Copy seed. "Has a moon by impact" and "temperate" are the only yes-or-no filters, as planned.
- **The inspector** has a Direction row for moons (S14-27), and a surface gravity under 0.1 m/s² keeps two significant figures.
- **A planet's framing** stops at a wide gap between moons, so a far captured one doesn't shrink the view.
- Nothing from the "could swallow the sprint" list was cut.

**Measurements** (a cloud machine without a GPU)

| What | Result |
| --- | --- |
| 1 000 seeds: small bodies | median 36, from 10 to 60 (target 30 to 45) |
| 1 000 seeds: moons | median 8; a disk moon in 61% of systems, a captured one in 81%, one from an impact in 33% (target 20 to 45%) |
| 1 000 seeds: belts | inner 44%, outer 58%, both 25%, none 23% |
| 500 rows (`npm run perf`) | 725 ms, 1.45 ms each (limits 3 s and 3 ms) |
| 1 000 systems made in the browser | about 1.5 to 2 s |
| While 300 are made, the longest gap between the page's tasks | 55 to 70 ms, with the map drawn in software behind the menu |
| Scrolling 1 000 rows a wheel notch at a time, production build | median 3.4 ms, at most 13 ms to the rows in view, with the map's drawing held; median 18 ms, at most 36 ms with it, in software rendering |

**Known and left**

- Loading a save or starting a game stops a job the browser is running, without a message (by design: they stop every job).
- In a window around 1 400 px wide, setting the first filter shows Reset, which pushes the count onto a line of its own and the table down by it.
- The inspector's Direction value wraps onto two lines where a planet's name is long.
- The planning tools don't yet allow for moons in the way, and the prediction limits may be low for systems with many: see [sprint 18](milestone-2-sprints.md#sprint-18--the-arrival).
