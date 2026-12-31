# Beyond patched conics: options for orbital motion

Research notes, December 2026. Nothing here is decided or scheduled. It records a study of what it would take to move from patched conics to a richer model of orbital motion, so that Lagrange points, close binary stars and twin planets could be flown.

The cost figures are estimates from step counts, not measurements. The assumptions are at the end. The one measured result is the survey of generated moons under "Which bodies are a pair".

## The question

Today bodies are on rails, coasting ships follow patched conics, and burns are integrated. Three things can't be done in that model:

- **Lagrange points.** Dropped by decision 298, since patched conics can't reproduce them.
- **Close binary stars.** A ship near the pair would circle an empty point.
- **Twin planets** of similar mass, such as Pluto and Charon. The larger body should visibly move, and flight between the two is wrong.

## The options considered

| Step | Bodies | Ships | Status |
|---|---|---|---|
| 0. Today | Kepler rails round the parent; the root star fixed | Patched conics, burns integrated | Current |
| 1. Barycentric rails only | A pair orbits a massless barycentre, itself on rails | Patched conics still | Ruled out as an endpoint |
| 2. Three-body zones | As step 1 | Integrated under both bodies near a designated pair; conics elsewhere | **Possible** |
| 3. Integration everywhere but close to a body | As step 1 | Integrated under the star and every heavy body; conics only deep in a body's well | **Possible** |
| 4. Full n-body | Integrated, or precomputed into an ephemeris | As step 3 | Ruled out |

**Why step 1 is ruled out as an endpoint.** It puts twins and binaries in the right places but leaves ship flight between them wrong, and gives no Lagrange points. The aim is a whole system that can be flown with reasonable realism. Its barycentres are still needed: they are the first stage of both step 2 and step 3.

**Why step 4 is ruled out.**

- A body's position at a time is no longer a formula. The clock, the event queue, ×10⁷ time warp and "a reloaded game has the same future" all rely on that.
- Generated systems are not guaranteed to be stable over long times (`npm run orbits` exists to find the ones that come apart).
- A precomputed ephemeris would put bodies back on rails, but buys no gameplay.

**Bodies stay on rails in steps 2 and 3.** Ships have no mass, so "rails for bodies, integration for ships" is exactly the restricted problem. Nothing is inconsistent.

## What steps 2 and 3 share

Both need the same foundations. The difference between them is where the boundary between conic and integrated flight sits.

### An integrated coast

Once two pulls on a ship are of similar size, there is no conic to follow and no formula for the path. The coast has to be integrated numerically. Nothing found in this study gets round that.

The code is close to ready for it. A thrust segment is already integrated (Dormand–Prince 5(4), stored samples, Hermite interpolation, event functions for impact and sphere-of-influence changes). An integrated coast is that with zero thrust and more gravity terms. Every consumer switches on the segment kind exhaustively, so the compiler lists what must handle a new kind.

### Conics stay close to a body

Neither step can integrate everything. A ship in a 90-minute orbit makes about 1,850 revolutions per second of wall time at ×10⁷, which is more compute than one core has, at any tolerance. Its ten-year prediction would be 58,000 revolutions.

So both steps keep conics where one body dominates. Cost follows the number of revolutions, not the number of years: a 20-year coast to an outer planet is less than one revolution and costs under a millisecond.

### Variable time steps

The integrator already chooses each step from its own error estimate, so steps are short near periapsis and long far out. On a sparse coast the limit on step length is encounter detection, not accuracy: a step must not jump over a sphere of influence.

The result need not be exact to real physics. A ship flies its stored prediction, so plan and flight agree at any tolerance. Three properties matter instead:

