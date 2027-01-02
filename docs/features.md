# Game Features

This document covers what the game does: its systems and rules, built and decided. The vision and setting are in [gameplay-concept.md](gameplay-concept.md). Ideas that aren't confirmed, and gameplay questions that need an answer, are in [gameplay-ideas.md](gameplay-ideas.md). How the game is built is in [architecture.md](architecture.md), and how it is presented to the player is in [interface.md](interface.md).

Each section starts with its status:

- **Built:** in the game now.
- **Milestone n:** decided, and planned for that milestone (see [milestones.md](../planning/milestones.md)).

**[Open]** marks a rule that depends on a question not yet answered.

## Scope

_Built, except the core loop._

- **The core loop:** explore, reach and extract resources, build new capabilities, then explore further. One session takes place within one solar system.
- **Real time**, with time warp up to ×10⁷; ×1 takes the place of a pause, and the game menu is the only true pause. There are no turns.
- **Saves:** a game can be saved, loaded, exported and imported at any time, with an autosave; a loaded game continues exactly as it would have (the same trajectories and event times). A save from another version of the game is refused while the game is in development, but for version 8, which is brought up to date (S16e-8).
- The player manages a **fleet**, but controls **one ship at a time** (the active ship). Plans are per ship.
- **Physics:** bodies are on rails, coasting ships follow patched conics, and burning ships are integrated through their burns (maneuver nodes now, thrust arcs later). Propulsion is realistic, with no Epstein-style drives.

## The generation ship

_Milestone 2: arrival and flight. Milestones 3 and 4: ecology and population._

- **Arrival:** the generation ship (the mothership) enters the system on a **hyperbolic trajectory**, chosen at random from the seed, and it is coming in fast. It is a flyable ship like any other, with a smallish remaining Δv. The player must slow it down to capture. **Every arrival can be captured:** the generator only gives trajectories the ship has the Δv to capture from, with a margin. It can still be flown badly, and a ship that leaves the system ends the run. The next run is a new system: the lost one isn't offered again.
- **Probes can be launched at any time,** including during the approach. They inherit the ship's speed, which allows quick flybys but makes capture costly for them.
- **Parking orbit:** where it ends up follows from how the player flies the arrival, so the parking orbit is a strategic choice: it decides which resources are cheap to reach. **[Open]** How wide the Δv margin is.
- **Base:** in orbit it is the hub. It arrives with a **fixed stock of resources**, which can be spent on building probes and ships. Until extraction (milestone 3) nothing adds to it. It can move again, but that is expensive.
- **Ecology:** its closed-loop ecosystem degrades through slow material loss, during the voyage and after arrival, which puts the player under time pressure. It is restored by supplying raw materials, not managed in detail. **[Open]** The model.

## Ships and ship design

_Built: ships from preset designs. Milestone 2: basic design, built from the mothership's starting resources. Milestone 3: resources can be extracted, too._

- **Free-form modular design.** A ship design is a selection of modules and their settings. There are no hull classes, and no 3D arrangement or connection of the modules. Designs can be saved and cloned, and shipyards build from them.
- **Physics is the only limit.** There are no caps on mass or volume. Every part adds mass, and mass costs Δv; power use makes heat, which needs radiators, which add more mass. **Structural mass** is worked out from the ship's size and thrust, not chosen as a part, so a large or hard-accelerating ship pays for its own strength. A ship that does everything is possible, but large, slow and expensive.
- The preset designs built in milestone 1 still have a **backbone** part, with a maximum mass and volume. Structural mass replaces it in milestone 2 (decision 605).
- **Module categories:**
  - engines, propellant tanks, cargo holds, crew compartments;
  - power (solar arrays, fission reactor, fusion core), radiators, shielding;
  - tools (survey instruments, mining rigs, tug clamps).
- **Part definitions** (modules, engines) live in content data files, separate from game code, so new parts can be added and balanced without code changes.
- **Derived stats** shown for every design and ship:
  - dry and wet mass, structural mass;
  - thrust and Isp per engine, Δv for the current load, acceleration;
  - power balance, heat vs. radiator capacity;
  - shielding factor.
- A ship can be refitted while docked at a shipyard.

## Propulsion

_Built: chemical. Milestone 3: electric. Milestone 4: nuclear thermal; one gas-core engine is used early, by sprint 13's stand-in mothership only (S13-33, decision 628)._
The engine types are listed below. Values are placeholders for balancing. Each type is defined as a part in a content file, so variants (for example, different chemical propellant pairs) are data, not new code. **[Open]** Which materials and high-tech parts each type needs.

| Engine                              | Isp (s)      | Thrust                   | Burn model                     | Power/heat                                        | Notes                                                                                    |
| ----------------------------------- | ------------ | ------------------------ | ------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Chemical (e.g. LOX/LH2)             | 300–460      | High (kN–MN)             | Node (a finite burn)           | None                                              | Cheap and simple. Cryogenic propellants need storage.                                    |
| Solid-core nuclear thermal          | 850–1 000    | Medium–high (10–100s kN) | Finite burn (minutes to hours) | Reactor waste heat, shielding                     | Hydrogen propellant. Needs fissiles.                                                     |
| Gas-core nuclear thermal            | 1 500–5 000  | Medium–high              | Finite burn                    | Very high heat, large radiators                   | Closed-cycle ("light bulb") at the low end of the Isp range, open-cycle at the high end. |
| Nuclear electric (ion / Hall / MPD) | 2 000–10 000 | Very low (N)             | Thrust arc (days to months)    | A reactor at constant power, plus large radiators | Thrust doesn't depend on distance from the star.                                         |
| _Candidate:_ solar electric         | 1 500–5 000  | Very low (N)             | Thrust arc                     | Solar arrays; thrust ∝ 1/r²                       |                                                                                          |
| _Candidate:_ fusion (realistic)     | 10⁴–10⁵      | Low (milli-g)            | Thrust arc                     | Very high heat                                    | Low thrust only, never a torch ship (decision 8).                                        |

