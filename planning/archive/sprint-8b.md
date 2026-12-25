# Sprint 8b — Body textures and small interface changes: detailed plan

This is an extra sprint in [milestone 1](milestone-1-sprints.md), listed after sprint 8. It doesn't depend on sprint 8 (Lambert and the porkchop planner) and can be built before it. It brings part of sprint 10's look-and-feel pass forward: **textured bodies**, which sprint 2 left out (S2-6: "no textures, rings or visible spin"). It also includes four small changes from `notes/todos.md`: ship colours by fleet, body colours by class, a right-click warp-to on the timeline strip, and the arrow keys orbiting the camera.

Module paths follow the source layout in [architecture.md](../../docs/architecture.md#layered-structure). Body drawing is in `render/layers/BodyLayer.ts` (sprint 2, rebuilt on plain three.js in sprint 3), and colours are in `render/bodyStyle.ts` and `render/shipStyle.ts`.

**Status:** done. See the [implementation notes](#implementation-notes); the decisions are logged in [decisions.md](../../docs/decisions.md) as 264–297.

**Goal:** a body seen up close looks like itself. The Sun, the eight planets, the Moon, Io, Europa, Ganymede, Callisto, Titan, Triton, Pluto and Charon are drawn with real surface maps (and the 13 smaller moons — Phobos, Deimos, and the mid-sized moons of Saturn and Uranus — with small maps where a public-domain one exists), **turned to their true orientation and spinning** from the IAU rotation elements already in `sim/body.ts` (`bodyPole`, `rotationAngle`). Saturn has rings, Earth has clouds and night lights, every body with an atmosphere (Venus, Earth, Mars, the four giants and Titan) has a **limb glow or haze**, and a body with no map of its own gets a generic texture by type, tinted with its colour. That last case covers fictional systems later. Textures load only when a body gets big enough on screen to need one, and the whole set stays **around 10 MB** (a target, not a hard limit). Away from close-ups, the map gets simpler colours: **all planets share one colour and all moons another** on markers, orbit lines, labels and SOI rings, and **ships take their fleet's colour**. The timeline strip gets a right-click **Warp to this time**, and the **arrow keys** orbit the camera the way a drag does.

**Out of scope:** physically based atmospheric scattering (the glow here is a cheap rim effect, S8b-20); ring shadows and planet shadows on rings; normal or bump maps; textures for minor bodies (sprint 8's asteroids are instanced points); Uranus's and Neptune's faint rings; a user-chosen fleet colour; non-controllable ships themselves (their colour is reserved here, but nothing uses it yet); the rest of sprint 10's look-and-feel pass (unit switching, the full keyboard pass).

## Questions settled before the sprint

The user's answers, asked before the plan was written:

1. **Ship colours:** **per fleet.** Each fleet takes a palette colour, ships not in a fleet share one player colour, and a muted grey is reserved for non-controllable ships for when they exist (S8b-11 to S8b-13).
2. **Body colours vs textures:** the planet and moon colours apply to **markers, orbit lines, labels and SOI rings**. Spheres show their texture, and a body with no texture of its own uses the generic texture for its type (S8b-9, S8b-10).
3. **Texture extras:** all three are in: **Saturn's rings**, **Earth's clouds and night lights**, and **generic textures by type** (S8b-6 to S8b-8).
4. **The strip's menu:** **Warp to this time** only (S8b-14 to S8b-16).

Answers to the plan's first open questions:

5. **Dwarf planets' colour:** the **moon colour** (S8b-9).
6. **Close-up resolution:** **4k maps for Earth and the Moon** (S8b-2).
7. **Atmospheres:** **every body with an atmosphere** gets a glow or haze (S8b-20).

## Decisions made for this sprint

### Textures

| #     | Topic                 | Decision |
| ----- | --------------------- | -------- |
| S8b-1 | Sources and licences  | Only **public-domain or CC BY** maps, each recorded in `public/textures/CREDITS.md` with its source URL, author and licence. Expected sources: Solar System Scope (CC BY 4.0) for the Sun, the planets, the Moon, Earth's clouds and night lights, and Saturn's rings; USGS Astrogeology and NASA/JPL (public domain) for the Galilean moons, Titan, Triton, Pluto, Charon and the smaller moons (Phobos, Deimos, Mimas, Enceladus, Tethys, Dione, Rhea, Iapetus, Miranda, Ariel, Umbriel, Titania, Oberon). Maps that are only free for personal use are not used. The partial maps (Triton, Pluto, Charon) keep the filler their source uses for the areas never imaged. The credits are also shown in an **About** dialog reached from the ≡ menu, which today is disabled; this enables it with that one item. |
| S8b-2 | Format and budget     | **Equirectangular WebP**, 2:1, quality ~80, in **`public/textures/`**: `bodies/<id>.webp`, `bodies/earth-clouds.webp`, `bodies/earth-night.webp`, `bodies/saturn-rings.png` (a 1D radial strip with alpha), `generic/<kind>.webp`. Sizes: **4096×2048** for Earth and the Moon; **2048×1024** for the Sun and the other planets; **1024×512** for the other moons, Pluto, Earth's clouds and night lights, and the generic set; **512×256** for the 13 smaller moons (~40 KB each); the ring strip is 1024×64. A smaller moon with no usable public-domain map (likely Umbriel or Oberon, which Voyager 2 saw only in part) uses its generic texture instead. **The target is about 10 MB for the whole folder, not a hard limit** (the user's choice: the 4k maps stay even if the total goes a little over). The expected total is 8.5–10 MB, with the two 4k maps taking about 3.5 MB. A unit test (S8b-T1) fails above a 12 MB ceiling, so an accidentally huge file is caught. In GPU memory a 4k map is about 90 MB with mipmaps, which is acceptable for two maps. Only the converted files are committed. A short `public/textures/README.md` gives the `cwebp` (libwebp) commands used, so a map can be redone. No new npm dependency. |
| S8b-3 | Lazy loading          | A body's texture is requested the first time its disc is **at least `TEXTURE_LOAD_PX = 6` px** across (`frame.discPx`), and is never unloaded. Until it arrives, the sphere is drawn as today (a Lambert sphere in its tint, S8b-10), so loading never shows a blank or black body. Each texture is requested at most once, and a failed load is logged once and leaves the flat sphere. Textures use `colorSpace = SRGBColorSpace`, mipmaps, and `anisotropy = min(8, renderer max)`. The Sun's texture is requested at once, since a session nearly always shows it close up at some point and the file is small. A typical session therefore downloads only a few MB. |
| S8b-4 | Materials             | Planets and moons use **`MeshLambertMaterial` with `map`**, under the same lights as today (the point light at the Sun, no decay, and the faint ambient). The Sun uses **`MeshBasicMaterial` with `map`** and `toneMapped: false`, so ACES doesn't turn it grey. The sphere geometry goes from 48×24 to **64×32** segments, so a large disc's edge is smooth. All bodies still share one geometry. |
| S8b-5 | Orientation and spin  | Each frame, a body with rotation data gets a **quaternion** that turns the sphere's local frame into the body-fixed frame at the map's time (the preview time during a preview, so the spin is right while scrubbing): local **+Y → the north pole** (`bodyPole(b)`, ecliptic axes) and local **+X → the prime meridian**. The prime meridian is the IAU node direction `Q = ẑ_ICRF × p̂` (expressed in ecliptic axes) turned by `W = rotationAngle(b, t)` about `p̂`. three's `SphereGeometry` puts u = 0.5 on +X, which is where an equirectangular map centred on 0° longitude has the prime meridian. Retrograde rotators (Venus, Uranus, Pluto) need nothing extra: their Ẇ is negative. Maps that use west longitudes are flipped when they are converted, not in code, so every file in `bodies/` uses east longitudes centred on 0°. A body with no rotation data keeps the identity orientation (+Y on the ecliptic pole). The maths is a pure function, **`bodyOrientation(body, t) → Quat`** in `render/bodyOrientation.ts`, so it can be tested without three.js. Precision is no problem: an orientation is an angle and doesn't depend on where the body is. |
| S8b-6 | Saturn's rings        | A **`RingGeometry`** from 74 500 km to 140 220 km (the C ring's inner edge to the A ring's outer edge), with its UVs remapped so u runs along the radius and samples the 1D strip. It is drawn in Saturn's **equatorial plane** (it takes the planet's orientation, S8b-5), double-sided, transparent, lit with Lambert, and with `depthWrite: false` so the planet shows through gaps. It is a child of Saturn's mesh, so it moves, hides and dims with the sphere (`sphereShown`), and it can't be picked. Ring data lives in render only, as `RINGS_BY_ID` in `bodyStyle.ts`, since nothing in the sim uses it. |
| S8b-7 | Earth's clouds and night lights | **Clouds:** a second sphere at 1.01 × Earth's radius, `MeshLambertMaterial` with the cloud map as `alphaMap`, transparent, `depthWrite: false`, turned with Earth plus a slow extra drift (`CLOUD_DRIFT`, 1 turn every 50 days, so the clouds visibly move against the ground at high warp). **Night lights:** Earth's material gets the night map as `emissiveMap`, gated by the night side with a small `onBeforeCompile` patch: the emissive term is multiplied by `smoothstep(0.1, −0.1, N·L)`, where L points to the Sun. It stays in `render/earthMaterial.ts`. The only other custom shader is the atmosphere's (S8b-20). Both are attached under the same rule as other textures (S8b-3). |
| S8b-8 | Generic textures      | Five greyscale maps in `generic/`: **`rocky`**, **`cratered`**, **`icy`**, **`gas-giant`** (bands) and **`ice-giant`** (faint bands). A body with no map of its own gets one by **`genericLook(body)`** (`render/bodyStyle.ts`): a planet above 10 Earth masses is `gas-giant`, a planet from 5 to 10 Earth masses is `ice-giant`, and a body with mean density below 2 000 kg/m³ is `icy`. Otherwise a moon or dwarf planet is `cratered` and a planet is `rocky`. The map is **tinted** with the body's surface colour (`color` on the material multiplies the map). In the real system the generic set covers any of the smaller moons without a usable map. Its main purpose is fictional systems (milestone 2) and any body added before its map is. A star with no map gets its tint, unlit, with no texture. |
| S8b-20 | Atmospheres and haze | Every body with **`atmosphereHeight > 0`** gets an **atmosphere shell**: a sphere slightly larger than the body, a child of its mesh, drawn with one `ShaderMaterial` in **`render/atmosphereMaterial.ts`**. The shell's radius is `radius + max(atmosphereHeight, ATMO_MIN_FRACTION × radius)`, with `ATMO_MIN_FRACTION = 0.015`, so a gas giant's 1 000 km still shows. The shader has two terms: a **limb glow**, whose alpha is `(1 − |N·V|)^p` (a Fresnel-like rim), and a **haze**, a uniform tint over the whole disc with alpha `haze`. Both are lit by `smoothstep(−0.2, 0.3, N·L)`, so the day side glows, the glow wraps a little past the terminator, and the night side is dark. It uses additive blending, `depthWrite: false`, and the front faces. Each body's look is set in **`ATMOSPHERES_BY_ID`** (`bodyStyle.ts`) as `{ color, rim, p, haze }`: Earth pale blue with a strong rim and no haze; Mars a thin dusty pink rim; Venus a pale yellow rim with light haze over its cloud-top map; Titan an orange rim with **heavy haze** (0.6), so its surface is only faintly seen, as with the real moon; Jupiter and Saturn a faint warm rim; Uranus and Neptune a faint cyan or blue rim. A body without an entry (fictional systems) gets a default by its generic look: a pale rim for `rocky`, a faint rim the colour of its tint for gas and ice giants. The shell follows the sphere's visibility and the S8b-3 size rule (it is created when the disc first reaches 6 px), it can't be picked, and labels and markers ignore it. Earth's cloud shell (S8b-7) sits inside it. Pluto and Triton have `atmosphereHeight` 0 and get no shell. |

### Body colours

| #      | Topic              | Decision |
| ------ | ------------------ | -------- |
| S8b-9  | Colours by class   | **`bodyStyle(body).color`**, used by markers, orbit lines, labels and SOI rings, becomes **one colour per class**: planets `#c8b48c` (warm sand), moons and dwarf planets `#8e9aa8` (cool grey), and the Sun keeps `#fff4d6`. These stay muted, as before, so ships' vivid colours stand out (S3-18). The per-ID table `COLORS_BY_ID` stays, but it no longer sets the marker colour. |
| S8b-10 | Surface colours    | `bodyStyle` gains **`surface: { texture?: string; tint: string; generic: GenericLook }`**. `texture` is the URL of the body's own map, if it has one. `tint` is the old per-ID colour, falling back to the class colour, and it is used for the flat sphere before a texture loads, for tinting a generic texture, and for the System tree's class glyph. `generic` is S8b-8's choice. A body with no texture of its own shows its generic texture once loaded. |

### Ship colours

| #      | Topic                  | Decision |
| ------ | ---------------------- | -------- |
| S8b-11 | By fleet               | A ship's colour is its **fleet's colour**: `FLEET_PALETTE[fleet.seq % 7]`, from the seven vivid colours of today's `SHIP_PALETTE` without the cyan. A ship with **no fleet** gets **`PLAYER_SHIP_COLOR = '#00b8ff'`** (that cyan), so the colours of unfleeted ships and fleets never collide. The colour is derived and not stored, so nothing changes in the world or in saves. Moving a ship to another fleet changes its colour at once, on the map, the strip and the lists. |
| S8b-12 | Reserved colour        | **`OTHER_SHIP_COLOR = '#8a9099'`** is reserved for ships the player doesn't control. It is exported and documented in interface.md, but no ship uses it yet, because nothing in milestone 1 creates such ships. |
| S8b-13 | One function           | `shipColor(seq)` becomes **`shipColor(world, ship)`** in `render/shipStyle.ts`, and every caller (TrajectoryLayer, MarkerLayer, DraftLayer, EncounterGhostLayer, the label and trajectory-marker overlays, `ui/fleet/shipRows.ts`, TimelineStrip) uses it. Layers that cache a colour per ship key the cache on the colour itself, not on `seq`, so a fleet change repaints. Ships in one fleet now share a colour: the active, selected and hovered ships are still told apart by their highlight and labels (S3-18, S5b), and the target by its reticle. The fleet's group header in the Fleets tab and the fleet inspector gain a swatch of the fleet colour. |

### Warp to a time on the strip

| #      | Topic          | Decision |
| ------ | -------------- | -------- |
| S8b-14 | The menu       | A **right-click on the strip away from any glyph** opens the shared context menu (S6-19) with one item, **Warp to 2027-03-04 12:00 (T+42 d 3 h)**, for the time under the pointer (`dtOf(scale, x)`). Glyphs keep their own menus. The right button never starts a preview (the strip's `onPointerDown` already ignores buttons other than the left one), and an existing sticky preview is left as it is. The time is rounded to the minute for the label and used unrounded. The new context target kind is `{ kind: 'strip-time'; t }` in `ui/layout/contextItems.ts`. |
| S8b-15 | The action     | **`warpToTime(world, t)`** in `game/actions.ts`: it starts a warp-to with the new **`WarpToKind` `'time'`**, the stop time `t`, `shipId: null`, and the formatted date as the label. It eases in and stops paused at `t`, as other warp-tos do (S5-3), and pause-on events on the way stop it as they stop any warp-to. It is refused if `t < now + MIN_WARP_TO` ("That time is less than a minute away"). Because the strip starts at now + 10 min (`STRIP_T0`), this only happens while the clock runs on during the click. The refusal is shown as the disabled item's reason. A new warp-to replaces one in progress. |
| S8b-16 | Feedback       | The timeline's warp-to readout shows "⏩ 2027-03-04 12:00", and a thin tick in the accent colour marks the stop time on the strip while the warp-to runs. |

### Arrow keys orbit the camera

| #      | Topic                | Decision |
| ------ | -------------------- | -------- |
| S8b-17 | What they do         | **Holding** an arrow key orbits the camera **as a drag in that direction** does: Left and Right change yaw, Up and Down change pitch (Up acts as dragging the pointer up). The rate is **`ARROW_ORBIT_RATE = 1.2 rad/s`** (about 70°/s, the same as a drag of 240 px/s), and **Shift** slows it to a quarter, as Shift is finer elsewhere. Diagonals combine. The camera moves directly while the key is held, with no easing. A snap or refocus in progress ends the same way a drag would end it. |
| S8b-18 | Where they apply     | Arrow keys are ignored, using the same guard as the other map keys (`ignoredFor` in `ui/useMapKeys.ts`), when focus is in a **text field** (input, textarea, select, contenteditable) or in a **widget that uses the arrows itself**: the System tree (`[role="tree"]`), the Fleets list (`[role="listbox"]`), an open menu or popover (`[role="menu"]`, `[role="dialog"]`), and sliders. They are also ignored with Ctrl, Alt or Meta held. So that the arrows work again after using a list, a **pointer press on the map blurs the focused element**. That is what users expect, and the inspector's fields already commit on blur. |
| S8b-19 | Plumbing             | `useMapKeys` keeps the set of held arrows and writes it to **`store/orbitKeys.ts`**, a plain module-level object that isn't reactive (a held key is transient input, not view state, as decision 85 keeps camera motion out of zustand). The set is cleared on keyup, on window blur, and when a guarded element gains focus. `CameraStage` reads it each frame and calls `orbitBy` with `rate × dtWall` converted to pixel units (`/ ORBIT_RAD_PER_PX`), so it shares the drag's pitch clamp. |

## Files to create and change

```
public/textures/
  bodies/*.webp, saturn-rings.png     maps (S8b-1, S8b-2)
  generic/*.webp                      rocky, cratered, icy, gas-giant, ice-giant (S8b-8)
  CREDITS.md, README.md               sources and licences; conversion commands
src/render/
  bodyStyle.ts               class colours, surface { texture, tint, generic }, RINGS_BY_ID, ATMOSPHERES_BY_ID, genericLook (S8b-8 to S8b-10, S8b-20)
  bodyOrientation.ts  (new)  bodyOrientation(body, t) → Quat (S8b-5)
  bodyTextures.ts     (new)  the lazy loader: request once, cache, report loaded IDs (S8b-3)
  earthMaterial.ts    (new)  the night-lights patch and the cloud shell (S8b-7)
  atmosphereMaterial.ts (new) the rim-and-haze shell shader (S8b-20)
  ringObject.ts              add the Saturn ring mesh beside the existing ring helper, or a new planetRings.ts (S8b-6)
  layers/BodyLayer.ts        materials, orientation each frame, lazy textures, rings, clouds, atmospheres (S8b-3 to S8b-7, S8b-20)
  shipStyle.ts               FLEET_PALETTE, PLAYER_SHIP_COLOR, OTHER_SHIP_COLOR, shipColor(world, ship) (S8b-11 to S8b-13)
  layers/{Trajectory,Marker,Draft,EncounterGhost}Layer.ts, overlays/*   use shipColor(world, ship); key caches on colour
  camera/CameraStage.ts      read store/orbitKeys each frame (S8b-19)
  debugHandle.ts             probe: loaded textures, a body's orientation (smoke tests)
src/store/
  orbitKeys.ts        (new)  held arrows, non-reactive (S8b-19)
src/sim/clock.ts             WarpToKind gains 'time' (S8b-15)
src/game/actions.ts          warpToTime (S8b-15)
src/ui/
  useMapKeys.ts              arrows, the extended guard (S8b-17, S8b-18)
  layout/MapView.tsx         blur on map pointer press (S8b-18)
  layout/contextItems.ts     'strip-time' target (S8b-14)
  timeline/TimelineStrip.tsx right-click away from glyphs; the stop tick (S8b-14, S8b-16)
  layout/Timeline.tsx        the 'time' readout (S8b-16)
  layout/TopBar.tsx          ≡ menu with About and the credits (S8b-1)
  fleet/*                    the fleet swatch in group headers and the fleet inspector (S8b-13)
  panels/SystemTree.tsx      glyph colour from surface.tint (S8b-10)
test/smoke/
  textures.mjs        (new)  textured close-ups, rings, the strip warp-to, the arrow keys
```

## Tests

- **S8b-T1, the budget (`render/textures.budget.test.ts`):** the files under `public/textures/` add up to less than the 12 MB ceiling. Every body in the real system has either a `surface.texture` whose file exists or a generic look whose file exists, the 18 major bodies listed in the goal all have their own map, and every file has an entry in `CREDITS.md`.
- **`bodyOrientation.test.ts`:**
  - The local +Y maps to `bodyPole`.
  - At the epoch, the local +X maps to Q turned by W₀.
  - After 1 sidereal day the orientation returns to where it started, to 1e-9.
  - Venus and Uranus turn the other way.
  - A body without rotation data gets the identity.
  - **Earth's check:** at 2027-03-20 12:00 UTC (an equinox near noon at Greenwich), the sub-solar point's longitude in Earth's body-fixed frame is within 2° of 0°. This is the test that the map lines up with the real Earth.
- **`bodyStyle.test.ts`:**
  - The class colours.
  - `surface.tint` falls back to the class colour.
  - `genericLook` for Jupiter-, Neptune- and Moon-like bodies and an icy test moon.
  - A fictional body with no ID entry gets a generic look and no texture.
  - Exactly the eight bodies with `atmosphereHeight > 0` get an atmosphere look, and a fictional body with an atmosphere gets the default for its generic look.
  - The shell radius uses `ATMO_MIN_FRACTION` for the giants and `atmosphereHeight` for Earth.
- **`bodyTextures.test.ts`** (a fake loader):
  - Nothing is requested below 6 px.
  - A body is requested once when its disc first reaches 6 px, and never again.
  - A failure is logged once and leaves the flat material.
- **`shipStyle.test.ts`:**
  - Ships in one fleet share a colour.
  - Fleets 0 to 6 get seven different colours, and none of them is `PLAYER_SHIP_COLOR`.
  - An unfleeted ship gets `PLAYER_SHIP_COLOR`.
  - Moving a ship to another fleet changes its colour.
- **`game/actions`:**
  - `warpToTime` starts a `'time'` warp-to that stops paused at `t`.
  - It is refused for less than a minute ahead.
  - It replaces a warp-to in progress.
  - A pause-on event before `t` stops it.
- **`ui/` (jsdom):**
  - A right-click on the strip away from glyphs gives the one-item menu with the date under the pointer.
  - A right-click on a glyph still gives the glyph's menu.
  - The right button doesn't start a preview.
  - The arrow guard ignores arrows in a text field, in the System tree and in the Fleets list, and accepts them on the body or the map.
  - Keyup and window blur clear `orbitKeys`.
- **Camera (`cameraStage.test.ts`):** a held Left for 1 s of wall time changes yaw by 1.2 rad, by 0.3 rad with Shift, and pitch stays clamped at ±90°.
- **Smoke, `test/smoke/textures.mjs`:**
  - Focus Earth and zoom in: the probe reports Earth's texture, clouds and night map loaded, there are no console errors, and the pixels of Earth's disc in a screenshot vary (it is not one flat colour).
  - Focus Saturn: the rings are loaded and drawn.
  - Focus Earth, then Titan: the probe reports an atmosphere shell on each, and none on the Moon.
  - Warp at ×10⁵ for a moment, then compare Earth's orientation from the probe with `bodyOrientation`.
  - Right-click the strip, choose Warp to this time: the clock stops paused at that time.
  - Hold → for 0.5 s: the camera's yaw changes. Focus the System tree and press ↓: the selection moves and the camera doesn't.
  - Fleets: put two ships in a fleet, and their markers share a colour different from an unfleeted ship's.

## Acceptance criteria

1. `public/textures/` is about 10 MB (under the 12 MB ceiling), every map has its credit and an allowed licence, and the About dialog lists them.
2. Zooming in on any body shows its surface map (its own, or the generic one for its type) within a moment, without first showing a blank or black sphere. Earth's continents are where they should be for the time of day (the equinox test), and Earth spins visibly at ×10³ or more.
3. Saturn has rings in its equatorial plane, Earth has drifting clouds, and its night side shows city lights that fade across the terminator. Earth and Mars show a thin glowing limb on the day side, the giants a faint one, and Titan's surface is mostly hidden by orange haze.
4. A test body with no map gets the generic texture for its type, tinted with its colour.
5. Markers, orbit lines, labels and SOI rings use one colour for planets and one for moons (dwarf planets: the moon colour), and the Sun is unchanged.
6. Ships in one fleet share their fleet's colour on the map, the strip and the lists. Unfleeted ships share the player colour. Moving a ship between fleets recolours it at once.
7. Right-clicking an empty spot of the strip offers Warp to that time, which stops the clock paused there.
8. Held arrow keys orbit the camera like a drag, except in text fields, the System tree, the Fleets list and open menus, and they work again after a click on the map.
9. `npm test`, `npm run lint`, `npm run build`, `npm run format:check` and `npm run smoke` pass.

## Suggested order of work

1. **Colours first, since they are small and independent:** body colours by class, with `surface.tint` (S8b-9, S8b-10), then ship colours by fleet through every caller (S8b-11 to S8b-13).
2. **Arrow keys** (S8b-17 to S8b-19) and the **strip's Warp to this time** (S8b-14 to S8b-16).
3. **Find and convert the maps.** Record credits as you go, and check the budget test early, before writing any texture code.
4. **`bodyOrientation`** and its tests, including the equinox check, before any drawing.
5. **BodyLayer:** lazy loading and Lambert maps, then the Sun, then orientation each frame.
6. **Saturn's rings, Earth's clouds and night lights, then the atmosphere shells** (S8b-20), tuning each body's look by eye.
7. **Generic textures** and `genericLook`.
8. **The About dialog, the smoke test, and docs:**
   - `interface.md`: the colour rules, the strip's menu and the arrow keys;
   - `architecture.md`: textures under render, and the asset folder;
   - `features.md`, if anything there changes;
   - the decision log, the render and ui guides, and the CLAUDE.md status.

## Open questions

1. **Clouds for other bodies.** Venus's cloud tops are already its surface map, and the haze of S8b-20 covers Titan. Moving cloud bands on Jupiter and Saturn, and clouds on Mars, would need their own maps and are left for the look-and-feel pass.

## Implementation notes

Choices made while building, beyond the decisions above. They are logged in [decisions.md](../../docs/decisions.md) as decisions 284–297; S8b-1 to S8b-20 are decisions 264–283.

1. **The orientation is a basis.** `bodyOrientation` returns the sphere's three axes in scene axes instead of a quaternion; `BodyLayer` builds a matrix from them. The equinox test runs on 2030-03-20 (the sandbox epoch is 2030-01-01): the Sun is 2.06° east of Greenwich at noon UTC, against about 1.9° from the equation of time.
2. **Saturn's ring radii** are 70 700 to 141 100 km, calibrated on the strip's Cassini Division and the A and B rings' edges, not 74 500 to 140 220 km.
3. **Every real body has its own map.** NASA 3D Resources covers all the moons (S8b-1 expected USGS); its maps are 1440×720 or 720×360, so they are kept at that or 1024/512 wide. Unimaged (black) areas of Triton and the Uranian moons are filled with their mean colour, Europa, Ganymede and Callisto are tinted halfway towards their colours, and Venus shows its cloud tops. The generic set is greyscaled from Solar System Scope's fictional Makemake, Ceres and Eris, and from Jupiter and Neptune. It is used only by bodies with no entry, i.e. fictional systems.
4. **Size.** The folder is 4.5 MB (Earth's 4k map is 0.4 MB, the Moon's 2.1 MB), so the 10 MB target (not a hard limit, the user's choice) leaves room; the test's ceiling is 12 MB.
5. **Scripts.** `scripts/textures/fetch.sh` downloads the sources and `convert.py` (Pillow, not cwebp) writes the folder. The budget test is `test/textures.test.ts`: `src/` has no Node types, and `test/` can't import `src/`, so it reads the body IDs from `gen/data/physical.ts` as text.
6. **The atmosphere shader** measures each view ray's closest approach to the body's centre: off the disc the glow is brightest at the limb and fades to the shell's edge; on it, the haze brightens towards the limb. The planned Fresnel rim peaked at the shell's outer edge and drew a band. Shells are capped at 6% of the radius (`ATMO_MAX_FRACTION`), so Titan's 600 km (23%) is a halo.
7. **Rings** carry an emissive copy of their strip, so they stay visible at Saturn's low Sun angles and from the unlit side; there are no shadows.
8. **Generic giants** start at 50 Earth masses, not 10, so Uranus- and Neptune-like planets are ice giants. Deimos (1 440 kg/m³) and Callisto count as icy.
9. **Extras are made lazily**, with the body's texture request: the rings, the cloud shell, the night lights and the atmosphere shell.
10. **Warp to a time** refuses only a time already passed ("That time has passed"): the warp-to minimum is 1 s, not a minute.
11. **The tabs keep the arrows**: the sidebar tabs move with the arrow keys, so `[role="tablist"]` joined the guard.
12. **The System tree's glyphs** stay uncoloured, so the tint change S8b-10 listed for them doesn't apply.
13. **The ≡ menu** is a popover with About and the credits (`ui/about/`).
14. **Smoke.** The harness starts Vite with `--bypass-lock`, so `npm run smoke` runs beside `npm run dev`. Textures are checked through the `bodySphere` and `bodyTextures` probes and screenshots (`textures-2-earth.png` to `textures-6-venus.png`); a pixel-spread check on Earth's disc was dropped, since it depended on where the night side fell.