- **Reasonable.** Loosening the tolerance from 1e-11 to about 1e-7 cuts steps roughly sixfold. The limit is ships parked for thousands of revolutions, where a loose tolerance lets the orbit visibly spiral.
- **Consistent** (the same result whenever the integration starts). The step sequence depends on the start, so two starts on one path differ by about the tolerance, and a close flyby or a three-body region amplifies that. **Rule: an integrated coast always restarts from its recorded start state, never from a point part-way along**, as a running burn's numbers are frozen today.
- **Coherent** (responds smoothly to changed inputs). The result is slightly noisy, because a small change can add or drop a step. The planning tools correct burns by measuring how the arrival moves, so the noise must stay below their precision. An arrival periapsis good to 10 km at Neptune's distance is two parts in a billion, so paths that feed the tools need a tolerance near 1e-9.

### Barycentres

A pair orbits a massless point that is itself on rails. The root of the system can no longer be assumed to be a star fixed at the origin, and a pair's two orbits are derived from each other, not independent.

### Which bodies are a pair

**Proposed rule: a body and its parent are a pair when the body's mass is at least 0.3% of the parent's.** At that ratio the region where both pulls matter (the smaller body's Hill sphere) is about a tenth of the distance between them.

| Real pair | Mass ratio | Pair? |
|---|---|---|
| Pluto–Charon | 12% | Yes |
| Earth–Moon | 1.2% | Yes |
| Sun–Jupiter | 0.1% | No |
| Saturn–Titan | 0.02% | No |
| Jupiter–Ganymede | 0.008% | No |

Measured over 400 generated systems (`seed-1` to `seed-400`, about 4,400 moons, generator as of sprint 16c):

| Threshold | Systems with a qualifying moon |
|---|---|
| 0.1% | 215 |
| 0.3% | 214 |
| 1% | 117 |
| 5% | 0 |

- Almost no moon falls between 0.1% and 0.3%, so the threshold separates the heavy moons from the rest cleanly. (Probably the giant-impact moons; their origin was not checked.)
- About half of systems get one such pair. The heaviest seen was 2.9%.
- No planet had two qualifying moons, so zones round one planet don't overlap.
- Nothing reaches 5%: the generator makes no twins. Those would be new generator work.
- 79 of the 400 systems have a companion star, and all would probably qualify. See "Open decisions".

### What the planning tools become

A maneuver node (a time, and a Δv in the local prograde, normal and radial directions) does not depend on the gravity model, so the node interface is unchanged.

The tools' closed-form answers (Hohmann, Lambert, change of apsis) are two-body solutions. Where the path is integrated they become first guesses, corrected by Newton's method on the real path. The tools already work this way for finite burns and for Lambert arrivals.

## Step 2: three-body zones

### What it is

Round each pair there is a zone. Inside it a coasting ship is integrated under both bodies. Everywhere else is patched conics, as today.

The zone is a shell:

- **Close to each body of the pair:** conic, where the other body's pull is small (roughly the inner third of its Hill sphere).
- **Between and around the pair:** integrated, out to about three separations.
- **Beyond that:** conic round the pair's combined mass.

### Advantages

- **Twin planets and close binaries can be flown honestly.**
- **L1 and L2 of each pair exist** without anything being added: a ship lingers there, then leaves.
- **Low-energy paths appear.** A ship with just enough energy can drift through the neck between the bodies from one to the other, or be captured for a few laps and leave again.
- **Orbits round L1 and L2 exist** (halo orbits). They are unstable: for Earth–Moon a small error grows by a factor of e every day or two, so an unattended one lasts a lap or a few. Holding one costs metres per second a year.
- **Some orbits last unattended:** wide retrograde orbits round the smaller body, and the near-rectilinear halo orbits planned for the lunar Gateway. Both are natural places for a station.
- **Nothing changes where there is no pair.** A system without one costs the same as today, and tools outside zones stay exact.
- **A ship crosses a model boundary rarely**, only at a pair.

### Limitations

- **No L4, L5 or L3.** Those lie along the whole orbit, outside any zone.
- **No star–planet Lagrange points.** Sun–Jupiter is below the threshold, and the zone would be vast.
- **No perturbations elsewhere:** planets don't disturb a cruising ship, and a companion star doesn't pull on the inner system.
- **Small moons are untouched.** Jupiter's four large moons are all far below 0.3%, so the Jovian system stays patched conics. Flyby tours work; the moons' own L1 and L2 (10,000 to 50,000 km out) and the instability of high orbits round a moon are missing.
- **Two regimes to maintain**, with a small jump in the force at each zone edge. The zone must be large enough that the jump is negligible.
- **Paths in a zone are chaotic,** so the restart rule above is essential.

### Runtime cost against today

| Situation | Today | Step 2 |
|---|---|---|
| System with no pair | Baseline | Same |
| Ship outside every zone | Baseline | Same, plus one more boundary to test near a pair |
| Trajectory crossing a zone | 0.1–1 ms | 0.5–5 ms more for that ship |
| Ship parked in a zone, prediction capped at 20 revolutions | — | 8–40 ms per recompute, under 1 MB |
| Parked in a zone at ×10⁷ | No cost | 3–40 ms of compute per second per ship; several times more just outside a body's conic region, where orbits are short |
| Planning tool whose path crosses a zone | About 30 ms | About 200 ms |
| Loading a save | Conics rebuilt at once | Integrated coasts re-integrated, or read from a larger save |

The case that needs a rule is many ships parked in one zone at full warp: ten are fine, a hundred are not. A ten-year prediction in a zone is also too much (0.2–1 s and 5–23 MB for Pluto–Charon), so predictions there are capped in revolutions.

### Build cost

A guess of three to four sprints, with the generator's twins and close binaries on top.

- **The solar-system model: moderate.** Barycentres, derived pair orbits, a root that need not be a star. About 27 files mention the root, most in the map and the interface. The save version is bumped.
- **The integrator: small.** A second gravity term and the pair's positions on rails.
- **Trajectories: moderate.** A third segment kind, zone entry and exit as events, a prediction length in revolutions.
- **Everything that reads segments: the bulk.** Eighteen files, about 7,700 lines. Most already handle sampled thrust segments. The hard ones are closest approach and docking inside a zone, and apsides found by search, not by formula.
- **Planning tools: moderate.** Correction on the integrated path; a tool whose goal assumes a closed orbit needs a defined meaning in a zone, or a plain refusal.
- **Map and interface: small to moderate.** Showing a barycentre and the pair's paths round it, marking orbital elements in a zone as momentary, and a view that rotates with the pair (paths near a Lagrange point can't be read otherwise).
- **Generator: separate.** Twins, close binaries, and keeping other bodies out of zones.

