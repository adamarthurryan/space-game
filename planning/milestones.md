# Milestones

Open questions about milestones are tracked in [decisions.md](../docs/decisions.md). Each milestone builds on the one before and is playable on its own. Features are described in [features.md](../docs/features.md).

## 1. Orbital sandbox

**Done** (sprints 0 to 11, with 5b and 8b).

- The 3D map, bodies on rails (real solar system).
- Maneuver nodes, patched-conic trajectories.
- Every node flown as a finite burn: integrated thrust segments, with the planning tools correcting their burns (sprint 11, decisions 183b, 443).
- Planning tools (orbit, plane, transfer, rendezvous), and the porkchop planner.
- Fleets, the active ship, alarms, timeline and preview scrubbing; ×1 in place of a pause, with the game menu as the only true pause.
- Rendezvous with a target, and intentional docking (decisions 338, 409).
- Saves (with an autosave, export and import), unit switching, one keymap, and a stress scene of 100 ships and 500 asteroids that holds up at ×10⁷.

Trajectory segments carry a `kind` discriminant and are always handled with exhaustive switches, so adding thrust segments in sprint 11 didn't mean reworking trajectories, and milestone 3's thrust arcs can reuse them.

Sprint breakdown: [milestone-1-sprints.md](milestone-1-sprints.md). All its sprints, 0 to 11 with 5b and 8b, are done, and **milestone 1 is closed**; the review of what was planned and built is [notes/milestone-1-review.md](notes/milestone-1-review.md). Lagrange points were dropped from the design (decision 298), and React Three Fiber was replaced with plain three.js (decision 90).

**Sprint 12** (between milestones 1 and 2, done): a polish sprint from the first play-tests ([notes/playtest-feedback.md](notes/playtest-feedback.md)): the right sidebar split into the active ship's ★ tab and a Selection tab, sticky section titles, steady numbers, steady dashes and clean burn ribbons, easier picking (ships beat bodies, click a path), the ghost's menu, menus that fit, and full screen. See [sprint-12.md](sprint-12.md) (decisions 528–578).

## 2. Discovery (gameplay phase 1)

- The generation ship and survey probes.
- The true/known world split: detection, orbit determination, assays.
- Minor bodies, composition, the fictional system generator.
- The radiation environment and crew dose.
- Ship design and construction.

## 3. Exploitation (gameplay phase 2)

- Thrust arcs: electric drives (nuclear electric, or solar electric if it is included), on the thrust segments of milestone 1, with steering modes (milestone 1's burns are fixed in inertial space).
- Stockpiles, facilities, and the event-driven economy solver.
- Mining by docking with minor bodies, and cargo transfer.
- Depots, logistics routes (route programs), life support.

## 4. Expansion and advanced manufacturing (gameplay phases 3–4)

- Construction, stations and habitats, towing.
- Nuclear engines (solid-core, gas-core, nuclear electric) and any candidate drives, shielding strategies.
- Resource-gated unlocks, ecosystem health and population, scenario goals and failure states.

## Other Features

- Equipment failure, irrational crew actions, ecosystem issues, and other random issues.
- Landing mechanism for large moons and planets, and atmospheric flight (abstract, gated by ship capability).
- 3D models for ship designs.
- VR (WebXR).
