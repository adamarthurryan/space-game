# Milestone 2 — Discovery: sprints

This breaks [milestone 2](milestones.md#2-discovery-generated-systems-and-exploration) into sprints, in the milestone's order of priority. Each sprint ends with something that can be seen in the browser or proven by tests. Sprints are units of scope, not fixed lengths of time. Each gets its own detailed plan (`planning/sprint-<n>.md`) just before it is built.

Numbering continues from milestone 1, at **13**, because code comments cite decisions as `S<sprint>-<n>` and a second sprint 1 would make them ambiguous.

**How sure this is.** Sprints 13 to 16 are firm: they depend only on rules already written. Sprints 17 to 20 are likely, though their details depend on what the generator turns out to make. Sprints 21 to 23 are a sketch.

## At a glance

| Sprint | Theme | What you can do at the end |
| --- | --- | --- |
| **Part A: systems worth exploring** | | |
| 13 | Star, disk and planets | Type a seed and fly the camera around a new system |
| 14 | Moons, small bodies and comparing seeds | Browse hundreds of systems side by side |
| 15 | Histories | Read how each world became what it is |
| 16 | Deposits and life | See where the riches are, and judge whether systems are worth playing |
| **Part B: exploring them** | | |
| 17 | The known world | Start a system in partial ignorance |
| 18 | The arrival | Fly the mothership in, and capture or be lost |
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

The sandbox and the real solar system stay as they are, for testing.

---

## Part A: systems worth exploring

### Sprint 13 — Star, disk and planets

**Goal:** a seed becomes a star with believable planets, seen on the map. Detailed plan: [sprint-13.md](sprint-13.md).

- `generation/systems/`: the pipeline of stages, with private working bodies, one random sub-stream per stage, and a history log per body from the first stage.
- Stages 1 to 4: cloud collapse (star mass, luminosity, element mix, early radioactive heat), disk (temperature and ice lines, scaled with the star), planet cores by recipe, and migration as an event.
- Orbits that stay plausible (spacing by Hill radius), and radii, spins and atmosphere heights derived from mass and make-up.
- Conversion to the `system/` model, and a `generated` scenario: **New game ▾ → Generated system**, with a seed field. A stand-in mothership, one of the existing designs, starts in orbit around a planet.
- Looks for generated bodies, by type, from the generic surfaces of sprint 8b.

**Done when:** the same seed always gives the same system; a thousand seeds all pass the model's validation and the spacing check; and several can be opened on the map.

### Sprint 14 — Moons, small bodies and comparing seeds

**Goal:** complete systems, and a way to look at many of them.

- Stage 5: bombardment; moons by their three origins (disk, capture, giant impact), each with its fingerprint; belts and comets, with a limit on numbers that keeps the frame rate.
- **The system browser:** a screen that generates a range of seeds in the job worker and lists them, with sorting and filtering, small diagrams of each, and Open on the map.
- A command-line report of the same statistics, for tuning and for tests.

**Done when:** a few hundred seeds can be compared in the browser without freezing it, and the three kinds of moon can be told apart by their orbits and make-up.

### Sprint 15 — Histories

**Goal:** each body lives through its past, and the past can be read.

- Stage 6, as rules in data files: condition, odds, effect and log line. Time steps are uneven: short early, long later.
- The body state from [deposit-rules.md](notes/deposit-rules.md#what-the-generator-must-track): melting, volcanic lifetime, water, oxidising water, air, tectonics, large impacts, and life.
- Present-day results: surface type, atmosphere, ice and temperature, which also choose the body's look on the map.
- The history shown in the body inspector and the browser, as a developer's view. The player's view comes with surveys.

**Done when:** starting conditions like those of Mercury, Venus, Earth, Mars and the Moon usually evolve into something like them, and every present-day feature can be traced to a line in the log.

### Sprint 16 — Deposits and life

**Goal:** the 15 raw materials, placed by history.

- Composition carried from stage 1, and deposits by the [deposit rules](notes/deposit-rules.md): material, lean or rich, the hidden exact number, and size.
- Living worlds tuned to about 1 system in 20 (decision 620).
- Resources and deposits in the browser: what each system holds, what it lacks, and what is found together.
- The solar system test from the deposit rules, and distribution tests that catch a rule drifting.
- **Checkpoint, together with you:** look through many systems and ask which would be good to play. This replaces the difficulty rating for now (decision 606). Its findings may change the sprints after it, and may add one to rework the rules.

**Done when:** every material turns up somewhere across many seeds, no system has everything on one body, and the checkpoint is written up.

---

## Part B: exploring them

### Sprint 17 — The known world

**Goal:** the player sees only what they could know.

- The `model/knowledge/` layer: a record per body, kept in the world and in saves, with sources and dates.
- The arrival state (decision 604): star, planets and large moons, roughly; atmospheres and surface ice; everything else hidden.
- One selector through which the map, the System tab, the inspectors, targets and tools read bodies. Estimates are shown as ranges, and orbits with an uncertainty band.
- Planning refuses targets whose orbit is too uncertain.
- A developer switch between the true and known views.

**Done when:** a test proves that no hidden body or value reaches the interface, and raising a body's knowledge updates it everywhere.

**Watch for:** this touches nearly every panel, so it is the milestone's riskiest refactor. Doing it before surveys keeps it to one change.

### Sprint 18 — The arrival

**Goal:** the run begins: coming in fast, with little fuel.

- **Structural mass replaces the backbone** (decision 605). It comes first, because it sets the mothership's Δv, and so which arrivals can be captured.
- The mothership as a ship design, replacing sprint 13's stand-in, and a random hyperbolic arrival, kept only if a capture is possible with a margin (decision 610).
- Planning from an open orbit: extend the tools that assume a closed one, and add a **capture tool** if they aren't enough. Long burns are the known weak point (decision 502).
- Leaving the system, or hitting something, ends the run. The player then starts a **new system** (decision 622).
- The start view: on the mothership (open question 12).

**Done when:** across many seeds every arrival can be captured by a scripted pilot on finite burns, and a person can do it by hand with the tools.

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
- Documents brought up to date, and milestone 3 reassessed.

**Done when:** the milestone review is written, and milestone 3 has its priorities.

---

## What each sprint needs settled first

The questions are in [gameplay-ideas.md](../docs/gameplay-ideas.md#needed-for-milestone-2) unless marked.

| Before sprint | Question |
| --- | --- |
| 15 | How long the time steps are, and how detailed a history must be |
| 18 | The structural mass formula; how wide the Δv margin is; whether captures at a giant planet count; whether loading a save may undo a lost ship (new) |
| 20 | What the starting stock holds: refined materials, high-tech parts, or both (new) |
| 21 | How much engineering detail the player sees; what stops one design being best |
| 22 | How the score weighs its parts |

## Main risks

- **The generator may make dull systems.** The browser arrives in sprint 14, early enough to notice, and sprint 16 ends with a checkpoint before anything is built on top.
- **Capture on long finite burns.** The tools already refuse some long burns. A quick experiment at the end of sprint 13 will show early whether sprint 18 needs more room.
- **There is no game to play until sprint 20.** That follows from putting the generator first. If it drags, sprint 18 can move ahead of 15, since it needs only planets.