### Outline of an approach

1. **Barycentres.** Add massless parent points to the body tree, with the pair rule and its validation. Convert Pluto–Charon and Earth–Moon in the real system. Ships still fly patched conics; this stage can ship alone.
2. **The integrated coast segment.** Zero-thrust integration under two bodies in the pair's frame, with the restart rule, a coast tolerance chosen by experiment, and a revolution cap. Tested against known results: the Lagrange points' positions, and the conserved quantity of the circular problem (the Jacobi constant).
3. **Zones.** Define the shell by the ratio of the two pulls, tune its edges so the jump is negligible, and add entry and exit events. Generated pairs are kept on circular orbits, which is realistic for tidally locked twins and very close binaries and makes exact repeating orbits possible.
4. **The readers.** Take each segment consumer in turn: drawing, upcoming events, closest approach and docking, alarms. Add a zone scene to the performance checks.
5. **The tools.** Run each tool's correction on the integrated path. Define or refuse the tools that assume a closed orbit.
6. **The rotating view** of a pair.
7. **The generator:** twins and close binaries.

## Step 3: integration everywhere but close to a body

### What it is

The boundary moves outward. A ship is integrated wherever more than one body matters, which is most of interplanetary space, under the star and every heavy body in its frame. Conics remain only deep inside a body's well.

It is not a single regime. A true one would mean capping time warp while any ship is in a low orbit, or cutting predictions there to a few revolutions. With 100 ships and ×10⁷ as design targets, that trade does not look worth it.

