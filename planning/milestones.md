# Milestones

Open questions about milestones are tracked in [decisions.md](../docs/decisions.md). Each milestone builds on the one before and is playable on its own. Features are described in [features.md](../docs/features.md).

## 1. Orbital sandbox

- The 3D map, bodies on rails (real solar system).
- Impulsive maneuver nodes, patched-conic trajectories.
- Finite burns for nodes: thrust segments, integrated (sprint 11, decision 183b).
- Planning tools (orbit, plane, transfer, rendezvous), and the porkchop planner.
- Fleets, the active ship, alarms, timeline and preview scrubbing; ×1 in place of a pause, with the game menu as the only true pause.
- Rendezvous with a target, and intentional docking (decisions 338, 409).
- Saves (with an autosave, export and import), unit switching, one keymap, and a stress scene of 100 ships and 500 asteroids that holds up at ×10⁷.

Trajectory segments carry a `kind` discriminant and are always handled with exhaustive switches, so that adding thrust segments (sprint 11) doesn't mean reworking trajectories.

Sprint breakdown: [milestone-1-sprints.md](milestone-1-sprints.md). Sprints 0 to 10 (with 5b and 8b) are done, and the milestone closes after sprint 11; the review of what was planned and built is [notes/milestone-1-review.md](notes/milestone-1-review.md). Lagrange points were dropped from the design (decision 298), and React Three Fiber was replaced with plain three.js (decision 90).

## 2. Discovery (gameplay phase 1)

- The generation ship and survey probes.
- The true/known world split: detection, orbit determination, assays.
- Minor bodies, composition, the fictional system generator.
- The radiation environment and crew dose.
- Ship design and construction.

## 3. Exploitation (gameplay phase 2)

- Thrust arcs: electric drives (nuclear electric, or solar electric if it is included), on the thrust segments of milestone 1.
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
