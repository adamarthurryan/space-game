# Game Features

This document covers what the game does: its systems and rules. The vision behind it is in [gameplay-concept.md](gameplay-concept.md). How it is built is in [architecture.md](architecture.md), and how it is presented to the player is in [interface.md](interface.md). Unresolved items are marked **[Open]** and tracked in [decisions.md](decisions.md).

## Scope

- **The core loop:** explore, reach and extract resources, build new capabilities, then explore further. One session takes place within one solar system.
- **Orbital gameplay** comes first, and is what is built so far. **Landing** is part of the game too, as a planned maneuver, not a piloted descent (see [Landing and atmospheric flight](#landing-and-atmospheric-flight)).
- **Realistic physics and science set the trade-offs.** When a rule or a number is unclear, fall back on how the real system would behave.
- **Real time**, with time warp up to ×10⁷; ×1 takes the place of a pause, and the game menu is the only true pause. There are no turns.
- **Saves:** a game can be saved, loaded, exported and imported at any time, with an autosave; a loaded game continues exactly as it would have (the same trajectories and event times). A save from another version of the game is refused while the game is in development.
- The player manages a **fleet**, but controls **one ship at a time** (the active ship). Plans are per ship.
- **Physics:** bodies are on rails, coasting ships follow patched conics, and burning ships are integrated through their burns (maneuver nodes now, thrust arcs later). Propulsion is realistic, with no Epstein-style drives (see [worldbuilding.md](worldbuilding.md)).

## Ships and ship design

- **Free-form modular design.** A ship design is a **structural backbone** plus a selection of modules and their settings. There are no hull classes, and no 3D arrangement or connection of the modules. Designs can be saved and cloned, and shipyards build from them.
- **Physics limits a design,** rather than arbitrary caps. Every part adds mass, and mass costs Δv; power use makes heat, which needs radiators, which add more mass. A ship that does everything is possible, but large, slow and expensive. Building one costs resources.
- **Backbone:** every design has exactly one. It sets the maximum total **mass** and **volume** of the modules it carries, and whether the ship can land. **[Open]** Whether the maximums stay, now that physics is the limit.
- **Module categories:**
  - engines, propellant tanks, cargo holds, crew compartments;
  - power (solar arrays, fission reactor, fusion core), radiators, shielding;
  - tools (survey instruments, mining rigs, tug clamps).
- **Part definitions** (backbones, modules, engines) live in content data files, separate from game code, so new parts can be added and balanced without code changes.
- **Derived stats** shown for every design and ship:
  - dry and wet mass, mass and volume used vs. backbone limits;
  - thrust and Isp per engine, Δv for the current load, acceleration;
  - power balance, heat vs. radiator capacity;
  - shielding factor.
- A ship can be refitted while docked at a shipyard.

## Propulsion

The engine types are listed below. Values are placeholders for balancing. Each type is defined as a part in a content file, so variants (for example, different chemical propellant pairs) are data, not new code. **[Open]** Which resources gate each type.

| Engine                              | Isp (s)      | Thrust                   | Burn model                     | Power/heat                                        | Notes                                                                                    |
| ----------------------------------- | ------------ | ------------------------ | ------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Chemical (e.g. LOX/LH2)             | 300–460      | High (kN–MN)             | Node (a finite burn)           | None                                              | Cheap and simple. Cryogenic propellants need storage.                                    |
| Solid-core nuclear thermal          | 850–1 000    | Medium–high (10–100s kN) | Finite burn (minutes to hours) | Reactor waste heat, shielding                     | Hydrogen propellant. Needs fissiles.                                                     |
| Gas-core nuclear thermal            | 1 500–5 000  | Medium–high              | Finite burn                    | Very high heat, large radiators                   | Closed-cycle ("light bulb") at the low end of the Isp range, open-cycle at the high end. |
| Nuclear electric (ion / Hall / MPD) | 2 000–10 000 | Very low (N)             | Thrust arc (days to months)    | A reactor at constant power, plus large radiators | Thrust doesn't depend on distance from the star.                                         |
| _Candidate:_ solar electric         | 1 500–5 000  | Very low (N)             | Thrust arc                     | Solar arrays; thrust ∝ 1/r²                       |                                                                                          |
| _Candidate:_ fusion (realistic)     | 10⁴–10⁵      | Low (milli-g)            | Thrust arc                     | Very high heat                                    | Low thrust only, never a torch ship (decision 8).                                        |

## Maneuvering

- **Maneuver nodes** are for high-thrust engines. A node is a **finite burn**: a Δv (prograde, normal, radial) delivered by all the ship's engines at full thrust, with half of it delivered at the node's time, so the burn starts before the node and ends after it. The thrust is fixed in inertial space along the node's Δv direction, taken from the orbit the ship would be on at the node's time. The burn is integrated through gravity, the falling mass and any SOI change, and **the path drawn is the path flown**. Every node is flown this way; there is no impulsive option (decision 443). Its duration follows from the ship's mass and thrust, and a burn long compared with the orbit is flagged.
- Burns can't overlap, or start in the past, and a ship with no engines can't plan one. A burn that has started can't be edited, only stopped: **Stop burn** ends it at once, keeping the propellant not yet burnt. Docking and undocking wait for a burn to end.
- **Thrust arcs** are for low-thrust engines. An arc is a burn window (start, duration), with a throttle and a **steering mode**: prograde, retrograde, normal, anti-normal, radial in/out, fixed inertial, or toward target. Arcs can be chained.
- **Every plan shows:** Δv, propellant, transit time, the resulting orbit or encounter, and the crew's predicted radiation dose.

## Planning tools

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

- The active ship can set a target (a body, minor body, ship or station). For a ship or minor-body target, its path then shows the closest approaches to that target: distance, relative speed, time, and whether they meet the rendezvous criteria.
- **Rendezvous:** two objects around the same body are **in rendezvous** while they are within 500 m (from the surface, for a minor body) at under 2 m/s relative speed. Rendezvous are predicted along the ships' paths **between a ship and its target** only (a ship or a minor body; either ship of a pair may be the one targeting): a chance meeting with an untargeted object is too unlikely to be worth searching for. A path through a minor body is allowed: there are no impacts with minor bodies.
- **Docking is intentional,** never automatic: being in rendezvous is not enough. While the active ship is in rendezvous with its target, the player can **Dock** with it. A ship can also be **armed** to dock with its target ("Dock on rendezvous"): it then docks exactly at the start of their next rendezvous, even at the highest warp. Rendezvous don't drop the warp or notify by themselves; the player sets rendezvous, closest-approach or docking alarms for that.
- **Stacks:** docked ships form a stack, **flown by the ship that docked**: its plan, engines and propellant move the stack at its total mass, and the other members' plans are cleared (their propellant can't be used until cargo transfer arrives). Docking conserves momentum. Docking with an asteroid or comet **anchors** the stack to it, on the body's orbit, until it undocks.
- **Undocking** is an explicit action of the active ship, with **no separation impulse**: the ships stay on the same path, still in rendezvous, until one of them burns. The undocking ship's target becomes what it left (the stack, or the asteroid), so the two stay in rendezvous and it can dock again. Undocking from an asteroid leaves the stack coasting on the asteroid's orbit.
- **Rendezvous tools** (around one body, with a ship or minor-body target): Intercept target finds the cheapest transfer to the target within a departure range, with an optional velocity match at arrival; Fine-tune closest approach adds a correction bringing an approach to a chosen distance; Match velocity at closest approach cancels the relative velocity there. A rendezvous with a target around another body starts with the transfer tools.
- **Cargo transfer** while docked runs at a rate set by the pumps or cranes on each side. It is not instant.
- **Towing:** a tug docked to a station, habitat segment or captured asteroid flies the combined stack, so its Δv and acceleration are based on the total mass. Stations have no engines, and only move when towed.

## Stations and habitats

- Stations sit on fixed orbits around a body. There are no Lagrange points: patched conics can't reproduce their dynamics, so a station "at an L-point" would behave arbitrarily (decision 298).
- **Station modules:** habitat rings, refineries, factories, shipyards and drydocks, depots, docks.
- **Habitat progression:** work pods → Bernal spheres → O'Neill cylinder segments. Each is a structure built in place.

## Environment

- **Radiation:**
  - background cosmic rays everywhere;
  - radiation belts around magnetised bodies (found by survey);
  - solar particle storms, which travel outward from the star, with a warning time that depends on the player's sensors.
- **Crew dose** builds up along every trajectory and at every station. Plans show the predicted dose.
- **Shielding strategies:**
  - **Water jackets:** protection scales with the water carried, which is shared with the life-support and propellant stocks.
  - **Storm cellars:** protect against storms only while the crew are sheltered. Sheltered crew don't work.
  - **HDP liners:** passive protection that is light for what it provides.
  - **Active magnetic deflection:** strong protection that draws power continuously. Protection is lost when power fails.
- **Power:** solar power falls off as 1/r². Fission and fusion power are constant. A shortfall cuts consumers in priority order.
- **Heat:** waste heat must stay within radiator capacity, or the drive or reactor is throttled.

## Survey and discovery

- **What can be known, and from where, follows real science.** Basic facts about a planet don't need an orbit or a landing, but surface detail can't be seen from an AU away, and much can only be learned by approaching and orbiting. The tiers of knowledge by vantage point (telescopes, flyby, orbit, landing) are proposed in [gameplay-ideas.md](../planning/notes/gameplay-ideas.md), section 5.
- Bodies are **undetected** until a survey finds them. Optical surveys from the generation ship or from probes sweep regions of sky. Detection depends on the body's size and albedo and its distance from the star and the observer.
- **Orbit knowledge** improves with each observation, and short-range radar improves it sharply. Transfer planning needs the orbit's uncertainty to be below a threshold.
- **Composition:** unknown → a spectral estimate (ranges) from survey data → exact, after a probe flyby, an orbit, or docking.
- Radiation belts are also mapped as part of discovery.

## Economy

- **Scarcity comes from access, not existence.** The limits are Δv, travel time, concentration and processing. Traces of most elements are found almost everywhere, but geology concentrates rich deposits on particular bodies.
- **Production:** advanced 3D printing turns elemental resources into technology, at different tech levels. Growth is limited by **"vitamins"**: high-tech parts, such as chips and precision components, that can't be made on site at first.
- **Extraction and processing have a natural rate,** so a slow fuel plant limits the size of ship it can usefully refuel.
- **Resources** are elements, concentrated by geology. **[Open]** How many the game tracks: individual elements, or a few groups such as these:
  - raw: structural metals, volatiles, fissiles, precious metals;
  - refined: propellants, O₂, water, trusses, reactor fuel, electronics, superconductors, HDP, ….
- **Stockpiles** belong to locations: ship holds, stations, depots, and the generation ship. Goods only move by ship, or by transfer while docked.
- **Facilities** (mining rigs, harvesters, refineries, factories, shipyards, life support) turn inputs into outputs. They need power and crew, and follow recipes.
- **Extraction:**
  - minor bodies (asteroids, comets, small moonlets) are mined by a ship or rig docked to them;
  - large moons and planets are mined at landing sites.
- **Crew and life support:** crew consume O₂, water and food, and accumulate dose. Habitats set the population capacity.
- **Ecology:** the generation ship's closed-loop ecosystem degrades through slow material loss, during the voyage and after arrival, which puts the player under time pressure. It is restored by supplying raw materials, not managed in detail. Its failure is a failure state. **[Open]** The model, which materials it needs, and how habitats' ecosystems work.
- **Population:** people have their own social, political and psychological dynamics, a second time pressure beside the ecology. They may want a permanent planetary settlement: if the system makes that impossible, morale and cohesion suffer, and if it is possible, they press for it to happen soon. A breakdown of cohesion can end the run. **[Open]** The model.
- **Construction:** a project at a shipyard or construction site consumes delivered materials at a build rate, then completes as a new ship, station or module.

## Landing and atmospheric flight

- Landing on bodies with substantial gravity serves exploration, extraction and possibly settlement.
- Landing is a **planned maneuver**, not a piloted descent. The player picks a specific site on the body's **surface map**, and the game checks the ship's capability, then shows the cost.
- **Landing capability requires:**
  - a backbone rated for landing;
  - landing gear;
  - no landing-incompatible modules.
- **Atmospheric flight** also requires an aerodynamic envelope.
- **Resource and Δv cost** is calculated from the ship's properties (mass, engines) and the body's properties (gravity, atmosphere).
- A landed ship can extract resources from the body. Its surface stockpile works like any other location.

## Logistics routes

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

## Alarms

- Alarms can be set on a maneuver node (leading its burn's start) or thrust arc, on an event type (optionally for one target, such as "SOI entry into the Moon" or "rendezvous with Tern", and optionally only the next one), or on a time. The event types include closest approach to the target, the start of a rendezvous (with the ship's target, or with a ship targeting it) and an armed docking. Their scope is a ship, a fleet, a station, or global. Each has a lead time, and drops the warp to ×1 when it fires.
- A fleet alarm also covers ships added to the fleet later. Alarms survive replanning: an alarm on a node follows the node when it is edited, and is removed if the node is deleted.
- **Default alarms**, on unless turned off: storm warnings, a stockpile running out, crew dose near its limit, a predicted impact (an hour before it), a route stopped.

## Progression and scenario

- **Resource-gated unlocks.** There is no tech tree. Each blueprint unlocks once enough specific resources have been refined or delivered, sometimes at a site with a required facility.
- **Phases** are milestones shown to the player, worked out from the game state. They are not modes:
  1. Discovery
  2. Exploitation
  3. Expansion
  4. Advanced manufacturing
- **The generation ship** (the mothership) is the starting hub, with large but finite reserves. It takes up a stable parking orbit and acts as the base; moving it within the system is possible but expensive.
- **End goals:**
  - **Launch:** gather bulk and rare resources, reset the ship's ecology to baseline, and leave for the next star.
  - **Settle:** establish a self-sustaining colony, with local production of high-tech parts as a key milestone.
- **Failure:** the generation ship's ecology fails, the player loses control through a breakdown of cohesion, or the colony collapses. **[Open]** How these fit together.
- **No meta-progression** between runs.

## World generation

- A real solar system, or a seeded fictional system.
- **Fictional systems are generated by following their history** in stages, from cloud collapse to each body's own evolution, with staged rules and dice rolls. The aim is an interesting and varied system, not an accurate simulation. The history determines where resources end up. The stages are in [gameplay-ideas.md](../planning/notes/gameplay-ideas.md), section 4.
- **Composition by abundance,** as a starting point that each body's geology then concentrates:
  - structural metals: common, especially in inner and metallic bodies;
  - volatiles: plentiful beyond the frost line, and in comets and icy moons;
  - fissiles: rare and clustered;
  - precious metals: very rare, in metallic asteroids.
- **Difficulty:** each system gets a rating, and the player can set a minimum and maximum. Systems don't have to be winnable: very difficult or unwinnable ones are allowed, as long as they are classified. **[Open]** What the rating measures.
