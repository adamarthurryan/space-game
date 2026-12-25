# Sprint 9 — Rendezvous and docking: detailed plan

This expands [sprint 9](milestone-1-sprints.md#sprint-9--rendezvous-and-docking) of milestone 1. Module paths follow the source layout in [architecture.md](../../docs/architecture.md#layered-structure), and the closest-approach design follows [Closest approach and docking detection](../../docs/architecture.md#closest-approach-and-docking-detection). It builds on the target model (decisions 224–231), the planning tool contract and the draft (decisions 234–263), Lambert transfers and the porkchop grid (sprint 8, decisions 264–337), the event queue and its ranks (decisions 99–101, 198), and alarms and notifications (decisions 195–201).

**Status:** done. See the [implementation notes](#implementation-notes); the decisions are logged in [decisions.md](../../docs/decisions.md) as 338–379.

**Goal:** meet and dock with a ship or an asteroid. By the end of the sprint, `orbital/approach.ts` finds closest approaches between two objects in a frame local to the pair, to metre accuracy far from the Sun. The sim predicts **rendezvous**: the intervals when two objects in the same SOI are closer than 500 m with a relative speed under 2 m/s. Rendezvous appear as upcoming events, with alarms the player can set on them, and while one lasts the active ship can **Dock**. A ship can also be **armed to dock** with its target, so the docking happens exactly at the rendezvous's predicted start, even at ×10⁷. Docked ships form a **stack** that propagates as one object with summed mass, flown by the ship that docked. Docking with a minor body **anchors** the ship to it. **Undock** leaves both ships on the same path, still in rendezvous. The active ship's path shows **closest-approach markers** to its target (distance, relative speed, time, and whether it reaches rendezvous), with the target's ghost at the approach. Plan ▾ gains the Rendezvous group: **Match velocity at closest approach**, **Fine-tune closest approach** and **Intercept target**.

**Out of scope:** cargo transfer, refit and mining while docked (milestones 2 and 3); stations (they arrive as stacks with no engines, later); impacts with minor bodies (see [open questions](#open-questions)); rendezvous tools across SOIs (the user's choice, S9-2: LEO → an asteroid stays with the porkchop planner and Intercept at time); finite burns (sprint 11); saves (sprint 10, which must include the stack fields added here); the stress-scene profiling of the all-pairs search (sprint 10).

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **Docking is intentional** (S9-1). The user's direction: docking is "automatic" only in that the player does no manual close-range flying. It is still an action the player chooses. The user's suggestion, which this plan adopts with the changes noted under S9-3 to S9-5: **rendezvous** is an event that can happen between any two ships, with the search pruned to the same SOI for efficiency, and docking is enabled while two objects are in rendezvous.
2. **Rendezvous tools work in the same SOI only** (S9-2). Match velocity, Fine-tune and Intercept target need the ship and its target around the same body at the time in question.
3. **The docking ship flies the stack** (S9-11). Its plan, engines and tanks fly the stack, at the stack's total mass. The other members' plans are cleared, and their propellant can't be used (cargo transfer comes later).
4. **Undock needs the active ship** (S9-13), like targets and planning tools (decision 226). This settles the docking part of open question 10.

### Feedback on the rendezvous suggestion

The suggestion works, and it fixes a problem with "automatic" docking: a ship never ends up in a stack the player didn't ask for. This plan adds three things to it:

- **Same-SOI pruning is not enough by itself.** A hundred ships in LEO are all in Earth's SOI, so that alone leaves about 5,000 pairs. The plan adds the screening steps used for real conjunction screening (S9-4): a **radial-band filter** (two orbits whose periapsis–apoapsis bands are more than 500 m apart can never meet, like the SOI search's band filter, decision 98), a **time sieve** on coarse samples, and **incremental updates** (when one ship's trajectory changes, only the pairs that include it are searched again). Each pair is searched over a limited **span** that moves forward with an event. Sprint 10's stress scene measures the cost.
- **A rendezvous is too short to click at high warp.** At ×10⁷ a 20-minute rendezvous goes by in about 0.1 ms of real time. A ship can be **armed** to dock with its target at its next rendezvous (S9-6), which is how the "done when" docking at ×10⁷ happens at the predicted time, and it is still the player's choice. Rendezvous don't pause the clock: the player sets a **rendezvous alarm** to pause or drop to ×1 (S9-8; the user's answer to the first draft).
- **Minor bodies count too.** Anchoring needs a rendezvous with an asteroid, so the pairs are ship–ship and ship–minor body. For a body the distance is measured **from its surface** (Eros is 17 km across).

## Decisions made for this sprint

### Scope and model

| #    | Topic                 | Decision |
| ---- | --------------------- | -------- |
| S9-1 | Intentional docking   | The user's decision. Being close is not enough to dock. Docking happens when the player presses **Dock** during a rendezvous, or when the docking ship was **armed** for its target before the rendezvous (S9-6). Supersedes features.md's and interface.md's "Docking is automatic" (docs updated). |
| S9-2 | Same SOI              | The user's decision. Approaches, rendezvous and the rendezvous tools apply only while both objects are around the same parent body. A minor body's parent is its orbit's parent (Phobos: Mars; asteroids: the Sun). |
| S9-3 | Rendezvous            | Two objects are **in rendezvous** while their separation is at most **`RENDEZVOUS_RANGE = 0.5 km`** and their relative speed is at most **`RENDEZVOUS_SPEED = 0.002 km/s`**. For a minor body the separation is `max(0, |r_rel| − radius)`: there are **no impacts with minor bodies** (the user's answer), so a path through one is allowed and counts as separation 0. A rendezvous is an interval `[tStart, tEnd]` on the pair's predicted paths. Its start is a sim event (S9-7). The objects in a pair are **stack roots**: ships that aren't docked, and minor bodies. A docked member never pairs on its own, and two members of one stack never pair. |

### The search

| #    | Topic                   | Decision |
| ---- | ----------------------- | -------- |
| S9-4 | Pruning and screening   | A pair is searched over each **window** where both are in the same parent's frame (the intersection of their segments with that parent; a minor body has one window covering everything). Screening, cheapest first: (1) **radial band**: a conic segment's `[r_p, min(r_a, R_soi)]` widened by the range must overlap the other's (a minor body's band is its orbit's). (2) **Time sieve**: samples every `h = P_min / APPROACH_SAMPLES_PER_ORBIT` (36; for a hyperbolic segment `P` is replaced by `2π·r_p/v_p`), giving the minima of the separation by sign changes of `r_rel · v_rel`. (3) **Refinement** (Brent) only for minima whose sampled distance minus `|v_rel|·h` is under the range. Relative states come from both objects' states in the window's parent frame, subtracted there. Heliocentric magnitudes are never subtracted across frames (decision 64). |
| S9-5 | Spans and incremental updates | Each pair is searched from `now` to its **span end**: the earlier of the windows' end and `APPROACH_MAX_STEPS = 2048` sieve steps (about 57 LEO orbits, or all of an interplanetary cruise). The search is redone for a pair only when the trajectory version of one of its objects changes, or when `now` reaches the span end. A single `proximity-horizon` event, at the earliest span end, searches the pairs whose span ended. When a ship's trajectory is refreshed, only its pairs are searched again. A dragged node's edits search only the ship–target pair (for the markers); its other pairs are searched when the drag ends. Pairs that fail the band test cost nothing. |
| S9-6 | Arming                  | `Ship.dockArmed: boolean`, sim state. When it is set and the ship's target is a ship or minor body, the ship docks with its target at the **start** of their next rendezvous, as a `dock` event (S9-7). It is cleared by docking, by undocking, by changing or clearing the target, and by the ship's destruction. Set from the Target section's **Dock on rendezvous** toggle (active ship only). |
| S9-7 | Events                  | New `SimEvent`s: `dock` (`{ shipId; with; pairKey; pairVersion }`, at the rendezvous start, for an armed ship); and `proximity-horizon`. Rendezvous starts are not queue events of their own: they reach the player through `sim/upcoming.ts` and alarms (S9-8). The new events have **rank 1**: after ship events (rank 0) at the same time, so after a node executed exactly at a rendezvous's start the pair's state is the post-burn one; and after alarms (rank −1). A handler ignores an event whose `pairVersion` is stale, as ship events do (decision 100). A rendezvous already in progress at `now` (after a node, or after an undock, S9-13) has no start event but counts as current. |
| S9-8 | Alarms, not pauses | The user's answers to the first draft: rendezvous **don't pause** the clock and **don't notify** by themselves; the alarm system handles both. `AlarmEventType` gains **`'approach'`** (the target's closest approach, S9-9), **`'rendezvous'`** (the start of a rendezvous with any object, or with the object named in the trigger's new optional `withRef`) and **`'dock'`** (an armed docking), with lead times, pause or drop to ×1, and their notifications ("Kestrel: rendezvous with Tern in 10 min"). The alarm form and the context menus' *Add alarm…* offer them. Occurrences come from `upcomingEvents` (S9-24), so `refreshProximity` re-runs `scheduleShipAlarms` for every ship whose rendezvous list changed, including the other ship of a pair. There are **no default** rendezvous or dock alarms, and `PausableEvent` is unchanged. Docking itself (by Dock or arming) needs no notification: the player asked for it. |

### Closest approaches to the target

| #     | Topic               | Decision |
| ----- | ------------------- | -------- |
| S9-9  | The list            | For a ship whose target is a **ship or a minor body**, `world.derived.approaches[shipId]` lists the local minima of the separation on its trajectory, from now to the pair's span end, from the same search (S9-4). No sieve cut is applied: every minimum is refined. Each entry is `{ t, distance, speed, rendezvous: boolean, parentId }`. Major bodies have encounters and periapsis markers instead, so they get no approach list. The **next** approach is the first entry. The **closest** is the smallest distance in the span. |
| S9-10 | Markers and ghost   | On the active ship's path: markers **"CA 1"** and **"CA 2"** for the next two approaches, and **"CA min"** for the closest one if it is neither of them. Each gives the distance (from the surface for a minor body, clamped at 0), the relative speed and "in 3 h 12 m", with **✓ Rendezvous** when the criteria are met. The **target's ghost** is drawn at its position at the time of CA 1 (or of the selected approach marker), as a hollow marker in the target's style, with a thin line between it and the ship's point on the path. The tool draft has the same markers and ghost, computed on the draft path. |

### Stacks

| #     | Topic                 | Decision |
| ----- | --------------------- | -------- |
| S9-11 | The stack model       | The user's choice: **the docking ship flies the stack**. Stacks are **flat**: `Ship.dockedTo: ShipId \| null` points at the stack's **root**, which has `dockedTo: null`. Members get status **`'docked'`**: they have no trajectory, no plan and no events, and their `orbit` isn't used (it is rewritten from the root at undock). **Docking** A (the docking ship) with B: if B is a root, B and its members get `dockedTo = A`; if B is a member, its root and every member of that stack get `dockedTo = A`; A's earlier members stay. A's orbit becomes the **mass-weighted** state of A and B's stack at the docking time (momentum is conserved, and the change is at most 2 m/s). A's nodes after the docking time are kept, and the trajectory is recomputed at the stack's mass. Members' plans are cleared, and their alarms on plan items are deleted. `Ship.dockOrder` records the order the members docked in (for display and for the next root, S9-13). |
| S9-12 | Stack mass and Δv     | `stackStats(world, rootId)`: total mass = the sum of each member's `wetMass`. Engines, Isp, mixture and usable propellant are the **root's**. `Δv = Isp·g₀·ln(m_total / (m_total − usable))`, and acceleration is the root's thrust over the total mass. `trajectoryKey` already includes the Δv. `planBudget`, `budgetAt` and `burnPropellant` take the extra mass (`stackExtraMass`) as an argument, so node execution burns the right propellant. |
| S9-13 | Undock                | The user's choices: **active ship only**, and **no separation impulse**. `undock(world, shipId)` removes the ship from its stack at `now`: it gets the stack's state exactly, and an empty plan (or, if it was the root, the plan stays with it and the member that docked first becomes the new root, with an empty plan). The two then travel the **same path** and stay **in rendezvous** (separation 0, relative speed 0) until one of them burns, so Dock is still offered. The search handles identical paths: no minima, and a rendezvous over the whole window (`startsInside`). `dockArmed` is cleared on both. |
| S9-14 | Anchoring             | Docking with a **minor body** anchors the stack: the root gets status **`'anchored'`** with `anchoredTo: BodyId`. An anchored root has no trajectory, no plan (its nodes are dropped at anchoring) and no events. It and its members are placed at the body's position, on rails. Undocking from the body (**Undock** on the root) places the stack on the body's state, coasting, still in rendezvous with the body until it burns. A ship can dock with an anchored stack (it joins that stack and becomes its root, S9-11), and the stack stays anchored. |
| S9-15 | Status everywhere     | `ShipStatus` becomes `'coasting' \| 'docked' \| 'anchored' \| 'destroyed'`. About 25 files compare against `'coasting'`. New helpers in `sim/stack.ts`, used in place of those comparisons: `isFlying(ship)` (coasting: has a trajectory), `isAlive(ship)` (not destroyed), `stackRoot(world, id)` and `stackMembers(world, rootId)`. `shipPointAt` returns the root's point for a member, and for an anchored root the body's state in its parent's frame. Targets: a docked or anchored ship can be targeted (the pair uses its root). A destroyed root destroys its members. |

### The rendezvous tools

| #     | Tool                  | Decision |
| ----- | --------------------- | -------- |
| S9-16 | Shared                | `planning/rendezvous.ts`. They need a **ship or minor-body target**, the active ship coasting (not docked or anchored), and the plan start in the same SOI as the target (S9-2). Otherwise they refuse: "Rendezvous tools need the target in the same SOI (Tern is around the Moon)". The approaches come from `approachesOnPath(world, shipId, path)` (the same search, on the path after the plan, or on the draft's path). The **approach** choice in their params is `'next' \| 'closest'`, defaulting to *next*. |
| S9-17 | Match velocity        | `{ tool: 'match-velocity'; approach: 'next' \| 'closest'; lead: number }`. One node at `t_ca − lead` (default `lead = 0`), with Δv `v_target − v_ship` in the parent frame, through `toPlannedNode` (decision 236), so the ship arrives at rest relative to the target. Readouts: the approach's distance, time and relative speed, the Δv, and **"Rendezvous after the burn ✓/✗"**, from the pair's state just after the burn. Warning when the approach is outside the range: "Closest approach 12.4 km: use Fine-tune closest approach first". |
| S9-18 | Fine-tune             | `{ tool: 'fine-tune'; approach: 'next' \| 'closest'; distance: number; when: When }`. A **correction node** at *When* (default *after* `MIN_NODE_LEAD`, which must fall before `t_ca − 60 s`) that brings the chosen approach to **`distance`** (default **0.2 km**, from the surface for a minor body). **Aim:** the target's position at `t_ca`, plus `distance` along the current miss direction (or along the radial if the miss is under 1 m). First guess: Lambert (`M = 0`) from the ship's state at the burn to the aim point at `t_ca`, in the parent frame. **Refinement:** Newton on the 3 burn components (a finite-difference Jacobian with 1 mm/s steps, as S8-9) on the miss vector at `t_ca` on `pathWith`, at most 6 passes, stopping under 1 m. The approach's time moves a little and is searched again after each pass. Readouts: the new distance, time, relative speed, the correction's Δv, and the remaining miss. |
| S9-19 | Intercept target      | `{ tool: 'intercept-target'; depWithin: number; tofMin: number; tofMax: number; capture: boolean }`. Finds the cheapest same-SOI Lambert intercept: a **48 × 32 grid** of departure (from the plan start + `MIN_NODE_LEAD` to `+ depWithin`) by time of flight, computed **in process** with sprint 8's `porkchopSpec` and `porkchopRows` (same-parent case only, so about 1,500 solves, a few ms), then a two-variable golden-section refinement around the best cell, then **`lambertTransfer`** at that `tDep` and `tArr`, with **Capture** being its velocity match at arrival (S8-8). Defaults: `depWithin` = one synodic period of the two orbits, capped at 30 d; time of flight from 0.2 to 1.5 × the ship's period. Readouts as Intercept at time, plus the arrival's approach distance. Refused for a target outside the SOI (S9-2) or when no cell has a solution. |

### Interface

| #     | Topic                  | Decision |
| ----- | ---------------------- | -------- |
| S9-20 | Target section         | Adds: the **next approach** (distance, relative speed, "in …", ✓ Rendezvous), the **closest** if different, and while in rendezvous an **In rendezvous** line with **Dock** (enabled for the active ship). **Dock on rendezvous** toggle (S9-6), disabled with a reason for a major-body target. **Frame pair** button (frames the ship and its target together) once they are within 1,000 km. |
| S9-21 | Dock from elsewhere    | While the active ship is in rendezvous with any object (its target or not), that object's context menu and inspector show **Dock with ★ Kestrel**. The `D` key docks the active ship with the object it is in rendezvous with (its target first, then the nearest). |
| S9-22 | Stack section          | In the ship inspector of any stack member: **Stack**, listing the root (★ if active) and its members nested in docking order, the total mass, the stack's Δv and acceleration (S9-12), "Anchored to Bennu" when anchored, and **Undock** (active ship only, disabled with "Fly Tern to undock"). A docked member's Plan section reads "Docked to Kestrel: undock to plan". |
| S9-23 | Fleets tab and map     | Stack members are shown **nested** under their root's row, indented, with a 🔗 status icon (⚓ for an anchored root). A member's fleet is unchanged. The status filters gain **Docked** (members and anchored roots). On the map, members get no marker or label of their own: the root's label reads "Kestrel +2", and picking it picks the root. Ships in rendezvous with the active ship are drawn with a faint ring. |
| S9-24 | Strip and upcoming     | `UpcomingKind` gains **`'approach'`** (the target's CA 1, glyph ◎), **`'rendezvous'`** (⊂⊃ bar from start to end, at least glyph-wide) and **`'dock'`** (⊕, an armed docking). Warp to next event stops at each, exactly. The `'rendezvous'` entries are every rendezvous of the ship's stack with any object in the span, not only its target. |
| S9-25 | Sandbox                | A spawn preset **Near target**: the target's orbit, 5 km behind it in phase, which needs a ship or minor-body target. With Match velocity and Fine-tune, a rendezvous can be flown in a few minutes. |

## Files to create and change

**Create:**

- `src/orbital/approach.ts`: `closestApproaches`, `separationIntervals`, `bandsOverlap`; pure, over a relative-state callback.
- `src/sim/proximity.ts`: pair enumeration and screening, windows, the span, the pair cache, the approach lists, rendezvous intervals, event queueing, `inRendezvous`, `rendezvousWith`.
- `src/sim/stack.ts`: `stackRoot`, `stackMembers`, `isFlying`, `isAlive`, `stackStats`, `stackExtraMass`, `dock`, `undock`, `anchor`.
- `src/planning/rendezvous.ts`: `approachesOnPath`, `matchVelocity`, `fineTune`, `interceptTarget`.
- `src/render/approachMarkers.ts` (pure: marker list and texts from the approaches) and `src/render/layers/ApproachGhostLayer.ts`.
- `src/ui/panels/StackSection.tsx`, `src/ui/panels/stackDetails.ts`.
- Tests: `orbital/approach.test.ts`, `sim/proximity.test.ts`, `sim/stack.test.ts`, `sim/dockFlow.test.ts`, `planning/rendezvous.test.ts`, `game/rendezvous.done.test.ts`, `game/dockActions.test.ts`, `render/approachMarkers.test.ts`, `ui/panels/StackSection.test.tsx`, `ui/panels/stackDetails.test.ts`, `test/smoke/rendezvous.mjs`.

**Change:**

- `sim/ship.ts`: `ShipStatus`, `dockedTo`, `dockOrder`, `anchoredTo`, `dockArmed`; `createShip` defaults.
- `sim/events.ts`: the new events, their ranks and handlers (`registerProximityHandlers`); `refreshShipDerived` calls the proximity refresh; the impact handler destroys members.
- `sim/world.ts`: `Derived.proximity` and `approaches`; `shipPointAt` and `shipBodyAt` for members and anchored roots; `rebuildDerived`.
- `sim/maneuver.ts`: `planBudget`, `budgetAt`, `burnPropellant` take `extraMass`.
- `sim/alarms.ts`: `AlarmEventType` gains `'approach'`, `'rendezvous'`, `'dock'`; their occurrences; `withRef` on rendezvous triggers (S9-8).
- `sim/target.ts`: refusals for docked ships (allowed), clearing `dockArmed` on target change, `targetPoint` through the root.
- `sim/upcoming.ts`, `sim/shipStatus.ts`, `planning/context.ts`, `planning/types.ts`, `planning/tools.ts`.
- `game/actions.ts`: `dockWith`, `setDockArmed`, `undockShip`; the rule checks (rendezvous current, ship coasting, not destroyed).
- `gen/sandboxShips.ts`: Near target.
- `store/toolDraft.ts` (approaches on the draft), `store/shown.ts`, `store/mapFilters.ts` (Docked).
- `render/trajectoryMarkers.ts`, `render/mapFrame.ts`, `render/layers/TrajectoryLayer.ts`, `render/overlays/LabelOverlay.tsx` (stack labels), `render/picking.ts`, `render/stages.ts` (the ghost layer).
- `ui/panels/TargetSection.tsx`, `targetDetails.ts`, `ShipInspector.tsx`, `PlanSection.tsx`; `ui/planner/` (three tool panels); `ui/fleet/shipRows.ts`, `ShipRow.tsx`; `ui/layout/contextItems.ts`; `ui/alarms/` (new event types, notification sources); `ui/timeline/` (glyphs); `ui/useMapKeys.ts` (`D`); the ~25 `'coasting'` call sites (S9-15).
- Docs: `architecture.md` (Ships, stations and stacks; Closest approach and docking detection; Clock and event queue; source layout), `features.md` (Rendezvous, docking and towing), `interface.md` (Rendezvous, docking and towing; markers; strip), `decisions.md` (rows for S9-1 to S9-25; open question 10's docking part), `guides/` (`orbital.md`, `sim.md`, `planning.md`, `render.md`, `ui.md`), `milestone-1-sprints.md` (sprint 9 bullets to match), `CLAUDE.md` status.

## Interfaces and data models

### `orbital/approach.ts`

```ts
/** Relative state of B with respect to A at t, in one frame local to the pair. */
export type RelativeStateFn = (t: number, out: StateVector) => StateVector;

export interface Approach {
  t: number;
  /** km, centre to centre. */
  distance: number;
  /** km/s. */
  speed: number;
}

export interface ApproachSearch {
  t0: number;
  t1: number;
  /** Sieve step, s. */
  step: number;
  /** Refine only minima whose sampled distance minus |v_rel|·step is below this; Infinity = all. */
  cutoff?: number;
  /** Brent tolerance on t, s (default 1e-6). */
  xtol?: number;
}

/** Local minima of |r_rel| on [t0, t1]: sign changes of r·v from − to +, refined by Brent. */
export function closestApproaches(rel: RelativeStateFn, s: ApproachSearch): Approach[];

/**
 * The intervals within [t0, t1] where (|r_rel| − surface) ≤ range and |v_rel| ≤ speed, given the
 * minima already found: the crossings on each side by Brent, intersected with the speed test.
 * An interval open at t0 starts at t0.
 */
export function separationIntervals(
  rel: RelativeStateFn,
  minima: readonly Approach[],
  s: { t0: number; t1: number; range: number; speed: number; surface: number },
): { tStart: number; tEnd: number; startsInside: boolean }[];

/** Whether two radial bands [lo, hi] come within `margin` of each other. */
export function bandsOverlap(a: [number, number], b: [number, number], margin: number): boolean;
```

### `sim/proximity.ts`

```ts
export type ProxRef = { kind: 'ship'; id: ShipId } | { kind: 'body'; id: BodyId }; // body = minor

export const RENDEZVOUS_RANGE = 0.5; // km
export const RENDEZVOUS_SPEED = 0.002; // km/s
export const APPROACH_SAMPLES_PER_ORBIT = 36;
export const APPROACH_MAX_STEPS = 2048;

export interface Rendezvous {
  tStart: number;
  tEnd: number;
  parentId: BodyId;
  startsInside: boolean;
}

export interface PairResult {
  /** "ship:a|ship:b" with the refs sorted. */
  pairKey: string;
  a: ProxRef;
  b: ProxRef;
  /** Both trajectory versions (a body's is 0). */
  version: string;
  searchedFrom: number;
  searchedTo: number;
  rendezvous: Rendezvous[];
}

export interface ApproachInfo extends Approach {
  parentId: BodyId;
  rendezvous: boolean;

}

// in Derived:
//   proximity: { pairs: Record<string, PairResult>; nextHorizon: number };
//   approaches: Record<ShipId, ApproachInfo[]>;

/** Searches again every pair that includes the ship, its approach list, and those targeting it. */
export function refreshProximity(world: World, shipId: ShipId): void;
/** All pairs and approach lists (rebuildDerived). */
export function rebuildProximity(world: World): void;
/** The rendezvous in progress at t for the pair, or null. */
export function rendezvousAt(world: World, a: ProxRef, b: ProxRef, t: number): Rendezvous | null;
/** The objects the ship's stack is in rendezvous with at t, target first. */
export function rendezvousWith(world: World, shipId: ShipId, t: number): ProxRef[];
/** Approaches between a path and a target ref (for drafts and the tools). */
export function approachesOn(
  world: World,
  segments: readonly Segment[],
  target: ProxRef,
  t0: number,
): ApproachInfo[];
```

### `sim/stack.ts`

```ts

export const isFlying = (s: Ship): boolean => s.status === 'coasting';
export const isAlive = (s: Ship): boolean => s.status !== 'destroyed';
export function stackRoot(world: World, shipId: ShipId): Ship;
/** The root, then the members in docking order. */
export function stackMembers(world: World, rootId: ShipId): Ship[];
/** Mass of every member but the root, kg. */
export function stackExtraMass(world: World, rootId: ShipId): number;
export interface StackStats extends ShipStats {
  totalMass: number;
  members: number;
}
export function stackStats(world: World, rootId: ShipId): StackStats;

/** A joins (and roots) the stack of `with` at t; mass-weighted state; anchors for a body. */
export function dock(world: World, shipId: ShipId, withRef: ProxRef, t: number): void;
/** The ship leaves its stack at t on the stack's state, with no impulse (S9-13). */
export function undock(world: World, shipId: ShipId, t: number): void;
```

### `sim/ship.ts` (additions)

```ts
export type ShipStatus = 'coasting' | 'docked' | 'anchored' | 'destroyed';

interface Ship {
  // …
  /** The stack root this ship is docked to, or null (S9-11). */
  dockedTo: ShipId | null;
  /** Its place in the stack's docking order; 0 for a root. */
  dockOrder: number;
  /** For an anchored root: the minor body (S9-14). */
  anchoredTo: BodyId | null;
  /** Dock with the target at the next rendezvous (S9-6). */
  dockArmed: boolean;
}
```

### `sim/events.ts` (additions)

```ts
export type ProximityEvent =
  | { type: 'dock'; shipId: ShipId; with: ProxRef; pairKey: string; pairVersion: string }
  | { type: 'proximity-horizon' };
export const PROXIMITY_RANK = 1;
```

### `planning/types.ts` (additions)

```ts
  | { tool: 'match-velocity'; approach: 'next' | 'closest'; lead: number }
  | { tool: 'fine-tune'; approach: 'next' | 'closest'; distance: number; when: When }
  | { tool: 'intercept-target'; depWithin: number; tofMin: number; tofMax: number; capture: boolean }
```

`ReadoutUnit` gains `'m'` and `'m/s'` for the close-range readouts.

### `game/actions.ts` (additions)

```ts
/** Docks the ship with `with` now, if they are in rendezvous and the ship is alive (S9-1). */
export function dockWith(world: World, shipId: ShipId, withRef: ProxRef): ActionResult;
/** Sets the ship's arming; refused without a ship or minor-body target. */
export function setDockArmed(world: World, shipId: ShipId, armed: boolean): ActionResult;
/** Undocks the ship now (S9-13). */
export function undockShip(world: World, shipId: ShipId): ActionResult;
```

The "active ship only" rule is applied in the UI, as for targets (decision 226). `game/actions.ts` checks the sim rules.

## Tests

### `orbital/approach.test.ts`

1. Two straight-line relative motions with known minima: time and distance exact to 1e-9.
2. Hill–Clohessy–Wiltshire reference: a chaser 2 km behind and 50 m below a target in a circular orbit at **1 AU** (and at 5 AU) around the Sun. Both are propagated with universal variables from heliocentric states. The minima match the HCW solution to **≤ 1 m** in distance and **≤ 1 s** in time over 20 days. This is the "done when" accuracy test, at docking scale and millions of kilometres from the Sun.
3. The same pair in LEO: the minima on each orbit match HCW to ≤ 0.1 m.
4. `separationIntervals`: entry and exit times against HCW; an interval open at `t0`; a pass inside the range but too fast gives no interval; a pass where the speed drops below the limit inside the range starts there.
5. `bandsOverlap` cases; a sieve step too coarse to miss a minimum at 36 samples per orbit (eccentric orbit, e = 0.7).

### `sim/proximity.test.ts`

6. Pairs: same SOI only; band-filtered pairs aren't searched (counted); stack members never pair; a minor body pairs with ships in its parent's SOI, using surface distance.
7. Incremental: changing one ship's plan re-searches only its pairs (count) and the approach lists of ships targeting it.
8. The span: a co-orbiting pair in LEO with a rendezvous 80 orbits ahead is found after the `proximity-horizon` event, at the same time as a direct search.
9. Events: `upcomingEvents` lists each rendezvous start at its predicted time; a `rendezvous` alarm fires there and is rescheduled when the other ship of the pair changes its plan; a `dock` event is stale after a plan edit and runs after a node at the same time.

### `sim/stack.test.ts` and `sim/dockFlow.test.ts`

10. `dock`: flat stacks, re-rooting when docking to a member, mass-weighted state (momentum conserved to 1e-12), members' plans cleared, the root's later nodes kept.
11. `stackStats`: Δv at total mass with the root's engines; `burnPropellant` with `extraMass`.
12. `undock`: both ships have the stack's state exactly; the next root on undocking the root; the pair is in rendezvous at once and stays in it over the whole span; a burn by either ends it at the predicted time.
13. Anchoring: an anchored ship is placed on the body (to 1e-9 km); undock from Bennu; docking into an anchored stack.
14. The impact handler destroys members; a target naming a member resolves to the root.
15. Flow at ×10⁷ (an armed ship): `advanceWorld` docks at the predicted rendezvous start **exactly** (`t` equals the predicted time to the bit); with a `rendezvous` alarm set to pause, the clock pauses at the alarm's time exactly; without one, nothing pauses or notifies.

### `planning/rendezvous.test.ts`

16. Match velocity: after the node, the relative speed is under 1 mm/s and the pair is in rendezvous when the approach was within range.
17. Fine-tune: from a 30 km miss, the approach reaches 200 ± 1 m; for a minor body, measured from its surface; a path through the body is allowed.
18. Intercept target: in LEO with the target 40° ahead, the result's cost is within 2% of a brute-force 400 × 300 grid; with Capture, the arrival is in rendezvous.
19. Refusals: no target, a major-body target, a target in another SOI, a docked ship.

### `game/rendezvous.done.test.ts` (the "done when")

20. Kestrel and a second ship 300 km behind in LEO. Using only the tools (Intercept target with Capture, then Fine-tune, then Match velocity), the plan reaches rendezvous. With the ship armed and the clock at ×10⁷, the docking happens **at the time predicted before warping** (to 1e-6 s), and the stack's orbit is the mass-weighted state.
21. The approach accuracy of test 2, run through `sim/proximity` on two ships' trajectories at 1 AU.

### Other tests

- `game/dockActions.test.ts`: `dockWith` refused out of rendezvous or for a destroyed ship; `setDockArmed` refused without a ship or minor-body target; arming cleared on target change; `undockShip`.
- `render/approachMarkers.test.ts`: CA 1, CA 2, CA min dedup; texts; ✓ Rendezvous; distance from the surface clamped at 0.
- UI: the Target section's approach lines, Dock and the toggle; the Stack section; nested Fleets rows and the Docked filter; Dock in context menus; `D`; the strip's glyphs; the alarm form's Approach, Rendezvous and Dock; the three tool panels.
- `test/smoke/rendezvous.mjs`: spawn Near target, run Match velocity, warp, set a rendezvous alarm, warp, see its notification, Dock, see the nested row and the stack label, Undock, check both are still in rendezvous.

## Acceptance criteria

- Closest approaches between two ships at 1 AU match the HCW reference to 1 m and 1 s (test 2), and to 0.1 m in LEO.
- A docking armed before warping, at ×10⁷, happens at the predicted rendezvous start exactly (test 15, test 20).
- A rendezvous can be planned with the three tools only, from 300 km behind in LEO, and from a heliocentric orbit near Bennu (smoke and test 20).
- Docking is never done without Dock or an armed ship. A rendezvous pauses or notifies only through an alarm the player set.
- A stack flies on the docking ship's engines at the total mass, and its Δv and acceleration are shown. Undock leaves both ships on the same path, in rendezvous.
- Anchoring to an asteroid keeps the stack on the body's rails until Undock.
- Markers CA 1, CA 2 and CA min, and the target's ghost, show on the active ship's path and on the tool draft.
- `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass.

## Suggested order of work

1. `orbital/approach.ts` and the HCW tests (tests 1–5).
2. `sim/stack.ts` and the status change (S9-15): the helpers, then the ~25 call sites, with the compiler and tests green before any docking logic.
3. `sim/proximity.ts`: pairs, screening, spans, approach lists, events; the event ranks.
4. Docking and undocking, arming, the new alarm event types (tests 10–15).
5. `planning/rendezvous.ts` and the tool panels (tests 16–19).
6. Markers, the ghost, the Target and Stack sections, Fleets nesting, the strip, `D`, Near target.
7. The "done when" tests, the smoke test, docs and guides.

## Questions settled after the first draft

The user's answers to the first draft's open questions:

1. **No pause on rendezvous.** The alarm system handles it: `'rendezvous'`, `'dock'` and `'approach'` alarm event types are added (S9-8). Arming (S9-6) stays.
2. **No impacts with minor bodies.** A path through an asteroid is allowed; separation from the surface is clamped at 0 (S9-3, S9-10).
3. **No undock push.** Undocked ships keep the same path and stay in rendezvous until one burns (S9-13, S9-14).
4. **No notifications without an alarm.** A rendezvous between any ships notifies or pauses only if a rendezvous alarm covers it, and there is no default one (S9-8).
5. **The all-pairs search cost** is measured in sprint 10's stress scene. If it is too slow, the fallback is to search pairs with no plan or target only when one of them changes (S9-5).

## Open questions

None at the time of writing.

## Implementation notes

Choices made while building, beyond the decisions above. S9-1 to S9-25 are decisions 338–362 in [decisions.md](../../docs/decisions.md); these are 363–379.

1. **A curvilinear HCW reference.** The approach tests compare with HCW in curvilinear coordinates (radius, arc along, arc across). The Cartesian form puts a 2 km along-track offset ρ²/2R off the orbit (0.3 m in LEO) and drifts by metres an orbit, so it can't be the 0.1 m reference. At 1 AU and 5 AU the minima agree to micrometres and milliseconds over 20 days; in LEO to a few centimetres. The references are in `orbital/hcwTestKit.ts`, shared with test 21.
2. **`separationIntervals`** finds the maximum between consecutive minima by golden sections, so each range crossing is one Brent solve, and samples the speed test 16 times per piece inside the range, refined by Brent.
3. **Pair results** also keep the pair's `minima`, whether it was searched `full` and its `horizon`; `derived.proximity.nextHorizon` is `number | null`.
4. **Approach-list pairs skip the band filter** and the sieve cut (they are searched in full, S9-9), so distant approaches still have markers.
5. **Anchored roots pair** like their body: one window for all time, measured from the body's surface, so a ship can meet and dock with an anchored stack (S9-14).
6. **Arming during a rendezvous docks at once:** the dock event is queued at now.
7. **Undocking an anchored root** takes the whole stack off the body, coasting on its state, rather than leaving its members anchored.
8. **Only flying ships dock:** `dockWith` and arming are refused for a docked, anchored or destroyed ship ("… undock first"), and for a target in the ship's own stack.
9. **Docking with the target clears it,** since it is now in the ship's own stack.
10. **`ReadoutUnit` `'check'`** (1 or 0, ✓ or ✗) for "Rendezvous after the burn", besides `'m'` and `'m/s'`.
11. **Fine-tune's first guess** is Lambert over every revolution count the coast allows (up to 3), the cheapest, or no burn at all if that misses by less.
12. **Intercept target masks arcs through the planet** (`interceptClearance`): in low orbit the cheapest same-SOI M = 0 arc often passes below the surface or the atmosphere. The brute-force comparison of test 18 uses the same mask.
13. **Draft markers aren't pickable** (only the path's are), and with a draft open both ghosts are drawn: the path's and the draft's.
14. **Members are nested under their root across fleets:** in the root's group, whatever the member's own fleet, which is kept for when it undocks.
15. **Dock is hidden in a preview,** since docking happens now.
16. **The same-SOI refusal** reads "(Tern is around Moon)".
17. **The "done when" tool chain** (test 20, `game/rendezvous.done.test.ts`). With Capture, Intercept target alone already arrives in rendezvous (a separate case checks it), leaving Fine-tune and Match velocity nothing to do (after a Fine-tune there, Match velocity's next approach is the kink in the separation at the correction's own burn). So the chain is Intercept target without Capture, Fine-tune to 200 m ten minutes after the departure, then Match velocity at that approach. From 300 km behind Kestrel the armed docking at ×10⁷ happens at the predicted time to the bit, on the mass-weighted state (to 1e-9 km and 1e-12 km/s). The Bennu case (20,000 km behind it and 2 m/s slower) uses the same chain with Match velocity at the closest approach, because the 14-month transfer's correction leaves a 6,000 km pass half-way that "next" would pick; the stack anchors to Bennu at the predicted time.
18. **Test 21** puts two ships on the HCW pair of test 2 at 1 AU around a lone star and reads the chaser's approach list: the minimum (310 m at 2.4 mm/s, a rendezvous) matches the reference to 6 µm and 6 ms.
