# Outline: the next sprint, pre-rendered systems and cameras

An outline of goals for the sprint after 16d, provisionally **16e**. Written on 31 December 2026 from the closing look's talk with the user. **It is not a plan.**

**Since planned** (1 January 2027): the discussion was held and the plan is [sprint-16e.md](../sprint-16e.md), which is what to build from. Where the two differ the plan is right: the fixed set of systems, the build step, dust by physics, radar and height were moved out, and a disk cache, a Sensors view and telescopes came in. This outline is kept for its findings and its list of loose ends.

What the user has decided is marked **Decided**; the rest is ideas, findings and open questions. The full record is under "Answers from the closing look" in [16d-questions.md](16d-questions.md).

## Goals

1. **No waiting for planets.** On the user's laptop the frame rate is fine, even on High. What lags is the first making of a planet's maps and clouds. So they are made ahead of time and loaded when a system is opened.
2. **A fixed set of interesting systems,** chosen by some process, in place of any seed at all.
3. **All that is known of a system is there to use** in the game: by the map maker, saves, surveys and stories.
4. **What the player sees comes from a camera or sensor:** a human eye, or instruments with their own wavelengths, filters and exposure.

It may be too much for one sprint. The user asked for one that holds both; if planning shows it should be split, pre-rendering comes first (**Decided:** the two are orthogonal).

## Part 1: pre-rendered systems

**Decided**

- Maps are made ahead **layer by layer** (terrain, clouds and so on). Light, air, aurorae and movement are still drawn live.
- **The whole generation record** is available in the game, as a data file for each system: bodies, summary and every body's history. Anything worked out from it is a function on top, in place of adding facts to the save one by one. This replaces decision 636's "the history log is not saved".
- The generator learns, for the record: a magnetic field's **strength and axis**, for worlds under hydrogen too, by physics; an ocean's **salt**; whether a world **once melted**.
- **Clues follow a world's past,** not its deposit, where that is plausible: pale crust and stained pools show with or without the ore, so a clue means "worth a look". Buried deposits with no sign stay.
- **Dust is local and modelled by physics,** both where it is and how much. Not tuned for looks. Some worlds should have much more than others. The notes under question 17 list what drives it and the test cases.

**Findings**

- The record of six systems is 134 to 232 KB as JSON, 30 to 49 compressed.
- One ground colour map at the largest size (2,048 × 1,024) was 2.0 MB as PNG (`seed-1711/gen-p5`, one world measured). A system has some 8 to 24 mapped worlds, and each needs relief, clouds and more besides, so **size is the first thing to measure.** WebP or graphics-card formats would be smaller.
- The maps should hold **what a world is:** the ground's colour map is measured reflectance already, but the glow map is brightness as an eye takes it, so store temperature and melt. Step 13's notes in [sprint-16d.md](../sprint-16d.md) list all eight places where the two are mixed.
- `HistoryEntry` lives in `generation/`, above the map maker's `model/`, so its type must move down.
- `npm run surfaces` makes maps from the command line already, and the Shortlist (15 systems, picked by hand) is a first fixed set.
- With maps made ahead, making them may take longer, so finer maps are possible.

**To discuss**

- How many systems, and how are they chosen: by hand, by a score for interest, or a score and then by hand? What makes one interesting?
- Does a player still get to type any seed? If so, are its maps made live, as now?
- Are the files in the repository, or made by a build step and hosted? How big may a download be?
- When the rules change, are all maps made again, and what becomes of saves? Does a save name its system or carry it?
- How sharp should the largest maps be? Close-up patches or tiles?

## Part 2: cameras and sensors

**Decided**

- Exposure and the kind of eye belong to the view, not to the world. The human eye is one camera; others have their own exposure and their own rules for setting it.
- Views follow from a camera's properties, not from switches: seeing the ground through cloud is what radar or some infrared is for.
- **A default game view** that shows a bit of everything, much as today. Yes to begin with; to be looked at again.
- *Air:* the camera gets the true air. The eye sees the haze; a survey camera can take it out.
- *Aurorae:* real brightness and real lines of light; the exposure decides whether they show. **To revise here** (the user): since the end of sprint 16d they are drawn at a night photograph's exposure while the rest of the view is exposed for daylight (`AURORA_EXPOSURE` in `render/exposure.ts`), as a stopgap.
- *The night side* looks black at a usual exposure but for the twilight. A long exposure brings it out by starlight, moonlight or planetlight.

**Ideas from the user:** a CCD beside the human eye; radio, microwave and infrared; bandpass filters; different exposures and rules for setting them.

