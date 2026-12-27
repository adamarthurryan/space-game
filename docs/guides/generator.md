# The system generator: a guide

> **A living guide.** Kept up to date at the end of each sprint and at each look checkpoint for the rest of milestone 2 (root `CLAUDE.md`). **Last brought up to date:** sprint 16c's look, with its answers (part 1 built, `GENERATOR_VERSION` 11; part 2 planned, not built).

A guide to `src/generation/systems/`, the procedural star-system generator. Like the other guides it is for human coders and reviewers, not a source of truth. Where it disagrees with [architecture.md](../architecture.md#generation-pipeline), [features.md](../features.md#world-generation), [decisions.md](../decisions.md) or the folder's own `CLAUDE.md`, those win, and this guide should be fixed. Detail on every constant is in the code; the reasoning for each change is in the sprint plans ([13](../../planning/sprint-13.md), [14](../../planning/sprint-14.md), [15](../../planning/sprint-15.md), [16](../../planning/sprint-16.md), [16b](../../planning/sprint-16b.md), [16c](../../planning/sprint-16c.md)), cited in the code as `S<sprint>-<n>`.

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
generateSystem({ seed, epochJd }) → { system, summary, history }
```

- **`system`** is an ordinary `BodySystem` (`model/system/`): the star, an optional companion star, planets, moons, asteroids, dwarf planets and comets on Keplerian rails, with spins, rings and belts, and for each planet and large moon a `WorldFacts` (surface, air, ocean, life, traits…) and a list of deposits. The game plays it exactly like the real Solar System.
- **`summary`** is what the `BodySystem` doesn't say: each planet's kind and make-up, moons' origins and resonant chains, the star's late life, the companion, swallowed and thawed bodies, hidden results such as life under ice that ended. The browser, the statistics and the map's tints read it.
- **`history`** is each body's log, from "collapsed" to "present-day", for the developer view and later for surveys and storytelling.

The generator is **pure and deterministic**: the same seed and version always give the same system, to the bit, on any machine. It imports only `math/`, `orbital/`, `content/` and `model/system/` (the lint enforces it), so systems can be made and compared without a game: `npm run systems` runs thousands in seconds.

It is played through `generation/scenarios/generatedScenario.ts`, which builds the system and places the stand-in mothership. A save holds the whole generated system, not the seed, so a save stays valid when the generator changes.

## 2. Principles

- **A staged history, not a catalogue.** Each stage is a step of the system's life, in order: collapse, disk, cores, migration, bombardment, then each body's evolution. A body's present comes from its past, so oddities have causes (a Mercury because an impact stripped it; an ocean because a resonance heats it).
- **A stage is `(ws, rng) => ws`.** A pure function of the working system and its own random stream, returning a new working system and leaving the input untouched (S13-4). Every stage can be tested alone from a hand-made input.
- **One random stream per purpose.** Every draw comes from the stage's stream, or a body's stream forked from it (`stageRng`, `bodyRng`, `purposeRng` in `seed.ts`). Adding a draw in one place must not move any other: the companion, the element mix, a red giant's late life, a giant's resonant chain, each body's layering spread and each duty-cycle draw have their own streams. This is what lets features be added without reshuffling every seed, and is checked by comparing systems before and after.
- **Draw everything up front.** Where a body may be re-evaluated (a core pushed outward), all its draws are made first (`drawCore`, `drawChain`: always 14 draws), so the outcome changes but not the stream.
- **Never steer toward a target.** The generator doesn't add comets to raise the water, or force a living world. If a kind of system is wanted, generate many seeds and keep those that suit (an idea in [gameplay-ideas](../gameplay-ideas.md#system-generation)). Shares are tuned by the physics' constants, against the Solar System and the literature.
- **Working types stay private.** Inside the folder the stages pass `WorkingSystem`, `WorkingBody`, `WorkingMoon` and `WorkingSmallBody` (AU, solar or Earth masses, years). Only the conversion turns them into km, kg and GM.
- **Everything is logged, and the log replays.** Every event a stage or rule causes is a `HistoryEntry`; stage 6's entries list exactly the values they changed, plus one `present-day` entry for steady drift, so replaying a body's entries gives its final state (S15-10). The tests check this over a thousand seeds.
- **The version is raised by hand.** `GENERATOR_VERSION` (now 11) changes once per sprint that changes systems; generated scenarios record it. A fixture of hashes of 300 whole systems (`fixtures/generator11.json`) fails any change that moves a seed by accident; it is re-recorded on purpose, with a note.
- **Physics first, numbers sourced.** Each constant is named at the top of its file with its source (Zeng 2016 for radii, Kopparapu et al. 2014 for the runaway greenhouse, Holman and Wiegert 1999 for binaries, Zahnle and Catling 2017 for the cosmic shoreline…). Hand-made Solar System analogues pin the physics before the thousand-seed shares are tuned.

## 3. The pipeline at a glance

```mermaid
flowchart TD
  S[seed] --> C1[1 Cloud collapse<br/>star, age, metals, element mix,<br/>late life, companion]
  C1 --> C2[2 Disk<br/>mass, lifetime, edges,<br/>temperature, ice lines]
  C2 --> C3[3 Cores<br/>placed outward, recipe by zone,<br/>giants, sub-Neptunes]
  C3 --> C4[4 Migration<br/>none / chain / hot giant / grand tack,<br/>stable zone, Kozai, tidal rounding]
  C4 --> C5[5 Bombardment<br/>water, impacts, moons, resonant chains,<br/>belts, comets]
  C5 --> C6[6 Evolution<br/>30 steps per planet and large moon:<br/>processes then rules]
  C6 --> PD[Present day<br/>worlds, traits, ongoing]
  PD --> L[withEnvelope, withLost,<br/>red giant widening, belts, rings]
  L --> D[Deposits]
  D --> CV[Conversion<br/>BodySystem + summary + history]
```

| Stage | File | Draws from | Main output |
| --- | --- | --- | --- |
| 1 Cloud | `cloud.ts`, `lateStar.ts`, `companion.ts` | `cloud`, plus `gen-star/elements`, `/late-life`, `/companion` | `ws.star` |
| 2 Disk | `disk.ts` | `disk` | `ws.disk` (ice lines) |
| 3 Cores | `cores.ts` | `cores`, per core | `ws.bodies` (planets) |
| 4 Migration | `migration.ts`, `spacing.ts`, `tides.ts`, `companion.ts` | `migration` | moved, merged or lost planets |
| 5 Bombardment | `bombardment.ts`, `moons.ts`, `resonance.ts`, `smallBodies.ts` | `bombardment`, per body and purpose | water, `ws.impacts`, moons, small bodies, belts |
| 6 Evolution | `evolution/` | `evolution`, per body and rule | `ws.states`, `ws.worlds`, logs, deposits |
| Conversion | `convert.ts`, `names.ts` | `conversion`, `names` | `BodySystem`, summary |

## 4. Stages 1 to 5: forming the system

### Stage 1: cloud collapse (`cloud.ts`)

1. **Type** by a fixed mix: M 30%, K 35%, G 25%, F 10% (`STAR_TYPE_MIX`). No O, B or A stars, white dwarfs or neutron stars.
2. **Mass** uniform in the type's range (M 0.15–0.6, K 0.6–0.9, G 0.9–1.06, F 1.06–1.2 M☉). Luminosity, radius, temperature and lifetime follow by power laws (L ∝ M^4.5 above 0.5 M☉; lifetime 10 Gyr × M/L).
3. **Age** uniform from 1 Gyr to the smaller of 10 Gyr and 90% of the lifetime (S13-12). *To change in 16c's second half; see [section 11](#11-planned-and-discussed).*
4. **Metallicity** ([Fe/H] normal, clamped), **early heat** (aluminium-26, log-uniform 0.3–3 × the Sun's), and the **element mix** (phosphorus, sulfur, C/O, uranium against the Sun's; S16-3), each from its own stream.
5. **Late life** (`lateStar.ts`, S16b-10): a G or F star that can evolve within 12 Gyr is, at 11%, a subgiant or red giant: its age is set past turnoff and `star.late` holds today's luminosity, radius, temperature and mass. **`StarFacts`' own values stay the main-sequence star's**, which stages 2 to 5 see; anything about today reads `todayStar(star)`.
6. **Companion** (`companion.ts`, S16b-2), drawn last: F 30%, G 24%, K 20%, M 14%; mass ratio uniform in 0.1–1; a log-uniform 100–1 000 AU; eccentric up to 0.7 with periapsis ≥ 60 AU; isotropic tilt. Its stable limit (Holman and Wiegert) bounds everything round the main star: `stableReach` = 0.9 of it.

### Stage 2: the disk (`disk.ts`)

Mass (about 1% of the star's, log-normal), lifetime (1–10 Myr), inner edge (where the disk is 1 000–1 400 K, at least 5 star radii) and outer edge (30–80 AU, cut at `stableReach` in a binary, logged `truncated`). Temperature falls as a power law from 280 K at 1 AU for a Sun. **Ice lines** where it reaches water 170 K, ammonia 85 K, carbon dioxide 80 K, methane 30 K. Where a body forms against these lines decides its ices for the rest of its life.

### Stage 3: cores (`cores.ts`)

Cores are placed outward from the inner edge with log-normal gaps (median ratio 1.7), each spaced at least 12 mutual Hill radii from the last (`spacing.ts`). For each (`coreOutcome`, pure, from draws made up front):

- **Recipe by zone:** rock and iron inside the water line; water ice beyond it (1.5 × rock), ammonia and methane beyond their lines; a spread of ±30% and an iron share of 25–40%.
- **Mass** from the solids of its feeding zone, scaled by an efficiency; **growth time** rising with distance. A core that grows too slowly stays debris.
- **Giants:** a core past `CRITICAL_CORE_MASS` (10 M⊕) while gas remains becomes a gas giant (median 250 M⊕, capped by the star and disk) or, finishing late, an ice giant (5–20% gas).
- **Sub-Neptunes** (S15-14): a core of 2–10 M⊕ finishing while gas remains keeps a thin envelope, 0.1–5% of its mass.
- **Orbits:** e Rayleigh 0.05, i Rayleigh 2° (one in ten at 5°).

There are 2 to 14 planets; about half of systems have a gas giant.

### Stage 4: migration (`migration.ts`)

At most one event, from the stage's first draw (`MIGRATION_ODDS`):

| Event | When | Odds | What it does |
| --- | --- | --- | --- |
| `none` | always possible | the rest | — |
| `compact-chain` | any | 7% with a gas giant, 30% without (×1.5 round M dwarfs) | planets pushed inward into a tight chain |
| `hot-giant` | with a gas giant | 6.5% (about 3% of all systems) | a giant moves in close; what it crosses is removed |
| `grand-tack` | with a gas giant | 26.5% | a giant moves in and back out, thinning the inner system |

Then pairs too close are resolved (ejected or merged by Safronov number), survivors are stirred, `settleEccentricities` keeps whole orbits apart (8 mutual Hill radii), binaries hold planets inside the stable zone (`holdInStableZone`) and may stretch and tilt the outermost by the Kozai effect (S16b-8), and `roundCloseOrbits` lets tides circularise close planets over the star's age (decision 643).

### Stage 5: bombardment (`bombardment.ts`)

A list of steps, in order. **It never changes a planet's mass or orbit** (S14-2):

1. **`deliverWater`:** rocky planets inside the water line trade a little rock for water; more with a cold gas giant or a grand tack.
2. **`strikePlanets`:** large impacts dated for stage 6 (`ws.impacts`).
3. **`addMoons`** (`moons.ts`):
   - a giant: its own **disk moons** (up to 6, made late in the gas disk's life, icier outward), or one large captured moon; then small captured moons outside;
   - a solid planet: a **giant-impact moon**, or one or two captured ones;
   - none round planets locked to their star or giants without room.
   - **Resonant chains** (`resonance.ts`, S16c-6): half of gas giants and a fifth of ice giants with ≥ 2 disk moons put their inner 2–4 disk moons at exact period ratios (2 : 1; 3 : 2 where the spacing allows, rarely), each member with a forced eccentricity of 0.001–0.01. Three in ten chains break at a drawn time; their tides then die away and the outer members drift 1–3% off the ratio. The conversion sets the orbital phases so each pair's resonant angle is 0 and three-body Laplace angles are 180°.
4. **`strikeMoons`:** 0–3 large impacts on each large moon.
5. **`addSmallBodies`** (`smallBodies.ts`): an inner (asteroid) belt in the gap inside the first giant, an outer (Kuiper) belt beyond the last planet, strays and comets (10–60 named bodies). A tenth of belt bodies are scattered-out inner planetesimals, the source of metal asteroids.

## 5. Stage 6: each body's history

`evolution/evolve.ts`. Every planet and every moon above the major-body mass (10¹⁹ kg) is **stepped** through time; small moons and small bodies get a lighter pass (`evolution/smallBodies.ts`).

### Time steps

`stepTimes(star)`: 30 steps spaced evenly in log(time) from 10 Myr to the star's age (S15-7). An evolved star's 30 steps end at turnoff and 8 more run evenly to its age. A body joins at the first step after it formed. The last step is long, about a fifth of the age (147 Myr at 1 Gyr, 964 Myr at 5 Gyr, 2.1 Gyr at 10 Gyr). Where a process needs to know what happened inside a step (a renewal that ended, a broken chain's tides falling), it dates it by bisection rather than adding steps (S16c-2).

At each step a **context** gives the star then: luminosity (Gough 1981 brightening, then the late track), XUV (saturated, then falling as t^−1.23; Ribas et al. 2005), the XUV received so far, radius, temperature, and the orbit scale of a star losing mass.

### State

`BodyStateValues` (`state.ts`), what changes:

| Group | Values |
| --- | --- |
| Interior | `melt` (none, partial, full), `heat` (relative to Earth's today), `volcanic`, `tectonics` (stagnant, plate), `layering` (icy bodies: mixed, partial, layered) |
| Water | `water` (Earth oceans), `waterState` (none, ice, liquid, vapour), `wetYears`, `subsurfaceOcean`, `oxidising` |
| Air | `air` (bar by gas: CO₂, N₂, CH₄, H₂O, H₂, rock vapour), `airless`, `envelope` (sub-Neptunes' hydrogen share) |
| Climate | `surfaceTemperature`, `runaway` |
| Life | `life` (none, simple, oxygen-making), `lifeUnderIce`, `lifeEnded` |
| Surface | `renewedAt` (the surface's last renewal), `polarIce`, `groundIce` |
| The body itself | `lost` (Earth masses lost to space, by ingredient) |

`BodyFixed` is what doesn't change: role, kind, origin, ingredients, mass, radius, gravity, escape speed, orbit (a, e), tilt, locking, tidal heat and chain, ice mix, coating. **Since sprint 16c, mass, radius, gravity, escape speed, ingredients and `icy` are read only through `bulkOf(fixed, values)`**, which takes `lost` off; with nothing lost it returns `fixed` itself, so bodies that lose nothing are unchanged to the bit (S16c-5). A test greps `evolution/` for direct reads.

The **starting state** comes from formation: a body heavy enough (0.01 M⊕ rocky, 0.1 M⊕ icy) or early enough (aluminium-26) melts through and starts under its magma ocean's air (tens of bar of CO₂ and some N₂); rocky bodies put 30% of their water at the surface, icy bodies all of it; heat starts at 5 × Earth's today, scaled by rock per area; icy bodies start mixed or partly layered, one level up at a 50% spread.

### One step

```mermaid
flowchart LR
  A[values at step start] --> P1[heat] --> P2[layering] --> P3[volcanism] --> P4[iceOutgassing] --> P5[envelopeEscape] --> P6[keepingAir] --> P7[temperature] --> P8[water] --> P9[iceLoss] --> P10[airCover] --> P11[resurfacing]
  P11 --> R[rules, in table order:<br/>impacts, tides, interior,<br/>life, water, ice]
  R --> B[values at step end]
```

**Processes** (`processes.ts`, `ices.ts`) move values steadily; when one crosses a threshold it is logged:

| Process | What it does |
| --- | --- |
| `heat` | Interior heat falls by e over 2.8 Gyr per Earth radius (capped at 1.4 R⊕), above a floor of tidal heat (`tidalHeatAt`: a chain member's forced e, falling after a break) |
| `layering` | An icy body heated by **tides** ≥ 0.1 for 100 Myr separates into rock and ice (`separated`); never back |
| `volcanism` | Volcanic while heat ≥ 0.3; outgasses CO₂ and N₂, scaled down by the weight of the water above (none at 350 MPa, S16c-10) |
| `iceOutgassing` | Icy bodies turn ammonia into nitrogen by heat and impacts (S16c-16) |
| `envelopeEscape` | Energy-limited loss of a sub-Neptune's hydrogen by the XUV (η 0.1); `envelope-lost` |
| `keepingAir` | The cosmic shoreline (XUV against escape speed, Zahnle and Catling 2017); an impact shoreline for moons; Jeans escape per gas (λ < 3 lost at once, < 30 at the Jeans rate); carbonates drawn down by weathering with liquid water and plates; gases freezing out |
| `temperature` | Grey greenhouse fitted through Mars, Earth, Venus and Titan, with an albedo by surface (bare rock, ice by layering and age, ocean, haze, clouds), water vapour feedback; flux averaged over an eccentric orbit (S16c-9); `surface-melted` past 1 400 K |
| `water` | State by temperature and pressure; the runaway greenhouse past Kopparapu's flux; vapour lost (50 Myr e-fold); wet years; an ocean under ice while tides ≥ 0.015 **or** the rock's heat through a conducting shell, with ammonia lowering the melting point (step 8) |
| `iceLoss` | Airless bodies' ice sublimes (Hertz–Knudsen, slowed by a lag of rock), the smaller of that and what can escape; what goes is added to `lost` (S16c-14) |
| `airCover` | `airless` below 1 µbar; `air-gathered`, `air-lost` |
| `resurfacing` | Sets `renewedAt` while molten, surface-volcanic, with plates, icy with heat ≥ 0.1, a flexed shell over an ocean, or liquid water under ≥ 0.1 bar of air |

**Rules** (`rules/*.ts`, typed tables, decision 635) are events with odds:

| Table | Rules |
| --- | --- |
| `impacts.ts` | `large-impact` at stage 5's dates: craters, hot water, melting a small body through (an icy one partly) |
| `tides.ts` | `resonance-broken` at the chain's break |
| `interior.ts` | `plates-began` (rocky, ≥ `PLATES_MASS`, liquid water, heat), `plates-stopped`, `lava-plains` after a full melt's volcanoes |
| `life.ts` | `simple-life` after 1 Gyr of liquid water, `oxygen-life` after 2 Gyr, `life-under-ice` after 1 Gyr of an ocean on rock, **each one roll at 50%** (decision 649); `life-ended` when the water goes or freezes |
| `water.ts` | `oxidising-by-life`; `oxidising-water` after a billion wet years |
| `ice.ts` | `polar-ice` and `ground-ice`, rolled at the present day |

How a rule fires (`evolveBody`): its stream is made the first time its `when` holds; **one number is drawn every time `when` holds**, whatever the odds, and the effect draws after it, so odds can be tuned without moving other draws. `once` rules stop after firing; `again` rules have their own dates (impacts). Odds may be per Gyr: 1 − (1 − p)^(dt/1 Gyr).

After the last step, `evolveBody` makes the **duty-cycle draws** at the star's age (today only methane: S16c-7, S16c-16), logged in the `present-day` entry so nothing before changes.

### After the bodies

1. `presentDay` makes each stepped body's world, and `traitStep` its traits and processes (next section).
2. `withEnvelope`: each sub-Neptune's remaining envelope goes back into its mass; one that lost it all becomes rocky or icy (S15-16).
3. `withLost`: what each planet and moon lost to space comes off its mass; an icy planet below 1% ices becomes rocky (S16c-5).
4. Round a red giant: swallowing, drying and widening (section 7).
5. `beltStep`, `ringStep`, then `depositStep`.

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
  V -- no --> AI{air ≥ 1 mbar?} -- yes --> DE[desert]
  AI -- no --> CR[cratered]
```

The rest of `WorldFacts`:
- temperature;
- air: pressure, main gas, every gas of at least 1% (`gases`, step 8b), and oxygen as a yes or no; steam over liquid seas is added at the present day;
- ice (polar, under the soil, global);
- ocean (none, surface, under ice, under hydrogen);
- volcanism at the surface;
- surface life;
- `surfaceAge` (age − `renewedAt`).

### Traits (`traits.ts`, S16c-19)

`traitStep` is the one place traits are made, once every stepped body has its world, reading neighbours too. Built so far:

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

Reserved for part 2: `stripped-mantle`, `two-faced`, `knocked-over`, `chaotic-tilt`, `snowball-past`, `overturned`, `magnetic-field`, `dead-field`, `life-reset`.

### Going on now (S16c-7)

Some processes are found in the act. Three kinds:

- **Rate-based** (built): `ice-vaporising`, `water-escaping`, `envelope-escaping`, when the quantity would be gone within 500 Myr at today's rate.
- **Duty cycle** (built for methane): frequent short episodes aren't logged one by one; one draw at the present day, with chance = rate × duration, says whether one is going on now. `methane-outgassing` at 50%, giving 5% methane and haze.
- **Dated episodes** (part 2): a start drawn evenly inside its step and a duration; one still going at the age is ongoing. So the chance of catching it is its duration over the step's length, as the user proposed. Planned: `snowball`, `overturn`; `flood-basalt` by duty cycle; `oxygen-fading` after an extinction reset.

Nothing changes during play: a run lasts years, these take millions of years (decision 524).

### The character line

Not stored: `characterLine` in `app/ui/panels/worldText.ts` builds one sentence from the world ("A volcanic, tidally heated moon in a resonant chain").

## 7. Red giants, companions, belts and rings

- **Red giants** (sprint 16b, decision 653): 8 late steps follow the star's track. A planet whose periapsis comes within 3–4 star radii is swallowed with its moons (`swallowed`, listed with its ghost orbit). The warm zone moves out, drying comets and boiling airless moons' ice, or thawing a large one under its own steam (B3). At the end every orbit widens by M_turnoff/M_today (moons keep theirs).
- **Companions** (decision 651): an ordinary major body, class `'star'`, with its sphere of influence capped at its Hill radius; the main star stays fixed. It cuts the disk, holds planets inside the stable zone, may Kozai-stretch the outermost planet, and gives the map a faint second light.
- **Belts** (`evolution/belts.ts`): a population by radius from a power law anchored on the largest named body (a broken law for Kuiper belts), with mass, counts over 1, 10 and 100 km, composition by where it formed, and e and i from the named bodies.
- **Rings** (`evolution/rings.ts`): bright (ice or rock), faint or none, by planet kind; inside the Roche limit for their material, clear of the innermost large moon; ice only if formed cold, lost if the planet warms past 120 K.

## 8. Deposits

`evolution/deposits/`, the last step of stage 6 (sprint 16, decisions 645 and 647). It changes nothing but deposits. The rules follow [deposit-rules.md](../../planning/notes/deposit-rules.md).

- **15 raw materials** (water ice, carbon dioxide, methane, ammonia, nitrogen, silicate and carbonaceous rock, iron-nickel, light metals, sulfide ore, rare earths, uranium, platinum, phosphate, salts), each graded **bulk, lean or rich**, with a hidden exact number in its band, a size in tonnes, and a setting (body, regional, crater, basin, atmosphere…).
- **Three tables**, in order: ices and gases (`rules/ices.ts`), rock and metal (`rules/rock.ts`), and concentrated by history (`rules/history.ts`: sulfides from plates or impacts, platinum from cores and layered intrusions, rare earths and uranium from long volcanism and oxidising water, phosphate from volcanism, carbonatites, brines and life, salts from dry basins and brines).
- **Each rule** has `applies` (role), `when` (from the body's present and `pastOf`: its history condensed into facts with the log entries they rest on), odds, grade, setting, band and size. A rule may read deposits placed by earlier rules it names (`reads`). The element mix and each body's scatter (`chemistry.ts`) move odds and grades, never ingredients.
- **Streams:** `<stage>/<body>/deposit/<rule.id>`, so adding a rule moves nothing else.
- Small moons and small bodies get deposits from their melt, broken cores and group.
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

Then `summaryOf` makes the summary. Readers:

| Reader | What |
| --- | --- |
| The map and inspector (`app/`) | the `BodySystem`; tints from the summary; traits and the character line |
| The system browser | `rowOf(summary)` per system (`stats.ts`), filters (traits, ongoing, life, companions…), diagram and detail |
| `npm run systems` | the same rows aggregated: shares and spreads by star type, materials, what is found together, the Bodies block; `--csv`; `--detail` (`detailStats.ts`): per-system quintiles, per-planet and per-moon shares and profiles, beside the hand-classified Solar System (`solarReference.ts`) |
| `npm run describe` | readable markdown of whole systems at the present day, and of the real Solar System |
| The thousand-seed tests | the same rows, so a number means the same everywhere |

## 10. Testing and tuning

- **Unit tests** beside each file test a stage, process or rule alone on hand-made inputs.
- **Analogues:**
  - `analogues.test.ts` evolves hand-made Mercury, Venus, Earth, Mars, the Moon and the Galilean moons round a 4.6 Gyr Sun over 200 streams;
  - `depositAnalogues.test.ts` checks the deposits of the Moon, Earth, Mars, Enceladus, Titan, Triton, Pluto and two asteroids;
  - `ices.test.ts` has Titan, Ganymede, Callisto and Triton.
  
  These pin the physics.
- **`seeds.test.ts`** runs a thousand seeds once and checks validation, spacing, shares (companions, red giants, chains, rings, materials, life, the body statistics tuned at the look), the replay, logs behind every deposit, mass never gained, and more. Add checks that need many systems here.
- **The fixture** (`generator11.test.ts`) catches any unintended change.
- **`npm run perf`** keeps generation and rows within budget (5 ms a row, which is near its limit).
- **To tune:** change a constant; run the analogues; run `npm run systems -- --count 1000` (and `--detail`) before and after; look at systems in the browser and with `npm run describe`; reset the thousand-seed ranges; re-record the fixture with a note.

## 11. Planned and discussed

### Sprint 16c, part 2 (planned after the look; [sprint-16c.md](../../planning/sprint-16c.md))

The look's answers change much of what sections 4 to 8 describe. In order of the steps:

- **Giants without the tuning** (S16c-41): growth goes back to √M★, and the efficiency loses its star-mass exponent. The shares of giants, super-Earths and sub-Neptunes are compared with surveys, not targeted (about half of systems have a gas giant today, against roughly 10–20% of Sun-like stars observed). The star mix stays.
- **Ages and evolved stars** (S16c-33): ages drawn evenly from 0.3 Gyr to the smaller of 11 Gyr and the end of the red giant branch; a star past its turnoff *is* evolved. This replaces the 90% cap and the separate 11% roll.
- **Physics fixes:**
  - energy-limited water escape in place of the fixed 50 Myr (S16c-42);
  - a giant's disk moons take their ices from the giant's own disk, so Titans can come from giants, and a Titan needs a frozen surface (S16c-43);
  - giant-impact moons round rocky planets at about the Solar System's rate (S16c-44);
  - small fixes, and surface and equilibrium temperatures in the inspector's Physical section (S16c-47).
- **Bombardment as a rate** (S16c-36 to S16c-40), replacing stage 5's 0–3 large impacts:
  - each system has an impact rate shaped like the Moon's (Neukum et al. 2001), scaled by leftover debris, with a late spike (an instability at 0.05–1 Gyr) in systems with giants, and scaled per body by focusing and place;
  - a new `bombardment` process integrates crater density since the last renewal, shown as a cratering level (light to saturated);
  - basins are numbers (count, since renewal, largest, flooded share), with the largest three dated; lava floods basins formed while volcanic;
  - planet-scale giant impacts stay dated stage 5 events;
  - heavy bombardment goes on now in young systems, and bombardment places its own deposits.
- **Branching events:**
  - episodes (S16c-23, S16c-24);
  - snowballs (S16c-25);
  - overturns and flood basalts (S16c-26);
  - magnetic fields (S16c-27);
  - chaotic tilts (S16c-28);
  - giant-impact outcomes: a stripped mantle, two faces, a knocked-over tilt (S16c-29);
  - **cryovolcanism** with plumes going on now (S16c-45);
  - a **`once-wet`** trait (S16c-46).
- **Deterministic life** (S16c-34, S16c-30, S16c-31):
  - no rolls: simple life at 0.5 Gyr of liquid water, oxygen-making at 1.5, **complex** at 2.5;
  - under ice: simple, then complex at 2.5 Gyr, skipping oxygen-making;
  - nothing above 423 K;
  - extinction resets (a 50 K change within 300 Myr, or a freeze) send life back to simple and restart the clocks;
  - phosphate from living seas.
- **Deterministic deposits** (S16c-35):
  - a deposit exists whenever its rule's conditions hold, and the old odds become a hidden rarity scaled by the element mix;
  - rich and lean stay separate rules, with the history rules' conditions tightened on physical grounds;
  - light metals gain a bulk grade (any silicate rock) and a lean one (volcanic crust).
- **Versioning:** `GENERATOR_VERSION` 12 and a new fixture at the end of part 2, which moves every seed.

### Decided at the look ([look-16c.md](../../planning/notes/look-16c.md), [review notes](../../planning/notes/look-16c-review-notes.md))

- Part 1 is enough.
- There is no single plain-moon target; variety is judged by the detailed statistics.
- Ios stay rare rather than being tuned.
- E2 (life shaping climate) is left for later.
- Still noted from the detailed statistics: no small inner moonlets (about 5.5 moons per giant against 21), and mostly partly layered moons where the Solar System's are mostly fully layered.

### Later sprints that build on the generator

| Sprint | Uses |
| --- | --- |
| 16d | Generated surfaces: each world's history on its face (craters by surface age, coatings, two faces, thaws) |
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
- From the look: life shaping climate (E2) and Gaian steering; other surface liquids; weird rain; space weather beyond the XUV; a "cool" score; the deposits revisit (a trace tier, biomass, deposits under the ice) before sprints 19 and 20.

## 12. Recipes

**Add a draw without moving other seeds.** Put it on its own stream (`purposeRng(stageRng, id, 'purpose')`), or after a body's existing draws. Check with the fixture: only the systems that should change, change.

**Add a stage 6 process.** Write it in `processes.ts` (or a sibling) as a `Process`: read through `bulkOf`, `set` what drifts, and declare thresholds so crossings are logged with a line in `THRESHOLD_TEXT`. Add it to `PROCESSES` in order, and unit-test it in `processes.test.ts`. Check the replay over seeds, and the analogues.

**Add a rule.** Add it to the right table in `rules/` with named constants at the top: `when`, odds (per Gyr if repeated), effect, `once`/`again`, and its log text. Test it alone in `rules.test.ts`, including its stream.

**Add a trait.** Add it to `WorldTrait` and `WORLD_TRAITS` (model), make it in `traitsOf` (`traits.ts`), and add its names in `TRAIT_NAME` and the character line's tables (`worldText.ts`). A new trait in the model raises `SAVE_VERSION` if saves are released.

**Add a deposit rule.** Add it to its table in `evolution/deposits/rules/`, in order, with its `reads`, odds, grade, band, setting and size. Test it on a body that meets it and one that just misses, and add it to the rules list test. Check `seeds.test.ts`'s material shares.

**Add a statistic.** For one number per system, add a `SystemRow` field in `rowOf` and an entry in `FEATURES`, `NUMBERS` or `BODY_DETAILS`. For per-body distributions, use `detailStats.ts`. Keep `rowOf` cheap (`npm run perf`).

**Change something on purpose.** Raise `GENERATOR_VERSION` (once a sprint), re-measure with `npm run systems`, reset the thousand-seed ranges, re-record `generator11.json` (or its successor) with a note in the sprint plan, and update `src/generation/systems/CLAUDE.md`.
