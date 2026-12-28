# Handoff: sprint 16d, generated surfaces

For the agent that plans and builds sprint 16d. Written at the close of sprint 16c. It holds what isn't obvious from the code or the other documents: gaps found while preparing it, decisions still open, and how the user likes to work. **Nothing here is a decision** unless it cites one; where it recommends, say so to the user and let them choose.

Figures marked † were measured for this note over seed-1 to seed-1000 (15,724 worlds: planets and large moons).

## Where things stand

- **Start from the branch `claude/relaxed-euler-o65dn0`.** All of sprint 16c is there, 83 commits ahead of `master` before this note, and **not merged**: no pull request is open. A checkout of `master` has none of it.
- `GENERATOR_VERSION` is 12 and `SAVE_VERSION` 7 on the branch; `master` has 10 and 6. While the branch is unmerged, both have been left alone through many changes. If it is merged first, any change to generated facts or saved fields needs a bump, by decision 636.
- At the close: 2,616 unit tests, lint, build, format check and all 16 smoke files pass. `npm run perf` fails one check, the browser's rows (5.5 ms against 5). The user said generator speed isn't critical for now. **That doesn't cover the frame rate:** decision 640 (playable on integrated graphics) stands.
- No sprint plan exists. `/plan-sprint 16d` comes first, then `/build-sprint 16d`.
- **A naming trap:** "step 16d of sprint 16c" (changes from the review) is not sprint 16d. Commits, `body.ts` and `processes.ts` cite the step. Code comments for the new sprint should say "sprint 16d".

## Read first

1. "Sprint 16d — Generated surfaces" in [milestone-2-sprints.md](../milestone-2-sprints.md): goal, method question, storage, done-when.
2. Decisions 636, 639, 640, 657, 661, 666 and 674 in `docs/decisions.md`.
3. `WorldFacts`, `Cratering`, `WorldTrait`, `OngoingProcess` and `DepositSetting` in `src/model/system/body.ts`: what a surface can be drawn from.
4. `src/app/render/CLAUDE.md`, then `bodyStyle.ts` (`worldSurface`, `worldAtmosphere`), `layers/BodyLayer.ts`, `bodyTextures.ts` and `bodyOrientation.ts`.
5. [generator.md](../../docs/guides/generator.md) for how the facts come about, and the user's notes in [look-16c-close-review-notes.md](look-16c-close-review-notes.md), especially "Per-planet summaries": they want that level of detail to reach the rendering.

## What there is to draw

| Surface† | Planets | Moons |
| --- | --- | --- |
| gaseous | 3,259 | 0 |
| old, cratered ice | 470 | 5,499 |
| icy | 1,786 | 801 |
| volcanic | 1,452 | 93 |
| cratered | 1,126 | 554 |
| molten | 282 | 0 |
| continental | 185 | 3 |
| desert | 125 | 1 |
| arid | 49 | 1 |
| ocean | 30 | 7 |
| Hycean | 1 | 0 |

- **8 to 24 worlds a system** (10 to 90%), median 16, at most 32†.
- **Old cratered ice is over a third of all worlds, and gaseous planets a fifth.** Variety there matters more to how the game looks than coastlines do. Living, wet worlds are few but are what players will seek out.
- Fields already on `Body.world`: surface, temperature, air by gas, ice flags, ocean state, volcanism, life, surface age, crater density and level, basins, flooded basins, largest basin, 24 traits and 10 ongoing processes. `Body.deposits` adds settings (`lava-plains`, `polar`, `basin`, `crater`, `surface-ice`…).
- Traits with an obvious look: `two-faced`, `dark-leading`, `dark-trailing`, `sulfur-stained`, `hazy`, `once-wet`, `ice-stripped`, `thawed`, `cryovolcanic`, `overturned`.

## Gaps to settle in the plan

These are the most useful part of this note: facts the goal needs that a map **can't get today**.

1. **Dated basins don't reach the map.** The generator makes the three largest with a size and a date (`WorkingSystem.impacts`), but `Body.world.cratering` keeps only the largest one's size, the count and how many are flooded. The dates are in the history log, which saves don't hold. "A cratered world's large impacts can be found" needs them on `Cratering`: only those still showing (`kept` in `crateringOf`), and which are flooded.
2. **How much of a world is sea isn't stored.** `ocean` and `surface` tell small seas, continents and ocean worlds apart, but no depth or covered share is kept, so every continental world would get the same amount of sea. The generator knows it (`depthOf` in `processes.ts`; bands `COVERING_DEPTH` 0.1 km and `OCEAN_WORLD_DEPTH` 5 km).
3. **The extent of ice caps isn't stored:** `ice.polar` is a yes or no. Temperature can stand in for it.
4. **Everything about the past is a trait at most.** A `once-wet` world doesn't say how much water it had, or when.

   For 1 to 4, a few small numbers on `WorldFacts` is probably right: saves then keep all a surface needs. The alternative, running the generator again to read its history (`store/generatedHistory.ts`), shows nothing for a save from another `GENERATOR_VERSION`. The new fields need validation, the fixture recorded again and hand-made `testWorlds()` updated.
