# The system generator: a guide

> **A living guide.** Kept up to date at the end of each sprint and at each look checkpoint for the rest of milestone 2 (root `CLAUDE.md`). **Last brought up to date:** the end of sprint 16e (2 January 2027, all its steps built, before its closing look). In sprint 16d `src/generation/systems/` gained facts for surfaces: each world's `seed`, `water`, `dried` seas, `ice.capEdge`, dated basins and `lavaCover`; and its counts of craters and basins were put right (`GENERATOR_VERSION` 14, `SAVE_VERSION` 8; sections 6 and 10). Sprint 16d's later steps and closing changes were about how the facts are drawn, which has a guide of its own, [world-rendering.md](world-rendering.md). Section 11 has what sprint 16d's closing look decided for sprint 16e. Sprint 16c's closing reports, from [look-16c-close.md](../../planning/notes/look-16c-close.md) show the systems as they were before steps 16c to 16f. Sprint 16e changed the folder twice: in its step 4 (the record moved down to `model/system/`: sections 1, 5, 9 and 11), which changed no system, and in its step 5: three new facts on each world, its magnetic field's strength and axis, its ocean's salt and whether it was once molten (`GENERATOR_VERSION` 15, `SAVE_VERSION` 9; [section 6](#the-field-the-salt-and-the-melt-s16e-8)). No other fact of any seed changed. Mercury's own field comes out twelve times too strong by the law used, and was left so, as section 6 explains. Its other steps kept the maps on disk and built the sensors view, and changed no system: only some citations in this folder's comments were put right.

A guide to `src/generation/systems/`, the procedural star-system generator. Like the other guides it is for human coders and reviewers, not a source of truth. Where it disagrees with [architecture.md](../architecture.md#generation-pipeline), [features.md](../features.md#world-generation), [decisions.md](../decisions.md) or the folder's own `CLAUDE.md`, those win, and this guide should be fixed. Detail on every constant is in the code; the reasoning for each change is in the sprint plans ([13](../../planning/sprint-13.md), [14](../../planning/sprint-14.md), [15](../../planning/sprint-15.md), [16](../../planning/sprint-16.md), [16b](../../planning/sprint-16b.md), [16c](../../planning/sprint-16c.md), [16d](../../planning/sprint-16d.md)), cited in the code as `S<sprint>-<n>`.

## Contents

1. [What it is](#1-what-it-is)
2. [Principles](#2-principles)
3. [The pipeline at a glance](#3-the-pipeline-at-a-glance)
4. [Stages 1 to 5: forming the system](#4-stages-1-to-5-forming-the-system)
5. [Stage 6: each body's history](#5-stage-6-each-bodys-history)
6. [The present day: worlds, traits and what is going on now](#6-the-present-day-worlds-traits-and-what-is-going-on-now)
7. [Red giants, companions, belts and rings](#7-red-giants-companions-belts-and-rings)
8. [Deposits](#8-deposits)
9. [The conversion and the outputs](#9-the-conversion-and-the-outputs)
10. [Testing and tuning](#10-testing-and-tuning)
11. [Planned and discussed](#11-planned-and-discussed)
12. [Recipes](#12-recipes)

---

## 1. What it is

A seed (any string, e.g. `seed-42` or `16c-10`) goes in; a whole star system at the present day comes out:

```ts
generateSystem({ seed, epochJd }) → { system, record }   // record: { seed, generator, summary, history }
```

- **`system`** is an ordinary `BodySystem` (`model/system/`): the star, an optional companion star, planets, moons, asteroids, dwarf planets and comets on Keplerian rails, with spins, rings, belts and background groups, and for each planet and large moon a `WorldFacts` (surface, air, ocean, life, traits…) and a list of deposits. The game plays it exactly like the real Solar System.
- **`record`** (`SystemRecord`) is how the system was made. Its types are in `model/system/record.ts`, below the generator, so that the map maker and anything above can read one. It is plain data, and the same for any epoch. Functions that work facts out of it are beside it, in `recordFacts.ts`. It has two parts:
- **`record.summary`** is what the `BodySystem` doesn't say: each planet's kind and make-up, moons' origins and resonant chains, the star's late life, the companion, swallowed and thawed bodies, hidden results such as life under ice that ended. The browser, the statistics and the map's tints read it.
- **`record.history`** is each body's log, from "collapsed" to "present-day", for the developer view and later for surveys and storytelling.

A save holds the system but not the record. The app has the current game's in `app/store/systemRecord.ts`: a new game keeps the one made with its world, and a load reads it from the disk cache, which keeps those of the last five systems opened, or else makes it again from the seed in a worker. A save of another `GENERATOR_VERSION` has none.

The generator is **pure and deterministic**: the same seed and version always give the same system, to the bit, on any machine. It imports only `math/`, `orbital/`, `content/` and `model/system/` (the lint enforces it), so systems can be made and compared without a game: `npm run systems` runs thousands in seconds.

It is played through `generation/scenarios/generatedScenario.ts`, which builds the system and places the stand-in mothership. A save holds the whole generated system, not the seed, so a save stays valid when the generator changes.

## 2. Principles

- **A staged history, not a catalogue.** Each stage is a step of the system's life, in order: collapse, disk, cores, migration, bombardment, then each body's evolution. A body's present comes from its past, so oddities have causes (a Mercury because an impact stripped it; an ocean because a resonance heats it).
- **A stage is `(ws, rng) => ws`.** A pure function of the working system and its own random stream, returning a new working system and leaving the input untouched (S13-4). Every stage can be tested alone from a hand-made input.
- **One random stream per purpose.** Every draw comes from the stage's stream, or a body's stream forked from it (`stageRng`, `bodyRng`, `purposeRng` in `seed.ts`). Adding a draw in one place must not move any other: the companion, the element mix, a giant's resonant chain, each deposit rule, each body's layering spread and each duty-cycle draw have their own streams. This is what lets features be added without reshuffling every seed, and is checked by comparing systems before and after.
- **Draw everything up front.** Where a body may be re-evaluated (a core pushed outward), all its draws are made first (`drawCore`, `drawChain`: always 14 draws), so the outcome changes but not the stream.
- **Never steer toward a target.** The generator doesn't add comets to raise the water, or force a living world. If a kind of system is wanted, generate many seeds and keep those that suit (an idea in [gameplay-ideas](../gameplay-ideas.md#system-generation)).
- **No tuning toward a share** (decision 667). Constants come from physics or from surveys, and the shares that come out are compared with observations, not aimed at them. If a share looks wrong, look for a mistake.
- **Dice for events, not for outcomes.** Impacts, snowballs and the time plates take to start are drawn. Life and deposits are not: where their conditions hold, they are there (decisions 664 and 665). Only sentient life waits on a draw.
- **Working types stay private.** Inside the folder the stages pass `WorkingSystem`, `WorkingBody`, `WorkingMoon` and `WorkingSmallBody` (AU, solar or Earth masses, years). Only the conversion turns them into km, kg and GM.
- **Everything is logged, and the log replays.** Every event a stage or rule causes is a `HistoryEntry`; stage 6's entries list exactly the values they changed, plus one `present-day` entry for steady drift, so replaying a body's entries gives its final state (S15-10). The tests check this over a thousand seeds.
- **The version is raised by hand.** `GENERATOR_VERSION` (now 15) changes once per sprint that changes systems; generated scenarios record it. A fixture of hashes of 300 whole systems (`fixtures/generator15.json`) fails any change that moves a seed by accident; it is re-recorded on purpose, with a note.
- **Physics first, numbers sourced.** Each constant is named at the top of its file with its source (Zeng 2016 for radii, Kopparapu et al. 2014 for both edges of the habitable zone, Holman and Wiegert 1999 for binaries, Zahnle and Catling 2017 for the cosmic shoreline…). Hand-made Solar System analogues pin the physics before the thousand-seed shares are tuned.

## 3. The pipeline at a glance

```mermaid
flowchart TD
  S[seed] --> C1[1 Cloud collapse<br/>star, age, metals, element mix,<br/>companion]
  C1 --> C2[2 Disk<br/>mass, lifetime, edges,<br/>temperature, ice lines]
  C2 --> C3[3 Cores<br/>placed outward, recipe by zone,<br/>giants, sub-Neptunes]
  C3 --> C4[4 Migration<br/>none / chain / hot giant / grand tack,<br/>stable zone, Kozai, tidal rounding]
  C4 --> C5[5 Bombardment<br/>impact rate, water, giant impacts,<br/>moons, chains, belts, comets, basins]
  C5 --> C6[6 Evolution<br/>30 steps per planet and large moon:<br/>episodes, processes, rules]
  C6 --> LF[Life, read off<br/>the finished log]
  LF --> PD[Present day<br/>worlds, traits, ongoing]
  PD --> L[withEnvelope, withLost,<br/>red giant widening, belts, rings]
  L --> D[Deposits]
  D --> CV[Conversion<br/>BodySystem + summary + history]
```

| Stage | File | Draws from | Main output |
| --- | --- | --- | --- |
| 1 Cloud | `cloud.ts`, `lateStar.ts`, `companion.ts` | `cloud`, plus `gen-star/elements`, `/companion` | `ws.star` |
| 2 Disk | `disk.ts` | `disk` | `ws.disk` (ice lines) |
| 3 Cores | `cores.ts` | `cores`, per core | `ws.bodies` (planets) |
| 4 Migration | `migration.ts`, `spacing.ts`, `tides.ts`, `companion.ts` | `migration` | moved, merged or lost planets |
| 5 Bombardment | `bombardment.ts`, `impactRate.ts`, `giantImpacts.ts`, `moons.ts`, `giantDisk.ts`, `resonance.ts`, `smallBodies.ts`, `drifters.ts` | `bombardment`, per body and purpose | the impact rate, water, giant impacts, moons, small bodies, belts, `ws.impacts` |
| 6 Evolution | `evolution/` | `evolution`, per body and rule | `ws.states`, `ws.worlds`, logs, deposits |
| Conversion | `convert.ts`, `names.ts` | `conversion`, `names` | `BodySystem`, summary |

## 4. Stages 1 to 5: forming the system

### Stage 1: cloud collapse (`cloud.ts`)

1. **Type** by a fixed mix: M 30%, K 35%, G 25%, F 10% (`STAR_TYPE_MIX`). No O, B or A stars, white dwarfs or neutron stars.
2. **Mass** uniform in the type's range (M 0.15–0.6, K 0.6–0.9, G 0.9–1.06, F 1.06–1.2 M☉). Luminosity, radius, temperature and lifetime follow by power laws (L ∝ M^4.5 above 0.5 M☉; lifetime 10 Gyr × M/L).
3. **Age** uniform from 0.3 Gyr to the smaller of 11 Gyr and the end of the star's red giant branch (12% past its lifetime; decision 663).
4. **Metallicity** ([Fe/H] normal, clamped), **early heat** (aluminium-26, log-uniform 0.3–3 × the Sun's), and the **element mix** (phosphorus, sulfur, C/O, uranium against the Sun's; S16-3), each from its own stream.
5. **Late life** (`lateStar.ts`): a star older than its lifetime is a subgiant or red giant, with no roll of its own. That is 7.5% of G and F stars; K and M stars live too long. `star.late` holds today's luminosity, radius, temperature and mass. **`StarFacts`' own values stay the main-sequence star's**, which stages 2 to 5 see; anything about today reads `todayStar(star)`.
6. **Companion** (`companion.ts`, S16b-2), drawn last: F 30%, G 24%, K 20%, M 14%; mass ratio uniform in 0.1–1; a log-uniform 100–1 000 AU; eccentric up to 0.7 with periapsis ≥ 60 AU; isotropic tilt. Its stable limit (Holman and Wiegert) bounds everything round the main star: `stableReach` = 0.9 of it.

### Stage 2: the disk (`disk.ts`)

Its mass and lifetime follow surveys of young disks (decision 669). The mass is a share of the star's: 1% at the median for a Sun, less for small stars (∝ M★^0.6), and widely spread (a factor of 4 either way). The gas goes by e every 2.5 Myr, between 0.5 and 20. Then the inner edge (where the disk is 1 000–1 400 K, at least 5 star radii) and outer edge (30–80 AU, cut at `stableReach` in a binary, logged `truncated`). Temperature falls as a power law from 280 K at 1 AU for a Sun. **Ice lines** where it reaches water 170 K, ammonia 85 K, carbon dioxide 80 K, methane 30 K. Where a body forms against these lines decides its ices for the rest of its life.

### Stage 3: cores (`cores.ts`)

Cores are placed outward from the inner edge with log-normal gaps (median ratio 1.7), each spaced at least 12 mutual Hill radii from the last (`spacing.ts`), or more for light planets, which many together need to last (`crowdedSeparation`, Pu & Wu 2015: some 17 for a pair of 5 Earth masses in all). For each (`coreOutcome`, pure, from draws made up front):

- **Recipe by zone:** rock and iron inside the water line; water ice beyond it (1.5 × rock), ammonia and methane beyond their lines; a spread of ±30% and an iron share of 25–40%.
- **Mass** from the solids of its feeding zone, scaled by an efficiency; **growth time** rising with distance. A core that grows too slowly stays debris.
- **Giants:** a core past `CRITICAL_CORE_MASS` (10 M⊕) while gas remains becomes a gas giant (median 250 M⊕, capped by the star and disk) or, finishing late, an ice giant (5–20% gas).
- **Sub-Neptunes** (S15-14): a core of 2–10 M⊕ finishing while gas remains keeps a thin envelope, 0.1–5% of its mass.
- **Orbits:** e Rayleigh 0.05, i Rayleigh 2° (one in ten at 5°).

There are 2 to 14 planets. About 48% of systems have a gas giant (31% round M dwarfs, 59% round G stars), several times what surveys find. **Known weakness:** cores reach 10 M⊕ in about 0.06 Myr, far too fast, so nearly every disk outlives them. Stage 3's rebuild is an idea for later (section 11).

### Stage 4: migration (`migration.ts`)

At most one event, from the stage's first draw (`MIGRATION_ODDS`):

| Event | When | Odds | What it does |
| --- | --- | --- | --- |
| `none` | always possible | the rest | — |
| `compact-chain` | any | 7% with a gas giant, 30% without (×1.5 round M dwarfs) | planets pushed inward into a tight chain, each pair 1 to 2% wide of a simple period ratio (`CHAIN_WIDE`), their eccentricities damped by the gas (`CHAIN_E_SCALE`) |
| `hot-giant` | with a gas giant | 6.5% (2.9% of all systems) | a giant moves in close; what it crosses is removed |
| `grand-tack` | with a gas giant | 26.5% | a giant moves in and back out, thinning the inner system |

Then pairs too close are resolved (ejected or merged by Safronov number), survivors are stirred, `settleEccentricities` keeps whole orbits apart (8 mutual Hill radii), binaries hold planets inside the stable zone (`holdInStableZone`) and may stretch and tilt the outermost by the Kozai effect (S16b-8), and `roundCloseOrbits` lets tides circularise close planets over the star's age (decision 643).

### Stage 5: bombardment (`bombardment.ts`)

A list of steps, in order. **It never changes a planet's mass or orbit** (S14-2):

1. **`setRate`** (`impactRate.ts`, decision 666): how hard the system is bombarded over its life. The curve is the Moon's (Neukum): a start that falls by e in 144 Myr over a steady tail. Its parts scale with the debris the disk left. A system with a giant also has a **late spike**, when the giants' orbits shook and comets rained in (57% of systems).
2. **`deliverWater`:** rocky planets inside the water line trade a little rock for water; more with a cold gas giant or a grand tack.
3. **`strikePlanets`:** a planet-sized body strikes one solid planet in four in its first 100 Myr. It may leave a moon, and has one outcome (`giantImpacts.ts`): it strips the mantle, leaves two unlike halves, or knocks the planet over.
4. **`addMoons`** (`moons.ts`):
   - a giant: its own **disk moons** (up to 6, made late in the gas disk's life), or one large captured moon; then small captured moons outside. A disk moon's ices follow the warmth of the giant's own disk (`giantDisk.ts`): near a Jupiter it is dry, far out it holds ammonia as well;
   - a solid planet: a **giant-impact moon** if it was struck, or one or two captured ones;
   - none round planets locked to their star or giants without room. Four rocky planets in five are locked, so only 7% of rocky planets have a moon.
   - **Resonant chains** (`resonance.ts`, S16c-6): half of gas giants and a fifth of ice giants with ≥ 2 disk moons put their inner 2–4 disk moons at exact period ratios (2 : 1; 3 : 2 where the spacing allows, rarely), each member with a forced eccentricity of 0.001–0.01. Three in ten chains break at a drawn time; their tides then die away and the outer members drift 1–3% off the ratio. The conversion sets the orbital phases so each pair's resonant angle is 0 and three-body Laplace angles are 180°.
5. **`unsteadyTilts`:** three in ten planets without a large moon have a tilt that wanders, drawn evenly over the sphere.
6. **`addSmallBodies`** (`smallBodies.ts`): a belt in the gap inside the first giant, a belt beyond the last planet, strays and comets (10–60 named bodies, before step 8 takes out strays). A belt is icy (`kuiper`) only beyond the last planet and past the water line, else rocky (`asteroid`). None starts nearer than `beltInnerLimit`: closer in, a belt as heavy as its largest body needs would have ground itself down within the star's age (Wyatt et al. 2007; 0.47 AU for the Sun, step 16b). A tenth of belt bodies are scattered-out inner planetesimals, the source of metal asteroids.
7. **`strikeBodies`:** each solid planet's and large moon's own rate, from the system's, its gravity and its planet's, with the number of **basins** (craters of 300 km or more) over its life. Only the three largest are dated events.
8. **`fitStrays`** (`drifters.ts`, decision 677): the named strays are held to what the rate supports. The n-th largest is no larger than the n-th largest drifter, and is left out if that is under 1 km. It draws nothing, and the rate never counts strays, so neither feeds the other. 45% of systems have strays, the largest usually 1 to 20 km in radius.

## 5. Stage 6: each body's history

`evolution/evolve.ts`. Every planet and every moon above the major-body mass (10¹⁹ kg) is **stepped** through time; small moons and small bodies get a lighter pass (`evolution/smallBodies.ts`).

### Time steps

`stepTimes(star)`: 30 steps spaced evenly in log(time) from 10 Myr to the star's age (S15-7). An evolved star's 30 steps end at turnoff and 8 more run evenly to its age. A body joins at the first step after it formed. The last step is long, about a fifth of the age (147 Myr at 1 Gyr, 964 Myr at 5 Gyr, 2.1 Gyr at 10 Gyr). So every event is dated inside its step (S16c-2, finished in step 16c): by its law where there is one (heat, tides, starlight and the XUV received), else by halving the step until the condition turns. Plates begin at a date drawn inside it. What follows from an event (years of volcanoes or of seas, craters gathered, air breathed out, life's clocks) counts from that date. Cutting every step in four moves the usual date by under a thousandth.

At each step a **context** gives the star then: luminosity (Gough 1981 brightening, then the late track), XUV (saturated, then falling as t^−1.23; Ribas et al. 2005), the XUV received so far, radius, temperature, and the orbit scale of a star losing mass.

### State

`BodyStateValues` (`model/system/record.ts`, as a history's entries hold them), what changes:

| Group | Values |
| --- | --- |
| Interior | `melt` (none, partial, full), `heat` (relative to Earth's today), `volcanic`, `tectonics` (stagnant, plate), `layering` (icy bodies: mixed, partial, layered), `field` (magnetic) |
| Water | `water` (Earth oceans), `waterState` (none, ice, liquid, vapour), `wetYears`, `subsurfaceOcean`, `oxidising` |
| Air | `air` (bar by gas: CO₂, N₂, CH₄, H₂O, H₂, rock vapour), `airless`, `envelope` (sub-Neptunes' hydrogen share) |
| Climate | `surfaceTemperature`, `runaway` |
| Life | `life` (none, simple, oxygen-making, complex, sentient), `lifeUnderIce`, `lifeEnded`, `lifeResets`, `oxygenLostAt`, all set after the last step |
| Surface | `renewedAt` (the surface's last renewal), `craters` and `clearedAt` (craters per km², and since when), `polarIce`, `groundIce` |
| Events | `episodes` going on (a snowball, an overturn) |
| The body itself | `lost` (Earth masses lost, by ingredient) |

`BodyFixed` is what doesn't change: role, kind, origin, ingredients, mass, radius, gravity, escape speed, orbit (a, e), tilt, locking, tidal heat and chain, ice mix, coating. **Since sprint 16c, mass, radius, gravity, escape speed, ingredients and `icy` are read only through `bulkOf(fixed, values)`**, which takes `lost` off; with nothing lost it returns `fixed` itself, so bodies that lose nothing are unchanged to the bit (S16c-5). A test greps `evolution/` for direct reads.

The **starting state** comes from formation: a body heavy enough (0.01 M⊕ rocky, 0.1 M⊕ icy) or early enough (aluminium-26) melts through and starts under its magma ocean's air (tens of bar of CO₂ and some N₂); rocky bodies put 30% of their water at the surface, icy bodies all of it; heat starts at 5 × Earth's today, scaled by rock per area; icy bodies start mixed or partly layered, one level up at a 50% spread.

### One step

```mermaid
flowchart LR
  A[values at step start] --> E[episodes] --> P1[heat, layering,<br/>volcanism, dynamo] --> P2[iceOutgassing, envelopeEscape,<br/>keepingAir] --> P3[temperature, water,<br/>iceLoss, settled, airCover] --> P4[resurfacing,<br/>bombardment]
  P4 --> R[rules, in table order:<br/>impacts, tides, interior,<br/>water, ice]
  R --> B[values at step end]
```

**Episodes** (`episodes.ts`) are dated events with a length, run first:

| Episode | Where | What it does |
| --- | --- | --- |
| Snowball | a cool world with seas whose ice would keep it frozen; about one per 2 Gyr | seas and ground freeze for 10–60 Myr, until the volcanoes' carbon dioxide thaws them. With no volcano to breathe, for good (`froze-over`) |
| Overturn | a rocky planet with one unbroken plate, still hot, from 10 Myr on (a plate has to form first); about one per Gyr | lava floods the surface for 10–100 Myr and adds carbon dioxide |

The wait to the next one is drawn, so several fit in one long step, and one that hasn't ended at the star's age is going on now.

**Processes** (`processes.ts`, `ices.ts`, `craters.ts`) move values steadily; when one crosses a threshold it is logged:

| Process | What it does |
| --- | --- |
| `heat` | Interior heat falls by e over 2.8 Gyr per Earth radius (capped at 1.4 R⊕), above a floor of tidal heat (`tidalHeatAt`: a chain member's forced e, falling after a break) |
| `layering` | An icy body heated by **tides** ≥ 0.1 for 100 Myr separates into rock and ice (`separated`); never back |
| `volcanism` | Volcanic while heat ≥ 0.3; outgasses CO₂ and N₂, scaled down by the weight of the water above (none at 350 MPa, S16c-10) |
| `dynamo` | A magnetic field while an iron core is hot enough (or stirred by tides, as Ganymede's); recorded only, it doesn't hold air in |
| `iceOutgassing` | Icy bodies turn ammonia into nitrogen by heat and impacts (S16c-16) |
| `envelopeEscape` | Energy-limited loss of a sub-Neptune's hydrogen by the XUV (η 0.1); `envelope-lost` |
| `keepingAir` | The cosmic shoreline (XUV against escape speed, Zahnle and Catling 2017); an impact shoreline for moons; Jeans escape per gas (λ < 3 lost at once, < 30 at the Jeans rate); carbonates drawn down by weathering with liquid water and plates |
| `temperature` | Grey greenhouse fitted through Mars, Earth, Venus and Titan, with an albedo by surface (bare rock, ice by layering and age, ocean, haze, clouds), water vapour feedback; flux averaged over an eccentric orbit (S16c-9); `surface-melted` past 1 400 K. Past the habitable zone's **outer edge** (0.32 of Earth's light for the Sun's colour) no air keeps the ground above freezing (decision 673). Under any air the ground is held to 1 800 K where the world takes in up to 283 W/m², rising slowly with more light, as past that hot rock's own glow gets out even through steam (Boukrouche et al. 2021); and to 3 000 K, where rock boils |
| `water` | State by temperature and pressure; the runaway greenhouse past Kopparapu's flux; steam lost at the pace the XUV can lift it, or its hydrogen can diffuse through the other air (decision 668), so heavy water-rich planets keep it; since step 16d the light is taken in high in the steam, not at the ground, and fast-leaving hydrogen drags the oxygen with it (`steamRadius`, `steamRun`), so light ones dry to bare rock; wet years; an ocean under ice while tides ≥ 0.015 **or** the rock's heat through a conducting shell, with ammonia lowering the melting point (step 8). Seas that boil, freeze or thaw inside a step are dated inside it |
| `iceLoss` | Airless bodies' ice sublimes (Hertz–Knudsen, slowed by a lag of rock), the smaller of that and what can escape; what goes is added to `lost` (S16c-14) |
| `settled` | Works out the temperature and the air together once the water has changed (`condense.ts`, step 16b). Each gas is held to its vapour pressure at the ground: extra carbon dioxide falls to the ground (`co2Ground`) and returns when it warms; steam over seas or ice is no more than they give; the little extra nitrogen or methane is dropped |
| `airCover` | `airless` below 1 µbar; `air-gathered`, `air-lost` |
| `resurfacing` | Sets `renewedAt` while molten, surface-volcanic, with plates, icy with heat ≥ 0.1, a flexed shell over an ocean, or liquid water under ≥ 0.1 bar of air |
| `bombardment` | Adds craters at the body's rate, less what thick air stops. A melt, plates, flowing ice or an Io's lava wipe them all; other lava covers them bit by bit; weather clears craters but not basins |

**Rules** (`rules/*.ts`, typed tables, decision 635) are events with odds:

| Table | Rules |
| --- | --- |
| `impacts.ts` | `large-impact` at stage 5's dates: a basin, hot water, boiled or scalded seas, melting a small body through if its energy is enough; the giant impact's stripped mantle |
| `tides.ts` | `resonance-broken` at the chain's break |
| `interior.ts` | `plates-began` (rocky, ≥ `PLATES_MASS`, liquid water, heat), `plates-stopped`, `lava-plains` after a full melt's volcanoes |
| `water.ts` | `oxidising-water` after a billion wet years, on one world in ten without life's help |
| `ice.ts` | `polar-ice` and `ground-ice`, certain where their conditions hold at the present day |

How a rule fires (`evolveBody`): its stream is made the first time its `when` holds; **one number is drawn every time `when` holds**, whatever the odds, and the effect draws after it, so odds can be tuned without moving other draws. `once` rules stop after firing; `again` rules have their own dates (impacts). Odds may be per Gyr: 1 − (1 − p)^(dt/1 Gyr).

After the last step, `evolveBody` makes the **duty-cycle draws** at the star's age (methane, plumes and flood basalts), logged in the `present-day` entry so nothing before changes.

### Life

`rules/life.ts` isn't a table of rules. `lifeStory` reads the body's **finished log** and adds life's entries, so it doesn't depend on how long the steps are, and nothing in stage 6 can depend on life.

| Stage | At the surface | Under ice or hydrogen (an ocean on rock) |
| --- | --- | --- |
| Simple | 0.5 Gyr of seas no hotter than 150 °C | 0.5 Gyr |
| Oxygen-making | 1 Gyr more; oxygen in the air and the water | — |
| Complex | 1 Gyr more | 2.5 Gyr in all |
| Sentient | 0.6 Gyr more, **and a drawn wait** of 8 Gyr on average | the same after complex |

- Every stage but the last is certain. Sentient life is for fun and has no effect (decision 672).
- **A mass extinction** leaves life at its stage and starts the clock to the next one again (decision 671). Causes: 50 K within 300 Myr, the seas freezing over, or an impact that boils the top off the seas.
- **Life ends** when its seas boil, dry up, freeze for good or pass 150 °C. Its oxygen fades in 100 Myr. An icy body's life goes on under the ice if there is an ocean on rock there. It can start again later.
- The model's Earth has complex life in 152 of 200 runs, and sentient life in 5 of those (5% over 2 000 runs): it can just make it. In 28 runs its seas boil early: plates started too late to lock its first thick air away, and it ends as a Venus.

### After the bodies

1. `presentDay` makes each stepped body's world, and `traitStep` its traits and processes (next section).
2. `withEnvelope`: each sub-Neptune's remaining envelope goes back into its mass; one that lost it all becomes rocky or icy (S15-16).
3. `withLost`: what each planet and moon lost to space comes off its mass; an icy planet below 1% ices becomes rocky (S16c-5).
4. Round a red giant: swallowing, drying and widening (section 7).
5. `beltStep`, `backgroundStep`, `ringStep`, then `depositStep`.

## 6. The present day: worlds, traits and what is going on now

### Surface type (`presentDay.ts`)

```mermaid
flowchart TD
  A{giant or envelope?} -- yes --> H{Hycean?<br/>water-rich core, liquid,<br/>273–400 K} -- yes --> HY[hycean]
  H -- no --> G[gaseous]
  A -- no --> M{surface ≥ 1 400 K?} -- yes --> MO[molten]
  M -- no --> W{water covers the ground?}
  W -- liquid --> D{≥ 5 km deep?} -- yes --> OC[ocean]
  D -- no --> CO[continental]
  W -- ice --> AG{surface younger than 1 Gyr?} -- yes --> IC[icy]
  AG -- no --> CI[cratered-ice]
  W -- no --> V{volcanoes at the surface?} -- yes --> VO[volcanic]
  V -- no --> SS{any liquid water?} -- yes --> AR[arid]
  SS -- no --> AI{air ≥ 1 mbar?} -- yes --> DE[desert]
  AI -- no --> CR[cratered]
```

The rest of `WorldFacts`:
- temperature;
- air: pressure, main gas, every gas of at least 1% (`gases`, step 8b), and oxygen as a yes or no; steam over liquid seas is added at the present day;
- ice (polar, under the soil, global);
- ocean (none, surface, small seas, under ice, under hydrogen); small seas are liquid water that would cover the ground less than 100 m deep, on an arid or volcanic world;
- volcanism at the surface;
- surface life;
- `surfaceAge` (age − `renewedAt`);
- `cratering`: a level (light, moderate, heavy, saturated), the density of craters of 1 km or more that **show**, and the basins still showing, the largest, and how many lava has flooded. For the surfaces (sprint 16d) also the **dated basins** that show, up to three, each with its width, its age and whether lava filled it (the oldest first, as many as the share of all basins), and `lavaCover`, the share of the ground lava has reached. The density is at most 0.034 per km² (`CRATERS_SEEN`): 2.2% of the closest packing, by counts on the Moon (Minton et al. 2019), which is also the whole Moon's (Robbins 2019). Within the evolution a surface goes on filling to 10% (0.154): that says how battered it is, and gives the level.

What else a surface is made from (sprint 16d, S16d-10 to S16d-13):
- `seed`: a whole number of the world's own, drawn in the conversion, from which everything placed by chance on its surface comes;
- `water`: the depth and cover of its seas, or of the ice on a rocky world's ground, also where it is too thin (under 100 m) to count as `ice.global`. 3.8 km covers everything and less covers its share, as in the albedo;
- `dried`: the share past seas covered and how long ago the last went; only while the ground they lay on is still there, and not under global ice. `evolveBody` notes the seas as it goes;
- `ice.capEdge`: how far down the polar caps of a world with seas reach (below).

**Polar caps** (`capEdge.ts`, S16d-12). On a world with seas that isn't locked to its star, the caps reach down to the latitude where the year's mean temperature falls to 273.15 K. A linear energy-balance model gives the temperature by latitude: the sunlight each latitude gets in a year at that tilt, less what the air carries away, which grows with its pressure and falls with its molar mass and the spin squared. Earth comes out at about 66°. The conversion works it out, since it knows the pole and the spin. It doesn't set `ice.polar`, which means ice in the sunless craters of an airless world and brings polar deposits. Few worlds have caps, 13 in a thousand seeds, as most sea worlds are 290 K or warmer.

Ice on a world *without* seas isn't given an edge: `frozenWater` (`model/surface/frozen.ts`) works out from the saved facts that thin ice lies at the poles, on the night side of a locked world, or along the equator of one tilted 54° to 126°, over `water.cover` of the ground.

Weak points of the rule:
- The limit decides Earth. Models that count the ice's own brightness use 263 K, which here would leave Earth no cap.
- Ice doesn't brighten the ground, and there are no seasons, sea currents or land. Earth's real poles are colder than it gives.
- How heat transport goes with the spin is doubtful for slow spinners.
- Whether snow reaches the pole of a world with small seas isn't asked.
- For thin ice, only the year's sunlight counts. At tilts of about 45° to 65° the latitudes between pole and equator get slightly less than either, which is left out, and under thick air no place is much colder than another.

**What a world's map reads** (`model/surface/`, sprint 16d; its [CLAUDE.md](../../src/model/surface/CLAUDE.md) has the rules, and [world-rendering.md](world-rendering.md) follows a world from here to the screen). The map is made from the saved facts and the world's `seed` alone, so a change to what these facts mean changes how worlds look. Every kind of generated world is now drawn from its own facts:

| Surface | What tells two apart, besides the seed |
| --- | --- |
| `cratered` | craters, basins and `lavaCover`; heat (darker and redder, up to Mercury's 440 K) and low density (darker, more neutral); the ages of craters (rays on young ones); rich crust and lava deposits; thin ice |
| `cratered-ice` | density and layering (how much rock is in the ice); nitrogen, methane and carbon dioxide `surface-ice` deposits; heat, which moves frost; gravity, which decides whether a wide basin is a bowl or a scar |
| `icy` | how the shell is worked: `tidally-heated`, `cryovolcanic`, `plumes`, an ocean below; layering and `sulfur-stained`, for its dirt and stains; brine deposits; frosts as above; with `water`, a frozen sea instead |
| `continental`, `arid`, `ocean` | `water.cover` (exactly that share is sea) and depth; `lavaCover`, of the dry ground; oxygen, which rusts the land, ochre when cool and red when hot; spin and size, which place the dry belts; air, warmth and activity, which wear coasts smooth; `capEdge`, and ice on the cold far side of a locked world; craters. Hot seas are as dark as cool ones |
| `volcanic`, `desert` | `lavaCover` and basins; how many volcanoes, by the volcanic process and heat; `dried` seas and their salt; sulfur; which side is thin on a `two-faced` world; air, which moves sand and dust |
| `molten` | the temperature: how much is crust and how much open melt |
| `gaseous` | the temperature at 1 bar over 1.5 (`GIANT_1BAR`), for the clouds' colour by Sudarsky's classes; mass, for methane's blue and a sub-Neptune's haze; radius and spin, for the number of bands; gravity and age, for storms and how strongly bands show; locked or not |
| `hycean` | temperature, spin and locking, for its clouds over an endless sea |

What several kinds share:

- **Plates** aren't saved. Whether land has long mountain belts is read from volcanoes, basins and `lavaCover` (`kinds/crust.ts`).
- **Life** shows from `oxygen-making` up: plants tint the land, more so with complex life; the sea has green blooms, and is a dull green all over only while life is `oxygen-making`.
- **`dark-leading`** ground is black only on slow moons of weak gravity, which dust from outer moons can coat; others get a faint shade. `dark-trailing` stains ice only.
- **Clouds** (`skyOf` in `clouds.ts`) come from pressure, gases, temperature, sea and spin, with its direction: none under 0.05 bar, a closed deck near Venus's 92. Seas keep a sky open longer. They hide the ground, which a developer setting bares. Air is drawn from the same facts.
- **Aurorae** (`aurora.ts`) need the `magnetic-field` trait and some air. Giants, sub-Neptunes and Hycean worlds are taken to have a field, as the facts say nothing of one. How strong it is for them is still worked out there, from mass, density and spin (`fieldStrength`), and not read from the saved `field`, so that the map's look stays (S16e-2). Their poles are the saved ones: both come from one draw, `magneticAxis` in `model/system/magnetism.ts`.
- **Dust** hangs in the air of dry worlds, by how much dry ground, pressure and rain they have (`airborneDust`), and lava weathers browner under air. **Old lava** is as dark as its years and what wears it allow: without air it stays dark for billions of years, under air it rusts and dust hides it (`lavaWear.ts`). **Heat** shows by one curve on any ground and on hot giants, from about 900 K.
- **Deposits** have sites, which the surface layer works out (`surfaceSurvey` in `sites.ts`) and doesn't save. Some are `buried` under newer ground, as the facts keep what was laid down and not where; that is meant.

On Surface detail Medium, the default, the ground's own slopes also catch the light, at twice their true height (S16d-22); giants and worlds of sea alone have none.

**A basin's width depends on the body today** (S16d-7). Stage 5 draws basins for the body as it formed, no wider than 1.9 radii. An icy body that then loses its ice is half as wide, and mostly lost it before the basins that show fell. So the present day reads the same draw from the size law cut off at today's 1.9 radii (`resizedCrater`); a small basin hardly changes, one near the limit does. The history still gives the width stage 5 drew, so on those worlds (145 in a thousand seeds by over 0.1%) it disagrees with the basin shown: known, and kept, as the impact ores are sized by it.

### The field, the salt and the melt (S16e-8)

Three facts that follow from what the earlier stages made. None draws from the generator's streams: the field's axis comes from the world's surface `seed`, on the stream the aurorae already drew it from.

- **`field`** (`fieldStrength.ts`): tesla on the magnetic equator, and the pole's lean and longitude. Null without a dynamo: with the trait `magnetic-field` there is one, and always under hydrogen. Stage 6 knows the heat and the iron and keeps a `Dynamo` in `ws.dynamos`; the conversion, which knows the size and the spin, makes the field.
  - One law gives the strength at the dynamo's top, by the heat that flows out of it (Christensen, Holzwarth and Reiners 2009). Three places for the dynamo: an iron core; metal hydrogen in a gas giant, the deeper the lighter it is (Reiners and Christensen 2010); conducting water three quarters of the way out in ice giants and lesser envelopes. A tangled field (a slow core, by its local Rossby number, or any water shell) keeps 0.35 of itself as a dipole at most.
  - It leans by a few degrees, up to 30°; by 20 to 65° for envelopes too light for metal hydrogen and for worlds that turn slower than every 3 days.
- **`salt`** (`salt.ts`): kg to the kg of water, with any ocean. What dissolved of the rock, over the water that is liquid today, so a sea that shrank or is mostly frozen is saltier, up to 0.36. Rocky worlds go by the Earth's sea, with less for one born drier, whose water reached less of its rock. Icy bodies' dark rock gives up all its chlorine.
- **`onceMolten`** (`onceMolten.ts`): `until`, when the surface last set, 5 million years after the last thing that melted it all: forming, a giant impact too large for a `two-faced` world, an impact that melts rock through, or the loss of an envelope, whose hydrogen kept the rock under it molten. A lava world has the star's age. Null if it never melted, and under hydrogen, where nothing is known of the ground. Tides aren't counted: even Io is mostly solid.

The analogues, with the real values after them:

| | Field, µT | Salt, g to the kg of water |
| --- | --- | --- |
| Earth | 27 (30) | 37 (36) |
| Jupiter | 470 (417) | |
| Saturn | 38 (21) | |
| Uranus | 29 (23) | |
| Neptune | 36 (13) | |
| Ganymede | 0.35 (0.72) | |
| Mercury | 2.4 (0.195) | |
| Europa | | 14 (over 1) |
| Titan | | 1.4 (not known) |

**Mercury fits poorly,** twelve times too strong. Its dynamo is thought to lie deep under a part of the core that doesn't stir (Christensen 2006), and nothing the generator knows tells where that holds, so nothing was tuned for it: small iron-rich worlds' fields are likely too strong. Uranus gives off far less heat than Neptune, for reasons not known, so ice giants share one heat between the two. Salt under ice counts only chlorides, and not what ice deep in a large moon holds back.

### Traits (`traits.ts`, S16c-19)

`traitStep` is the one place traits are made, once every stepped body has its world, reading neighbours too:

| Trait | Means |
| --- | --- |
| `resonant`, `tidally-heated`, `heated-once` | in a chain today; tides ≥ 0.1 today; heated until its chain broke |
| `layered`, `partly-layered`, `unlayered` | icy bodies: how far rock and ice separated |
| `dark-leading` | a locked moon with a captured moon beyond and no locked moon between (its dust) |
| `dark-trailing` | a locked moon within 20 radii of a gas giant (its magnetosphere) |
| `sulfur-stained` | the nearest inner large moon is volcanic |
| `hazy` | methane haze |
| `extreme-seasons` | e ≥ 0.3 or a tilt of 40–140°, under thin air |
| `thawed` | ice melted under a swollen star |
| `ice-stripped` | lost at least half its water and ices |
| `stripped-mantle`, `two-faced`, `knocked-over` | what a giant impact left (two faces also from a locked moon's flooded basins) |
| `chaotic-tilt` | a tilt that wanders, with no large moon to steady it |
| `snowball-past`, `overturned`, `life-reset` | a snowball, an overturn or a mass extinction in its past |
| `magnetic-field`, `dead-field` | a field now, or one that ended |
| `cryovolcanic` | an ocean near enough under the ice, or tides, to feed ice volcanoes |
| `once-wet` | seas for 100 Myr or more in the past, none now |

### Going on now (S16c-7)

Some processes are found in the act. Three kinds:

- **Rate-based:** `ice-vaporising`, `water-escaping`, `envelope-escaping`, when the quantity would be gone within 500 Myr at today's rate; `heavy-bombardment`, over ten times the Moon's today; `oxygen-fading` after life has ended.
- **Duty cycle:** frequent short episodes aren't logged one by one; one draw at the present day, with chance = rate × duration, says whether one is going on now. `methane-outgassing` at 50%, giving 5% methane and haze; `plumes` at 30% of cryovolcanic bodies; `flood-basalt` at 4% of volcanic rocky ones.
- **Dated episodes:** `snowball` and `overturn`, one that hasn't ended at the star's age. So the chance of catching it is its length against the time between two, as the user proposed.

Nothing changes during play: a run lasts years, these take millions of years (decision 524).

### The character line

Not stored: `characterLine` in `app/ui/panels/worldText.ts` builds one sentence from the world ("A volcanic, tidally heated moon in a resonant chain").

## 7. Red giants, companions, belts and rings

- **Red giants** (sprint 16b, decision 653): 8 late steps follow the star's track. A planet whose periapsis comes within 3–4 star radii is swallowed with its moons (`swallowed`, listed with its ghost orbit). The warm zone moves out, drying comets and boiling airless moons' ice, or thawing a large one under its own steam. About half of evolved systems have a thaw. At the end every orbit widens by M_turnoff/M_today (moons keep theirs).
- **Companions** (decision 651): an ordinary major body, class `'star'`, with its sphere of influence capped at its Hill radius; the main star stays fixed. It cuts the disk, holds planets inside the stable zone, may Kozai-stretch the outermost planet, and gives the map a faint second light.
- **Belts** (`evolution/belts.ts`): a population by radius from a power law anchored on the largest named body (a broken law for Kuiper belts), with mass, counts over 1, 10 and 100 km, composition by where it formed, and e and i from the named bodies.
- **Background groups** (`evolution/background.ts`, decision 676): the asteroids outside the belts, as statistics. They read the finished system and change nothing in it.
  - **Drifters** (`drifters.ts`): number = today's impact rate ÷ the chance that one drifter hits (`drifterCount`). `rainToday` splits the rate into leftovers, asteroids and comets, and the mix follows the split. The inner region's size sets how long a body lasts there.
  - **Trojans:** the debris beyond the planets × the chance of capture (`trojanCount`), more for a heavier or slower giant. A giant holds none if it is over 0.0385 of its star's mass, has e of 0.15 or more, is nearer than `beltInnerLimit`, or has other giants close on both sides.
  - **Scattered bodies:** a fixed share of the debris, if a planet is heavy enough to fling bodies (`flingingMass`). `amongPlanets` counts those that now cross the planets' orbits.
  - Each constant comes from a published figure for the Sun, and `scenarios/background.test.ts` runs the same functions on the real planets, belts and rate: each figure compared is within a factor of 3.
  - Named strays and comets are counted in their group. The strays are the largest few drifters, or smaller ones. Only the slope of the small sizes is drawn, on streams of its own.
- **Rings** (`evolution/rings.ts`): bright (ice or rock), faint or none, by planet kind; inside the Roche limit for their material, clear of the innermost large moon; ice only if formed cold, lost if the planet warms past 120 K.

## 8. Deposits

`evolution/deposits/`, the last step of stage 6 (sprint 16, decisions 645, 647, 665 and 670). It changes nothing but deposits. The rules follow [deposit-rules.md](../../planning/notes/deposit-rules.md).

- **15 raw materials** (water ice, carbon dioxide, methane, ammonia, nitrogen, silicate and carbonaceous rock, iron-nickel, light metals, sulfide ore, rare earths, uranium, platinum, phosphate, salts), each graded **bulk, lean or rich**, with a hidden exact number in its band, a hidden **rarity** (how much of the setting holds it), a size in tonnes, and a setting (body, regional, crater, basin, atmosphere…).
- **Three tables**, in order: ices and gases (`rules/ices.ts`), rock and metal (`rules/rock.ts`), and concentrated by history (`rules/history.ts`: sulfides from plates or impacts, platinum from cores and layered intrusions, rare earths and uranium from long volcanism and oxidising water, phosphate from volcanism, carbonatites, brines, shallow seas with life, and the life of worlds without land; salts from dry basins and brines).
- **Each rule** has `applies` (role), `when` (from the body's present and `pastOf`: its history condensed into facts with the log entries they rest on), rarity, grade, setting, band and size. A rule may read deposits placed by earlier rules it names (`reads`).
- **No dice** (decision 665): a rule whose conditions hold always places its deposit. The rich ores are special because their conditions are demanding. Rich rare earths, for instance, need plates and 2.5 Gyr of volcanoes under carbon dioxide.
- **Rich or lean** (decision 670): geology multiplies what the rock starts with. The concentration of a rich sulfide, uranium or phosphate ore is drawn in the rich band, then multiplied by the body's share of the element. If that falls out of the band, the ore is lean. The element mix and each body's scatter (`chemistry.ts`) are measured against rock, so the Sun's is 1 whatever the star's metals. They move rarities, grades and a few conditions, never ingredients.
- **All together:** plates, seas, long volcanism and oxygen make all five concentrated ores, so about 2% of planets with a surface hold all five rich, as the Earth does. Different geology for each ore is left for the deposits revisit.
- **Impacts** leave lean ores: sulfides in their melt and in fresh craters' hot springs, and a slow impactor's metal under a few airless basins.
- **Streams:** `<stage>/<body>/deposit/<rule.id>`, so adding a rule moves nothing else.
- Small moons and small bodies get deposits from their melt, broken cores and group.
- **Ice on a rocky world** (step 16b): frozen seas or a global sheet are a deposit of water ice, down to 1 km, and the carbon dioxide on the ground one of its own.
- Air deposits are certain where the air holds enough: nitrogen from 0.1 bar (decision 656), methane from 0.01 bar (S16c-16).

The deposits are on each body and saved, and shown during play only with the developer setting (decision 646); finding them is sprints 19 and 20.

## 9. The conversion and the outputs

`convert.ts` turns working bodies into the `BodySystem`:
- orbits from a, e, i with angles from each body's `conversion` stream (chain members' phases transformed, not redrawn);
- spins (locked bodies once per orbit; others 8–40 h with a tilt);
- radii at today's flux and age;
- atmosphere heights from the gas mix;
- names (`names.ts`: the star's invented name, planets numbered outward, moons lettered, A and C numbers for asteroids and comets);
- worlds and deposits attached.

Then `summaryOf` makes the summary, and `generateSystem` puts it in the record with the histories, the seed and `GENERATOR_VERSION`. Readers:

| Reader | What |
| --- | --- |
| The map and inspector (`app/`) | the `BodySystem`; tints; traits and the character line; from the record, a star's lost mass, interior heat and life under ice, and with the developer setting on the histories |
| The system browser | `rowOf(summary)` per system (`stats.ts`), filters (traits, ongoing, life, companions…), diagram and detail |
| `npm run systems` | the same rows aggregated: shares and spreads by star type, materials, what is found together, the Bodies block; `--csv`; `--detail` (`detailStats.ts`): per-system quintiles, per-planet and per-moon shares and profiles, beside the hand-classified Solar System (`solarReference.ts`) |
| `npm run describe` | readable markdown of whole systems at the present day, and of the real Solar System; `--brief` for the short report |
| The thousand-seed tests | the same rows, so a number means the same everywhere |

## 10. Testing and tuning

- **Unit tests** beside each file test a stage, process or rule alone on hand-made inputs.
- **Analogues:**
  - `analogues.test.ts` evolves hand-made Mercury, Venus, Earth, Mars, the Moon and the Galilean moons round a 4.6 Gyr Sun over 200 streams;
  - `depositAnalogues.test.ts` checks the deposits of the Moon, Earth, Mars, Enceladus, Titan, Triton, Pluto and two asteroids;
  - `ices.test.ts` has Titan, Ganymede, Callisto and Triton.
  
  These pin the physics.
- **`seeds.test.ts`** runs a thousand seeds once and checks validation, spacing, shares (companions, red giants, chains, rings, materials, life, the body statistics tuned at the look), the replay, that every world agrees with itself (no gas thicker than it can be, no liquid water below freezing, no ice without a deposit, no life where it can't be), logs behind every deposit, that a deposit is there exactly when its rule holds, mass never gained, and more. Add checks that need many systems here.
- **The fixture** (`generator15.test.ts`) catches any unintended change.
- **`findSystem`** (`findSystem.ts`, and `test/smoke/find.mjs`) gives a test the first seed with the feature it needs, so tests don't break when seeds move.
- **`npm run perf`** keeps generation and rows within budget (10 ms a row since 1 January 2027, when the user raised it from 5; it takes 5.3 to 5.9: the code from before sprint 16d takes 5.0 to 5.8 on the same machine. The time is spread over the bodies' histories, `evolveBody` and its processes. Left as it is: a fixed set of systems made ahead needn't be generated row by row).
- **To change a constant:** have a reason that isn't a share; change it; run the analogues; run `npm run systems -- --count 1000` (and `--detail`) before and after; look at systems in the browser and with `npm run describe`; reset the thousand-seed ranges; re-record the fixture with a note.

## 11. Planned and discussed

### Open after sprint 16c

Sprint 16c is complete ([sprint-16c.md](../../planning/sprint-16c.md)). What it leaves open, the main ones:

- **Giants are too common,** because cores grow too fast (section 4).
- **Molten worlds under hundreds of bar of steam** are common: water-rich planets that moved in keep their steam. Only the heavier ones do since step 16d: under a third of an Earth mass hardly any is left.
- **Thin air on bodies that can't keep it goes by the steps.** Where volcanoes still fill the air that starlight or impacts strip, a step adds all its gas and then takes the loss, so when such a body "loses its air" depends on how long the steps are (by about half its date). A true balance would leave many volcanic moons and hot planets a thin air.
- **Light worlds under steam:** 48 planets under 1 Earth mass in a thousand systems, beyond the evidence.
- **The asteroids outside the belts:** drifters are probably too icy (19% for the Sun); how Trojans go with a giant's mass and distance is checked only on Neptune; and a system with no planet able to fling bodies out has comets but no scattered group.
- **Basins have no saved positions,** and only the largest three have sizes and dates; the surface layer places them, and draws the other sizes, from the world's `seed` (sprint 16d). That is settled: the same seed always gives the same places.
- **Most old-ice moons have a basin over 1.5 radii wide** (4,690 of 5,498 over seeds 1 to 999, 85%): the cap of 1.9 radii, Rheasilvia's on Vesta, was kept at sprint 16d's first look.
- **The history's widths** of basins on bodies that lost their ice are stage 5's, wider than what shows, and so are those their impact ores are sized by.
- **Liquid carbon dioxide has no surface of its own.** Where it is warm enough to rain rather than snow it is told only by its deposit.
- **Mars stays wet too long:** about 2.4 Gyr, against 1 or less for the real one, because it keeps its thick first air until late.
- **Some model Earths boil:** without plates nothing takes carbon dioxide out of the air. In studies, weathering without plates can do some of it.

### Decided at sprint 16d's closing look, for the next sprint

From [16d-questions.md](../../planning/notes/16d-questions.md); the next sprint's plan is [sprint-16e.md](../../planning/sprint-16e.md), from the outline [handoff-16e.md](../../planning/notes/handoff-16e.md). Of these the record is built, in step 4 of that sprint, and the three facts, in step 5 ([section 6](#the-field-the-salt-and-the-melt-s16e-8)).

- **The generator works out each magnetic field's strength and axis:** how far it leans from the spin, and which way. **Built.** The surface layer still works out a strength of its own for the aurorae (`fieldStrength` in `model/surface/aurora.ts`), until the map is next worked on.
- **Also under hydrogen.** Sub-Neptunes' and Hycean worlds' fields go by size, inner heat and spin like any other's; some may have almost none. No sub-Neptune's field has been measured, so this is an informed estimate. **Built:** the weakest of 600 systems' is 9 µT, a third of the Earth's.
- **How salty an ocean is. Built.**
- **Whether a world once melted.** **Built.** Its history mostly tells it, but not in one entry: `onceMoltenOf` puts it together.
- **Clues follow a world's past, not its deposits,** where that is plausible. Pale crust and stained pools on young ice are now drawn only where a deposit tells of them, so they give it away. A floated crust needs a deep ocean of melt on a body small enough to keep it, and stained pools need salty water that reaches the surface. Sources are to be checked.
- **The whole generation record is a data file for each system:** its bodies, summary and every body's history, which the map maker, saves and the rest can read. It replaces decision 636, by which the history isn't saved, and adding facts to the save one by one. Six systems measured 134 to 232 KB as JSON, 30 to 49 compressed. **Built so far** (sprint 16e's step 4): the record's types in `model/`, and one way to the current game's (section 1). It is kept on disk beside the maps (step 7). The map maker doesn't read it yet; a system's age, which aurorae now read off its oldest ground, comes with it.
- **A fixed set of systems,** chosen for how interesting they are, with their maps made ahead of time. After sprint 16e: for now the maps of whichever system is opened are made in the background and kept. How many, how they are chosen, and whether any other seed can still be played are undecided.
- **Kept as they are:** deposits buried under newer ground, which only a survey finds; and `continental` worlds with no land to show (Eileso V), which count as "oceans and land" by their water's depth.

Ideas that lean on the record: evidence a player could gather with real instruments, and trails from it to a world's past, in [evidence-and-instruments.md](../../planning/notes/evidence-and-instruments.md).

### Decided at sprint 16c's look ([look-16c.md](../../planning/notes/look-16c.md), [review notes](../../planning/notes/look-16c-review-notes.md))

- There is no single plain-moon target; variety is judged by the detailed statistics.
- Ios stay rare rather than being tuned.
- Life shaping climate (E2) is left for later.
- Still noted from the detailed statistics: no small inner moonlets (about 5 moons per giant against 21), and many partly layered moons where the Solar System's are mostly fully layered.

### Later sprints that build on the generator

| Sprint | Uses |
| --- | --- |
| 16d | Generated surfaces: each world's history on its face (craters by surface age, coatings, two faces, thaws), with clouds, air, aurorae and the clues to its deposits. Complete; see [world-rendering.md](world-rendering.md) |
| 16e | The generation record read in the game and kept on disk; fields, ocean salt and past melting; the sensors view. Built; closing look to come ([sprint-16e.md](../../planning/sprint-16e.md)) |
| 16f | The climate put right for worlds without air: whether the generator's own facts for ice agree with it is to be checked first. The map's aurorae take the stored field's strength |
| 17 | The known world: what the player knows is a partial copy; hidden facts (layering, life under ice) become survey results |
| 18 | The arrival: a companion's pull, capture at a giant |
| 19, 20 | Observing small bodies; probes proving deposits |
| 21 | Ship design; solar power near a red giant |
| Milestone 3 | Landing and surface maps, radiation and magnetic fields, harvesting phosphate, what life means for settling |

### Ideas, not scheduled ([gameplay-ideas.md](../gameplay-ideas.md#system-generation))

- An **Oort cloud** as the source of long-period comets (today one comet in five comes from any direction).
- **Belts stirred from outside** by a grand tack or a companion.
- **White dwarfs** (needs a stellar-death stage), **close binaries** (patched conics can't carry them), **neutron stars** (parked).
- **Moons spiralling in** toward their planet (Phobos).
- **Telling the story:** the history log as a narrative, unlocked by survey.
- A **difficulty rating** (decision 606), and choosing the target system before the run.
- More air deposits (oxygen is refined, not raw; giants' air waits for atmospheric flight).
- **Rebuilding core formation** (stage 3): pebbles and planetesimals, seeds that take time, a mass at which a core cuts off its pebbles, and migration through the gas. A published growth rate alone puts giants in the wrong places (step 9c).
- From the look: life shaping climate (E2) and Gaian steering; other surface liquids; weird rain; space weather beyond the XUV; a "cool" score; the deposits revisit (a trace tier, harvesting biomass, deposits under the ice, different geology for each ore) before sprints 19 and 20.

## 12. Recipes

**Add a draw without moving other seeds.** Put it on its own stream (`purposeRng(stageRng, id, 'purpose')`), or after a body's existing draws. Check with the fixture: only the systems that should change, change.

**Add a stage 6 process.** Write it in `processes.ts` (or a sibling) as a `Process`: read through `bulkOf`, `set` what drifts, and declare thresholds so crossings are logged with a line in `THRESHOLD_TEXT`. Add it to `PROCESSES` in order, and unit-test it in `processes.test.ts`. Check the replay over seeds, and the analogues.

**Add a rule.** Add it to the right table in `rules/` with named constants at the top: `when`, odds (per Gyr if repeated; exactly 1 draws nothing), effect, `once`/`again`, and its log text. Test it alone in `rules.test.ts`, including its stream.

**Add an event life should feel.** Log it at its own date with what `lifeStory` reads: the seas' `changes`, or its own case there. Life reads nothing else.

**Add a trait.** Add it to `WorldTrait` and `WORLD_TRAITS` (model), make it in `traitsOf` (`traits.ts`), and add its names in `TRAIT_NAME` and the character line's tables (`worldText.ts`). A new trait in the model raises `SAVE_VERSION` if saves are released.

**Add a deposit rule.** Add it to its table in `evolution/deposits/rules/`, in order, with its `reads`, `rarity`, grade, band, setting and size, and never a chance. Test it on a body that meets it and one that just misses, and add it to the rules list test. Check `seeds.test.ts`'s material shares.

**Add a fact that changes nothing else** (as S16e-8 did). Give any draw a stream of its own; raise both versions; hash a few hundred whole systems before and after with the new fact left out, as well as comparing with the recorded fixture; then write the fixture again. Saves of the version before can take the fact from their seed (`gameplay/game/migrate.ts`).

**Add a statistic.** For one number per system, add a `SystemRow` field in `rowOf` and an entry in `FEATURES`, `NUMBERS` or `BODY_DETAILS`. For per-body distributions, use `detailStats.ts`. Keep `rowOf` cheap (`npm run perf`).

**Change something on purpose.** Raise `GENERATOR_VERSION` (once a sprint), re-measure with `npm run systems`, reset the thousand-seed ranges, re-record the fixture (`node scripts/systems/fixture.mjs`) with a note in the sprint plan, and update `src/generation/systems/CLAUDE.md`.
