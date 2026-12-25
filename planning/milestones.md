# Milestones

Open questions about milestones are tracked in [decisions.md](../docs/decisions.md). Each milestone builds on the one before and is playable on its own. Features are described in [features.md](../docs/features.md), and the direction for milestones 2 onwards, with its open questions, in [notes/gameplay-ideas.md](notes/gameplay-ideas.md).

## 1. Orbital sandbox

**Done and closed** (sprints 0 to 11, with 5b and 8b, and the polish sprint 12).

The 3D map of the real solar system on rails, finite-burn maneuver nodes on patched-conic trajectories, the planning tools and porkchop planner, fleets, alarms, the timeline with preview, rendezvous and docking, and saves. The review of what was planned and built, with its known limitations, is [notes/milestone-1-review.md](notes/milestone-1-review.md). The sprint plans, the build log and the decisions that only concerned this milestone are in [archive/](archive/), and aren't needed for later work.

## 2. Discovery (gameplay phase 1)

**Next.** Not yet broken into sprints. The core loop (explore, extract, build, explore further) needs a small piece of milestones 3 and 4 as well, so the first thing to settle is how much of mining, landing, routes and construction to bring forward (open question 14).

- The generation ship, in a parking orbit as the base, and survey probes.
- The true/known world split: detection, orbit determination, assays, with what can be known from each vantage point following real science.
- The fictional system generator: the staged history, the geology that places the resources, and the difficulty rating.
- Minor bodies and composition: elements, concentrated by geology.
- Landing as a planned maneuver, and the surface map: needed much earlier than first planned (decision 595).
- The radiation environment and crew dose.
- Basic ship design and construction, limited by physics and paid for in resources.
- The mothership screen.

## 3. Exploitation (gameplay phase 2)

- Thrust arcs: electric drives (nuclear electric and solar electric), on the thrust segments of milestone 1, with steering modes (milestone 1's burns are fixed in inertial space).
- Stockpiles, facilities, and the event-driven economy solver, with natural extraction and processing rates.
- Mining by docking with minor bodies and at landing sites, and cargo transfer.
- Production at tech levels, and "vitamins".
- Depots, and logistics routes as text scripts ([notes/route-script-syntax.md](notes/route-script-syntax.md)).
- The ship's ecology, restored by raw materials, and life support.

## 4. Expansion and advanced manufacturing (gameplay phases 3–4)

- Construction of stations and habitats, towing.
- Nuclear engines (solid-core, gas-core) and any candidate drives, shielding strategies.
- Resource-gated unlocks, and local production of vitamins.
- Population, morale and politics.
- The two end goals, launch and settle, and the failure states.

## Other features

- Events and failures: equipment, astrophysical, ecological, social and political.
- Choosing the target system before a run, from what telescopes would show (an idea, not decided).
- Atmospheric flight (abstract, gated by ship capability).
- 3D models for ship designs.
- VR (WebXR).