- **Mass or time:** chemical burns finish quickly at a steep propellant cost. Electric drives save mass, but need long transits and continuous power.
- **Crew exposure:** slow electric trajectories prolong exposure to radiation, so they suit automated cargo, while crewed ships rely on nuclear thermal engines.
- **Supply:** advanced engines demand matching power, radiators and fuel supply chains.

## Maneuvering

_Built, except thrust arcs (milestone 3) and the dose in plans._

- **Maneuver nodes** are for high-thrust engines. A node is a **finite burn**: a Δv (prograde, normal, radial) delivered by all the ship's engines at full thrust, with half of it delivered at the node's time, so the burn starts before the node and ends after it. The thrust is fixed in inertial space along the node's Δv direction, taken from the orbit the ship would be on at the node's time. The burn is integrated through gravity, the falling mass and any SOI change, and **the path drawn is the path flown**. Every node is flown this way; there is no impulsive option (decision 443). Its duration follows from the ship's mass and thrust, and a burn long compared with the orbit is flagged.
- Burns can't overlap, or start in the past, and a ship with no engines can't plan one. A burn that has started can't be edited, only stopped: **Stop burn** ends it at once, keeping the propellant not yet burnt. Docking and undocking wait for a burn to end.
- **Thrust arcs** are for low-thrust engines. An arc is a burn window (start, duration), with a throttle and a **steering mode**: prograde, retrograde, normal, anti-normal, radial in/out, fixed inertial, or toward target. Arcs can be chained.
- **Every plan shows:** Δv, propellant, transit time, the resulting orbit or encounter, and the crew's predicted radiation dose.

## Planning tools

_Built, except the low-thrust tools (milestone 3) and the known-orbit rule (milestone 2)._

The tools are MechJeb-style helpers. **The game never suggests them**: they run only when the player picks one, and their output is ordinary, editable nodes and arcs.

