# Guide to the `sim/` layer

`src/sim/` is the simulation: the body tree, ships, maneuver nodes and their finite burns, patched-conic trajectories with integrated thrust segments, the sim clock, the event queue, and the `World` that holds them all. It turns the pure math of `orbital/` into things with IDs and a time line. It imports `math/`, `orbital/` and `content/`, and nothing above. Player rules are not here: `game/actions.ts` checks them and then calls into `sim/`.

This guide describes the code as it stands after milestone 1, sprint 11. The design is in [architecture.md](../architecture.md) (see "Simulation core") and the rules in [features.md](../features.md). The code cites decisions as `S<sprint>-<n>` (S3-9 is decision 9 of `planning/sprint-3.md`).

## 1. Architecture

```
World ─┬─ system: BodySystem          bodies on rails (body.ts)
       ├─ clock: Clock                t, warp, resume warp, Drop to ×1 on, warp-to (clock.ts)
       ├─ ships: Record<ShipId, Ship> orbit state, modules, propellant, plan, running burn (ship.ts, maneuver.ts, burn.ts)
       ├─ fleets, alarms              fleets and alarms (fleet.ts, alarms.ts)
       ├─ notifications               fired alarms, newest last (alarms.ts)
       ├─ next…Seq                    ID counters
       └─ derived: Derived            rebuildable, not saved
            ├─ trajectories           ShipId → { segments, version, key }   (trajectory.ts)
            ├─ events                 PQueue<SimEvent>, one pending event per ship (events.ts)
            ├─ trajectoryCache        the last few trajectories per ship, by key
            ├─ cacheStats, alarmStats  counters for the performance stats
            ├─ proximity              pairs, their rendezvous and span horizons (proximity.ts)
            └─ approaches             ShipId → closest approaches to its target (proximity.ts)
```