### Advantages

Everything in step 2, and:

- **L4 and L5**, and Trojan orbits round them.
- **Star–planet Lagrange points**, such as Sun–Earth L1 and L2.
- **A companion star's pull** on the inner system, and planets' pulls on a cruising ship.
- **Small moons' three-body effects,** if the conic region round each is drawn tightly: the L1 and L2 of Jupiter's moons, and high orbits round a moon that don't last.
- **Low-energy transfers** between planets.
- **No pair rule for flight.** The rule is still needed for barycentres, but not to decide where three-body effects exist.
- **Cruising ships are cheap.** Under a millisecond of compute per second of full warp at 1 AU.

### Limitations

- **Every interplanetary tool works by correction.** Previews are slower everywhere, not just near a pair: perhaps 0.3–1 s where they take about 30 ms now.
- **Orbits don't close.** "Change periapsis" has no single meaning outside a body's well, and the map can't draw a closed ellipse there.
- **Long plans drift.** A transfer planned years ahead needs mid-course corrections, because every planet nudges it.
- **A ship crosses a model boundary on every departure and arrival,** not rarely.
- **Bound orbits outside a conic region are costly at high warp** where the body's own period is short. Just outside the conic region of a planet with a three-day year, or of an inner moon of a giant, a ship makes hundreds of revolutions per second of full warp.
- **More bodies in every force evaluation:** perhaps five times the cost per step of step 2.
- **Bodies still don't perturb each other.** That is step 4.

### Runtime cost against step 2

| Situation | Step 2 | Step 3 |
|---|---|---|
| Ship cruising between planets | Conic: baseline | Integrated: a few ms per trajectory, under 1 ms per second of full warp |
| Ship in a low orbit | Conic | Conic |
| Ship in a high orbit round a planet | Conic | Integrated; cheap round a slow planet, costly round a fast one |
| Planning tool between planets | About 30 ms | About 0.3–1 s |
| 100 ships, mixed | As today, but for those in zones | Workable if most are cruising or in low orbits |

### Build cost

Step 2's work, and then:

- **The force model:** which bodies are summed, chosen by a rule that never flickers as a ship moves.
- **The conic regions:** a rule for the edge of each body's well, replacing the sphere of influence as the boundary of conic flight.
- **Every tool** reworked as first guess and correction, with goals restated for orbits that don't close.
- **The interface:** how to draw and describe a path that never repeats; a rotating view for any chosen pair of bodies.
- **Performance:** a rule for bound orbits outside conic regions (see "Optional additions").

### Outline of an approach

Step 3 is an extension of step 2, not a rewrite: the segment kind, the restart rule and the tool correction are the same work.

1. **Build step 2 first.**
2. **Widen the force sum.** Let the integrated segment sum the star and all heavy bodies in the ship's frame, always the same set for a given frame so that nothing switches on and off along a path.
3. **Redraw the boundary.** Replace "zones round pairs" with "conic regions round bodies": each body keeps conic flight where the largest outside pull is below a set fraction of its own.
4. **Rework the tools** for interplanetary flight: first guess, then correction; mid-course correction as a tool of its own.
5. **Rework the display** of open paths and momentary orbital elements.
6. **Add at least one of the optional additions below,** to make parked ships affordable.

## Optional additions

Either would help both steps. Neither is needed for a first build of step 2.

### Hold this orbit

A deliberate player action, not automatic detection.

