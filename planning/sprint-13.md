# Sprint 13 — Star, disk and planets: detailed plan

This expands [sprint 13](milestone-2-sprints.md#sprint-13--star-disk-and-planets) of milestone 2. It follows "World generation" in [features.md](../docs/features.md#world-generation) and [Generation pipeline](../docs/architecture.md#generation-pipeline).

**Status:** complete. Steps 1 to 7 are built and every "done when" item is met. Step 7 (the capture experiment) is written up in [sprint 18](milestone-2-sprints.md#sprint-18--the-arrival), which gained a first step of open-orbit fixes (decision 629). Beyond the plan, the stand-in got its own gas-core design (S13-33, decision 628), a wide orbit at giants (S13-34) and a home with an affordable trip to a neighbour (S13-35).

**Goal:** a seed becomes a star with believable planets, seen on the map. By the end, **New game ▾ → Generated system…** takes a seed and opens a new system: a red dwarf with a tight chain of planets, or a Sun-like star with giants. A stand-in for the mothership is already in orbit there, and flies with the existing tools. A thousand seeds pass every check.

**Out of scope:** moons, belts and comets, and comparing seeds (sprint 14); the evolution of bodies, and so real atmospheres, oceans and surfaces (15); deposits (16); the real mothership and its arrival (18); double stars.

## Settled before the sprint

| Question | Answer |
| --- | --- |
| Which stars? | Single stars only: M, K, G and the cooler F (decision 625) |
| In what mix? | Evened out: about 30% M, 35% K, 25% G, 10% F (625) |
| How common are giant planets? | Boosted: about half of systems have at least one (626) |
| What are things called? | An invented name for the star; planets numbered from it: Tavira I, Tavira II (627) |

## Decisions made for this sprint

### Structure

| # | Decision |
| --- | --- |
| S13-1 | The entry point is `generateSystem({ seed, epochJd })`, a pure function returning `{ system, summary, history }`. `system` is an ordinary `BodySystem`. `summary` holds the star, disk and event facts that sprint 14's browser will list. `history` is the log per body. |
| S13-2 | A seed is text: trimmed, 1 to 40 characters, no `/`. "42" and 42 are the same seed, as in `createRng`. |
| S13-3 | Each stage has its own random stream (`fork(root, 'disk')`), and draws for one body come from a stream named after it. So adding a draw to one stage or body doesn't change the others. |
| S13-4 | Each stage is a function that takes the working system and returns a new one, so any stage can be tested alone from a hand-made input. |
| S13-5 | Working bodies are private to `generation/systems/`. They carry mass by ingredient (iron, rock, water ice, other ices, gas) from the start, so that sprint 16 doesn't need to invent a composition. |
| S13-6 | A history entry is `{ stage, time, event, data }`, in plain data. The words are made where they are shown. |
| S13-7 | The history isn't saved. It can be made again from the seed, as long as the generator hasn't changed. Sprint 17 decides what a save must keep. |
| S13-8 | `Body` gains an optional `star` field: spectral type, luminosity and temperature. The map and inspector need it now, and solar power will later. The saved shape changes, so `SAVE_VERSION` becomes 3, and older saves are refused as before. |
| S13-9 | Body IDs are `gen-star` and `gen-p1`, `gen-p2`… in order of creation, so they never match a real body's textures. |

### The star and disk

| # | Decision |
| --- | --- |
| S13-10 | The type is drawn first, by the mix above, then a mass within it: M 0.15–0.60, K 0.60–0.90, G 0.90–1.06, F 1.06–1.20 solar masses. |
| S13-11 | Luminosity follows mass^4.5 above half a solar mass and mass^2.6 below, joined at 0.5. Radius follows mass^0.8 up to the Sun and mass^0.57 above. Temperature follows from the two, with a floor of 2 900 K. The exponents are from [one paper's fits](https://arxiv.org/pdf/1407.2281), seen as an extract. |
| S13-12 | Age is drawn from 1 billion years to 10, or to 90% of the star's life if that is shorter. |
| S13-13 | The element mix is one number, the metal content relative to the Sun, plus the early radioactive heat from the [deposit rules](notes/deposit-rules.md). The heat is recorded here and first used in sprint 15. |
| S13-14 | The disk has a mass, a lifetime (~ 1 to 10 million years), and an inner and outer edge. Its temperature is 280 K × L^¼ / √(distance in AU). |
| S13-15 | Ice lines are where that temperature falls to 170 K (water), 85 K (ammonia), 80 K (carbon dioxide) and 30 K (methane). |

Worked values from these formulas:

| Star mass | Luminosity | Temperature | Water line | Ammonia line | Lifetime |
| --- | --- | --- | --- | --- | --- |
| 0.3 | 0.012 | 3 070 K | 0.29 AU | 1.2 AU | far over 10 billion years |
| 0.6 | 0.10 | 3 990 K | 0.86 AU | 3.4 AU | far over 10 billion years |
| 1.0 | 1.0 | 5 770 K | 2.7 AU | 10.9 AU | 10 billion years |
| 1.06 | 1.3 | 6 060 K | 3.1 AU | 12.4 AU | 8 billion years |

The type boundaries come out close to where they should (M to K near 3 900 K, K to G near 5 300, G to F near 6 000). The formulas run a little cold for the smallest stars, hence the floor, and a little hot for F stars.

### The planets

| # | Decision |
| --- | --- |
| S13-16 | Cores are placed outward from the disk's inner edge. Each gap is a ratio of distances, drawn around 1.7, but never less than **12 mutual Hill radii**. Known systems average about [22](https://arxiv.org/pdf/1302.7190), and closer than about 8 to 12 they tend not to last. |
| S13-17 | Each core's recipe depends on its zone: rock and iron inside the water line; ice as well beyond it, with more of each ice past its own line. Its mass depends on the disk's mass and metal content. |
| S13-18 | A core that passes ~ 10 Earth masses while gas remains becomes a gas giant. One that gets there late becomes an ice giant. (Changed in sprint 14: solids level off below 30 Earth masses, because some ice giants reached hundreds.) The odds are tuned so that about half of all systems have a gas giant, more around heavier stars and fewer around M dwarfs. |
| S13-19 | One **migration** event at most: none (~ 60%), a compact chain drifting inward (~ 20%, commoner around M dwarfs), a giant settling close in and clearing the inner system (~ 10%), or a giant moving in and out again, which thins the bodies near it (~ 10%). It is a rule with odds, not a simulation (decision 592). |
| S13-20 | After migration, any pair closer than the spacing rule is resolved by removing or merging the smaller, and logged as ejected or collided. The generator never retries with another seed. |
| S13-21 | Orbits are nearly round and nearly flat (e around 0.03, i around 1°), and more disturbed after a giant has moved. |
| S13-22 | Radius follows from mass and ingredients: about mass^0.28 for rock, larger with ice, about mass^0.59 for Neptune-like planets, and nearly flat for gas giants. These exponents are from memory and need checking. |
| S13-23 | Planets close to the star are locked to it. The rest get a day of ~ 8 to 40 hours and a random tilt, usually small. |
| S13-24 | **Atmosphere heights are placeholders** until sprint 15: 1 000 km for giants, 100 km for warm rocky planets above ~ 0.5 Earth masses, 0 otherwise. |
| S13-25 | The disk's plane is the map's plane. Orbits need no reference plane of their own; spin poles are converted to the frame `BodyRotation` expects. |

### The app

| # | Decision |
| --- | --- |
| S13-26 | `ScenarioParams` gains `{ kind: 'generated', seed, epochJd }`. It starts with one ship, a **stand-in mothership**, and the default impact alarm. The stand-in is a ship design (S13-33 replaced the existing preset first used) in a low circular orbit around a planet: the first rocky one of at least ~ 0.3 Earth masses, else the largest planet (around a giant, a wider orbit: S13-34), among planets from which a trip to a neighbour fits the stand-in's Δv (S13-35). Sprint 18 replaces it with the real mothership and its hyperbolic arrival. |
| S13-27 | **New game ▾ → Generated system…** opens a small form: a seed field, a dice button and Create. A random seed is drawn in `app/`, where randomness is allowed. The seed is shown in the menu, to copy. |
| S13-28 | The first view is the stand-in's planet, with the stand-in as the active ship; zooming out shows the system. The spawn form starts at the same planet if there is no Earth. |
| S13-29 | The star is coloured by its temperature. Planets use the five generic looks, tinted by type and temperature, with a small variation per body. |
| S13-30 | The body inspector shows a star's type, luminosity, temperature and mass. The history isn't shown until sprint 15. |
| S13-31 | (Step 6.) The map gets a generated planet's kind by running the generator again on the saved seed, and uses it only where the planet of that ID still has the saved mass and radius; otherwise it guesses from mass and density. The temperature comes from the saved orbit and the star's luminosity. Nothing is added to the save. |
| S13-32 | (Step 6.) The stand-in orbits in the map plane, not its planet's equator: a tilted planet's equator made ejections cost more than the stand-in carries. Even so, a full capture at the next planet could exceed the Starship's 7.8 km/s, so S13-33 gave the stand-in a design of its own, and S13-34 a wider orbit around giants. |
| S13-33 | (After step 6, the user's choice.) The stand-in gets its own content design, **Stand-in mothership**, so a transfer and full capture between neighbouring planets fit: 20.5 km/s from six closed-cycle gas-core engines (Isp 1 800 s, 5 MN each) on liquid hydrogen, 6 185 t wet, 1 935 t dry, starting at ~ 4.9 m/s². Over seeds 1–200, a Hohmann transfer to the next planet out plus a circular capture needs a median of 10 km/s and a 95th percentile of 19.5 km/s where the stand-in orbits a rocky or icy planet; the 14% of seeds that put it in a low orbit of a giant need 18–50 km/s just to leave, which no stand-in should carry (S13-34 widened that orbit). Less thrust (3 MN per engine) made seed 5's ejection too long for the finite-burn correction. The engine is milestone 4's type, brought in early for this ship only (the user approved this; decision 628), with `Engine.kind` `'ntr-gas'` and a `hydrogen` resource; its numbers are round guesses with about three times the thrust per tonne of the 1970s studies. The Starship preset is unchanged. |
| S13-34 | (After step 6, the user's choice.) Around a gas or ice giant the stand-in orbits at a tenth of the planet's sphere of influence, not low (`STAND_IN_GIANT_SOI_FRACTION`), unless its low orbit is higher. A giant's SOI is smaller than its Hill sphere, so this is under a tenth of it, well inside the half where a prograde orbit stays bound. The planet choice is unchanged, and the spawn form keeps the low orbit. Over seeds 1–1 000 (115 giant homes), the cheaper of a Hohmann transfer to either neighbour plus a circular capture (low, or the same wide orbit at a giant) needs: before, median 40 km/s, 103 over 20.5 km/s; after, median 37 km/s, 82 over. The rule fixes the 35 giants with room (soi > 50 radii): median 23 → 3.8 km/s, 90th percentile 43.5 → 12 km/s, 3 still over. A twentieth of the SOI gave a 90th percentile of 15 km/s, a fifth 10.5 km/s; 10–30 planet radii did about as well as a tenth. It can't fix the other 80 (8% of seeds): **hot giants** (0.04–0.1 AU, SOI 5–20 radii), where the low orbit is already near a quarter of the SOI, and the next planet is giant or icy at 5–20 AU, 18–50 km/s away on the heliocentric leg alone; nor the 3 outer giants whose only neighbour is a hot one. In 70 of those 80 systems another pair of neighbouring planets (mostly ice giants and icy planets) is within 20.5 km/s, so choosing the planet differently would fix most of them; S13-35 does. Many transfers between outer giants also arrive after the 10-year prediction (`HORIZON_CAP`), and then the planner adds no capture; seed 85's done test flies inwards from a giant at 4.4 AU to one at 1.3 AU, spending ~ 13 km/s. |
| S13-35 | (After step 6, the user's choice: avoid hot-giant homes.) The stand-in's planet is chosen by S13-26's rule (the innermost rocky planet ≥ 0.3 M⊕, else the most massive, among planets with room) but only among planets from which `neighbourTripDv` fits `STAND_IN_TRIP_DV` (20.5 km/s): the cheaper of a Hohmann transfer to either neighbour between circular orbits at the semi-major axes, leaving from and captured into the stand-in's orbit (`standInOrbitRadius`, so wide at a giant). If no planet has such a trip, the old rule. No hot-giant test of its own: hot giants fail on cost. Over seeds 1–1 000, homes with no neighbour trip within 20.5 km/s: before 104 (80 of them hot giants), after 13, the systems where no planet has one (10 hot giants, a giant at 4.4 AU, 2 ice giants at 10–20 AU). Homes: rocky 744 → 740, icy 141 → 154, ice giant 9 → 54, roomy gas giant 26 → 40, hot giant 80 → 11; 92 seeds change home, 22 of them from a rocky planet (mostly to another). Falling back to the cheapest trip instead chose hot giants as often. Seeds 5, 42 and 85 keep their homes. |

## Interfaces

```ts
// generation/systems/types.ts
export interface GenParams { seed: string; epochJd: number }
export interface GeneratedSystem {
  system: BodySystem;
  summary: SystemSummary;                   // star, disk, ice lines, migration, counts
  history: Record<BodyId, HistoryEntry[]>;  // bodies that were removed are kept too
}
export interface HistoryEntry {
  stage: 'cloud' | 'disk' | 'cores' | 'migration';
  time: number;                             // years after the cloud's collapse
  event: string;                            // e.g. 'became-gas-giant', 'ejected'
  data?: Record<string, number | string>;
}

// private to generation/systems/
interface WorkingBody {
  id: BodyId;
  kind: 'rocky' | 'icy' | 'ice-giant' | 'gas-giant';
  mass: Record<'iron' | 'rock' | 'water' | 'ices' | 'gas', number>;  // Earth masses
  a: number; e: number; i: number;                                   // AU, radians
  formedAt: number;                                                  // AU, before migration
  formedTime: number;                                                // years
}

// model/system/body.ts
export interface StarInfo { type: 'M' | 'K' | 'G' | 'F'; luminosity: number; temperature: number }
```

`luminosity` is relative to the Sun's, and `temperature` is in kelvin. The real Sun gets a `StarInfo` too, so that both kinds of system behave alike.

## Files

| Area | Create | Change |
| --- | --- | --- |
| `generation/systems/` | `types.ts`, `generate.ts`, `cloud.ts`, `disk.ts`, `cores.ts`, `migration.ts`, `physical.ts`, `spacing.ts`, `names.ts`, `convert.ts`, `CLAUDE.md`, and tests beside them | |
| `generation/scenarios/` | | `scenario.ts`, `realSystem.ts` (the Sun's `star`) |
| `model/system/` | | `body.ts` (`StarInfo`, validation), `CLAUDE.md` |
| `gameplay/game/` | | `save.ts`, `save.schema.json` |
| `app/ui/` | `menu/GeneratedForm.tsx` | `menu/GameMenu.tsx`, `menu/saveText.ts`, `panels/SpawnShipForm.tsx`, `panels/BodyInspector.tsx`, `panels/bodyDetails.ts` |
| `app/render/`, `app/store/` | | `bodyStyle.ts`, `viewHint.ts`, `useView.ts` |
| `test/smoke/` | `generated.mjs` | `run.mjs` |

## Steps

Each step ends with the usual checks passing and a commit. Steps 1 to 4 need only `generation/systems/` and `model/system/`; steps 5 and 6 need only the interfaces above.

1. **Star and disk.** Types, seeds, streams, stages 1 and 2, `StarInfo`, and the save version.
2. **Cores.** Stage 3, spacing, masses, radii.
3. **Migration.** Stage 4, and resolving pairs that end up too close.
4. **Conversion.** Orbits, spins, names, `BodySystem`, and the thousand-seed test.
5. **Playing it.** The scenario, the stand-in mothership, the menu form, the first view and the spawn form.
6. **Looks.** Star colours, planet tints, the star's inspector, and the smoke check.
7. **Capture experiment** (done), half a day at most. In a throwaway test, give a heavy ship a fast hyperbolic approach to a few generated stars, and see whether the existing burns can capture it. Write what was learned into sprint 18's entry in the sprint list. It decides whether that sprint needs more room.

## Tests

- **Determinism:** the same seed gives a deep-equal result; a few seeds are recorded in rounded form, so an accidental change shows up.
- **Streams:** extra draws in one stage leave the stages that don't depend on it unchanged.
- **Stages alone:** the Sun's mass gives the Sun's luminosity, radius and ice lines; each migration event does what it says on a hand-made system.
- **A thousand seeds:** each passes `validateBodySystem` and the spacing rule, has 2 to 14 planets, and contains no `NaN`. The test should finish in a few seconds.
- **The mix, over the same seeds:** star types within 5 points of their targets, 40 to 60% of systems with a gas giant, and every migration event present.
- **Saves:** a generated world survives a save and a load, and carries on identically.
- **The stand-in:** over the same seeds, it always has a planet to orbit, and its orbit clears the planet and stays inside its sphere of influence; around a giant, at a tenth of it (S13-34); a trip to a neighbour fits its Δv unless no planet has one, and it starts at a hot giant only then (S13-35).
- **App:** the form refuses a bad seed with a reason; the map, spawn form, timeline and fleets work in a world with no Earth.
- **Smoke:** create a system from a fixed seed, look at a planet, and plan a burn for the stand-in.

## Done when

1. The same seed always gives the same system.
2. A thousand seeds pass validation, spacing and the mix targets.
3. Several systems can be opened on the map, and look different from one another.
4. The stand-in can plan and fly a transfer from its planet to another.
5. `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass.
6. `docs/architecture.md`, the `CLAUDE.md` files and the decision log are up to date.

## Risks

- **Hidden assumptions about the Earth and the Sun.** The known ones are the default view and the spawn form, so step 5 starts by opening a system without an Earth and seeing what breaks.
- **Tuning can swallow the sprint.** Only the targets in the tests must be met here. Taste waits for sprint 14's browser, where many systems can be seen at once.
- **Tight systems around red dwarfs.** Planets there have years of a few days and small spheres of influence. The planning tools were tested on the real solar system, so "done when" 4 should include one such system.
- **The same seed on another machine.** Browsers may differ in the last digits of functions such as `Math.pow`. Saves hold the whole system, so they are safe; a shared seed could differ very slightly. Accepted for now.
