# Milestone 2 — Discovery: sprints

This breaks [milestone 2](milestones.md#2-discovery-generated-systems-and-exploration) into sprints, in the milestone's order of priority. Each sprint ends with something that can be seen in the browser or proven by tests. Sprints are units of scope, not fixed lengths of time. Each gets its own detailed plan (`planning/sprint-<n>.md`) just before it is built.

Numbering continues from milestone 1, at **13**, because code comments cite decisions as `S<sprint>-<n>` and a second sprint 1 would make them ambiguous.

**How sure this is.** Sprints 13 to 16d are complete; 16d (generated surfaces, [sprint-16d.md](sprint-16d.md)) was added during sprint 15, as 16b was. 16e (real units, cached maps and the sensors view, [sprint-16e.md](sprint-16e.md)) is built, and waits for its closing look with the user ([16e-closing-look.md](notes/16e-closing-look.md)). Next is 16f, split off from it, which is to be planned in detail. A small sprint for more bands comes before 19. Sprints 17 to 20 are likely, though their details depend on what the generator turns out to make. Sprints 21 to 23 are a sketch.

## At a glance

| Sprint | Theme | What you can do at the end |
| --- | --- | --- |
| **Part A: systems worth exploring** | | |
| 13 | Star, disk and planets | Type a seed and fly the camera around a new system |
| 14 | Moons, small bodies and comparing seeds | Browse hundreds of systems side by side |
| 15 | Histories | Read how each world became what it is |
| 16 | Deposits and life | See where the riches are, and judge whether systems are worth playing |
| 16b | Wide binaries and red giants | Meet systems with a distant second star, or round a swollen old one |
| 16c | Body-level diversity | Find worlds and moons with characters of their own |
| 16d | Generated surfaces | See each world's history on its face |
| 16e (built; closing look to come) | Real units, cached maps and the sensors view | Open a system a second time with no wait, and see a world through a ship's telescope, by eye, by CCD or by its heat |
| 16f (to be planned) | Climate, the map and the real worlds | See one climate on the map, in the ice and in heat |
| **Part B: exploring them** | | |
| 17 | The known world | Start a system in partial ignorance |
| 18 | The arrival | Fly the mothership in, and capture or be lost |
| 18b (in outline) | More bands | Tell ice, salts and clays apart by comparing two bands |
| 19 | Observing | Find small bodies and pin down their orbits |
| 20 | Probes and proving deposits | Launch probes, survey bodies and build confidence |
| 21 | Ship design | Design your own probes and pay for them from the stock |
| 22 | The whole run | Play from arrival to a scored final report |
| 23 | Review, balance and close | The milestone, polished |

## Scope boundaries

**In milestone 2:** generated systems with histories and deposits, a tool to compare them, partial knowledge, the arrival, surveys, ship design, building from the mothership's fixed starting resources, and a scored run.

**Not in milestone 2:**

| Deferred | Milestone |
| --- | --- |
| Landing, surface maps, extraction, production, routes | 3 |
| Radiation, storms, crew dose, radiation belts in surveys | 3 |
| Electric engines and thrust arcs | 3 |
| The ship's ecology, and time pressure from it | 3 |
| Nuclear thermal engines, population, endings | 4 |
| What life means for settling and mining (decision 620) | 3 and 4 |
| Difficulty rating (606), choosing the target system before the run | Not scheduled |
| White dwarfs, close binaries, neutron stars | Not scheduled (see gameplay-ideas) |
| Landing-site surface maps (the Surface tab), though 16d's surfaces are their base | 3 |

The sandbox and the real solar system stay as they are, for testing.

---

## Part A: systems worth exploring

### Sprint 13 — Star, disk and planets

**Built.** **Goal:** a seed becomes a star with believable planets, seen on the map. Detailed plan: [sprint-13.md](sprint-13.md).

- `generation/systems/`: the pipeline of stages, with private working bodies, one random sub-stream per stage, and a history log per body from the first stage.
- Stages 1 to 4: cloud collapse (star mass, luminosity, element mix, early radioactive heat), disk (temperature and ice lines, scaled with the star), planet cores by recipe, and migration as an event.
- Orbits that stay plausible (spacing by Hill radius), and radii, spins and atmosphere heights derived from mass and make-up.
- Conversion to the `system/` model, and a `generated` scenario: **New game ▾ → Generated system**, with a seed field. A stand-in mothership starts in orbit around a planet (as built: its own gas-core design with 20.5 km/s, decision 628).
- Looks for generated bodies, by type, from the generic surfaces of sprint 8b.

**Done when:** the same seed always gives the same system; a thousand seeds all pass the model's validation and the spacing check; and several can be opened on the map.

### Sprint 14 — Moons, small bodies and comparing seeds

**Built.** **Goal:** complete systems, and a way to look at many of them. Detailed plan: [sprint-14.md](sprint-14.md).

- Stage 5: bombardment; moons by their three origins (disk, capture, giant impact), each with its fingerprint; belts and comets, with a limit on numbers that keeps the frame rate.
- **The system browser:** a screen that generates a range of seeds in the job worker and lists them, with sorting and filtering, small diagrams of each, and Open on the map.
- A command-line report of the same statistics, for tuning and for tests: `npm run systems`.
- As built, two changes to sprint 13's generator: ice giants stay near Neptune's size (decision 633), and every system has at least two planets (634).

**Done when:** a few hundred seeds can be compared in the browser without freezing it, and the three kinds of moon can be told apart by their orbits and make-up.

### Sprint 15 — Histories

**Built.** **Goal:** each body lives through its past, and the past can be read. Detailed plan: [sprint-15.md](sprint-15.md).

- Stage 6, as rules in data files: condition, odds, effect and log line. Time steps are uneven: short early, long later.
- The body state from [deposit-rules.md](notes/deposit-rules.md#what-the-generator-must-track): melting, volcanic lifetime, water, oxidising water, air, tectonics, large impacts, and life.
- Present-day results: surface type, atmosphere, ice and temperature, which also choose the body's look on the map.
- **Sub-Neptunes and Hycean worlds** (asked for during sprint 14). Today a core under 10 Earth masses gets no gas at all, so nothing falls between a bare solid planet and an ice giant.
  - Stage 3 lets cores of roughly 2 to 10 Earth masses that finish while the disk still has gas keep a thin hydrogen envelope, perhaps 0.1 to 5% of their mass. A thin envelope also widens the planet, so the radius rule changes (`ENVELOPE_GAS_FRACTION`).
  - Escape then strips it from planets close to the star, which leaves bare rocky or watery cores.
  - A watery planet at a temperate distance that keeps its hydrogen is a Hycean world: an ocean under a hydrogen atmosphere. They will be rare: in 5,000 systems, 18 planets of 1 to 10 Earth masses were watery and temperate.
  - Many existing planets change size, so check the known transfers and the mix of systems again.
- The history shown in the body inspector and the browser, as a developer's view. The player's view comes with surveys.

**Done when:** starting conditions like those of Mercury, Venus, Earth, Mars and the Moon usually evolve into something like them, and every present-day feature can be traced to a line in the log.

**As built:** the stand-in may start round a sub-Neptune (decision 638); generated orbits were revised at the user's request: no empty band round giants, hot giants in 3% of systems, wider eccentricities and tilts, a tilted star (641), and tides rounding close-in orbits (643); two sprints were added, 16b (wide binaries and red giants, 642) and 16c (generated surfaces, 639; now 16d, decision 650); the Lambert tool's silent miss, found during the sprint, was fixed alongside it (pull request 19).

### Sprint 16 — Deposits and life

**Goal:** the 15 raw materials, placed by history. Detailed plan: [sprint-16.md](sprint-16.md).

- Composition carried from stage 1, and deposits by the [deposit rules](notes/deposit-rules.md): material, lean or rich, the hidden exact number, and size.
- ~~Living worlds tuned to about 1 system in 20 (decision 620).~~ Dropped by the user while planning (decision 644); at the checkpoint each life roll became 50%, so surface life is in about a quarter of systems (649), with a review of its abundance and rules pinned (open question 13).
- Resources and deposits in the browser: what each system holds, what it lacks, and what is found together.
- The solar system test from the deposit rules, and distribution tests that catch a rule drifting.
- **Checkpoint, together with you:** look through many systems and ask which would be good to play. This replaces the difficulty rating for now (decision 606). Its findings may change the sprints after it, and may add one to rework the rules.

**Done when:** every material turns up somewhere across many seeds, no system has everything on one body, and the checkpoint is written up.

**Built.** Deposits are on `Body` and saved, `SAVE_VERSION` 5 (decision 645), and show during play only with the developer setting (646); stage 1 rolls a mix of elements (647); at the user's request a tenth of belt bodies come from the inner disk, so metal asteroids are in about half of belt systems (648). Life was first left as it was (644), then at the checkpoint each life roll became 50% (649): surface life in about a quarter of systems. The checkpoint ([checkpoint-16.md](notes/checkpoint-16.md)) found systems varied but their bodies alike, and added sprint 16c, body-level diversity, before generated surfaces, now 16d (650).

### Sprint 16b — Wide binaries and red giants

**Goal:** two kinds of system the generator can't make yet, both common in reality. Added during sprint 15 (decision 642). Detailed plan: [sprint-16b.md](sprint-16b.md), which also takes belts as populations and planetary rings from 16c's candidates, at the user's request. Lettered like milestone 1's 5b and 8b, because code and plans already cite sprints 16 to 23 by number.

- **Wide binaries.** A share of systems (to tune; about half of Sun-like stars have a companion, many at hundreds of AU or more) get a second star, drawn by mass and by an orbit of roughly 100 to 1 000 AU.
  - In the history: the companion cuts the disk short (planets stay well inside about a quarter to a third of its closest approach; Holman and Wiegert 1999), which trims the outer belt and the comets, and it can slowly stretch and tilt the outer planets' orbits (the Kozai effect), logged as an event.
  - In the model: the companion is a massive body orbiting the main star. Its period is thousands of years, so it barely moves during a run. **First decision:** how far patched conics can carry it. Its sphere of influence is huge (about 230 AU for half a solar mass at 300 AU), and the main star stops being a fixed centre when the two are of similar mass. Planets of its own are out of scope: at 20 km/s it is about 70 years away.
  - On the map and in the browser: a second star, as a landmark and a second light. In the arrival (sprint 18), a direction and a pull to allow for.
- **Red giants, as a rare variety.** G and F stars old enough to have left the main sequence (S13-12 caps their age at 90% of their life today), as subgiants or on the red giant branch: perhaps 5 to 10% of G and F systems, to tune.
  - Stage 1 gains a simple evolutionary track; stage 6's brightening gains its late climb, with the star's loss of mass widening the planets' orbits.
  - Planets inside the swollen star, or close to it, are swallowed or dragged in by tides (a new history event). Inner survivors are roasted bare. The warm zone moves out to 5 to 30 AU, so comets and airless icy moons lose their ice, and water under a hydrogen envelope can melt. Icy moons that thaw into seas moved to 16c, which has the missing process (air from ices).
  - A star of up to ~100 solar radii needs care in validation (minimum distances in star radii), in the map's look and in sprint 21's solar power.
- Both show in the browser, its filters and `npm run systems`.

**Done when:** across many seeds both kinds appear at their tuned shares; a binary's planets and belts stay inside its stable zone; a red giant's history logs what it swallowed and what thawed; and a binary system and a red giant system can be opened and played on the map.

**As built** (complete; the last look with the user is in [look-16b.md](notes/look-16b.md)): four things, not two, as rings and belts joined at the user's request.
- **The companion** is an ordinary major body with a capped sphere of influence, and the main star stays fixed (decision 651), which answers the first decision above. About 20% of systems have one, and their planets, belts and comets stay inside the stable zone (652).
- **Subgiants and red giants** are about 7% of G and F systems, half and half; they swallow planets, widen orbits and dry out comets (653). The only thaws are of water under a hydrogen envelope, in about a fifth of these systems.
- **Belts have populations and planets have rings,** on the model and saved, `SAVE_VERSION` 6, for the real system too (654).
- **On the map** a companion gives a second, faint light (655); belts are bands and rings are drawn from the model. The browser and `npm run systems` have filters, columns and statistics for all four.
- **From the user's look at two systems:** nitrogen is a certain deposit wherever a body's air holds enough (656), impacts are no longer misdated, and a red giant's swelling is in its planets' histories.

**Why here:** after sprint 16, whose checkpoint is where "what does the generator lack" is asked, so these join as answers to it. Before 16d, so that surfaces can show thawed moons and roasted worlds. Before 17 and 18, so that one knowledge refactor covers a second star, and the arrival can allow for its pull.

### Sprint 16c — Body-level diversity

**Goal:** each planet and moon has a character of its own, as the Solar System's bodies do, not only the system as a whole. Added at sprint 16's checkpoint (decision 650), where the user found the systems varied in structure but their bodies alike: a giant's disk moons all read "icy", and rocky planets differ little beyond their distance. The generator so far models the system (collapse, disk, orbits, bombardment, the star's brightening); this sprint adds a second level that refines each body's geology, climate, air and biology.

- **First, research and discussion, together with you.** A study note (`planning/notes/body-diversity.md`) of the processes and outcomes that make bodies differ, with sources, and what each would mean for play. Then we choose which to build. The sprint's detailed plan is written after that phase, not before.
- **Candidates raised at the checkpoint, to research:**
  - Orbital resonances among a giant's moons, whose forced eccentricities drive tidal heating (Io, Europa, Enceladus). Today every moon is heated as if it had Io's forcing, so only the innermost warms.
  - Air made from ices, as Titan's nitrogen came from ammonia; today stage 6 makes air only from melted or volcanic rock, so no generated moon gets thick nitrogen air. The same process would let an icy moon near a red giant build a steam atmosphere and thaw into seas, moved here from 16b; today its ice is simply lost.
  - How far a body separated into layers (Ganymede against Callisto), surface age and resurfacing, and coatings from outside (Iapetus).
  - Branching events with large effects: giant impacts that strip or melt a planet (Mercury, the Moon, Mars's two hemispheres), a magnetic field dying and the air going with it, a chaotic axial tilt, snowball episodes, the end of plate tectonics.
  - More state per body, and a richer present-day description than nine surface types.
  - Life that does more than make oxygen: ecologically shaped air, climate and surfaces. With life more common since sprint 16 (decision 649), this is where it gains variety; it overlaps open question 13, the life review.
  - An Oort cloud as the source of long-period comets, and belts stirred by a giant that swept through or by a companion star (rings, and belts as populations, were built in 16b).
- **Candidates found during sprint 16b:**
  - Two faults on the map, left open: focusing a star from close to a small planet can fill the view with it, and planets cast no shadow on their rings ([look-16b.md](notes/look-16b.md)). Neither is generation work, so they may go elsewhere.
  - Eccentric orbits: the average light over the orbit, and perhaps the seasons it brings (see `seed-193` in [look-16b.md](notes/look-16b.md)).
  - Volcanoes on water-rich worlds: under a deep ocean they should show, and feed the air, less than on bare rock.
  - Life under ice, perhaps revised: the inspector shows it for now (S16b-67), where sprint 20 meant a survey to reveal it.
  - How ice leaves airless bodies: the temperature and pace of its loss, the mass and radius that go with it, and which moons are heavy enough to hold the steam (see `seed-957` in [look-16b.md](notes/look-16b.md)).
  - **Climate change as an extinction event** (the user's idea, from Nukende VII, seed-72: oxygen-making life at 381 K under a swelling star). Life ends today only when its sea does; heat never harms it. Over seed-1 to seed-3000, 110 of 823 living worlds (13%) are above 347 K, about the limit of photosynthesis on Earth, and 58 (7%) above 395 K, the hottest known life grows at; all but one of the 110 circle ordinary stars, under thick carbon dioxide. **The user's direction:** no heat limit apart from liquid water, which stays the condition for life; instead an extreme change of conditions resets complex life. Freezing over, or a change of about 50 degrees, ends oxygen-making life but leaves simple life, and complex life needs about another billion years to come back. To design: over what time the change counts (a slow drift lets life adapt; steps are up to 2 billion years long, so a late one needs care); whether several resets can happen; oxygen that fades from the air while nothing makes it; lines in the log; and what the dead leave behind (rich phosphate, uranium). It will make oxygen-making life rarer, so the odds of decision 649 need another look.
  - Steam over hot seas: the air leaves out the vapour over liquid water (about 1.3 bar at 381 K), though its warming is counted.
  - Phosphate gathered from living seas, by skimming algae: the user's idea, in [gameplay-ideas.md](../docs/gameplay-ideas.md#resources-ecology-and-logistics). The life side belongs here, the harvesting to milestone 3.
  - More kinds of air as deposits, such as methane in Titan's: the user's idea, in the same place.
- Whether a shorter time step would let bodies diverge more is one of the questions; sprint 16's view is that divergence comes from branching events and more state, not finer steps alone.

**Scope agreed with the user** (the study note is [body-diversity.md](notes/body-diversity.md); detailed plan: [sprint-16c.md](sprint-16c.md)): two halves with a look at systems between them. First half: moon systems (resonances, layering, air from ices, coatings, surface age), ice physics (loss from airless bodies, steam, thaws near a red giant), the climate fixes (eccentric orbits, volcanoes under deep water, steam over hot seas), traits on `WorldFacts`, and methane air as a deposit. Second half: branching events (giant impacts, snowballs, magnetic fields, chaotic tilts, the end of plates) and life (extinction resets, life shaping air and climate, phosphate from living seas, the odds again). The time step stays as it is. Not in 16c: the Oort cloud and stirred belts (gameplay-ideas), and the two map faults (a separate small task).

**Done when:** see the detailed plan.

**Built.** Complete (steps 1 to 16, with the closing look and its changes, 16b to 16f), decisions 657 to 677:
- **Each body has a character:** traits, a surface age, a cratering level with basins, what is going on now, and a sentence that sums it up, on the model and saved (`SAVE_VERSION` 7).
- **Moons and ice:** resonant chains and the tides they force; layering; nitrogen and methane from ices; ice lost with its mass; thaws; ices by the giant's own disk.
- **Events:** bombardment as a rate, giant impacts that leave marks, snowballs, overturns, magnetic fields, wandering tilts, ice volcanoes.
- **Life and deposits without rolls:** life in stages, with complex and sentient ones and mass extinctions; deposits certain where their conditions hold, with a hidden rarity.
- **Asteroids outside the belts,** as statistics, with the named strays held to their numbers.
- **Physics in place of tuning:** ages from 0.3 billion years, giants without their tuning, disks as observed, how water escapes, and the habitable zone's outer edge. Gas giants are still in 48% of systems, because cores grow too fast; the rebuild is in gameplay-ideas.
- **Left for later:** life shaping air and climate, the Oort cloud, stirred belts, the deposits revisit, and the generator's weak points (gameplay-ideas); the two map faults; the row check of `npm run perf`, over its budget (raised from 5 ms to 10 on 1 January 2027).

**Why here:** after 16b, so that a second star and red giants are among the causes of variety; before 16d, so that generated surfaces have the facts that make each world its own to draw; before 17, so that one knowledge refactor covers them.

### Sprint 16d — Generated surfaces

Detailed plan: [sprint-16d.md](sprint-16d.md), which settles the method (maps) and storage (memory only) below. Background: [handoff-16d.md](notes/handoff-16d.md): facts the map can't get yet, limits of the method, and questions for the user.

**Goal:** each generated body looks like its own history, not a tinted copy of one of a few shared maps. Added during sprint 15 (decision 639; it was first planned as 16b, moved to 16c when 16b took wide binaries and red giants, and to 16d when 16c took body-level diversity, decision 650).

- **Surfaces made from the body's facts:** its seed, its present-day `world` and its history. Seas and coastlines from its water; crater density from its age, its air and its large impacts, with the logged craters at their sizes; dark lava plains where the log has them; ice caps from its ice flags; bands and storms on giants from their temperature; and a haze for thick air.
- **Clues drawn where sprint 16 placed them,** such as salt flats and pale ancient crust, so that sprint 20's surveys have something to point at. What can be seen from where is still sprint 17's.
- **Basins have no positions yet.** The generator gives a body its number of basins, and dates and sizes for the largest three only. So this sprint places them, and sizes the rest, from the body's seed.
- **The method is the sprint's first decision:** textures made once per body in the job worker (an equirectangular map, like the existing ones), or a shader that draws the surface from a few numbers. Things to weigh: the frame rate with many bodies on screen, memory, the look up close, and reuse as the base of milestone 3's landing-site maps.
- Deterministic: the same seed always gives the same surface, made from the body's own stream, so a save shows the same world.
- **Storage, as a starting position.** Surfaces are never saved: a save keeps the facts they are made from, so it stays small and can't drift from them. With a shader nothing is stored. With textures, each is made in the job worker the first time a body is seen close enough, kept in memory, and also cached in IndexedDB (a store of its own, beside the saves of `saveDb.ts`; not localStorage, which is too small). The cache is keyed by seed, body ID, `GENERATOR_VERSION` and a version of the surface code, so a change to either misses and rebuilds. It has a size limit and drops the least recently played systems first, and a cleared cache only means rebuilding. Rough sizes: about 2 MB of GPU memory per 1024 × 512 map, 100–200 KB stored as WebP, a few MB per system for its 20 or so larger bodies. Small moons, asteroids and comets keep the generic maps.
- **It must run on a standard laptop's integrated graphics** (decision 640). That bounds the method: shader cost per pixel when a body fills the screen, GPU memory for the maps in view, and the time to make a texture without a stall. Measure on software rendering and integrated graphics, not only a discrete GPU, and keep a cheaper fallback (a lower resolution, or the generic maps) that a setting or the frame rate can choose.
- The real system keeps its own maps. Sprint 15's extra generic maps stay as the fallback and the far-away look.

**Done when:** across many seeds, worlds of the same kind can be told apart and each matches its history (an ocean world has seas where its log says water stayed; a cratered world's large impacts can be found), and the frame rate holds in the stress scene and a full generated system on a laptop's integrated graphics.

**Why here:** after sprints 16, 16b and 16c, every fact a surface shows (history, deposits and their clues, the new kinds of star, and each body's own character) exists, and the checkpoint has looked at many systems. Before sprint 17, so that one knowledge refactor can decide what of a surface is known.

### Sprint 16e — Real units, cached maps and the sensors view

Added at sprint 16d's closing look, and planned with the user on 1 January 2027: [sprint-16e.md](sprint-16e.md). The outline it started from is [handoff-16e.md](notes/handoff-16e.md).

**Built** (steps 1 to 16, with 11b and 14a to 14e added on the way), decisions 688 to 705. Not closed: the closing look with the user is still to be held.

**Goal:** a generated system's maps are made once, in the background, and kept on disk; the whole generation record is there for the game to read; and a Sensors view shows a world as a telescope on a ship would see it, by eye, by CCD or by a thermal sensor.

- **Real units:** maps hold temperature and melt, not glow; a browser test ties each shader to its TypeScript twin. The map's look doesn't change.
- **The record:** its types move down to `model/`, with one accessor. The generator learns a field's strength and axis, an ocean's salt, and whether a world once melted.
- **The cache:** maps and record in IndexedDB, for the last 5 systems (10 until 1 January 2027, when their size was known); a background fill with a progress indicator.
- **The sensors view** (S): a fixed list of telescopes, the eye with its adaptation, a CCD with integration time, stretch and a histogram, three filters, a thermal sensor, zoom and pan. Look 2 added real pixels and mosaics, rules for the automatic exposure, exposures that take game time, and shadows and eclipses.

**Moved out of the outline:** the fixed set of systems and a build step that makes them ahead (next, filling the same cache); dust by physics (a sprint of its own); radar, height and the other sensors (sprints 19 to 21); telescopes as ship parts with costs and limits.

**Done when:** a system opened a second time draws with no map made again; the map looks as before; and through a telescope a larger mirror shows finer detail, a longer exposure trades grain for saturation and smear, and the eye takes time to adapt.

### Sprint 16f — Climate, the map and the real worlds

Split off from sprint 16e at its look 2 (1 January 2027; [16e-questions.md](notes/16e-questions.md)). To be planned in detail when 16e closes.

**Goal:** the map, the ice and the sensors all read one truth about how warm a world is, and what 16e found wrong is put right.

- **The climate in the model:** `climateOf` is put right for worlds without air, whose hot side is too hot. The day's course moves from `model/sensing/` down to the world's model, with the real planets in it. Check first that the generator's facts for ice agree.
- **Frost in heat:** ground gets no colder than where its air freezes out. White frost by season on the map is for later.
- **Giants' belts and smog's own warmth in heat** (decision 705; [16e-bands.md](notes/16e-bands.md), section 4): a generated giant's heat map already holds its belts, and the picture doesn't use them; Titan, and so any smog world, is some hundreds of times too faint near 9 µm.
- **Heat through air,** at the sprint's end, after the climate (705): water vapour, carbon dioxide and dust, with the air's own temperature, in `model/` beside the climate.
- **The map's aurorae:** at their true light, and by the generator's stored field strength.
- **The real Solar System:** Saturn's B ring.
- **The review of the telescopes:** every class and its definition, the 30 m class's eye and its cold. Also from 16e: the 1 m class's pixel, which is coarser than what its mirror resolves; whether the Webb and Roman classes should have filters past red; the limit of 120 K for heat; readout times, assumed for four of the nine.
- **The map's reference pictures** in `test/smoke/shaders/` are recorded anew, once the user has seen pictures from before and after.

**Left by 16e, with no place yet:** shadows in heat, where the ground must cool and warm again; mosaics taken frame by frame. **Proposed, not decided:** the red of a lunar eclipse, light that a planet's air bends into its shadow (a question for [16e's closing look](notes/16e-closing-look.md)).

### Sprint 17 — The known world

**Goal:** the player sees only what they could know.

- The `model/knowledge/` layer: a record per body, kept in the world and in saves, with sources and dates.
- The arrival state (decision 604): star, planets and large moons, roughly; atmospheres and surface ice; everything else hidden.
- One selector through which the map, the System tab, the inspectors, targets and tools read bodies. Estimates are shown as ranges, and orbits with an uncertainty band.
- Planning refuses targets whose orbit is too uncertain.
- A developer switch between the true and known views.
- _An idea, not decided, for this sprint or one after it:_ the map draws a world only as sharply as it has been seen ([gameplay-ideas.md](../docs/gameplay-ideas.md#exploration-and-discovery)).

**Done when:** a test proves that no hidden body or value reaches the interface, and raising a body's knowledge updates it everywhere.

**Watch for:** this touches nearly every panel, so it is the milestone's riskiest refactor. Doing it before surveys keeps it to one change.

### Sprint 18 — The arrival

**Goal:** the run begins: coming in fast, with little fuel.

- **First, fixes for open orbits**, from the capture experiment below: the porkchop's first column leaves room for the finite burn's lead, and its default axes stay inside the prediction horizon; apsis tolerances in the finite correction scale with the radius; the prediction horizon covers an open orbit through to periapsis (or the arrival starts within a few years of it). Each with a test from the experiment's failing cases.
- **Done early: the Lambert tool's arrival correction could miss without a warning** (found in sprint 15, step 7b, with seed 85). Fixed in `planning/lambertTransfer.ts` before sprint 18 (merged with pull request 19): the correction finishes from a wide orbit, and refuses an encounter it misses. Its test has a copy of seed 85's system, and `generated.done.test.ts` flies seed 85 again beside seed 1577.
- **Structural mass replaces the backbone** (decision 605). It comes right after the fixes, because it sets the mothership's Δv, and so which arrivals can be captured.
- The mothership as a ship design, replacing sprint 13's stand-in, and a random hyperbolic arrival, kept only if a capture is possible with a margin (decision 610).
- Planning from an open orbit: extend the tools that assume a closed one, and add a **capture tool** if they aren't enough. Long burns are the known weak point (decision 502).
- **To consider: moons in the way.** Generated systems have a median of 7 to 8 moons, and the tools don't allow for them: the porkchop's estimate ignores moons, and a refined plan that meets one only says, for example, "No encounter". Two ideas, not yet decided:
  - Warn by name: "This path passes through Tavira III b".
  - Have the tools try nearby times or arrival heights that miss the moon.

  Evidence so far (sprint 14 step 4): over 200 seeds, a default transfer succeeded or failed the same with and without moons, but only 8 of the 81 successful inward trips had moons at either end. So measure more flights near moons first.
- **To consider: raise both prediction limits**, five coasting segments (`MAX_SEGMENTS`) and ten years (`HORIZON_CAP`), for every orbit and not only open ones. Each pass by a moon uses up segments. The ten years already cut off many transfers between outer planets: about two thirds of the 29 far-planet failures below. Measure the cost first (`npm run perf`, and tool previews), since every ship's path is predicted this far. A longer limit for the active ship or an open tool only is an option.
- Leaving the system, or hitting something, ends the run. The player then starts a **new system** (decision 622).
- The start view: on the mothership (open question 12).

**Done when:** across many seeds every arrival can be captured by a scripted pilot on finite burns, and a person can do it by hand with the tools.

**What the capture experiment found** (sprint 13 step 7, a throwaway test). The stand-in (20.5 km/s, 4.9 m/s²) and a variant 2 000 t heavier (12.9 km/s, 3.7 m/s²) flew hyperbolic arrivals at v∞ 5, 20 and 50 km/s, aimed past or through a planet, around seeds 5 (G), 2 (F), 42 (0.33 M☉) and 9 (0.20 M☉).

- **The model copes.** A heliocentric hyperbola computes, flies, enters and leaves SOIs, and takes finite burns. Tools preview in 1–40 ms. The stand-in empties its tanks in 42 min, which is short next to a passage of the star, so the burns barely needed correcting there.
- **Δv against v∞.** Just binding at a periapsis r costs √(v∞² + v_esc²) − v_esc. Near 0.6 AU of a G or F star that is 0.2, 3.6 and 20 km/s for v∞ 5, 20 and 50; circularising costs 16, 19 and 35. Near 0.09 AU of the 0.33 M☉ dwarf: 0.2, 2.5 and 15 to bind. At 1.2 AU of the 0.20 M☉ dwarf: 0.7, 9 and 36. A low orbit of an inner planet, reached by Intercept from the open orbit, costs about as much as circularising around the star: 13–16 km/s at v∞ 5–20 for a G/F star, 20–21 km/s for the dwarf's inner planet. Small planets give little Oberth effect. Outer giants and ice planets at 4–35 AU are cheap: 3–7 km/s into a low orbit at v∞ 5. So for the stand-in, v∞ ≤ 20 km/s can always be bound to the star; an inner planet is within reach only at v∞ 5–20 around G/F stars, with 0.3–7 km/s left; v∞ 50 is never captured. The heavy variant binds at 20 km/s but reaches no planet.
- **What works.** Circularise and Change Ap at the next Pe capture to the star. Intercept with capture, from the open orbit to a planet, ended in a circular orbit at the planned height every time the Δv was there. Its first burn, days out, is a small aiming correction of 0.01–0.6 km/s. The porkchop works when its cheapest cell isn't the first column.
- **Fixed during the experiment:** `alongVelocityFor` scanned slower speeds from the bottom, and found a false root near zero speed. So Change Ap or Change Pe that lowered the apsis, and the bi-elliptic, could plan a burn that all but stopped the ship. This happened on ordinary ellipses too: 42 of 72 cases in a sweep.
- **What breaks:**
  1. **Absolute tolerances at AU scale.** The finite correction asks for an apsis to 1 m (`APSIS_TOL`), so a star capture into an ellipse is refused with "too long for the tool to correct (the Ap is 0.001 km off)". This happened in 4 of 20 Change Ap captures. Tolerances need to scale with the radius.
  2. **The porkchop's first column.** It starts at now + `MIN_NODE_LEAD`, with no room for the finite burn's lead. An arriving ship's cheapest departure is nearly always now, so applying the cheapest cell fails with "The burn would start in the past" (12 of 52 runs, most of those aimed through a planet). Starting the grid an hour later fixed it.
  3. **The porkchop's default axes** come from a Hohmann between the ship's current radius and the target's. On a hyperbola from 4–35 AU that gives flight times of 4–170 years, past the 10-year prediction. The cheapest cell then misses ("No encounter: capture not added"), and its burn is applied anyway.
  4. **The prediction horizon** (`HORIZON_CAP`, 10 years). An arrival from 110–140 AU at 5 km/s has no periapsis on the path. The Pe tools refuse ("No periapsis ahead on the path"), and no encounter is found. So the arrival should start within a few years of periapsis, or open orbits need a longer horizon.
  5. **Intercept at a fixed arrival time** near periapsis often fails with "A Δv component may be at most 50 km/s". The player has to search by hand for times that work, which is what a capture tool should do.
  6. **Capture burns at small planets** lost 1–1.8 km/s (about 10%) to the finite correction over 25–36 min. Near the margin they are refused with "Not enough Δv for the finite burn".
- **Step 6's failures on far planets** (30 seeds, the stand-in from its planet to each planet further out, counting only cases where the Δv sufficed): 29 failures. About two thirds were arrivals past the 10-year prediction (break 3), which give "No encounter" or "loses the aim point". The rest were ejection burns of 11–19 km/s, 25–40 min long, from a low parking orbit. Such a burn takes a large share of the orbit, so the correction loses the aim point (decision 502). The arrival itself doesn't need these ejections, but every departure from a captured orbit will.
- **Judgement: the sprint needs more room.** Decided: add a first step (the first bullet above) rather than split the sprint. That step fixes the porkchop's lead and axes, the scaled tolerances and the horizon for open orbits. The capture tool then has to search (aim the periapsis with an early correction, choose bind or circularise, star or planet, and Oberth at a giant), because a fixed-time Intercept isn't enough. Long ejection burns (decision 502) stay a risk for sprint 20's probes and for leaving a captured orbit.

### Sprint 18b — More bands

A small sprint of its own before sprint 19, which will use it: the user's decision of 2 January 2027 (705). In outline only; details when it comes. The number is a working name. The study is [16e-bands.md](notes/16e-bands.md).

**Goal:** a telescope tells kinds of ground apart that look alike to the eye.

- **What the ground is, kept on disk,** and a band painted from it when asked for. Five cached systems may then take about 480 MB (estimated), up from 320.
- **New bands on the CCD** (i′, z′, u′ and 889 nm) **and an infrared camera** (1.25, 1.5, 2.2 and 2.3 µm).
- **A comparison of two bands.** The game doesn't name what a band shows: that waits for sprint 19.

### Sprint 19 — Observing

**Goal:** find what is hidden, from where you are.

- Survey instruments as modules, with mass, power and range. Telescopes first.
- Optical surveys of sky regions, as campaigns on the event queue. Detection depends on size, brightness and distance.
- Orbits that sharpen with each observation, faster from two vantage points far apart, until they are good enough to plan with.
- The Survey screen: campaigns and the detection log. Alarms for discoveries.

**Done when:** a small body can be detected, tracked and then reached with the planning tools, and the result is the same at any time warp.

### Sprint 20 — Probes and proving deposits

**Goal:** the core of the milestone: decide where to look, and go.

- **The mothership's starting resources** (decision 621): a fixed stock. Building a preset probe spends it, and so does fuelling one.
- Launching probes at any time, including on the approach (decision 611).
- Flyby and orbital surveys: composition by vantage point, and a **confidence** per possible deposit, raised by better instruments, lower orbits and more passes (decision 609). Exact samples of small bodies by docking.
- **Clues:** surveys reveal lines of a body's history, which point at deposits.
- Sampling a geyser can reveal life under ice.

**Done when:** a deposit can be suspected from its clues, then proven from orbit, using preset probes and only the known world.

### Sprint 21 — Ship design

**Goal:** the player's own probes and survey ships.

- The Ship designer screen: free choice of modules, live stats, designs saved and cloned, problems flagged inline.
- Power and heat balance: solar arrays that weaken with distance, reactors and radiators, and what a shortfall does.
- Building a design from the mothership's stock, with its cost and what is missing.

**Done when:** a design made in the browser can be built and flown, and tests show that no one design is best at everything.

### Sprint 22 — The whole run

**Goal:** a complete game, from arrival to score.

- **The final report** (decision 623): the player files it when ready, naming the deposits they believe in. The score weighs correct claims, wrong claims and what was missed. Then the true system is revealed, with its history.
- Run flow: new run, seed entry, the end screens for a report and for a lost ship, and past results.
- The starting stock, Δv margin and instruments balanced together.
- **Checkpoint, together with you:** play several full runs.

**Done when:** a run can be played from start to finish without developer tools, and careful play scores better than guessing.

### Sprint 23 — Review, balance and close

**Goal:** finish the milestone well.

- A usability review of the new screens, as sprint 5b did.
- Performance with full generated systems, and fixes from playing.
- The system browser's shortlist revisited (`src/foundation/content/shortlist.ts`): the generator has changed since its systems were picked, so choose again and rewrite the reasons.
- Documents brought up to date, and milestone 3 reassessed.

**Done when:** the milestone review is written, and milestone 3 has its priorities.

---

## What each sprint needs settled first

The questions are in [gameplay-ideas.md](../docs/gameplay-ideas.md#needed-for-milestone-2) unless marked.

| Before sprint | Question |
| --- | --- |
| 18 | The structural mass formula; how wide the Δv margin is; whether captures at a giant planet count; whether loading a save may undo a lost ship (new) |
| 20 | What the starting stock holds: refined materials, high-tech parts, or both (new) |
| 21 | How much engineering detail the player sees; what stops one design being best |
| 22 | How the score weighs its parts |

## Main risks

- **The generator may make dull systems.** The browser arrives in sprint 14, early enough to notice, and sprint 16 ends with a checkpoint before anything is built on top.
- **Capture on long finite burns.** The tools already refuse some long burns. A quick experiment at the end of sprint 13 will show early whether sprint 18 needs more room.
- **There is no game to play until sprint 20.** That follows from putting the generator first. If it drags, sprint 18 can move ahead of 15, since it needs only planets.