5. **Leading and trailing sides must be worked out.** About two thirds of worlds are tidally locked†, but their prime meridian is random (`w0` is drawn in `convert.ts`), so longitude 0 does **not** face the planet or star, unlike real moons. The direction of the parent and of motion in the body's frame follow from the orbit and `bodyOrientation` (`longitudeOf`). Hot, cold and dark sides all need this.
6. **Many basins are as wide as the generator allows.** 87% of old-ice moons with basins have a largest one over 1.5 radii across, and the cap is 1.9 (`MAX_CRATER_RADII`, after Vesta's Rheasilvia)†. Drawn plainly, most icy moons would be dominated by one enormous basin and look alike. Consider how ice behaves: large basins there sink flat and leave rings or a pale scar (Callisto's Valhalla), not a deep bowl. If the rule itself seems wrong, take it to the user; don't tune it for looks (decision 667).
7. **14 worlds have a largest basin over 2 radii across, 7 of them wider than half the way round** (3.9 radii on `seed-201`'s Ira III c)†. The worst are small cratered moons, probably because basins are sized for the body before it lost its ice. That is a small generator bug: fix it, or at least clamp when drawing.
8. **Up to 1,291 basins on one world**†, and craters of 1 km are far below a pixel on a 1024 × 512 map. Draw basins one by one, and smaller craters as texture by density and age.
9. **Deposits have a kind of setting, not a place** (S16-10). Drawing clues means placing settings. Whether a place is stored, or always derived from the seed, matters to sprint 20's surveys and milestone 3's landing sites, so decide it on purpose.

## The method: a recommendation

The sprint's first decision is a map made once per body, or a shader that draws every frame. **I would start with maps made in a worker,** from pure functions of the body's facts and seed, for these reasons:

- it costs nothing per frame, which suits integrated graphics;
- the same functions can answer "what is at this latitude and longitude" for surveys and landing sites, and can be unit-tested without a GPU;
- it fits the existing path: `BodyLayer` asks for a texture when a disc reaches 6 px.

Its weak points are the time to make each map and softness when a body fills the screen. Neither is measured. **Prototype both on four or five worlds and show the user pictures before building the rest.** A map with a little shader detail up close is a sensible middle way.

Watch for:

- **There is one job worker, and it runs one job at a time** (`store/jobs.ts`). Queued maps would hold up a porkchop plot, and the reverse. A load or new game cancels every job.
- **`BodyTextures` caches by URL and never unloads.** Generated maps need disposing when the system changes. At about 2 MB each on the GPU, 32 worlds is some 64 MB before mipmaps.
- **`render/` may import `store/` and below; the lint rule enforces it.** The surface functions should sit low enough for both the worker and later layers to use. Agree the place in the plan, with its own `CLAUDE.md`.
- **The planned IndexedDB cache key** (seed, body ID, `GENERATOR_VERSION`, surface version) may be wrong for saves: a save carries its own facts and may come from an older generator. A key made from a hash of the facts used, with the surface version, can't go stale. Consider leaving the cache out until making maps proves slow.
- **Orientation:** maps have east longitudes with 0° at the centre (`bodyOrientation.ts`). Sample noise on the sphere, as `scripts/textures/generic.py` does, so there is no seam and no pinching at the poles.
- **Seeds:** use a stream of the body's own through `math/rng.ts`. A new draw must never shift the generator's.
- **Lighting is Lambert, with no normal maps.** Relief has to be drawn into the colour or added, which costs GPU time.
- **Small moons, asteroids and comets** keep the generic maps, as does the real Solar System its own.
- **A new map file needs an entry** in `public/textures/CREDITS.md`; a test checks it.

## Checking it

- **Performance can't be proved in a cloud session.** There is no GPU there, only SwiftShader at about 2 fps. Compare before and after with `npm run smoke:perf`, then ask the user to try it on a laptop's integrated graphics, with exact steps. Don't report decision 640 as met without that.
- **Good test worlds:** the 15 systems of the browser's **Shortlist** button. For single features use `findSystem` (`test/smoke/find.mjs`), never a fixed seed, since seeds move.
- `npm run describe -- <seed> --out <dir>` gives the facts to compare a picture with. The 26 reports in [systems-16c-close](systems-16c-close/) are **out of date** since the changes that followed them, by the user's choice.
- Two worlds of one kind side by side is the test that matters: the goal is that they can be told apart, and that each matches its history.
- `node test/smoke/screens.mjs <dir>` takes the standard screenshots; the dev-only `window.__spaceGame` poses the camera (`setCamera`).

## Questions for the user

Ask these when planning, each with a recommendation:

1. Maps made once, or a shader? Best asked with pictures from the prototype.
2. How true to life or how striking should colours be? Real old ice and bare rock are nearly grey.
3. Should clouds hide the surface, as on a real Venus or a hazy Titan, given that sprint 17 will decide what is known?
4. May surface clues point at deposits now, when deposits themselves show only in the developer view (decision 646)? Decision 661 shows every trait for now, so showing them is consistent.
5. How many looks, and when? 16c had one mid-sprint and one at the end, and both changed the result a lot.
6. Should the branch be merged to `master` before 16d starts?

## How the user likes to work

- **Plan first, with open questions raised as recommendations.** They usually accept a reasoned pick, and often add a better idea.
- **One fresh subagent per step,** committed and pushed after each. Stop only for real questions.
- **Trim smoke tests:** per step, run only the files the change touches, and the full suite at the sprint's end.
- **Principled rules, with sources.** No tuning toward a target share (decision 667). They ask "is this physically possible?" and are often right.
- **Say plainly what is wrong, unmeasured or estimated.** They notice confident claims that don't hold.
- **Looks:** they review in the game and from written reports, and answer with notes committed to `planning/notes/`. Don't edit those notes.
- The text of `docs/human/` is off limits: don't read or edit it.
- At each look and at the sprint's end, bring `docs/guides/generator.md` up to date if the generator changed.

## Left over, not part of 16d

- The porkchop planner gave a one-burn plan on some seeds where a transfer and capture was expected. Seen in passing and never looked into; sprint 18 starts with porkchop fixes.
- The generator's weak points and larger ideas are under "System generation" in [gameplay-ideas.md](../../docs/gameplay-ideas.md#system-generation). Other surface liquids (methane lakes) is there too, and touches 16d's colours.
- The shortlist is revisited in sprint 23. Its lines may drift out of date until then, by the user's choice.