- **Why not automatic.** Detecting a near-repeat and snapping to a loop discards real slow drift where the path is stable, and says nothing about the next lap where it is unstable. A threshold would also make the future jump between "loops forever" and "drifts off" for a tiny change of burn.
- **Repeat relative to what.** A path repeats only if the forces repeat. For a pair on a circular orbit, that is the frame that rotates with the pair; there the ship's position and velocity are the whole state, and exactly repeating orbits exist. With two or more perturbers, near-repeats practically never happen.
- **How it would work.** The player asks to hold an orbit in a zone. The game searches for a small velocity change that makes the path close exactly in the rotating frame, the standard way such orbits are found. The ship pays that Δv, then follows one stored lap, repeated: a position lookup as cheap as a conic. An unstable orbit charges a small upkeep per lap; a stable one charges none. Any burn ends the hold. If no closed orbit is near, the answer is a plain refusal.
- **What it gives.** Stations and parked ships in a zone cost nothing at high warp, and station-keeping gets an honest price.

### Drifting conics

Where a second body's pull is small and the ship makes many laps, the pull can be averaged over the orbit. What remains is a slow drift of the ellipse, followed with steps of many revolutions.

- **What drifts.** The orbit's size is fixed; its plane and its periapsis direction turn slowly. Above about 39° of inclination, eccentricity and inclination trade back and forth, which is why a polar orbit round a moon can decay into the surface.
- **Where it holds.** The ship's period much shorter than the second body's, and the orbit well inside the body's well. It fails near resonances. The small wobble within each lap is lost.
- **What it can't do.** A single pass (a flyby or transfer arc) has no laps to average. Where the two pulls are of similar size there is no conic to perturb at all.
- **What it costs.** Impact and exit times stop being formulas, since periapsis can sink over months; a further segment kind; and parking orbits that move under a node placed far ahead.
- **What it gives.** Every ship orbiting a planet feels the star, and in step 3 the conic regions can be larger, which eases the cost of bound orbits.

## The two side by side

| | Step 2 | Step 3 |
|---|---|---|
| Integrated | Only near designated pairs | Everywhere but close to a body |
| Conic | Everywhere else | Only close to a body |
| Bodies in the force sum | The pair | The star and every heavy body in the frame |
| Twins, close binaries | Yes | Yes |
| L1 and L2 of a pair | Yes | Yes |
| L4, L5, star–planet points | No | Yes |
| Small moons' three-body effects | No | Possible |
| Planning tools | Exact outside zones | Corrected for anything interplanetary |
| Boundaries a ship crosses | Rare | On every departure and arrival |
| Cost with no pair in the system | None | Everywhere |
| Build | Three to four sprints, plus the generator | Step 2, then a rework of the tools and display |

Step 2 is the smaller build and the natural first one. Step 3 can follow it if L4 and L5, star–planet points or perturbed cruising turn out to be wanted.

## Open decisions

- **Step 2 or step 3** as the target. Step 2 comes first either way.
- **The pair threshold.** 0.3% is proposed; 1% would also catch Earth–Moon, but only just.
- **Wide companion stars.** Under the pair rule a companion becomes a pair: each star keeps a conic region holding its planets, and only the space between is integrated, which is cheap to cross. But the main star would then orbit the barycentre, reversing decision 651. The alternative is to exempt stars beyond some separation.
- **Ships parked in a zone at high warp:** the hold action, a limit on numbers, or a warp cap.
- **Earth–Moon in the real system** becomes a pair under the rule, replacing decision 57's shortcut.
- **Whether Lagrange points return as gameplay** (stations, a transfer tool), which would revisit decision 298.

## Assumptions behind the figures

- **An integrated step** costs about 4 µs in step 2 (six force evaluations, each with two positions on rails, plus event checks). This could be off by three times either way. The burn integrator was not benchmarked.
- **Steps per revolution:** 100 to 500. The high end is the burn integrator's tolerance (1e-11); the low end is a looser coast tolerance or a higher-order method.
- **A stored sample** is 80 bytes per step, as thrust segments store now.
- **Today's baseline:** a five-patch conic trajectory costs roughly 0.1–1 ms, nearly all in the search for sphere-of-influence entries. Advancing a coasting ship costs the same at any warp.
- **At ×10⁷** one second of wall time is 116 days.
- **Halo-orbit growth rates and upkeep** are from memory of the literature: order of magnitude only.