The tools solve their problems impulsively, then **correct each burn they propose** so that, flown as a finite burn, it meets the tool's own goal (the apsis, the circular orbit, the plane, the encounter, the approach) within the tool's tolerance. The correction is shown with the burn times before the player applies it, and the nodes added carry no trace of it: editing one later just edits the burn. A burn too long to correct (such as a heavy, low-thrust ship's Hohmann to the Moon from a low orbit, about a quarter of an orbit long) makes the tool refuse with the reason.

| Group      | Tools                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| Orbit      | Change Pe · Change Ap · Circularise · Change inclination · Change LAN                                      |
| Plane      | Match planes with target                                                                                   |
| Transfer   | Hohmann · Intercept at time (Lambert) · Porkchop planner · Bi-elliptic · Return from moon                  |
| Rendezvous | Match velocity at closest approach · Fine-tune closest approach · Intercept target                         |
| Low-thrust | Spiral out / in · Raise or lower orbit · Edelbaum estimate (an estimate only, not an optimised trajectory) |

Hohmann to target transfers to a target orbiting the same body as the ship, or ejects from a near-circular parking orbit to a target orbiting the parent's parent (low Earth orbit → Mars), at the next window, with an optional capture burn. It aims for a chosen arrival periapsis, so it meets a body instead of hitting it. It doesn't match planes; Match planes with target does, and the porkchop planner handles inclined and eccentric cases.

Intercept at time and the porkchop planner solve Lambert's problem for the same two cases, from any closed orbit: the transfer reaches the target at a chosen time, aimed for the arrival periapsis, with a capture burn (or, for a ship or an asteroid, a velocity match). The porkchop planner shows the total Δv for every departure date and time of flight, and picking one makes it the transfer. Bi-elliptic moves a near-circular orbit through a high intermediate apoapsis, and says when Hohmann would be cheaper. Return from moon leaves a moon's orbit for a chosen periapsis above its planet.

**Transfer planning requires known orbits.** A body can only be targeted once its orbit is known well enough (see [Survey and discovery](#survey-and-discovery)).

## Rendezvous, docking and towing

_Built, except cargo transfer (milestone 3) and towing stations (milestone 4)._

- The active ship can set a target (a body, minor body, ship or station). For a ship or minor-body target, its path then shows the closest approaches to that target: distance, relative speed, time, and whether they meet the rendezvous criteria.
- **Rendezvous:** two objects around the same body are **in rendezvous** while they are within 500 m (from the surface, for a minor body) at under 2 m/s relative speed. Rendezvous are predicted along the ships' paths **between a ship and its target** only (a ship or a minor body; either ship of a pair may be the one targeting): a chance meeting with an untargeted object is too unlikely to be worth searching for. A path through a minor body is allowed: there are no impacts with minor bodies.
- **Docking is intentional,** never automatic: being in rendezvous is not enough. While the active ship is in rendezvous with its target, the player can **Dock** with it. A ship can also be **armed** to dock with its target ("Dock on rendezvous"): it then docks exactly at the start of their next rendezvous, even at the highest warp. Rendezvous don't drop the warp or notify by themselves; the player sets rendezvous, closest-approach or docking alarms for that.
- **Stacks:** docked ships form a stack, **flown by the ship that docked**: its plan, engines and propellant move the stack at its total mass, and the other members' plans are cleared (their propellant can't be used until cargo transfer arrives). Docking conserves momentum. Docking with an asteroid or comet **anchors** the stack to it, on the body's orbit, until it undocks.
- **Undocking** is an explicit action of the active ship, with **no separation impulse**: the ships stay on the same path, still in rendezvous, until one of them burns. The undocking ship's target becomes what it left (the stack, or the asteroid), so the two stay in rendezvous and it can dock again. Undocking from an asteroid leaves the stack coasting on the asteroid's orbit.
- **Rendezvous tools** (around one body, with a ship or minor-body target): Intercept target finds the cheapest transfer to the target within a departure range, with an optional velocity match at arrival; Fine-tune closest approach adds a correction bringing an approach to a chosen distance; Match velocity at closest approach cancels the relative velocity there. A rendezvous with a target around another body starts with the transfer tools.
- **Cargo transfer** while docked runs at a rate set by the pumps or cranes on each side. It is not instant.
- **Towing:** a tug docked to a station, habitat segment or captured asteroid flies the combined stack, so its Δv and acceleration are based on the total mass. Stations have no engines, and only move when towed.

## Survey and discovery

_Milestone 2._

- **The goal of milestone 2 is to find and prove deposits:** use a limited stock of probes and Δv to locate the resources the ship needs. The player ends the survey when they choose, by filing a **final report** that names the deposits they believe in. The score weighs correct claims, wrong claims and what was missed.
- **What can be known, and from where, follows real science.** Basic facts about a planet don't need an orbit or a landing, but surface detail can't be seen from an AU away, and much can only be learned by approaching and orbiting.
- **Known on arrival:** the star, the planets and the large moons, with rough sizes and orbits, and any atmospheres and surface ice. Small bodies, geology and deposits are hidden.
- **Small bodies** are undetected until a survey finds them. Optical surveys from the generation ship or from probes sweep regions of sky. Detection depends on the body's size and albedo and its distance from the star and the observer.
- **Orbit knowledge** improves with each observation, and short-range radar improves it sharply. Transfer planning needs the orbit's uncertainty to be below a threshold.
- **Composition:** unknown → a spectral estimate (ranges) → better from a flyby, and better again from orbit → exact, by docking with a small body or landing. Landing arrives in milestone 3.
- **Proving a deposit** on a planet or large moon means raising a **confidence** from orbit: better instruments, lower orbits and more passes each add to it. The player decides when it is good enough to bet on, and a later landing settles it. Small bodies can be sampled exactly by docking.
- **A body's history leaves clues** in what surveys find, because its deposits come from that history (see [World generation](#world-generation)).
- Radiation belts are also mapped as part of discovery, once radiation is in the game.

## Telescopes and sensors

_Built (sprint 16e; decisions 692 to 703): looking. What a picture teaches the player comes with sprints 17 to 20._

- **A telescope on a ship shows a body as it would really look** from there, by physics in real units and not for looks: how much light reaches it from its star, how much a mirror gathers, how fine it can see, and what the sensor loses to noise and to full pixels. A larger telescope shows finer detail and fainter things; distance dims and shrinks; a body in the way hides what is behind it.
- **Nine telescopes,** each after real ones: a close-range camera, a 100 mm refractor, a 0.4 m reflector, and 1 m, Hubble, Roman, Webb, 8 m and 30 m classes. Every ship has them all for now. Later they are modules with mass, cost and limits.
- **Three sensors:**
  - the **eye** gets used to the light, so it is dazzled at first by a bright world and blind for a faint one, and sees faint things in grey;
  - the **CCD** counts light through a clear, red, green or blue filter, or all three in turn for a colour picture. A longer exposure has less grain, until its bright parts are full;
  - the **thermal sensor** sees the heat that a world gives off itself, by day and night: lava, warm ground, cold clouds. It needs cold optics (the close-range camera, and the Webb and 30 m classes), whose own warmth limits how cold a thing it can make out.
- **Exposures take game time.** A long one is a stack of subframes that fills in while it runs; what moves smears in it, and what gets in the way spoils it. It is automatic unless set by hand. A finished picture can't be kept yet (sprint 17).
- **Wide views are mosaics** of a camera's own frames, some 200 at most, so a large telescope can't take in a near world.
- **Shadows and eclipses:** moons' shadows on planets, planets' on moons and rings, and rings' on their planet. They aren't in the thermal picture yet.
- **Not shown yet:** background stars, belts, ships, light from a second neighbour, and in heat what the air takes, frost, weather and giants' belts.
- _Decided, not built (705):_ more bands, an infrared camera and a comparison of two bands, in a small sprint before 19. The game doesn't name what a band shows until sprint 19 decides it.

## World generation

_Built: the real solar system, as a placeholder for play testing; the generator's six stages, a [browser](interface.md#system-browser) to compare systems, and each body's history up to a present-day surface and air, readable with a developer setting (sprints 13 to 15); each body's deposits, placed by its history (sprint 16); companion stars, red giants, belts as whole populations and planets' rings (sprint 16b); and a character for each body: traits, craters, moons in resonance, ice that comes and goes, snowballs and other events, life and deposits without rolls (sprint 16c); and a look of its own for each world, from its history (sprint 16d)._

- **The goal is an interesting and varied system for play,** not an accurate simulation. Physics gives a plausible shape, and dice rolls add surprises. The same seed always gives the same system.
- **Generation follows the system's history in order,** using staged rules rather than a full physical simulation. The history determines where resources end up.

| Stage | What it does |
| --- | --- |
| 1. Cloud collapse | Sets the star's mass, the mix of elements and the angular momentum |
| 2. Disk | Sets its mass, lifetime, temperature and ice lines, as surveys of young disks find them (decision 669) |
| 3. Planet cores | Form by recipe for their part of the disk; one that grows large before the gas runs out becomes a gas giant |
| 4. Migration | Giants may move, scattering or removing smaller bodies, or a chain of planets may drift in close to the star: a plausible event, not a gravitational simulation |
| 5. Bombardment | Sets how hard the system is bombarded over its life; impacts deliver water, and planet-sized bodies strike some planets; moons, belts and comets are added |
| 6. Individual evolution | Each planet and large moon is stepped from its forming to the star's present age, about 30 steps evenly in log(time): it cools, gains and loses water, ice and air, gathers craters, and may gain plate tectonics, a magnetic field, life and oxidising water, by rules kept in data tables. Large impacts, snowballs and overturns come at their dates. Small bodies get one short pass: how far they melted, and whether a collision left a bare iron core (decision 635). Then each belt gets its population and planets their rings, and last, every body with a surface gets its deposits |

- **Stars** are M, K, G and the cooler F types, in an even mix rather than the realistic one, in which most would be red dwarfs.
- **Ages** are drawn evenly from 0.3 to 11 billion years, or to the end of the star's red giant branch if that is sooner; a star past its main sequence is a subgiant or a red giant (decision 663).
- **Wide binaries** (decision 652): about one system in five has a companion star, 100 to 1 000 AU out, more often round heavier stars. It is a landmark, not a destination: usually decades of flight away, and with no planets of its own.
  - It cuts the young disk short, and everything round the main star stays well inside the distance where the companion would tear orbits away: typically 60 AU, down to about 10. So the outer planets, the outer belt and the comets of a close pair are fewer and nearer.
  - A strongly tilted companion can stretch and tilt the outermost planet's orbit over time (the Kozai effect), to an eccentricity of up to 0.9, or throw the planet out. Together a few per cent of pairs.
- **Subgiants and red giants** (decision 653): about 7% of G and F systems have a star that has left the main sequence, somewhat more subgiants than red giants. No red dwarf or orange dwarf is old enough. Along the giant branch a star grows to as much as 170 Suns across and 2 350 times as bright, and loses up to a quarter of a Sun's mass; most are caught early, only a few times the Sun's size.
  - It **swallows** the planets it reaches, and those near enough for its tides to drag in, with their moons. About two red giants in five have swallowed something; the others aren't swollen enough yet.
  - The orbits of what is left **widen** as the star loses mass.
  - Its light boils the ice off airless moons and dries out comets, which become asteroids. In about half of evolved systems it thaws something: water under a sub-Neptune's hydrogen, or an icy planet or large moon that can hold its own steam.
- **Giant planets** are more common than in reality: about half of systems have a gas giant, 31% round red dwarfs and 59% round G stars. This isn't tuned for (decision 667): cores grow faster in the generator than they should (669). It suits play, since giants bring moons, gravity assists and ways to capture. The solid part of a giant stays under 30 Earth masses, so ice giants stay near Neptune's size (decision 633).
- **Every system has 2 to 14 planets** (decision 634).
- **Orbits** are mostly near round and flat (e about 0.05, tilts about 2°, one planet in ten tilted more), so plane changes cost a little. Systems of three planets or fewer, and those a moving giant stirred, are more eccentric, up to 0.3, but no system is caught in an unstable state: neighbouring orbits always stay apart by at least 8 mutual Hill radii, periapsis to apoapsis. Planets very close to their star have their orbits rounded by tides over the star's age: most inside about 0.07 AU are round, and those out to about 0.2 AU are partly damped (decision 643). The star's spin is tilted a few degrees from the planets' plane (decision 641).
- **Migration:** most systems keep their planets where they formed; about one in five has a compact chain drifting in close, just outside simple period ratios (more round red dwarfs), about one in eight a giant that moved in and out again, and about one in thirty-three a hot giant, settled close to its star (observed round about 1% of Sun-like stars), whose star then often spins misaligned (decision 641).
- **Names:** the star's is invented, and its planets are numbered from it (Tavira I, Tavira II). Moons are lettered outward from their planet (Tavira III a). Asteroids and dwarf planets share the A numbers and comets have the C numbers, largest first (Tavira A-1, Tavira C-1).
- **Moons** form in three ways, each with a fingerprint the player can read:

| Origin | Where | Fingerprint |
| --- | --- | --- |
| Disk around the planet | Giant planets | Orderly orbits in the planet's equator, icier further out; the giant's own warm disk decides which ices each has |
| Capture | Anywhere | Small, on stretched, tilted or backward orbits, with an asteroid-like make-up. Rarely a large one, on a round backward orbit, like Triton |
| Giant impact | Solid planets, about one system in two | One large moon, less dense than its planet: made largely of rocky outer-layer material |

  Planets locked to their star, and giants close to it, have no moons. As most rocky planets are locked, only about 7% of them have one.
- **Resonant chains** (decision 658): half of gas giants and a fifth of ice giants with two disk moons or more have a chain of two to four of them at exact period ratios, mostly 2 : 1, as Io, Europa and Ganymede. The chain keeps their orbits a little stretched, and the tides that raises heat them. Three in ten have broken, leaving moons that were heated once.
- **Small bodies** are few enough to matter one by one: about 40 per system, at most 60 (decision 630), and at least 5: a system without a belt may have only comets.
  - A belt in a gap between planets, usually just inside the innermost cold giant, and a belt beyond the last planet. Either or both can be missing. A belt is **rocky**, or **icy** where it lies beyond the last planet and past the water line. None lies so close to its star that its bodies would have ground each other away by now (0.47 AU for the Sun, less for a younger or lighter star).
  - **Strays** cross the inner planets' orbits. They are the largest few of the system's drifters (below), up to seven, mostly 1 to 20 km in radius, and half of systems have none: the impacts on the inner planets say how many there can be, and how large (decision 677).
  - **Comets** come in from beyond the last planet on long, narrow orbits, one in five from any direction.
  - The largest, from 400 km in radius, are dwarf planets.
- **Belts as populations** (decision 654): the named bodies are only the largest of a belt. Each belt also has a mass, counts of its bodies over 1, 10 and 100 km in radius, a mix of kinds (stony, carbonaceous, metal, icy), and how stirred its orbits are. A typical asteroid belt has a fifth of our main belt's mass and 200 000 bodies over 1 km; a typical outer belt about two thirds of the Kuiper belt's. The real system's two belts have theirs as data.
- **Asteroids outside the belts** (decision 676): most systems, with a belt or without, also hold up to three thinly spread groups, given as belts are: mass, counts over 1, 10 and 100 km in radius, and a mix of kinds.
  - **Drifters** cross the inner planets' orbits, like our near-Earth asteroids. As many as the impacts on those planets call for: some 180 over 1 km for the Sun, about 5 in a typical system without a belt, thousands round a young star.
  - **Trojans** share a giant's orbit, ahead of it and behind. None where the giant is close to its star, on a stretched orbit, or between two near giants, as Saturn and Uranus are.
  - **Scattered bodies**, mostly icy, are what the giants flung outward, some of them now crossing the planets' orbits.
  - About 1 in 500 Trojans and scattered bodies is metal, so a system without a belt can still have metal asteroids, if hard to find. For now these groups show only in the system browser's details and the written reports; surveying is to find single bodies in them later.
- **Rings** (decision 654): one giant planet in seven has **bright** rings like Saturn's, most of ice, left by a moon torn apart, and four in five have **faint** ones of dust like Jupiter's. Sub-Neptunes have them less often, and about one rocky or icy planet in a hundred has some. Planets locked to their star have none. Where it is too warm for ice, bright rings are rock; rings whose ice a brightening star has boiled away keep a faint remnant of rock. Ships pass through rings and belts unharmed.

- **Sub-Neptunes:** a core of 2 to 10 Earth masses that finishes while the disk still has gas keeps a thin hydrogen envelope, 0.1 to 5% of its mass, which makes it wider (about 2 to 3 Earth radii). Close to the star, the young star's ultraviolet strips it, leaving a bare rocky or watery core. About two systems in three have a sub-Neptune.
- **Hycean worlds** are sub-Neptunes that keep their envelope over a watery core whose surface is between 273 and 400 K: an ocean under hydrogen. Life there would go by the rule for oceans under ice, but their water is always too deep to touch rock. They are rare, about 1 system in 1 000, nearly all round red dwarfs; nothing forces them.
- **How a body evolves:**
  - **The star brightens** over its life, from about 70% of today's light, and its early ultraviolet is strong (saturated for 0.1 billion years round a G star, 1 billion round a red dwarf).
  - **Heat:** a body melts early, through for planets and large rocky moons (a magma ocean), partly for small or icy ones. Rock keeps it warm, so large bodies stay hot longer and small ones cool early. Volcanoes stay active while it is hot: the Moon's about 1 billion years, Mars's about 3, Earth's and Venus's to today. Tides keep the moons of a resonant chain warm, from an Io's volcanoes to a Europa's ocean under ice.
  - **Atmosphere:** a running balance. A magma ocean breathes out a thick early air, and volcanoes add carbon dioxide and nitrogen; escape to space (bodies below the "cosmic shoreline" lose their air), locking in rock where there are seas and plate tectonics, and freezing out remove it. No gas is ever thicker than it can be at the ground's temperature: carbon dioxide beyond that falls to the ground, and comes back if the world warms. A greenhouse warms the surface by its air. Icy bodies make nitrogen from their ammonia, and some breathe out methane, which makes a haze (Titan). Impacts strip the air of moons deep in a giant's pull.
  - **Water:** at the surface, a rocky planet's water is seas, ice or steam by its temperature and pressure. Under thick steam the ground can be molten, but no hotter than where its own glow shines out through the steam. Icy bodies with heat inside keep an ocean under the ice, some with ice volcanoes and plumes. Ice on an airless body sublimes where it is warm enough, and the body loses that mass (decision 659).
  - **Sunlight:** past a threshold, oceans boil in a runaway greenhouse, and the star's ultraviolet carries the steam away, which a planet with many oceans can outlast (decision 668). Stars brighten with age, so this can happen late. Far out, thick carbon dioxide keeps seas open only down to about a third of Earth's sunlight; past that they freeze (decision 673).
  - **Plate tectonics** may start on a wet rocky planet of 0.5 to 5 Earth masses with heat to spare, and stop when the water or heat goes.
  - **Impacts** (decision 666): each system has a rate of impacts, heavy at first, then steady, in systems with a giant with a late spike when its orbits shook. It gives every surface its craters and **basins**, which lava may flood, and which melting, plates or flowing ice wipe away. Large craters on a wet world start hot water for a while; a large enough one melts a small body through.
  - **Giant impacts:** in the first 100 million years a planet-sized body strikes about one planet in five. It may leave a moon, strip the mantle off (a Mercury), leave two unlike halves (a Mars) or knock the planet over.
  - **Dated events:** a sea can freeze over in a **snowball** for 10 to 60 million years, until volcanoes warm it again; a planet with one unbroken plate can **overturn**, flooding itself with lava (a Venus). Some planets without a large moon have a **tilt** that wanders.
  - **Magnetic fields** come and go with a body's heat. They are recorded for the radiation of milestone 3 and don't hold air in.
  - **Life** follows from its conditions, with no roll (decision 664): simple life after 0.5 billion years of seas no hotter than 150 °C, oxygen-making life a billion years later, and complex life a billion after that.
    - **A mass extinction** (the seas freezing over, 50 K within 300 million years, or an impact that boils the top off the seas) takes nothing back, but starts the clock to the next stage again: 100 million years short of complex life, it takes the full billion once more (decision 671). Seas that boil, dry up or grow too hot end it all; the oxygen it made then fades in 100 million years, if the air lasts.
    - **Under ice,** an ocean on rock has simple life after 0.5 billion years and complex life after 2.5, with no oxygen. The inspector shows it for now (S16b-67; it is kept off the body, so that sprint 20's surveys can hide and reveal it).
    - **Sentient life** is the one stage left to chance, and just for fun: it does nothing yet. It needs at least 0.6 billion years after complex life or the last mass extinction, then a wait of 8 billion on average, so our own Earth can just make it (decision 672).
    - Life leaves its own deposits, which can outlast it, and a living world with no land has lean phosphate in the living things themselves.
    - **Over a thousand systems,** 22% have surface life today (30% ever), 17% complex life and 4% sentient life; 24% have life under ice, 14% complex and 4% sentient.
    - **[Open]** What life means for settling and mining, to be decided with landing and settlement.
- **The present day:** each planet and large moon ends with a surface (gaseous, molten, volcanic, cratered, desert, arid, ocean, continental, icy, old cratered ice or Hycean), a main gas and pressure and the partial pressure of each gas of at least 1% of the air, a temperature, ice at the poles, under the soil or everywhere, an ocean at the surface, **small seas** (water that would not cover the ground, on a world called arid, or on a volcanic one; decision 674), an ocean under ice or under hydrogen, active volcanoes or none, and life. It also has (sprint 16c, decision 657):
  - the **surface's age**, and how **cratered** it is, with its basins;
  - since sprint 16e its **magnetic field's** strength and axis, its **ocean's salt**, and whether it was **once molten** all over (decision 689);
  - **traits**, whatever sets it apart: in a resonant chain, heated by tides now or once, separated into rock and ice or never, stained by a neighbour, hazy, extreme seasons, thawed, stripped, knocked over, two-faced, once wet, overturned, a magnetic field or a dead one, a past snowball or mass extinction, ice volcanoes;
  - what is **going on now**, seldom anything: a snowball, an overturn, a flood of lava, plumes, methane rising, steam or ice escaping, heavy bombardment, oxygen fading (decision 660). These are facts of the present day and don't change during play;
  - one sentence that sums it up, such as "A volcanic, tidally heated moon in a resonant chain".

  These are saved with the system, show in the inspector for everyone (decision 661), and make the body's look on the map (decisions 636 and 678). Over a thousand systems, a fifth have a surface ocean, a tenth a world with small seas, and over half a runaway greenhouse.
- **The surface** (sprint 16d; decisions 678 to 683)**:** each planet and large moon wears its own history, worked out from its saved facts, the same every time.
  - *Ground:* its dated basins at their sizes, and craters as many and as worn as its age says; lava over its share; seas over theirs, with coasts, rivers and mountain belts where plates move; ice caps to their edge; dry sea beds and salt; volcanoes, sulfur, dark leading sides, cracked or grooved ice, molten plates that glow; plants and green seas where life makes oxygen. Giants have bands by their spin and colours by their heat.
  - *Air:* clouds by its gases, pressure, seas and winds, dust over dry worlds, haze, and aurorae where there is a magnetic field and air. Thick air hides the ground; only a developer setting shows it (decision 681); in play, later sensors such as radar will.
  - *Colours* are the real ones of such materials, not strengthened (decision 682).
  - *Deposits* have a place that follows from the surface (decision 680). Nothing marks one, but natural clues are there for everyone: salt flats, pale crust, dark plains, dry sea beds. Some deposits lie buried under newer ground.
  - The real planets and moons keep their own maps. Asteroids, comets, dwarf planets and small moons without one are plain grey, in lumpy shapes that are rounder the larger the body. What they are made of will show in a later sprint.
- **The history:** every event and threshold a body passed is logged with its date and what it changed, so every present-day feature can be traced to a line. A star past its prime logs when it left the main sequence, when it began to climb the giant branch, and how far it has swollen; each planet and large moon it left logs how much its light and temperature rose, and how far its orbit widened, once the light has grown by half. It isn't in the save: it is kept on disk with the system's maps, or made again from the seed (decision 689). It is shown only with Settings → Developer → Show generator history, and in the system browser (decision 637). A save from an older generator keeps its world but can't show its history.
- **Which history gives which deposits** is set out in [deposit-rules.md](../planning/notes/deposit-rules.md). Concentrated ores are **lean** or **rich**, with a hidden exact number behind each. No chance is involved (sprint 16c, S16c-35): a body whose history meets a deposit's conditions always has it, and the rich ores are special because their conditions are demanding. Geology multiplies what the rock starts with, so a body whose rock has half the Sun's share of sulfur, uranium or phosphorus gives ore of half the concentration, which is rich only if that is still in the rich range, and lean if not. An old world with plate tectonics, long volcanism and seas under oxygen, as Earth is, holds rich sulfide, rare earths, uranium, platinum and phosphate together, unless its rock is short of an element; about 2% of planets with a surface have all five, in about a tenth of systems. Large impacts leave deposits of their own (S16c-40): sulfides in their melt and in the hot springs of fresh craters, and the metal and platinum of a giant impactor under a few airless basins.
- **Deposits:** every planet and moon with a surface, and every small body, holds a list of deposits: a raw material, a grade (lean, rich, or bulk for what is everywhere, such as water ice and silicate rock), the hidden exact number, a hidden **rarity** (how much of the setting holds it, so how hard it will be to find; shown nowhere), an estimate of the tonnes within reach, the kind of setting that holds it (the whole body, the crust, lava plains, a crater, polar craters, the subsoil, old sea beds, surface ice, the air or an ocean under ice), and the rule that placed it. The air volcanoes gave a rocky planet is a deposit of carbon dioxide; any body's air is one of nitrogen, where it holds at least 0.1 bar of it. A rocky world's frozen seas are a deposit of water ice, and carbon dioxide fallen out of a cold, thick air is one of its own. A deposit is a kind of deposit in one setting, not a single ore body; sites come with landing. Giants, and sub-Neptunes and Hycean worlds under their hydrogen, hold nothing in reach. Deposits are saved with the system (decision 645); during play they show only with the developer setting, until sprint 17 decides what is known (decision 646), and in the system browser for everyone.
- **The mix of elements:** stage 1 rolls phosphorus, sulfur, carbon to oxygen, and uranium with thorium against the Sun's, and each body adds a scatter of its own; its ices split into water, carbon dioxide, ammonia, methane and nitrogen by where it formed against the ice lines. What counts is an element's share of the rock, against the star's iron and silicon: a star rich in all metals makes more rock, not richer rock. The mix moves only the deposits' rarities, hidden numbers (and by them whether an ore is rich or lean) and a few conditions, such as sulfur above the Sun's share for nickel sulfides (decision 647, S16c-35). Light metals are in every rock: bulk (about 1%), lean in basalt, rich in an old light crust like the Moon's highlands.
- **Metal asteroids:** about one belt body in ten formed in the dry inner disk and was scattered out, so about half of belt systems have a bare iron core, rich in the platinum group about half the time (decision 648).
- **Over a thousand systems,** every material turns up and every graded one is rich somewhere; rich uranium is the rarest rich ore (about 12% of systems) and salts are nearly everywhere. A system has about two rich materials on average, and no body holds all 15.
- **Systems don't have to be winnable.** Some have only lean uranium, for instance, which makes nuclear engines slow and costly to reach. A difficulty rating was planned to classify them, but it waits: first explore what kinds of system the generator makes, and what each means for play (decision 606).

## Environment

_Milestone 2: power and heat in ship design. Milestone 3: radiation, storms and crew dose._

- **Radiation:**
  - background cosmic rays everywhere;
  - radiation belts around magnetised bodies (found by survey);
  - solar particle storms, which travel outward from the star, with a warning time that depends on the player's sensors.
- **Crew dose** builds up along every trajectory and at every station. Plans show the predicted dose.
- **Shielding strategies:**

  | Strategy | Protects against | Needs | Trade-off |
  | --- | --- | --- | --- |
  | Water jackets | Cosmic rays and storms, in proportion to the water carried | Water | Shared with life-support and propellant stocks, but heavy |
  | Storm cellars | Storms, only while the crew are sheltered | Metal, water | Light for small ships; sheltered crew don't work |
  | HDP liners | Secondary neutrons and charged particles | Organic feedstocks | Passive, and light for what it provides |
  | Active magnetic deflection | Charged particles, strongly | Superconductors, continuous power | Light, but protection is lost when power fails |

- **Power:** solar power falls off as 1/r². Fission and fusion power are constant. A shortfall cuts consumers in priority order.
- **Heat:** waste heat must stay within radiator capacity, or the drive or reactor is throttled.

## Economy

_Built: the raw materials, as placed by the generator (sprint 16). Milestone 3: extraction, production and stockpiles. Milestone 4: population._

- **Scarcity comes from access, not existence.** The limits are Δv, travel time, concentration and processing. Traces of most elements are found almost everywhere, but geology concentrates rich deposits on particular bodies.
- **Resources:** **15 raw materials**, which the generator places as deposits, and 13 refined materials made from them. The raw ones are water ice, carbon dioxide, methane, ammonia, nitrogen, carbonaceous rock, silicate rock, iron-nickel, light-metal ore, sulfide ore, rare-earth ore, uranium ore, platinum-group ore, phosphate and salts. Where each is found, and the processing paths, are in [raw-materials.md](../planning/notes/raw-materials.md).
- **Iron asteroids are a main source of the platinum group:** about half of them are rich in it.
- **Phosphorus has no substitute,** so phosphate is the bottleneck of the ecology.
- **Reactor fuel** is processed from uranium, in a plant that is substantial infrastructure.
- **There can be several ways to get a material.** Processing connects them: water gives hydrogen and oxygen, ammonia gives nitrogen and hydrogen. So a system without one source may still have another, at a different cost.
- **Production:** advanced 3D printing turns raw materials into technology, at different tech levels.
- **Vitamins:** growth is limited by high-tech parts, such as chips and precision components, that can't be made on site at first. Bulk production can multiply quickly, but only as fast as vitamins are supplied.
- **Extraction and processing have a natural rate,** so a slow fuel plant limits the size of ship it can usefully refuel.
- **Stockpiles** belong to locations: ship holds, stations, depots, and the generation ship. Goods only move by ship, or by transfer while docked.
- **Facilities** (mining rigs, harvesters, refineries, factories, shipyards, life support) turn inputs into outputs. They need power and crew, and follow recipes.
- **Extraction:**
  - minor bodies (asteroids, comets, small moonlets) are mined by a ship or rig docked to them;
  - large moons and planets are mined at landing sites.
- **Crew and life support:** crew consume O₂, water and food, and accumulate dose. Habitats set the population capacity.
- **Population:** people have their own social, political and psychological dynamics, a second time pressure beside the ecology. They may want a permanent planetary settlement: if the system makes that impossible, morale and cohesion suffer, and if it is possible, they press for it to happen soon. A breakdown of cohesion can end the run. **[Open]** The model.
- **Construction:** a project at a shipyard or construction site consumes delivered materials at a build rate, then completes as a new ship, station or module.

## Landing and atmospheric flight

_Milestone 3, with extraction. Atmospheric flight later._

- Landing on bodies with substantial gravity serves exploration, extraction and possibly settlement.
- Landing is a **planned maneuver**, not a piloted descent. The player picks a specific site on the body's **surface map**, and the game checks the ship's capability, then shows the cost.
- **Landing capability requires:**
  - enough thrust and structure for the body's gravity;
  - landing gear;
  - no landing-incompatible modules.
- **Atmospheric flight** also requires an aerodynamic envelope.
- **Resource and Δv cost** is calculated from the ship's properties (mass, engines) and the body's properties (gravity, atmosphere).
- A landed ship can extract resources from the body. Its surface stockpile works like any other location.

## Logistics routes

_Milestone 3._

- **Repeated supply routes** between the mothership, depots and extraction sites are a main mechanic. Travel time is a deliberate bottleneck.
- **A route is a short text script** over the planning tools, with transfer windows and Δv limits. The first version has only `repeat` and `wait until` for control: no conditionals. The draft is [route-script-syntax.md](../planning/notes/route-script-syntax.md).
- A route can start from a manual plan, saved as a script. Its steps are planning-tool steps, for example:
  1. wait for the window to B;
  2. Hohmann to B;
  3. match velocity;
  4. dock;
  5. unload volatiles;
  6. return.

  Each step is re-evaluated on every run, so the route adapts to new launch windows.

- **Cargo rules** decide what is loaded and unloaded at each end.
- Ships assigned to a route fly it without player input. Problems stop the ship and raise an alarm: a missed window, too little propellant, the destination full, or a storm forecast along the path.

## Settlements, stations and habitats

_Milestone 4._

- **People can settle on a surface or in orbit.** The system decides which suits: a habitable planet favours the surface, a barren system favours habitats. Either can satisfy the settle ending.
- Stations sit on fixed orbits around a body. There are no Lagrange points: patched conics can't reproduce their dynamics, so a station "at an L-point" would behave arbitrarily (decision 298).
- **Station modules:** habitat rings, refineries, factories, shipyards and drydocks, depots, docks. Stations are modular, and grow as resources allow.
- **Habitat progression:** work pods → Bernal spheres (compact, efficient to shield) → O'Neill cylinder segments (spin gravity, agriculture, large populations). Each is a structure built in place.

## Alarms

_Built for the events that exist. Storm, stockpile, dose and route alarms arrive with their systems._

- Alarms can be set on a maneuver node (leading its burn's start) or thrust arc, on an event type (optionally for one target, such as "SOI entry into the Moon" or "rendezvous with Tern", and optionally only the next one), or on a time. The event types include closest approach to the target, the start of a rendezvous (with the ship's target, or with a ship targeting it) and an armed docking. Their scope is a ship, a fleet, a station, or global. Each has a lead time, and drops the warp to ×1 when it fires.
- A fleet alarm also covers ships added to the fleet later. Alarms survive replanning: an alarm on a node follows the node when it is edited, and is removed if the node is deleted.
- **Default alarms**, on unless turned off: storm warnings, a stockpile running out, crew dose near its limit, a predicted impact (an hour before it), a route stopped.

## Progression and endings

_Milestones 3 and 4._

- **Nothing is locked.** There is no tech tree, and no blueprints to unlock: the player can build whatever they have the materials, the vitamins and the production level for. Making vitamins locally is the main step up in capability.
- **End goals:**
  - **Launch:** gather bulk and rare resources, reset the ship's ecology to baseline, and leave for the next star.
  - **Settle:** establish a self-sustaining colony, with local production of high-tech parts as a key milestone.
- **Failure:** the generation ship's ecology fails, the player loses control through a breakdown of cohesion, or the colony collapses. **[Open]** How these fit together.
- **No meta-progression** between runs.