**From the user, 31 December 2026: think of it as cameras and sensors,** not cameras alone. An idea to discuss, not yet a scope. What it could mean (Claude's reading):

- *Makes a picture:* the eye, a CCD with filters, infrared, radar.
- *Makes a map or a profile:* an altimeter (height), gravity (what lies inside), a magnetometer (field and its axis), a neutron or gamma-ray counter (water and elements in the top metre).
- *Makes a reading:* a spectrum (gases, minerals), a mass spectrometer flown through a plume, a radiation or particle counter (belts, solar weather), a seismometer on the ground.

One rule could serve them all: a sensor reads the true world, with its own range, sharpness and noise, and gives data that a view then draws. Pictures are then one kind of data. This leans on sprint 17 (what the player knows) and sprints 19 to 21 (probes and surveys), so where this sprint stops is the first thing to settle. A small start would be the sensors that need only layers we have: visible light, heat, radar and height.

**How it works today:** a hidden automatic exposure. Every body gets the same sunlight whatever its distance, so each is exposed for its own daylight; one film curve for all; heat has its own curve, not tied to sunlight; a companion's light and the depth of the air are set for looks. A camera needs true sunlight by distance and star, and heat, aurorae and city lights in real units.

**Rough scale of night light,** as a share of the local sunlight at full phase: the Moon on the Earth 0.000003, the Earth on the Moon 0.0001, Jupiter on Io 0.015.

**To discuss**

- Which cameras first, and which are worth having for play rather than for looks?
- Are cameras parts of a ship or probe (sprints 19 to 21), or a choice of view, or both? What may be seen from where is sprint 17's.
- Does the player set the exposure, or choose among rules (for the day side, for the night, fixed)?
- How are wavelengths nobody can see drawn: grey, false colour, a scale?
- What does the generator lack for them? The layers hold temperature and ground type, but not minerals by place, nor day and night temperatures.

## For the discussion: what generated systems lack

The user wants this raised when the sprint is planned, as it could bear on the cameras. The list is in [gameplay-ideas.md](../../docs/gameplay-ideas.md#what-generated-systems-lack). Where it touches this sprint (Claude's reading, to discuss):

- **A camera is only as interesting as what there is to find with it.** Heat could show recent flows, vents and thin ice; infrared bands, minerals; radar, lava tubes' collapsed roofs and ground under cloud; ultraviolet, aurorae and plumes. So choose the cameras and the missing detail together: for each camera, what does it show that the eye doesn't, and what does that tell of the world's past?
- **Evidence and instruments,** a brainstorm the user asked for: [evidence-and-instruments.md](evidence-and-instruments.md). It lists real instruments, what each could tell of our worlds, which need nothing new, and six trails a player could follow.
- **What the files must hold.** Minerals by place, ice thickness, and day and night temperatures would be layers of their own, so settle which are wanted before the maps are made ahead.
- **A fixed set of systems can have a few oddities written by hand,** which any seed at all could not.

## Handed over from sprint 16d

Start with the root `CLAUDE.md`, then [generator.md](../../docs/guides/generator.md) (how a system comes to be) and [world-rendering.md](../../docs/guides/world-rendering.md) (how a world is drawn; section 20 lists where what a world is and how it looks still mix). Decisions 684 to 687 sum up the closing look.

Known faults and loose ends:

- **Speed:** making a continental world's largest map takes some 5.5 s against a limit of 5 (`npm run perf` fails there), and the browser's rows are near theirs. Left until maps are made ahead.
- **Clouds' winds** use the Earth's speeds on every world.
- **Numbers with no source read:** how long crater rays last, how fast lava rusts in thin air, the grounds' colours, 8% of volcanoes active, and the aurora's light from carbon dioxide, water, methane and rock vapour.
- **Shader functions have a twin in TypeScript,** and the unit tests cover only the twin, so the two can drift apart. A test that draws a few known pixels would hold them together. Cameras will change these functions, so it is worth doing first.
- **Volcanic worlds:** small volcanoes' flows look like splashes (Usa I), sulfur has stepped edges against some lava, Cialuda III keeps an odd dark patch. For the volcanic sprint.
- **Minor bodies:** no shadow on themselves; clicks, reticles and rendezvous go by a ball; the marker is bluer than the body; real asteroids don't turn. Phobos and Deimos are still balls under maps.
- **Twilight** is up to twice too bright against the Earth's measured one.

## Kept open, not goals

- Closer views and more detail; clouds that move. Step 13's notes give what stands in the way and what it costs.
- Sprint 17 gives the player only what they could know. A camera's picture is a way of knowing, so the two should be planned with each other in mind.

## Later sprints

- **How things look:** a deep look at stars and suns, and at minor bodies (what they are made of, variety in shape and surface; for now they are plain grey).
- **Volcanic worlds:** dark, dull ones and their soft blotches.
- **Crater rays:** check the rule against Tycho.
- The real Solar System will probably not be in the final game, so no work on its looks. It stays the generator's test.
