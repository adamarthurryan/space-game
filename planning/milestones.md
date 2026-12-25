# Milestones

Open questions about milestones are tracked in [decisions.md](../docs/decisions.md). Each milestone builds on the one before and is playable on its own. Features are described in [features.md](../docs/features.md), and unconfirmed ideas and open gameplay questions in [gameplay-ideas.md](../docs/gameplay-ideas.md).

## 1. Orbital sandbox

**Done and closed** (sprints 0 to 11, with 5b and 8b, and the polish sprint 12).

The 3D map of the real solar system on rails, finite-burn maneuver nodes on patched-conic trajectories, the planning tools and porkchop planner, fleets, alarms, the timeline with preview, rendezvous and docking, and saves. The review of what was planned and built, with its known limitations, is [notes/milestone-1-review.md](notes/milestone-1-review.md). The sprint plans, the build log and the decisions that only concerned this milestone are in [archive/](archive/), and aren't needed for later work.

## 2. Discovery: generated systems and exploration

**Next.** Broken into sprints 13 to 23 in [milestone-2-sprints.md](milestone-2-sprints.md). The aim is to go deep on two things: systems worth exploring, and the exploring. The player's goal is to **find and prove deposits** with a limited stock of probes and Δv (decision 600). There is no extraction or landing yet, and ships are built only from the mothership's fixed starting resources (decision 621).

In order of priority:

1. **The system generator:** the staged history, from cloud collapse to each body's own evolution, which places the 15 raw materials ([notes/raw-materials.md](notes/raw-materials.md)) as deposits by the [deposit rules](notes/deposit-rules.md), and can create living worlds. Everything else in the milestone needs it, and it can be built and judged without a game.
2. **A way to look at many systems:** generate seeds and compare them, to learn what kinds of system come out and what they mean for play. This takes the place of a difficulty rating for now (decision 606).
3. **The true/known world split:** what is known on arrival, detection of small bodies, orbit determination, and composition by vantage point.
4. **The arrival:** the generation ship as a flyable ship with little Δv, entering on a fast hyperbolic trajectory that the player must turn into an orbit (decision 607).
5. **Probes and surveys:** instruments, flybys and orbital surveys, the Survey screen, and a final report, filed when the player chooses, that is scored (decision 623).
6. **Basic ship design:** probes and survey ships from modules, limited by mass, power and heat. Structural mass replaces the backbone (decision 605).

Settle first the questions under "Needed for milestone 2" in [gameplay-ideas.md](../docs/gameplay-ideas.md#needed-for-milestone-2).

## 3. Exploitation: extraction, building and routes

This closes the core loop. To be reassessed when milestone 2 is done.

- Landing as a planned maneuver at a site on the surface map; mining there, and by docking with minor bodies; cargo transfer.
- Stockpiles, facilities and the economy solver, with natural extraction and processing rates, and several paths to a material.
- Production at tech levels, vitamins, and ships that cost resources.
- Depots, and logistics routes as text scripts ([notes/route-script-syntax.md](notes/route-script-syntax.md)).
- Thrust arcs: electric drives (nuclear electric and solar electric), on the thrust segments of milestone 1, with steering modes (milestone 1's burns are fixed in inertial space).
- Radiation, storms, shielding and crew dose.
- The ship's ecology, restored by raw materials, life support, and the mothership screen.

## 4. Settlement and endings

To be reassessed when milestone 3 is done.

- Stations, habitats and surface settlements; towing.
- Nuclear thermal engines (solid-core, gas-core) and any candidate drives.
- Local production of vitamins.
- Population, morale and politics.
- The two end goals, launch and settle, and the failure states.

## Other features

- A difficulty rating for systems, and a range the player can choose from.
- Events and failures: equipment, astrophysical, ecological, social and political.
- Choosing the target system before a run, from what telescopes would show (an idea, not decided).
- Atmospheric flight (abstract, gated by ship capability).
- 3D models for ship designs.
- VR (WebXR).
