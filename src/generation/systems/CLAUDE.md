# systems/

The procedural system generator (sprints 13 to 16c; `S15-7` and the like in the code are decisions of `planning/sprint-15.md` and so on). It imports only `math/`, `orbital/`, `content/` and `model/system/` (lint): no ships, clock or world, so systems can be made and rated without a game.

This file holds the entry points, the rules and the traps. What each stage does and why, in plain words, is in `docs/guides/generator.md`; a constant's value, source and reason are in the comment beside it.

## Entry points

- `generate.ts`: `generateSystem({ seed, epochJd })` → `{ system, record }`, pure; `record` (`SystemRecord`: seed, version, `summary`, `history`) is the same for any epoch. `STAGES` lists the stages, `runStages(seed)` runs them, `convertSystem` makes the `BodySystem`, and `summaryOf` the summary (`chainsOf`, `episodesOf`, `hiddenOf`, `swallowedOf`; its lists are copied unless `copy` is false, as `systemRows` asks).
- `types.ts`: `GenParams`, `GeneratedSystem` and the private working types (`WorkingSystem`, `WorkingBody`, `WorkingMoon`, `WorkingSmallBody`, `Impact`), which never leave this folder. The record's types (`SystemSummary`, `PlanetFacts`, `MoonFacts`, `SmallBodyFacts`, `BeltFacts`, `BackgroundFacts`, `RingFacts`, `StarFacts` with `companion` and `late`, `HistoryEntry`, `BodyStateValues`) are in `model/system/record.ts` (S16e-7). `GENERATOR_VERSION` is raised by hand on any change that alters a seed's system (decision 636; it isn't the save version). `ruleText(event)` gives a stage 6 event's log line.
- The system browser's shortlist (`foundation/content/shortlist.ts`) isn't rechecked when the generator changes; it is revisited at the end of milestone 2.
- `seed.ts`: `seedProblem`, `normaliseSeed`, and the streams `stageRng(seed, stream)`, `bodyRng(stage, id)` and `purposeRng(stage, id, purpose)`.
- `stats.ts`: `systemRows(seeds)`, `rowOf(summary)`, `aggregateRows(rows)`, `reportText`, `csvText`, `seedsOf`. The browser, `npm run systems` and `seeds.test.ts` all use `rowOf`, so a number means the same in each. To add a statistic, add an entry to `FEATURES` (a share), `NUMBERS` (a spread), or `STAR_DETAILS`, `RING_AND_BELT_DETAILS` or `BODY_DETAILS` (the report's blocks).
- `detailStats.ts`: the report's `--detail`, from summaries, apart from `rowOf` so that the browser's rows cost no more. `solarReference.ts`: the real Solar System classified by hand in the generator's terms, with its sources; confirmed facts only, and only traits the generator makes. Neither changes generation.
- `scripts/systems/`: `report.mjs` (`npm run systems`), `describe.mjs` (`npm run describe`; `--brief` for the short report, laid out in `brief.mjs`; it uses the inspector's and browser's words) and `fixture.mjs`.
- `findSystem.ts` (tests only): the first seed with a feature.

## The stages

1. **Cloud** (`cloud.ts`, with `lateStar.ts` and `companion.ts`): the star, its age, its element mix `elements` (own stream), its late life, and last the companion (own stream).
2. **Disk** (`disk.ts`): mass, lifetime, edges, temperature law and ice lines. Mass and lifetime are observed inputs.
3. **Cores** (`cores.ts`, `spacing.ts`): `coreOutcome(star, disk, a, draws)` is the pure rule for one core; `drawCore` makes all its draws up front, so pushing a core outward draws nothing new. `drawMakeUp` is what a body that formed at `a` is made of.
   Neighbours keep 12 mutual Hill radii, light ones more (`crowdedSeparation`). To see whether orbits last, run `npm run orbits` (`scripts/systems/orbits.mjs`).
4. **Migration** (`migration.ts`, `tides.ts`, `companion.ts`): one event at most (`chooseMigration`, `applyMigration`), then `resolvePairs`, `settleEccentricities`, `roundCloseOrbits`, `holdInStableZone` and `kozaiStep`.
5. **Bombardment** (`bombardment.ts`, a list of steps `(ws, rng) => ws`): `setRate`, `deliverWater`, `strikePlanets`, the moons (`moons.ts`, `giantDisk.ts`, `resonance.ts`), `unsteadyTilts` (`giantImpacts.ts`), `addSmallBodies` (`smallBodies.ts`), `strikeBodies` and `fitStrays` (`drifters.ts`). The rate's law is `impactRate.ts`; log entries go in through `history.ts`.
6. **Evolution** (`evolution/`, below), which ends by placing the belts' populations, the rings and the deposits.

Then the conversion (`convert.ts`, `physical.ts`, `names.ts`) works in km, GM and the map's frame.

## Rules for every stage

- **A stage is `(ws, rng) => ws`**: pure, it leaves its input unchanged. Test it alone from a hand-made input.
- **Every draw comes from the stage's stream, or one forked from it.** Adding a draw must not change other stages or bodies, so a new purpose gets its own `purposeRng`; in stages 5 and 6 every body has a stream for each purpose. A fork depends only on its path.
- **No tuning toward a share** (decision 667): constants come from physics or observed inputs, with the reason in the comment. Shares are measured and compared with surveys. The ranges in `seeds.test.ts` only catch accidents.
- **Stage 5 never changes a planet's mass or orbit**, to the last bit. Stage 6 changes no orbit, except round a red giant, and mass only through a sub-Neptune's envelope, `lost` (ices, water, a stripped mantle) and a broken small body's make-up.
- **Whatever means the star today reads `todayStar(star)`.** `StarFacts`' own mass, luminosity, radius and temperature stay the main-sequence star's, which stages 2 to 5 read. Orbits widened by lost mass go by `lateOrbitScale`. A main-sequence system takes none of these paths.
- **The companion is read only through `star.companion` and `stableReach`**, so a system without one is unchanged. Every orbit round the main star keeps its apoapsis within `stableReach`.
- **A planet struck by an embryo:** whatever reads its mass after the blow and before stage 6 ends reads `afterImpact(ws, b)`. Stage 5 leaves `ws.bodies` whole, and stage 6's `stripMantle` takes the rock off at the blow's date. A free tilt is `tiltIsFree(ws, id)`, for the conversion and `planetFixed` alike.
- **A body's ices are read by `iceFrom ?? formedAt`** (`iceOrigin` in `rules/facts.ts`), never `formedAt` alone: a disk moon's are its giant's disk's, an impact moon's its planet's, and a captured moon has no `iceFrom`.
- **Fluxes that mean an orbit's average take `fluxFactor(e)`.** A red giant's swallowing and drying go by periapsis; belts' dry line and thin envelopes' radii use the plain flux.
- **Integrate the bombardment only with `cratersBetween`**, which is exact over any span; `rainAt` is the rate at a date.
- **Dates:** a body's event in stage 5 comes after `settledTime`; a slow drift that may be dated up to the star's age belongs in `SLOW_DRIFTS` (`history.ts`). No entry is later than the star's age.
- **History entries are plain data.** A new event needs its words: stages 1 to 5 in `app/ui/historyText.ts`, stage 6 in its rule's `text`, `THRESHOLD_TEXT`, `LATE_TEXT`, `RING_TEXT` or `SMALL_BODY_TEXT`.
- Body IDs are `gen-star`, `gen-companion`, `gen-p1`…, in order of creation; names are numbered by distance, so `gen-p7` can be "Goka V". The star's `childIds` hold small bodies among the planets: filter by `class`.
- Inside the stages: AU, solar masses (star, disk) or Earth masses (bodies), years. Convert to km and GM only in the conversion.
- Tunable numbers are named constants at the top of each file.

## Stage 6 (`evolution/`)

`evolve.ts`: `evolutionStage(ws, rng, rules?, processes?, deposits?)` steps each planet and each moon above the major-body mass (`stateBodies`) through `stepTimes(star)`, 30 steps even in log time and 8 more round an evolved star. At each step `evolveBody` runs the episodes, then `PROCESSES` in order, then `RULES` in table order, then `AFTER_RULES` (`dynamo`, which goes by plates). Then come `lifeStory`, `presentDay` (each `world`), `traitStep`, `withLost`, the belts, the background groups, the rings and the deposits. A red giant's swallowing, drying and widening are in `evolve.ts` too.

- `state.ts`: `BodyStateValues` (what changes), `BodyFixed` (what doesn't, with the starting facts) and `startingValues`. **Read a body's mass, solids, radius, gravity, escape speed, ingredients or `icy` through `bulkOf(fixed, values)`**, never from `fixed` (`ices.test.ts` greps for it); `startOf` gives the starting facts back.
- **A new optional value goes into `OPTIONAL_VALUES` (`evolve.ts`), a new optional fact into `NO_FACTS` (`state.ts`).** They keep every object in one shape; without it rows are some 15% slower.
- `processes.ts`: `heat`, `envelopeEscape`, `layering`, `volcanism`, `iceOutgassing`, `keepingAir`, `temperature`, `water`, `iceLoss`, `settled`, `airCover`, `resurfacing` and last `bombardment` (`craters.ts`, which needs the date `resurfacing` sets). The ices' physics is in `ices.ts`, the star's in `star.ts`. What moves steadily is logged once, at the star's age, as `DRIFT_EVENT`.
- **Every event is dated when it happened, inside its step** (step 16c): `Crossing.time` and `Rule.time` are required, and nothing but the summaries (`DRIFT_EVENT`, `star-swelling`, `star-swollen`) may be dated at the star's age (`seeds.test.ts`).
  - `Step` (`stepOf`) is a process's fourth argument: what held at the step's start, `floor` (no date is earlier), `cause` (the date when nothing steady explains a change) and `dates` (when each value last changed in the step).
  - Date with a closed law where there is one, or `lastHeld` / `crossedAt`, which halve the step on the condition itself. Do it only once a threshold is crossed.
  - What goes by the date must use it: count years from it, not `c.dt`. When an envelope goes, `evolveBody` cuts the step to what is left of it. A rule whose effects the step's processes would miss lists them in `then`, run over the rest of the step.
  - A date drawn by chance comes from the rule's own stream, after its odds' draw.
  - `stepTimes(star, finer)` cuts each step, for `dates.test.ts`, which checks that results hardly depend on the steps' length. Air past a shoreline that volcanoes still fill does depend on it: `keepingAir` adds a step's gas, then takes its share.
- **A body's entries replay to its last state** (`replay.ts`; tested over every seed): each lists exactly the values it changed in `changes`.
- `rule.ts`: a `Rule` has `when`, `odds` and an effect. Its stream is made the first time `when` holds, and one number is drawn every time it does; a rule with odds of exactly 1 draws nothing. Roll a one-off chance with `reachedThisStep`, not at every step. Tables: `rules/impacts.ts`, `tides.ts`, `interior.ts`, `water.ts` and `ice.ts`, gathered in `rules/index.ts`.
- `episodes.ts`: snowballs and overturns, dated events with a beginning and an end, run **before** a step's processes. One that hasn't ended at the star's age is going on now, and nothing else decides that. **A snowball's `waterState` is `'ice'`: read `hasSeas(s, time)`, not `waterState === 'liquid'`**, for what a sea keeps going. A hand-made rule table runs without episodes unless given some.
- **Temperature:** use `groundTemperature(s, f, c)`, which knows where thick carbon dioxide stops warming (`OUTER_EDGE`, the habitable zone's outer edge); `surfaceTemperatureOf` alone doesn't.
- **Air, temperature and water agree after every step** (step 16b): `settled` runs `condensed` (`condense.ts`), which finds the temperature together with the air, and holds each gas to its vapour pressure there. Carbon dioxide over it lies on the ground as `co2Ground` (bar), back in the air when it is warmer; nitrogen and methane over it are dropped. So a process that changes air or water needs no temperature of its own, and must come before `settled`.
- **Under steam** the ground is held to `STEAM_CEILING`, where hot rock's own light gets out, and to `ROCK_BOILS`; starlight alone may be hotter.
- **Interior and surface volcanism differ.** `volcanic` in the state is the interior's; the present day shows `surfaceVolcanic`, which deep water smothers. Tides are read through `tidalHeatAt(f, time)`, which dies away after a chain breaks.
- **Craters go in two ways:** all at once where `wholeRenewal` holds (basins only where `basinRenewal` does; weather and seas leave them), and bit by bit under a one-plate body's lava. So `surfaceAge` can be younger than the craters. Shown basins are capped; the whole history's number is `ws.bombarded[id].basins`.
- **A basin's width in the log and in `ws.impacts` is the one stage 5 drew, for the body as it formed.** What shows is `cratering.dated` and `largestBasin`, read from the size law again for the body as it is (`resizedCrater`, S16d-7): narrower where ice was lost.
- **Life** (`rules/life.ts`): `lifeStory` is a pass over the finished log, so nothing in stage 6 may read life, and it doesn't depend on the steps' lengths.
  - **A new event that life should feel must be in the log at its own date:** seas by their `changes`, `snowball-began`, `large-impact`'s `data.seas`, `overturn-ended`'s `data.warmed`.
  - **It is certain where its conditions hold; only sentient life has a draw** (decision 672): how long it takes past its minimum, `sentientWait`, from the body's own streams `sentient-life`, `sentient-under-ice` and `sentient-under-hydrogen`.
  - `lifeUnderIce` is also life under a Hycean world's hydrogen, by the same rule; `ocean` says which.
  - An extinction (`life-reset`) leaves life at its stage and restarts the clock to the next.
  - Read oxygen through `makesOxygen(life)` and `oxygenFading`, and compare stages with `lifeReached(life, stage)` (`model/system/body.ts`), never with `===`.
- The three facts of sprint 16e (S16e-8), none of which draws from the generator's streams: `salt.ts` (`saltOf`, called by `presentDay`), `onceMolten.ts` (`onceMoltenOf`, called by `evolutionStage`, as it reads the log) and `fieldStrength.ts`, in two parts: `dynamoOf` in stage 6 keeps what the heat and iron say in `ws.dynamos`, and `fieldOf` in the conversion, which knows the spin and the radius, makes the `field`. One published law for all; don't tune it to a world (`analogues.test.ts` holds how well it does).
- `presentDay.ts`: `WorldFacts` from the last state, by a fixed order of tests. Liquid water too thin to cover the ground (under 100 m) is `ocean: 'small-seas'`, on an `arid` or volcanic surface (`desert` has none); for "has seas" ask for both `'surface'` and `'small-seas'`. `water` and `dried` (S16d-11, S16d-13) come from the last state and from `BodyHistory.seas`, which `evolveBody` notes, as the log doesn't hold the seas' depth. `seed` is 0 there: the conversion draws it (`conversion/<body>/surface`). The conversion also adds `ice.capEdge` on worlds with seas (`capEdgeOf` in `capEdge.ts`, S16d-12), as only it knows a moon's tilt to the star, from the light stage 6 left in `ws.sunlight`; it doesn't set `ice.polar`. `traits.ts`: the one place traits and processes going on today are made (`traitsOf`, `ongoingOf`, in `WORLD_TRAITS` order), with no draws; the duty-cycle draws are made by `evolveBody`, as deposits read their result. A new trait also needs its words in `worldText.ts`.
- `smallBodies.ts` gives asteroids and comets one pass. (Stage 5's `smallBodies.ts` places the belts: none nearer the star than `beltInnerLimit`, where a belt grinds itself away. `beltKind` calls one icy, `kuiper`, only past the last planet **and** the water line.) `belts.ts`, `background.ts` and `rings.ts` draw only from their own streams and change nothing else.
- `background.ts` (step 16e in planning/sprint-16c.md, decision 676): `backgroundStep`, the asteroids outside the belts as statistics (`ws.background`): drifters (their law is `../drifters.ts`), Trojans, scattered bodies. Its constants come from published figures for the Sun; `scenarios/background.test.ts` runs the rules on the real Solar System and holds them within a factor of 3. Don't tune them to shares of generated systems.
- **The named strays are drifters** (`fitStrays`, step 16f, decision 677): the n-th largest is no larger than the drifters' law has it, and is left out under 1 km. So asteroid ids may skip a number. **The impact rate must never read strays**, or the two would go round in a circle.

## Deposits (`evolution/deposits/`)

`placeDeposits(input, rules, stage)` runs a table over one body; `depositStep` over the system. `DEPOSIT_RULES` is `ICE_RULES`, `ROCK_RULES` and `HISTORY_RULES` (`rules/`).

- **A rule whose `applies` and `when` hold always places its deposit. Never add a chance**: make the condition demanding, with its reason in the comment. What was a chance is the hidden `rarity`, which scales the tonnes.
- **A rule's `grade` isn't always its deposit's.** Under a `band` that is rich, `concentratedOre` multiplies the drawn concentration by the body's share of the element, and the ore is lean if that leaves the rich band. Read the deposit's grade.
- `chemistry.ts`: the body's elements are **measured against rock** (`rockMix`), so 1 is the Sun's rock whatever the star's metals. They move deposits only, never ingredients.
- `past.ts`: `pastOf` reads the finished log into `PastFacts`, each with the entries it came from (`basis`). A rule's `rests` names the facts it stands on, so that history can say why.
- A rule sees another's deposit only by naming it in `reads`, and must come after it in the table.
- `iceStays` / `iceLimit`: no ice where the surface today is too warm for it. A rocky world's frozen seas are `frozen-water`, and `co2Ground` is `fallen-co2`. A stepped body's water ice is what stage 6 left.
- A solid body needs `rockySurface` for crustal ores; `dirtyIce` lets a never-separated icy one hold bulk rock.
- After changing a rule, look at `npm run systems` too.

## Keeping the guide

**Keep `docs/guides/generator.md` up to date** for the rest of milestone 2: at the end of each sprint and at each look checkpoint, not after each step. Update its "last brought up to date" line.

## Tests

`npx vitest run src/generation/systems`. Each file has its own test beside it.

- `seeds.test.ts` runs the generator over a thousand seeds once, for validity, limits and shares, and that each world agrees with itself (air, temperature, water, surface, ice, life). Add a check that needs many systems there rather than running the seeds again, and take mixes from its `stats`. Reset a range only from new results, after finding what moved it.
- `generator15.test.ts` holds hashes of seed-1 to seed-300, by part (`fixtureKit.ts`). After a change meant to alter systems, compare the versions, then write the fixture again (`node scripts/systems/fixture.mjs`) and say in the sprint's notes what moved. The recorded seeds in `generate.test.ts` change with it.
- `evolution/dates.test.ts` checks the dates inside a step: their order, their limits, the replay, and 30 steps against 117.
- `analogues.test.ts` evolves hand-made Solar System bodies over 200 streams each, and `depositAnalogues.test.ts` places their deposits. They pin the physics. Hand-made bodies are in `evolution/testBodies.ts` (`fixedOf`, `evolveMade`).
- **A test that needs a system with some feature finds it with `findSystem`** (`test/smoke/find.mjs` for smoke tests), rather than naming a seed.
- `stats.perf.ts` (`npm run perf`) times 500 rows, with a budget of 10 ms each. Run it alone.