| File | What it is |
|---|---|
| `body.ts` | `BodySystem` and `Body`: the tree, derived fields, validation, states, frame changes, per-frame positions |
| `ship.ts` | `Ship`, `OrbitState`, `createShip`, `shipStats` (mass, Isp, Δv), `shipStateAt` |
| `stack.ts` | Stacks of docked ships (sprint 9): `isFlying`, `isAlive`, `isBurning`, `stackRoot`, `stackMembers`, `stackStats`, `stackPropulsion`, `dock`, `undock`, `setDockArmed` |
| `maneuver.ts` | `ManeuverNode`, the burn frame, `planBudget`, `budgetAt`, `burnPropellant` |
| `burn.ts` | Finite burns (sprint 11): `ActiveBurn` (`ship.burn`), `burnWindow`, `burnDirection`, `integrateBurn` (a burn into thrust segments), `massAt`, `propellantAt`, `activeBurnOf`, `stopBurn` |
| `trajectory.ts` | `Segment` (`ConicSegment \| ThrustSegment`), `computeTrajectory` (patched conics and burns through a plan), `segmentStateAt`, `trajectoryStateAt`, `trajectoryKey` |
| `events.ts` | `SimEvent`, the `EventRegistry`, `refreshShipDerived`, the ship event handlers |
| `clock.ts` | `Clock`: warp steps, dropping to ×1 and the ×1 toggle, Drop to ×1 on, warp-to easing |
| `world.ts` | `World`, `createWorld`, `addShip`, `advanceWorld` (the frame's sim step), `shipPointAt`, `shipBodyAt` |
| `proximity.ts` | Target pairs of stack roots and minor bodies, rendezvous intervals, approach lists, the `proximity-horizon` and `dock` events (sprint 9; target pairs only since sprint 10) |
| `fleet.ts`, `alarms.ts`, `shipStatus.ts` | Fleets, alarms and their scheduling and notifications, and the Fleets tab's status icons (sprint 6) |
| `upcoming.ts` | A ship's upcoming events from its trajectory, and warp-to stop times |
| `target.ts` | `TargetRef`, `setTarget`, `clearTargetsOf`, `targetPoint`, `targetRelative` (in the pair's common frame), `targetPhase` (sprint 7) |
| `testSystem.ts` | A synthetic star, planet and moon for tests (`sim/` tests may not import `gen/`); `circularSystem` adds an outer planet on circular coplanar orbits for the planning tests |

### How time moves

The sim is **event driven, not stepped**. Between events everything is closed form: bodies from their mean elements, ships from the conic of their current segment, or during a burn from the integrator's samples (computed once, with the trajectory). Once per frame, `render/stages.ts`'s clock stage calls `advanceWorld(world, dtWall, registry)`:

1. `clockTarget(clock, dtWall)` gives the time to aim for: `t + min(dtWall, 0.25 s) × rate`, capped at a warp-to's stop.
2. Every event due before the target is popped in `(time, rank, tieKey, seq)` order (S10-12). `clock.t` is set **exactly** to the event's time and the event is dispatched. Handlers may queue new events, which run in the same frame if due.
3. If a handler asks to drop (a Drop to ×1 on event, or a firing alarm), the warp drops to ×1 (`dropToX1`) with `t` at that event's time, and the frame ends.
4. Otherwise `t` moves to the target. A warp-to that reached its stop is cleared and drops the warp to ×1 there.

There is **no pause in the sim** (S10-1): every call moves `t` on. The game menu stops time by not calling `advanceWorld` at all (the render layer's clock stage is held while it is open).

At most `MAX_EVENTS_PER_FRAME` (256) events run per frame. Because positions are closed-form, a frame at ×10⁷ costs the same as a frame at ×1, and the clock lands on each burn's start and end and each SOI crossing exactly.

### How a ship moves

A ship stores only `orbit: OrbitState`: its state relative to a parent at the start of its current segment (S3-6), and while a burn runs, `burn: ActiveBurn` (S11-6). From that, its plan, its Δv and its propulsion (`stackPropulsion`: mass, thrust, Isp and the stock), `computeTrajectory` predicts its whole path as a list of segments, up to `MAX_SEGMENTS` (5) coasting segments or `HORIZON_CAP` (10 years). A **conic segment** is a conic around one parent, and ends at the earliest of:

- `'impact'`: inbound at the parent's radius plus atmosphere height (closed form);
- `'soi-exit'`: outbound at the parent's SOI radius (closed form);
- `'soi-enter'`: into a major child's SOI (searched with `findSphereEntry`, only for children whose radial band overlaps the ship's and whose belt the path comes near, `arcMayReachBelt`);
- `'thrust-start'`: the start of an enabled node's burn (ties with an SOI change or impact go to the burn);
- `'horizon'`: the cap.

Every enabled node is a **finite burn** (S11-1): the engines at full thrust, half the node's Δv delivered at `node.t` (S11-2), the direction fixed in world axes from the node's Δv in the local frame of the coasting state at `node.t` (the reference state, S11-3), the mass falling linearly. `integrateBurn` (`burn.ts`) integrates it with `orbital/integrate.ts` into one or more **thrust segments**, each ending at `'thrust-end'`, `'soi-exit'`, `'soi-enter'` (the burn continues in the next frame) or `'impact'`. Neither `'thrust-start'` conics nor thrust segments count towards `MAX_SEGMENTS`.

The first segment's end is queued as the ship's one pending event. When it fires, the handler moves the ship's `orbit` to the next segment's start (`transitionState`: a frame change at an SOI event, the burn's start, or a thrust segment's integrated end state) and recomputes. **The prediction and the execution use the same numbers**, so a burn is flown exactly as drawn.

## 2. Common patterns

- **Plain data in the world.** Every type in `World` except `derived` is plain, JSON-safe data (S2-2), and the tests check round trips. No classes, no functions, no `Map`s. `derived` is rebuildable from the rest with `rebuildDerived` (S3-11) and is not saved.
- **Derived, not stored.** Mass, Δv, Isp and thrust come from `shipStats(ship)` on demand (S3-5). `Body.major`, `soiRadius` and `childIds` are derived once by `buildBodySystem` and then stored (S1-10).
- **Refresh after every change.** Any code that changes a ship's orbit, plan, propellant or status must call `refreshShip(world, id)` (or `refreshShipDerived`). That recomputes the trajectory if its key changed, bumps the trajectory's `version`, and re-queues the ship's event.
- **Versioned events.** Each `SimEvent` carries the `trajectoryVersion` it was queued for. Handlers check it with `current(world, e)` and ignore stale events, so replacing a plan never needs to find and cancel old events by hand.
- **A trajectory cache keyed by inputs (S4-8).** `trajectoryKey(ship, dv, propulsion)` writes the status, orbit, enabled nodes, Δv, propulsion (with the stock) and running burn exactly as a string (S11-12). Same key, no recompute. The last `TRAJECTORY_CACHE_SIZE` (4) results per ship are kept, so dragging a node back to where it was is free.
- **Frames through the common ancestor (S1-11).** `bodyStateIn` and `changeFrame` move a state from one body's frame to another through their lowest common ancestor, never through the Sun unless that is the ancestor. A Moon-to-Earth change never adds and subtracts 1.5 × 10⁸ km.
- **Exhaustive switches on segment kinds.** Every consumer of `Segment` switches on `kind` (and of `SegmentEnd` on the end) with an `assertNever` default, which is how sprint 11's thrust segments found every place that needed them. Code that wants a conic's `r0`/`v0` narrows with `isConic`, or reads `segmentStart(seg)` or `segmentStateAt`.
- **A burn's numbers are frozen once it runs.** A trajectory that starts inside a burn continues it from `ship.burn` (S11-6), never from the plan, and the node stays in the plan until `burn-end`, left out of the flown nodes. While a burn runs, `orbit` and `propellant` are both at `orbit.t`: anything that re-bases a burning ship (an SOI change, Stop burn) sets the stock with `propellantAt` too (S11-41).
- **Handlers are registered, not imported.** `sim/` dispatches events through an `EventRegistry` passed into `advanceWorld`, so it never imports a higher layer, and there is no module-level state. `store/useWorld.ts` creates the registry and calls `registerShipHandlers`.
- **Content as a default parameter.** `createShip`, `shipStats`, `planBudget` and `burnPropellant` take a `Registry` that defaults to the game content, so tests can pass a synthetic one.

## 3. Key files and core functions

### `body.ts`

- Types: `BodyId`, `BodyClass` (`'star' | 'planet' | 'dwarf-planet' | 'moon'`), `BodyRotation` (pole, `w0`, `wRate`), `BodyInput` (what a generator supplies: `mu`, `radius`, `atmosphereHeight`, `orbit?`, `rotation?`), `Body` (adds `major`, `soiRadius?`, `childIds`), `BodySystem { epochJd, rootId, bodies }`.
- **`buildBodySystem(epochJd, inputs)`**: derives `major` (mass ≥ `MAJOR_MASS_THRESHOLD_KG`, 1e19 kg, or the root), the Laplace `soiRadius` of major bodies and `childIds` (by semi-major axis), then validates and throws listing every error. `validateBodySystem` returns the errors instead: one star root, positive `mu` and radius, no cycles, periapsis above the parent and apoapsis inside its SOI, and `childIds` matching the parent links.
- Queries: `getBody` (throws on an unknown ID), `bodyMass`, `soiRadiusOf` (Infinity for the root, 0 for a minor body), `majorChildren`, `ancestors`, `commonAncestor`.
- States: `bodyLocalState(sys, id, t)` (relative to the parent), `bodyWorldState` (heliocentric), **`bodyStateIn(sys, id, frameId, t)`** and **`changeFrame(sys, s, fromId, toId, t)`**.
- Per frame: `bodyOrder(sys)` (depth first, parents before children: the index order of the map's buffers) and **`bodyWorldPositionsInto(sys, order, t, out)`**, one Kepler solve per body and no allocation.
- Rotation: `bodyPole(b)` and `rotationAngle(b, t)`.

### `ship.ts`

- `OrbitState { parentId, t, r, v }`. The parent must be a major body.
- `Ship`: `id`, `seq` (creation order, palette), `name`, `designId` (display only), `backboneId`, `modules` (copied from the design), `payload`, `propellant` (kg per resource), `status` (`'coasting' | 'docked' | 'anchored' | 'destroyed'`), `destroyedAt?`, `orbit`, `plan` (nodes sorted by time), `fleetId`, `target`, the stack fields `dockedTo` (the root, or null), `dockOrder`, `anchoredTo` (a minor body, for an anchored root) and `dockArmed` (S9-6, S9-11, S9-14), and `burn` (the running burn, or null; S11-6).
- `createShip(id, seq, name, design, orbit, reg?)`: copies the design and fills the tanks.
- **`shipStats(ship, reg?)`**: dry, propellant and wet mass, limits, the engines, combined thrust, combined Isp (ΣF / Σ(F/Isp)), the propellant `mixture`, the usable propellant (limited by the scarcest resource at that mixture), Δv by the rocket equation, and acceleration. Every engine fires together (S3-5).
- `shipStateAt(sys, ship, t)`: propagates `ship.orbit` to `t`, ignoring segments. Most code wants `shipPointAt` instead (below).

### `stack.ts`

- Stacks are flat (S9-11): a member has status `'docked'` and `dockedTo` naming the root; the root has `dockedTo: null` and is `'coasting'`, or `'anchored'` to a minor body (S9-14). Only a coasting ship has a trajectory, a plan and events.
- **Don't compare `status` directly.** A burning ship is still `'coasting'` (S11-5): `isBurning(world, id)` says whether its stack's root has a running burn, and `burnEndAt(world, id, t)` gives the end of the burn it is in at `t` on its path (armed docks wait for it, S11-43). `isFlying(ship)` (coasting: has a trajectory, can plan) and `isAlive(ship)` (not destroyed: can be shown, selected, targeted and made active) are the two questions code asks; `isAliveId(world, id)` also checks the ship exists, and `notFlyingReason(world, ship)` is the refusal text ("Tern is docked to Kestrel: undock to plan").
- `stackRoot(world, id)` (the ship itself unless docked) and `stackMembers(world, id)` (the root, then members by `dockOrder`).
- **`stackStats(world, id)`** (S9-12): the root's engines, Isp, mixture and usable propellant, with Δv and acceleration at `totalMass` (Σ `wetMass`); for a lone ship, exactly `shipStats`. `stackExtraMass(world, id)` is the members' mass, passed to `planBudget`, `budgetAt` and `burnPropellant`. **`stackPropulsion(world, rootId)`** gives the trajectory's `Propulsion`: total mass, thrust, Isp and the `stock` (the root's dry mass, the members' wet masses, the root's propellant and mixture), so the mass after each burn is re-summed as execution will (S11-55).
- **`dock(world, shipId, withRef, t)`** (S9-11, S9-14): the ship (a coasting root) roots the joined stack. With a ship (any member: its whole stack joins, after the ship's own members, in order), the ship's orbit becomes the mass-weighted state of the two stacks at `t` and its nodes after `t` are kept. With a minor body, or with a stack anchored to one, the ship becomes the `'anchored'` root (`anchoredTo`) on the body's state, and its plan is dropped. Members' plans and their plan-item alarms are deleted, arming is cleared, and every ship is refreshed. The sim assumes valid input; `game/actions.ts` checks.
- **`undock(world, shipId, t)`** (S9-13, S9-14), no impulse: a member leaves with an empty plan; a coasting root leaves with its plan, and the first-docked member roots the rest; an anchored root takes the whole stack off its body, coasting. Every ship involved is placed on the stack's state at `t` (a coasting root is rebased there too), so the paths are identical and the pair is in rendezvous until one burns. `isDocked(world, id)` says whether a ship can undock.
- `setDockArmed(world, id, armed)` (S9-6) re-queues the dock events. Arming is also cleared by `setTarget` on a new target (or none), `clearTargetsOf`, docking, undocking and destruction.

### `proximity.ts`

- The objects (S9-3) are **stack roots** and **minor bodies**, as `ProxRef` (`{ kind: 'ship' | 'body'; id }`). A coasting root's windows are its segments; a minor body has one window around its parent for all time, and so has an anchored root, measured from its body's surface. **Only target pairs** exist (S10-30 in sprint 10): a ship's stack root with its target object (`wantedPairs`), whichever side targets. A pair needs at least one coasting ship. Docked members never pair; a ref naming one goes through its root (`pairOf`).
- **The search (S9-4):** for each window where both are around the same parent, `closestApproaches` (every minimum refined) with a step of the shorter period / `APPROACH_SAMPLES_PER_ORBIT` and `separationIntervals`, on the two states subtracted in that parent's frame. A rendezvous running across a window boundary is merged; one already in progress when the pair was searched has `startsInside`. Identical paths give one rendezvous over the whole span and no minima.
- **The span (S9-5, grid-anchored since S10-11):** the sieve samples sit at `w.t0 + k·h` from each window's own start, and the spans are fixed blocks of `APPROACH_MAX_STEPS` steps from that start. A search at now covers the whole block holding now and keeps the results from now on (a rendezvous in progress starts at now with `startsInside`), so results don't depend on when the search ran, and a reload finds the same numbers. A window running past its block end sets the pair's `horizon` (a block end), and one `proximity-horizon` event (rank `PROXIMITY_RANK` = 1, after alarms and ship events) at the earliest horizon searches those pairs again (`searchExpiredPairs`). Closed segments are sampled with `ellipticPropagator` (`orbital/propagate.ts`), and the windows are memoised by segment and body (a pure cache).
- **Incremental:** `refreshShipDerived` calls **`refreshProximity(world, id)`** when the trajectory changed: only that object's pairs whose `version` (both trajectory versions) changed are searched again. `refreshShip(world, id, { proximity: 'target' })` searches only the ship–target pair (for a node drag); call `refreshProximity(world, id)` when the drag ends. There is at most one pair per ship, so no band or orbit filter is needed and every search is full (S10-30). `rebuildDerived` skips the per-ship searches and calls **`rebuildProximity`** once. `setTarget`, `clearTargetsOf`, `dock` and `undock` call **`refreshApproaches`**, which adds and drops pairs to match the targets (`syncPairs`). `stats` counts pair searches and sieved windows.
- **Approach lists (S9-9):** a ship targeting a ship or a minor body has `derived.approaches[id]`: every minimum of the pair, with the distance from a body's surface clamped at 0, `speed`, `parentId` and `rendezvous`. `setTarget` and `clearTargetsOf` update it (`refreshApproaches`). `approachesFor(world, id)` drops the past ones; `approachesOn(world, segments, target, t0)` runs the same search on any path (drafts and tools).
- Queries: `rendezvousAt(world, a, b, t)` and `rendezvousTarget(world, shipId, t)` (the target, if in rendezvous now), `isTargetObject`; `stackRendezvous(world, id)` (every rendezvous of the ship's stack's target pairs, for `upcoming.ts`); `proxName`, `isMinorBody`, `targetObject`.
- **Docking (S9-6, S9-7):** `nextDock(world, id)` is an armed ship's docking: the start of its next rendezvous with its target, or now if one is in progress. One `dock` event per armed ship (`{ shipId, with, pairKey, pairVersion }`, rank `PROXIMITY_RANK`, so after a node at the same time) is queued at that time; the handler docks exactly then, and ignores the event if the pair's version changed or the docking moved.
- **After every update** (`refreshProximity`, `refreshApproaches`, `searchExpiredPairs`; `rebuildProximity` leaves the alarms to `rebuildDerived`), the dock events are re-queued and `scheduleShipAlarms` re-runs for each ship whose rendezvous list (on either side of a pair) or approach list changed, and for armed ships (S9-8).

### `maneuver.ts`

- `ManeuverNode { id, t, enabled, dv: LocalDv }` (no `execution` since sprint 11): a finite burn whose `dv` is the Δv the engines deliver, in the local orbital frame of the reference state, the coasting state at `t` (S4-2, S11-3), and whose `t` is when half of it has been delivered (S11-2). Node IDs are `node-<n>`, unique across ships, from `world.nextNodeSeq`. `MAX_NODES` is 16 and `MIN_NODE_LEAD` 1 s.
- `nodeBasis(sys, parentId, pre)` gives the burn frame; `fallbackPole` is the parent's spin pole or the ecliptic's, for a radial state.
- `nodeDvVector(sys, parentId, pre, dv, dvApplied)` gives the world Δv vector scaled to the applied magnitude (the burn's direction comes from it). `applyNode` gives the post-burn state of an impulsive (planning-only) node.
- **Over budget (S4-4):** the trajectory spends the ship's Δv node by node, and a node asking for more than is left gets what is left. The burn's thrust segments record `dvApplied`.
- **`planBudget(ship, traj, extraMass?)`** (`extraMass`: the rest of the stack, kg, S9-12): for each node, whether it is reached, Δv requested and applied, `overBudget`, mass before, propellant used, burn duration at full thrust, `burn` (its start and end on the trajectory and whether it started `late`) and `running`; and the plan's totals (`dvPlanned`, `dvAvailable`, `dvLeft`). A running burn spends what is left of it (S11-48). The inspector's Plan section shows it.
- `burnPropellant(ship, dv, extraMass?)`: the propellant of a burn at the engines' mixture and the stack's mass, never more than is usable. `budgetAt(ship, budget, t, extraMass?)` (the inspector in preview) spends each burn's propellant linearly over its window (S11-84).

### `trajectory.ts`

- `ConicSegment { kind: 'conic', parentId, r0, v0, tStart, tEnd, endEvent: ConicEnd, endTargetId?, endNodeId? }` and `ThrustSegment { kind: 'thrust', parentId, tStart, tEnd, endEvent: ThrustEnd, endTargetId?, nodeId, burnStart, burnEnd, dir, thrust, m0, mdot, dvApplied, ref?, late?, samples }` (S11-7); `Segment` is their union, `isConic` and `isThrust` narrow, and `segmentStart(seg)` is a segment's first state. `samples` is a `Float64Array` of `[t, r, v, a]` per integrator step (stride `SAMPLE_STRIDE`, 10), at least 16 intervals a segment; `ref` (the reference state at `node.t`) and `late` are on a burn's first segment only. `Trajectory { segments, version, key }`.
- **`computeTrajectory(sys, start, { plan, dvAvailable, propulsion, burn, impulsive, maxSegments, horizonCap })`**: the prediction described above. Every enabled node in the plan is flown, in `t` order (S11-31); without `propulsion` none is reached. `burn` is the ship's running burn, continued from its frozen numbers. A burn that would start before the previous one's end or the trajectory's start starts late, keeping its duration (S11-11). A zero burn is a zero-length thrust segment, so every reached node has the same shape (S11-32). `impulsive` (planning only) lists nodes applied as an instant Δv at `node.t`. After each burn the mass and Δv are re-summed from `propulsion.stock` (S11-55). Deterministic.
- `segmentStateAt(sys, seg, t)`: the state in the segment's parent frame; on a thrust segment, a binary search of the samples and `hermite5`.
- **`trajectoryStateAt(sys, segments, t)`** gives a `TrajectoryPoint { segmentIndex, parentId, state }`: the state at any `t` on the path, from the right segment (the later one at a boundary). `null` outside the path.
- `transitionState(sys, seg)`: the next segment's start state (a thrust segment's last sample, exactly), or `null` after an impact or the horizon. `burnSegment(segments, nodeId)` and `afterBurnIndex` find a node's burn and what follows it.
- `trajectoryKey(ship, dv, propulsion)`: the cache key, with the propulsion and the running burn (S11-12).

### `burn.ts`

- **`ActiveBurn`** (`ship.burn`, saved): the node, `tStart`, `tEnd`, `dir`, `thrust`, `mdot`, `m0`, `dvApplied`, and the root's `propellant0` and `mixture` at ignition (S11-6). **`BurnPlan`**: one burn as `integrateBurn` flies it.
- **`burnWindow(nodeT, dv, mass, propulsion)`**: `{ tStart, tEnd, duration, mdot, lead }`, with `lead` = t½, the time from the start until half the Δv is delivered, `D/(1 + e^(−Δv/2ve))` (S11-2, S11-59); `burnLead(D, m0, ṁ)` the same from a segment's numbers. `massFlow(p)` is `ṁ`.
- `burnDirection(sys, parentId, ref, dv)`: the unit direction in world axes from the reference state (S11-3).
- **`integrateBurn(sys, start, plan)`**: the thrust segments of a burn from `start` (at or inside it) to its end or an end event: impact, SOI exit (not within `MIN_SEGMENT_S` of a start on that boundary) and SOI entry into each child the burn can reach, with the step capped so an entry can't be stepped over (S11-9, S11-37). Ties: thrust-end, impact, exit, entry. A piece under 1 µs is a point (S11-50).
- `massAt(seg, t)`, `propellantAt(burn, t)` (the ignition stock less `ṁ·(t − tStart)` at the mixture, clamped as `burnPropellant` does), `stockMass`, `usablePropellant`.
- `activeBurnOf(...)` freezes a predicted burn at ignition. **`stopBurn(world, shipId, t)`** (S11-14): re-bases the orbit from the thrust segment at `t`, sets the propellant, clears `ship.burn`; the caller removes the node and its alarms.

### `events.ts`

- `SimEvent`: the ship events `'soi-change' | 'impact' | 'trajectory-horizon' | 'burn-start' | 'burn-end'`, each with `shipId` and `trajectoryVersion` (and `nodeId` for the burn events; `isShipEvent` tells them apart; S11-15); `'alarm'`; and `'proximity-horizon'` and `'dock'` (sprint 9), handled by `registerProximityHandlers`.
- `createEventRegistry()`, `on(reg, type, handler)`, `dispatch(reg, world, e)`. A handler returns `{ drop: 'event' | 'alarm' }` to drop the warp to ×1 and end the frame at its event (S10-2).
- **Tie keys (S10-12):** every push gives a tie key (`ship:<seq>`, `alarm:<alarmSeq>:<shipSeq>`, `dock:<shipSeq>`, `horizon`), so events at the same time and rank run in an order fixed by the world, and a rebuilt queue pops the same way.
- **`refreshShipDerived(world, shipId)`**: the single place a trajectory is (re)computed: compare the key, take the cache or compute, bump the version, and `queueShipEvent` (always segment 0's end). A root's Δv is `stackStats(world, id).dv`, its propulsion `stackPropulsion`, and its running burn `ship.burn`; a ship that isn't flying gets no segments. **`trialTrajectory(world, shipId, plan)`** computes a trajectory for an edited plan through the same cache, without storing it (the burn rules, S11-45).
- **`registerShipHandlers(reg)`**: the handlers. SOI change moves the orbit into the next frame (inside a burn, setting the stock to that time). Impact marks the ship and the rest of its stack destroyed and clears their plans. `burn-start` freezes `ship.burn` from the predicted first thrust segment and re-bases at the burn's start (a zero burn is executed at once, S11-42). `burn-end` sets the propellant from `propellantAt`, removes the node and its alarms, clears the burn and re-bases on the integrated end state. Horizon restarts the trajectory from the current state, so a long coast is predicted ten years at a time. Each drops to ×1 according to `clock.dropOn` (`'node'` drops at `burn-start`).

### `clock.ts`

- `Clock { t, warpIndex, resumeWarpIndex, dropOn, warpTo }` (S10-1 to S10-4). There is no `paused`: the clock always runs at a warp step. `WARP_STEPS` are ×1 to ×10⁷ in powers of ten. `MAX_FRAME_DT` is 0.25 s of wall time.
- `DroppableEvent` (`'node' | 'soi-change' | 'impact'`; `'node'` is a burn's start, "Burn start", S11-16) and `DEFAULT_DROP_ON` (burn starts only) (S4-7, S10-2).
- **`dropToX1(c)`** drops to ×1, storing the warp it came from (if above ×1) in `resumeWarpIndex`, and cancels a warp-to. **`toggleX1(c)`** is Space: above ×1 (or during a warp-to) it drops; at ×1 it returns to `resumeWarpIndex`, or ×10 (`DEFAULT_RESUME_WARP_INDEX`) if that is 0.
- **Warp-to (S5-3):** a `WarpTo { t, kind, shipId, label }` overrides the rate with `warpToRate(remaining)`, which eases into the stop over `WARP_TO_EASE` (0.1 s of wall time) and never drops below ×100. `WARP_TO_NODE_LEAD` is 60 s before the burn's start. Its arrival drops to ×1 exactly at the stop (S10-2); changing the warp or a drop cancels it.
- Functions: `createClock`, `warpStep`, `warpRate`, `clockTarget`, `advanceClock`, `setWarpIndex`, `warpUp`, `warpDown`, `dropToX1`, `toggleX1`, `startWarpTo`, `cancelWarpTo`. They mutate the clock in place.

### `world.ts`

- `World` and `Derived` (above); `createWorld(system, t)`, `addShip(world, ship)`, `refreshShip`, `rebuildDerived`.
- **`advanceWorld(world, dtWall, reg)`** returns `{ events, dropped }`, where `dropped` is `'event'`, `'alarm'`, `'arrival'` or null (S10-2). The render layer bumps the store version when anything happened.
- **`shipPointAt(world, shipId, t, out?)`**: a coasting ship's state at any `t` from its trajectory (S5-10), with the right parent after nodes and SOI changes. This is how the map places ships, both now and in a preview. A docked member gets its root's point, and an anchored root its minor body's state in the body's parent frame (`segmentIndex` −1). `null` for a destroyed ship, or if the path doesn't reach `t`.
- `shipBodyAt(world, shipId, t)`: the body a ship is drawn around at `t`, including the body it hit or will hit.

### `upcoming.ts`

- **`upcomingEvents(world, shipId)`** gives `{ events, horizon }`: the segment ends after now (`'burn-start'` and `'burn-end'` with `nodeId`, `nodeT`, `nodeNumber`, `burnStart` and `burnEnd`; SOI entries and exits, impacts) plus disabled nodes inside the path (a `'burn-start'` at `node.t`, `enabled: false`), in time order (S5-2, S11-24, S11-46); and from proximity (S9-24), `'approach'` (the target's next closest approach, with `distance`), `'rendezvous'` (each rendezvous start of the ship's stack's target pairs, with `tEnd`) and `'dock'` (an armed docking), each with `with` and `withName`. The timeline strip and the ship inspector show them, and alarms take their occurrences from them.
- `warpStopTime(e)` (a burn's start minus the lead, else the event's time), `isBurnEvent(e)`, `nextWarpStop(world, shipId | null)` (the earliest stop at least `MIN_WARP_TO` away, for one ship or all), and `eventLabel(sys, e)` ("Moon SOI entry", "Burn start · node 2", "Rendezvous with Tern") and `alarmEventLabel` ("Burn for node 2 starts").

## 4. Testing

`sim/` tests use `testSystem.ts`'s `syntheticSystem()`: a star, an Earth-like planet and a circular moon in the planet's plane, so tests can aim at the moon in closed form. They cover:

- the body tree: building, every validation error, exact sums up the tree, frame changes through the common ancestor (bitwise), velocities against finite differences, and JSON round trips;
- ship stats by hand, mixed engines, and the scarcer-propellant limit;
- trajectories: one horizon segment for a closed orbit, escapes, a moon transfer and flyby, continuity at every boundary, and plans with nodes;
- burns (sprint 11): `burn.test.ts` (the window against `planBudget`'s spend, half the Δv at the node), `thrustTrajectory.test.ts` (a burn's segments, gravity losses shrinking with thrust, a burn crossing an SOI boundary, impact, late starts, a running burn, the key, zero burns) and `burnExecution.test.ts` (burns flown at ×10⁷ to the predicted state number for number, Stop burn, later burns' masses before, during and after a burn);
- events: exact event times, insertion order at equal times, events queued by handlers, the per-frame cap;
- burn execution matching the prediction (including at ×10⁷), drops to ×1, stale events, and the trajectory cache;
- time control: the clock stopping exactly at a node at every warp, `toggleX1` and `dropToX1`, warp-to easing and its arrival at ×1, and no state in which `t` stops advancing;
- determinism for saves (sprint 10): tie keys ordering equal times, and the same pair searched at different times within a block giving the same results number by number. The save round trip itself is tested in `game/` (`reload.done.test.ts`);
- proximity, stacks and docking (sprint 9): `proximity.test.ts`, `stack.test.ts` (docking, undocking, anchoring) and `dockFlow.test.ts` (an armed docking at ×10⁷ exactly at the predicted time; rendezvous, approach and dock alarms). `alarmTestKit.ts` has `circular` orbits and `rockWorld` (a 5 km minor body in low orbit).

The real-system flights (a hand-flown lunar mission with finite burns, and the Heavy Tanker's with tools) are in `game/finiteBurns.done.test.ts` and `gen/lunarMission.test.ts`.

## 5. Recipes

**A new ship mechanism that changes its orbit or plan:** change the plain data, then call `refreshShip(world, id)`. Don't edit `world.derived` by hand.

**A new segment end:** add it to `ConicEnd` or `ThrustEnd`, find it in `findSegmentEnd`, and follow the compiler through the `assertNever` switches: `nextParent`, `eventTypeFor` in `events.ts`, `kindOf` in `upcoming.ts`, and the render and UI code that switches on ends.

**A new event type:** add it to `SimEvent`, map a segment end to it in `eventTypeFor`, and register a handler (in `registerShipHandlers`, or a new `register…` function that `store/useWorld.ts` calls). Check `current(world, e)` first, and refresh the ship at the end. If the player can drop to ×1 on it, add it to `DroppableEvent`. Give its pushes a tie key fixed by the world, not by history (S10-12), or a reload may run it in another order.

**A new piece of world state:** keep it plain data, add it to `createWorld`, and decide whether it is saved or derived. Derived data goes in `Derived` and must be rebuildable by `rebuildDerived`. Saved data changes the save's shape: `game/save.schema.test.ts` then fails until `SAVE_VERSION` is bumped and `save.schema.json` updated (S10-7).
