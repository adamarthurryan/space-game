The principle interface is a 3d map of a solar system, with a filterable view of planets, moons, and other bodies, ships, trajectories, and maneuvering nodes.

The interface allows for easy editing of maneuver nodes for each ship, as well as plotting the trajectory of each ship.

Planets and solar system bodies follow simplified two-body orbital paths around the central sun. Ship trajectories use the patched conic approximation.

---

# Interface Design (draft)

See [features.md](features.md) for the game systems, [architecture.md](architecture.md) for the simulation model, and [gameplay-concept.md](gameplay-concept.md) for the vision. Open questions and decisions are in [decisions.md](decisions.md). The interface targets desktop browsers with mouse and keyboard.

## Principles

- **The map is home.** Every activity is reached from the map, and the player returns to it in one keypress. Logistics is spatial, so the map is never more than one step away.
- **Show consequences, not advice.** Every plan shows its Δv, propellant, transit time, crew dose and effect on stockpiles. The game never says what to do.
- **Scale.** The late game has hundreds of bodies, ships and stations, so every list is searchable and filterable, and the map can be filtered by layer.

## Screen layout

```
┌───────────────────────────────────────────────────────────────────────┐
│ [≡] Sandbox                │ Gen-ship reserves ▓▓▓▓░░ 412 d │ Fe Vol U Pt ▾│ ⚠2 ⏰5 │
├────────────┬──────────────────────────────────────────┬───────────────┤
│[Sys][Flt]  │                                          │ INSPECTOR     │
│[Stn][Rte]  │                                          │ ★ Barge-4 (ion)│
│ ▾ Survey   │                                          │ Orbit: Ceres  │
│  ★Barge-4⏰ │            3D SYSTEM MAP                 │ Δv left 6.2   │
│   Probe-3  │                                          │ Cargo 40/60 t │
│ ▸ Haulers  │                                          │ Dose 12 mSv   │
│ ▸ Mother   │                                          │ Power 180/200 │
│            │                                          │ Route: C→Gen  │
│ Filters ▾  │                                          │ [Plan ▾]      │
├────────────┴──────────────────────────────────────────┴───────────────┤
│ Show: [Haulers ▾] [×1] ◀◀ ▶▶ ×1000 |─●──◆══▶──⏰──☀──▲──| Y2 D143 06:12 │
└───────────────────────────────────────────────────────────────────────┘
 ★ active ship  ● now  ◆ node  ▸━◆━◂ burn  ══▶ thrust arc  ▲ SOI/encounter  ⏰ alarm  ☀ solar storm
```

- **Top bar:**
  - ≡, which opens the game menu (see [Screens](#screens));
  - the scenario;
  - the **Map** and **Sensors** tabs (M and S; sprint 16e): Sensors is disabled, with the reason, when there is no ship to look from;
  - the generation ship's remaining reserves, with time to depletion (this is the run's main clock early on);
  - a summary of system-wide stockpiles of the main resources, which opens the Economy screen;
  - counts of warnings and alarms;
  - the panel toggles, and **⛶** at the right, which enters and leaves full screen (Z; sprint 12, S12-29). It follows the browser's own exit (Esc, F11): its title reads "Full screen (Z)" or "Leave full screen (Z)". Where the browser has no Fullscreen API or refuses it, the button is disabled with the reason as its title. In full screen the first Esc is the browser's and leaves it; the game's Esc chain runs from the next.
- **Left sidebar tabs:**
  - **System:** body tree, including detected minor bodies; the star's asteroids sit under a collapsed Asteroids row, and a generated system's comets under a Comets row beside it (S14-25);
  - **Fleets:** ships;
  - **Stations:** stations and habitats;
  - **Routes:** logistics routes.
- **Right sidebar:** the inspector, with two tabs: the active ship's (★) and the selection's (see [Inspector panel](#inspector-panel)).
- **Bottom:** the timeline and time controls.

Both side panels can be collapsed, so the map can fill the screen.

## Screens

The map is the main view. The other screens are **full-screen views where that suits them** (Economy, Construction and Ship designer all benefit from the space). Each has a keyboard shortcut, and the same key or Esc returns to the map. Clicking a location or object in a screen jumps to it on the map.

| Screen        | Purpose                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------- |
| Map           | Navigation, planning, survey, the overview of everything                                                         |
| Sensors       | What a ship's telescope sees of a body, by eye, by camera or by its heat (built in sprint 16e; see [Sensors view](#sensors-view)) |
| Economy       | Stockpiles by location, production and consumption rates, time to depletion or capacity, flows between locations |
| Construction  | What can be built and what is missing for the rest, and build queues per shipyard or site                        |
| Ship designer | Configure a new ship design (or refit a docked one) from modules, with live derived stats                        |
| Survey        | Survey campaigns, the detection log, and assay results                                                           |
| Surface       | A body's surface map: landing sites, their geology, and planning a landing (milestone 3; not designed yet)        |
| Mothership    | The generation ship: proposed to cover ecology, crew, fabrication and construction (decision 596, not designed yet) |

**The game menu** is the true pause (sprint 10, S10-5): a full-screen overlay that stops the sim and makes everything behind it inert, so nothing can be clicked, focused or reached by a key except the menu's own. The map keeps drawing the frozen world. It opens with ≡ in the top bar, with Esc once the Esc chain has nothing left to close (the open tool, then a preview, then the selection), and with `?` on its shortcuts page; Esc or Resume closes it. It holds:

- **Resume**;
- **Save** (the current slot: the save last saved or loaded, never the autosave; Ctrl+S does the same from the map), **Save as…** (a name, by default "Sandbox 2030-03-14", or a generated system's star, "Tavira 2030-03-14"), and **Import…** (an exported `.json` file, added to the list without loading it);
- the **save list**: the Autosave first (overwritten every 5 minutes of play when the world changed, and before a load or a new game replaces unsaved changes), then the newest first, each with its name, sim date, ship count, when it was saved ("3 min ago") and the scenario; **Load** (double-click or the button, warning "Unsaved changes will be lost"), **Delete** (asks first) and **Export** (downloads `<name>.space-save.json`). A save from another version of the game is greyed, with Delete only. A save restores the world exactly and the view roughly (active ship, selection, focus, frame, Show ▾, the left tab and the camera);
- **New game ▾**: Sandbox, Stress test (100 ships), and **Generated system…** (sprint 13, S13-27): a small form with a seed field (filled with a random seed), a 🎲 button for another, and Create. A seed the generator refuses (empty, over 40 characters, or with a `/`) shows the reason and Create is disabled. While a generated game is open, the menu shows "Generated system, seed Tavira" under its title, the seed selectable to copy, and the top bar's title is the star's name;
- **System browser…** (sprint 14): a page that compares many generated systems, see [below](#system-browser);
- **Settings**: the units of distances (Auto, km, AU), speeds (Auto, m/s, km/s) and ship masses (Auto, kg, t); under **Graphics**, **Surface detail**, how generated worlds are drawn (sprint 16d, S16d-24): Low (a few shared maps) or Medium (each world its own map, sharper up close, with hills and craters that catch the light; the default); and under **Developer**, **Show generator history** (off by default; sprint 15, S15-36, decision 637), which adds a generated body's History to its inspector, and **Hide clouds and air** (off by default; sprint 16d), which draws generated worlds without clouds, haze, air or aurorae, to check their ground. Settings are kept by the browser, not in saves;
- **Keyboard shortcuts**: the sheet of every key, by group (see [Look and feel](#look-and-feel));
- **About and credits**: the texture credits.

Loading or starting a game from the menu's main page leaves the menu open, so nothing moves until Resume. Back (or Esc) from a page returns the focus to the button that opened it. A toast confirms a save ("Saved “Mars run”") or reports a storage failure, over the map or the menu.

### System browser

As built in sprint 14 (S14-28 to S14-37): a wide page of the game menu, so the game is truly paused behind it. It is for everyone for now (decision 632).

- **The range:** what the seeds start with, the first number and how many (200 to start with, at most 1 000). "Tavira" from 1 makes Tavira1, Tavira2… 🎲 picks a random start. **Make systems** runs in the background with a progress bar and **Cancel**; until it is done, the systems from before stay and can be used. Loading a save or starting a game stops it. A range the generator refuses shows the reason in words.
- **Shortlist,** beside Make systems, lists the systems picked by hand instead (15 so far, from sprint 16c's closing look), in under a second. They are rows like any others. Why each was picked is a line under its name in the detail pane ("Shortlisted: …") and in the tooltip of its seed and name; a shortlisted system says so when a range holds it too. The range stays as typed. The list is data, `src/foundation/content/shortlist.ts`.
- **The table:** seed, name, star (its type, and "subg." or "giant" once it has left the main sequence; sprint 16b, S16b-29), mass today, age, metals, planets, giants, moons, small bodies, temperate planets, surface oceans, sub-Neptunes and life (planets and large moons with a surface ocean or surface life today; sprint 15, S15-39; headed Ocean, Sub-N. and Life), migration (headed Migr., a word each: None, Chain, Hot, Tack; the cell's tooltip names it whole), **Materials**, the diagram and **Companion** (a second star's type and distance in AU, "M 281", or a dash; sorting puts the nearest first). Materials (sprint 16, S16-28) is 15 small cells, one per raw material in the content's order, grouped ices, rock and concentrated ores: filled where the material is rich somewhere in the system, a dot where it is lean or bulk, empty where there is none; its text alternative and tooltip name them ("rich: sulfide, platinum; lean: uranium; bulk: water ice; none: salts"), and it sorts by the number of rich materials. It fits beside the detail pane in a 1 400 px window without a sideways scroll: the migration column gave the Materials column its width, and the diagram's least width went from 180 to 160 px; in sprint 16b the Companion column took it to 124 px and the detail pane from 330 to 316 px. A click on a header sorts, another reverses; ties keep the order of the seeds. The table is one Tab stop: the arrows, Page Up, Page Down, Home and End move the selection.
- **The diagram:** the planets on a logarithmic scale from 0.01 to 100 AU, the same for every row, sized by radius and coloured by their present-day surface (lava world, volcanic, cratered, desert, arid, continental, ocean world, icy, Hycean), or by kind where there is no surface (sub-Neptune, ice giant, gas giant; S15-39), with the belts as bands, stronger the heavier the belt (by the logarithm of its mass), and the water line as a tick. The star is a half disc at the left edge, larger and orange once it has left the main sequence; a planet it swallowed is a hollow circle at its old distance; a planet with bright rings has a short bar through it (faint rings, which most giants have, aren't drawn); and an arrow at the right edge points to the companion's type and distance in the next column (sprint 16b). A key is under the table, and each diagram has a text alternative. A second line of the key explains the Materials cells: empty for none, a dot for lean or bulk, filled for rich (sprint 16).
- **Filters:** a search in the seeds and stars' names (Esc empties it), star types, migration, at least so many planets, giants and moons, an impact moon, a temperate planet, has a surface ocean, has small seas (sprint 16c, step 16b), has a Hycean world, has life (S15-39), complex life (sprint 16c, S16c-34; complex or sentient), sentient life (step 14c), life ever (a planet or large moon that ever had surface life), **Binary**, **Evolved star** (a subgiant or red giant) and **Bright rings** (sprint 16b), **Has rich** with a picker of the ten materials that come rich, and **Lacks** with a picker of all 15 (S16-29), **Has a body with** a picker of the worlds' traits, **Has a surface** a picker of how cratered (S16c-37), **Going on now** a picker of the processes that may be going on (a snowball, an overturn, plumes; S16c-23), and **Something going on now** (any of them; sprint 16c); **Reset** clears them. The count reads "37 of 200".
- **The detail pane** shows the selected system: the star, each planet with its kind, distance, mass and temperature, its moons with their origin, orbit ("backward" is against the planet's spin) and make-up, then the belts and the five largest small bodies. The star's figures are today's. Sprint 16b adds a sentence each for a star past its prime, what it swallowed and where its heat thawed water (so far only under a planet's hydrogen); a **Companion star** block (name, type, mass, distance, how far out orbits round the main star are stable, and the planet whose orbit it stretched); each planet's rings ("Bright ice rings, 1.3 to 2.4 planet radii"); and under each belt its mass, largest body, how many there are over 1 and 100 km in radius, and their kinds. After the belts come the asteroids outside them (sprint 16c, decision 676), each group with its counts, mass and kinds: "Drifters 0.04 to 0.52 AU", "Trojans of Cialuda IX, 20.99 AU", "Scattered 0.94 to 139.94 AU" (with how many are among the planets). They are not on the map or in the table. Each planet and large moon also has its present-day surface, air and temperature ("continental · nitrogen 1.01 bar · 288 K", and life if any; a second gas of at least a tenth of the air is named too, "carbon dioxide and nitrogen") and its character line, as in the inspector (sprint 16c), and the star, each planet and each moon a **History** expander, closed at first, with the generator's log as the inspector shows it (S15-39; for everyone, decision 632). Under the star, **Holds** and **Lacks** list the system's materials (holds by best grade: rich, then lean, then bulk) and **Most** names the body holding the most materials; each planet, moon and listed small body then has its deposits, a line each, as the inspector's Deposits section writes them; the other small bodies' deposits fold under a **Small bodies' deposits** expander, closed at first, as how many bodies hold each material and how many of them rich (S16-30). It is beside the table, or under it in a window up to 1 200 px wide. System distances are always in AU, as in the diagram.
- **Open on the map** starts a new game in the selected system, asking first if there are unsaved changes, and closes the menu. The new game holds the same planets, moons and small bodies the browser listed. **Copy seed** copies it. The range, systems, sort, filters and selection stay until the page is reloaded.

## Sensors view

Built in sprint 16e (decisions 692 to 703): the picture from a telescope on a ship, in the map's place. The left sidebar, the top bar and the timeline stay, the clock runs on, and the right sidebar holds the telescope. The map comes back as it was left.

**Ways in:** the Sensors tab or S; **View through telescope** in a body's menu and its inspector; **Telescope** on the ★ tab. M, the Map tab or Esc leads back.

**Ship and target.** The view has a ship of its own, at first the active one, and each ship has one target, at first its navigation target or the body it orbits. In the left sidebar a click on a ship looks from it, and a click on a body points its telescope there (◎ marks it). Neither changes the map's active ship, selection or target. What only the map can show says so ("Focus on the map").

**The picture:**

- **The wheel** zooms in small steps and eases between them, **a drag** pans, and **a double click** puts the target back in the middle. A new target fills about 60% of the height, if the telescope allows.
- **Each ship has one view,** kept from telescope to telescope and from sensor to sensor.
- **How wide** a camera sees goes by its own frames: a view wider than one is put together from up to some 200, each outlined. An eye sees no wider than its pupil takes in of the telescope's beam. The closest zoom goes somewhat past the finest detail, so that the softness shows.
- **Over it:** the target, the ship, telescope and sensor; its distance, its width in the sky and the finest detail there; the frames ("15 × 13 = 195 frames of 2.70′ × 2.70′"); the exposure; what is in the way ("Earth is in the way."); for heat, a scale in kelvin; and the maps' progress and the alarms, as on the map.

**The panel,** from the top:

- **Telescopes:** nine, from a 57 mm close-range camera to a 30 m class. Every ship has them all for now. It starts with the 0.4 m reflector.
- **Sensor:** Eye, CCD or Thermal. One that the telescope lacks is greyed, with the reason. For the CCD, the **filter:** Clear, Blue, Green, Red or Colour, which is three exposures put together.
- **Zoom:** the height of the view, with − and +, what that spans at the target, and Frame. For the eye, the magnification and the beam that leaves the eyepiece.
- **Integration** (not for the eye): Auto or a time. Under Auto the panel says what it came to and why it isn't longer. **A click on the picture** marks the part that it goes by, outlined, and "Go by the whole picture" ends that. **Subframes** are automatic too, or of a set length. **Repeat** takes one exposure after another; until it is touched, only those of about a second or less repeat, so that a bright world is shown live. **Expose again** starts one. **Dark filters** are put in by Auto when the camera's shortest time is too long, or by hand.
- **Display:** the stretch, Auto or black and white points with a straight or logarithmic curve; the histogram, one plot for each band, and its numbers; for a colour picture the **balance:** To the star (white ground in this star's light is white), As counted, or Each band on its own. For heat, the scale in kelvin, and the target's coldest and hottest.
- **Facts:** the aperture, the finest detail, how the optics are kept cold, the camera's pixel, frame and shortest exposure, and for heat its own warmth.

**An exposure takes game time.** It starts with a first look, grainy, and clears as light comes in. The caption has a progress bar ("Exposing, 3 min 20 s of 10 min 00 s: subframe 2 of 4, green"). When done it stays, with the date it ended. A new target, view, telescope, sensor, filter or time starts another; the stretch and the balance only show the same one otherwise. The game menu, the true pause, holds it.

**The eye** needs no exposure. It gets used to the light in real seconds, whatever the game's speed: burnt out for a second or so on turning to something bright, and blind for some seconds on turning to something faint, which the panel says in words. In dim light it loses colour and sharpness. With the system set to less motion it is used to every view at once.

## 3D system map

The map is always 3D. There is no separate 2D planning view.

**Camera**

- Orbit-style controls around a **focus object** (body, ship or station). Double-click an object, double-click or Enter on a sidebar row, or F, to focus it. Focusing an object that is on screen moves only the centre, smoothly, keeping the zoom and the view direction; an object off screen is also framed (a ship by the extent of its path, so a low orbit is seen whole).
- The app starts looking straight down on the Earth–Moon system, with nothing selected (a stopgap until scenarios choose their own start). A generated system, which has no Earth, starts looking down on the stand-in mothership's planet, with the stand-in as the active ship and the ★ tab shown (S13-28); zooming out shows the system. The System tab opens with the star expanded.
- Logarithmic zoom covers the range from low orbit to the whole system in a few scroll steps. Near the focused body the steps shrink (sprint 16d): a wheel notch halves or doubles the distance while the body is small, and once it is about a fifth of the view's height, each notch adds nearer and nearer to a fixed amount to its width (about 14% of the view's height).
- **Plane snapping:** one keypress or button snaps the camera to look straight down on the plane of the ecliptic, or on the orbital plane of the selected body or ship. The view stays a 3D perspective camera, and orbiting the camera again leaves the snapped view.

**Rendering of objects**

- Bodies are drawn at true scale when close. When far away they appear as a fixed-size icon with a label. Up close a body shows its surface map, turned to its true orientation and spinning (also while previewing); a body with no map of its own gets a generic surface for its type (rocky, cratered, icy, gas or ice giant), tinted with its colour. In a generated system (sprint 13, S13-29) the star, its marker and its label take its colour by temperature (the Sun's own pale yellow at the Sun's 5 772 K, orange to red for K and M dwarfs, whiter for F stars), and up close it wears the Sun's map, reddened or whitened to match; its light on the planets is warmer for a cooler star (white for the Sun). Generated planets and large moons wear maps of their own (below). With Surface detail on Low they share a few, by their present-day surface (sprint 15, S15-33 to S15-35): blue oceans with a few islands, or oceans and barren continents, on maps of their own in colour; a dark crust cracked with glowing lava on a molten world; dark volcanic plains (sulphur yellow on a cold, tidally heated moon); ochre to rust deserts; grey to scorched old cratered rock; frost-white ice; pale gold to tan gas giants that darken when hot, Neptune blue to Uranus cyan ice giants, and grey-blue banded sub-Neptunes and pale teal banded Hycean worlds; each tinted by its temperature and varied a little per body. A body's atmosphere glows in the colour of its main gas (carbon dioxide pale yellow, nitrogen blue, methane an orange haze, steam white, a giant's or an envelope's in its own colour), and thick air (from about 10 bar, Venus-like at 100) hazes the disc; an airless body has no glow. Large moons' icy and cratered surfaces are tinted by density (S14-26). Smaller moons, dwarf planets, asteroids and comets, generated or real, are plain grey for now (sprint 16d's closing changes), each in a shape of its own: long and lumpy at a few kilometres, near round from some 250 km in radius. Phobos and Deimos keep their maps. Saturn and the ringed planets of generated systems have their rings (below), Earth its clouds and night-side city lights, and every body with an atmosphere a glow at its limb on the day side (Titan's haze mostly hides its surface). Maps load only when a body is first seen big enough to need one. The texture credits are in the game menu (≡ or Esc) → About and credits.
- **Colours:** bodies' markers, orbit lines, labels and SOI rings take one colour for planets and another for moons and dwarf planets (the Sun has its own). Ships take their **fleet's** colour, and ships in no fleet share one player colour; a grey is kept for ships the player doesn't control. The active, selected and hovered ships stand out by their highlight, not their colour. Labels are decluttered by priority (the focus and selection first, then larger bodies). A ship's label that would overlap its parent's merges into it: "Earth · Kestrel, Tern +2", each name clickable. A new ship flashes for two seconds, with its label shown.
- **Companion stars** (sprint 16b, S16b-4): a second star is drawn as the main one is, in its own colour. From far away it is a small four-pointed star rather than a dot, with its label, so it reads as a landmark. It lights the planets faintly in its colour, more than it truly would, so that a second, dim day side shows; the main star's light stays as it was. Nothing else lights a body (sprint 16d): a night side with no companion star is black but for the twilight at its edge, and the companion's light is at most 2% of the main star's, a trace on a black night.
- **Generated worlds up close** (sprint 16d): each planet and large moon has a map of its own, made from its facts, so what the inspector says of a world can be found on its face: its basins, seas, caps, lava, dark side, bands. A world is first flat in about its own colour, then gets a small map, and sharper ones as it grows on screen, without a jump; the sharpest takes a few seconds, and nothing stops meanwhile. Since sprint 16e all of a system's maps are made in the background when it is opened, with "Making maps: 5 of 17 worlds" and a bar in the lower left corner, and the last five systems opened have theirs at once. Hills and craters catch the light, at twice their height. Hot ground glows, by day as well where it outshines the daylight.
- **Clouds, air and aurorae** (sprint 16d): clouds lie over a generated world by its air, and drift, but for a world with one face always to its star, which has a bank of cloud under it. They cast shadows near the edge of night. Air pales the ground towards the limb, dust makes it warm over dry worlds, and a thick deck hides the ground altogether. Air also carries a little light past the edge of day: a narrow twilight, as strong as the real thing at the day side's exposure and no stronger, hardly there on a world with air like the Earth's, and wide only where the air stands high beside the world's size, as Titan's smog does. The rest of the night is black, and a world without air has no twilight. Worlds with a magnetic field and air, the real Earth and giants among them, have slow aurorae, whole rings of them, as bright as they really are, shown as a photograph by night would. Daylight washes them out, so they are seen only where it is dark; the Earth's own on a common night can hardly be made out, and a giant's or a hot world's may be bright. No filter takes any of this off: the developer setting Hide clouds and air does, on generated worlds only.
- **How bodies catch the light** (sprint 16d): open water mirrors its star in a bright, soft patch, on the real Earth and on generated worlds with seas; it is white in the middle of the disc, and stronger, wider and yellower towards the edge. Airless dusty worlds, such as the Moon and Mercury, are as bright at the edge of a full disc as in its middle; bright icy ones darken a little towards it.
- **Red giants** (S16b-25) are drawn at their true size, up to most of an AU across, and orange to red by their temperature.
- **Rings** (S16b-27): Saturn wears its own map. Any other bright rings get bands, ringlets and gaps made from the planet's ID (so always the same), pale for ice, dark for rock and dull red for dust. Faint rings, as Jupiter's, Uranus's and Neptune's, are a barely visible even sheet. On the map no body casts a shadow on another, nor planets on their rings: the sensors view has shadows and eclipses.
- **Belts** (S16b-26): each asteroid or Kuiper belt is a faint flat band round its star, sandy for asteroids and blue-grey for icy bodies, denser for a heavier belt, with its name in italics at its outer edge ("Tavira Belt"; "Tavira Outer Belt" only for an icy one or the farther of two). The browser calls them "Rocky belt" and "Icy belt". It lies behind everything else, so it hides no orbit, label or body, and can't be clicked: its facts are in the star's inspector. It fades out close to a planet, and from so far away that it is only a few pixels wide.
- **Minor bodies** (asteroids, comets) are drawn as instanced points, coloured by known composition when the resource layer is on. Their orbit lines are only drawn when they are focused, selected, hovered, targeted, or part of an active route, or with the **Asteroid and comet orbits** layer of the Filters panel on. Their labels come last when labels are decluttered; there is no other limit on them, in the real system or a generated one. Comets are drawn like asteroids, with no tails (S14-25). From so far away that an asteroid's or comet's whole orbit is within 16 px of its star, its marker isn't drawn, unless it is focused or selected (sprint 16b, S16b-69).
- **Undetected bodies are not drawn.** Detected bodies whose orbits are not yet well known are drawn as a fuzzy band or arc along the uncertain part of the orbit, instead of a dot.
- **Orbits** of bodies are thin lines, faded by distance from the focus. Moons' orbits are hidden at system zoom.
- **Ship trajectories** are drawn segment by segment, in the ship's colour. The active ship's trajectory is drawn at full strength, and other ships' trajectories more faintly. Line style shows state:
  - solid: current committed path,
  - dashed: the planned path after maneuver nodes. The dashes are fixed to the path, measured along it in space, so they don't crawl while the camera follows a ship or time passes; they re-lay only at a zoom of about an octave (sprint 12, S12-37),
  - **bright and glowing: burns** (the engine on): a node's burn is drawn as a 3 px ribbon with a soft glow in the ship's colour, integrated through gravity, the falling mass and SOI changes, dashed when planned and solid while running, with a small tick across the path at its start and its end. The node's glyph sits on the burn where half its Δv has been delivered,
  - thrust arcs (milestone 3) the same, with small direction ticks showing the steering,
  - a marker at each SOI transition
- Markers, nodes and the gizmo behind a body's disc are drawn faint, without text. The node gizmo shrinks as the planned path after the node gets small on screen (from 60 px arms at 150 px across to 20 px at 37.5 px), and hides below that; zoom in to drag it.
- **Stations** are drawn as icons, with a type glyph (habitat, refinery, depot, shipyard), on their fixed orbits.
- **Reference frame:** trajectories are drawn relative to a **reference frame body**, separate from the camera's focus. A transfer to the Moon looks different in Earth-centred and Moon-centred frames. Focusing a body sets the frame to it, and focusing a ship sets it to the ship's parent; for the active ship (focused or just flown) the frame **follows** it into each new SOI. Selecting alone never changes the frame. **Frame ▾** in the map toolbar lists the focus body and its parents, the selected body, and the active ship's target when it is a body (or, for a ship target, its parent body), marked "◎ Moon (target)" (S12-18), and sets a fixed frame.
- **Markers** on trajectories: periapsis/apoapsis (Pe/Ap), ascending/descending node, SOI enter/exit, closest approaches to a ship or minor-body target (CA 1, CA 2, CA min, with distance, relative speed and ✓ Rendezvous; see [Rendezvous, docking and towing](#rendezvous-docking-and-towing)), entering or leaving a radiation belt, and impact.
- **Ghost positions:** when the timeline is scrubbed to a future time, every object is drawn at its position at that time. At each SOI entry on the selected or active ship's path, the body entered is drawn where it will be then ("Moon at entry", with its SOI ring). The target's ghost shows where a ship or minor-body target will be at the closest approach.

**Picking and context menus** (as built in sprint 12)

- A click picks, in order: a node, a ship's marker, a body's disc, a label, a body's marker, an approach marker, the ghost node, and last a ship's drawn **path**, which selects that ship (hovering it highlights the path). **Ships beat bodies:** a ship's marker within the pick radius is taken even when it is drawn dimmed behind a nearer planet or moon (S12-14). When more than one ship marker is under the click, a small **chooser** lists them ("Select ★ Kestrel", "Select Tern"); the "+2" of a merged label opens the same chooser with every ship of the label. A path in front of a planet's disc picks the planet.
- The active ship's coasting path keeps its ghost node: a click there adds a node. Its other pieces (last revolution, rest of orbit, burns), and any path during a preview, select it like other ships' paths.
- **Right-click** opens the context menu of what is under the pointer: an object (ship, body, fleet row, …), a node glyph, a trajectory marker, or a path (that ship's menu). Right-clicking the **ghost** opens its own menu: **Add node here** (N), **Set alarm at this time ▸** (a global time alarm: at the time, 1 min, 10 min or 1 h before, or Custom…), **Warp to this time**, and **Preview this time**. A ship's, body's and fleet's menus have **Inspect**, which shows it in the inspector's Selection tab. A node's menu (its glyph, its Plan row, its burn on the strip) has **Delete node** (Del), disabled for another ship's node ("Fly this ship to edit its plan (A)") and for a running burn, whose end offers **Stop burn**.
- Menus and popovers (Plan ▾, Frame ▾, context menus) fit on screen: they open below their anchor, or above when there is more room there, take at most the room on that side, and scroll inside. A popover in the inspector fits within the inspector's scroll area.
- The browser's own context menu never appears in the game, except in text fields, where copy and paste keep it.

**Map layers** (toggled in the Filters panel):

- body orbits; ship trajectories (all / shown on the timeline / active ship / none); other ships' maneuver nodes and arcs (the active ship's always show); labels (the focus, the selection and the hovered object keep theirs); belts (on by default, with their names; sprint 16b); SOI spheres (a thin ring of each major body's SOI radius, facing the camera);
- **radiation:** discovered radiation belts as translucent tori, coloured by dose rate. Active solar storms as an expanding shell from the star, with its arrival time at the active ship;
- **resources:** body icons tinted by known composition, with a confidence indicator;
- **survey:** sky regions covered so far, plus orbit-uncertainty bands;
- **logistics:** active routes as lines between origin and destination, with cargo ships along them;
- **infrastructure:** stations, depots and shipyards.

**Filters**

- Toggle by category: planets, moons, minor bodies (by composition or size), stations (by type), ships (by role or fleet).
- A search box (by name, or by composition such as "uranium"). It narrows both the sidebar lists and the map: matches stay, with their parents and the bodies matched ships orbit; Enter focuses the first match.
- The focus and its parents, the selection and the active ship are always shown, whatever the filters. Filters are view state and are not saved. The Filters panel sits at the bottom of the left sidebar, with a Reset link.

## Fleet management

The player manages a fleet of ships but **controls one ship at a time**, the **active ship** (marked ★).

**Fleet list** (the Fleets tab):

- Ships are grouped into named fleets. The player creates, renames and deletes fleets, and moves ships between them by dragging. Ships with no fleet appear under "Unassigned".
- Each ship row shows:
  - its name, colour and engine type;
  - its current SOI, and a countdown to its next event ("Mars SOI in 3 d 4 h");
  - remaining Δv, cargo fill, and crew dose;
  - its route, if it has one;
  - status icons: alarms set, low propellant, an impact predicted on its trajectory, a dose limit approaching, unsheltered crew during a storm warning.
- Status filters: **idle**, on route, thrusting, docked, **in trouble**. These help the player find a ship in a long list. (Milestone 1 has All · Idle · In trouble · Docked; the others arrive with their systems. **Docked** lists stack members and anchored roots.) **Idle** means no enabled node ahead; **in trouble** means low propellant (under 10% of tank capacity), an impact predicted, or a plan over budget. The top bar's ⚠ n counts ships in trouble and opens this filter.
- Each row's status icons: 🔥 burning, ⏰ (a ship, fleet or node alarm covers it), ⛽ low propellant, ✕ impact predicted, ⚠ plan over budget. The next event reads "Moon SOI in 3 d 4 h" or "Burn in 2 h 10 min", and "Burning, ends in 4 min" while the engines are lit.
- The spawn form starts at a 400 km orbit of Earth; in a system with no Earth, at the planet the game started at, at the stand-in's altitude, and its presets built on Earth and the Moon are disabled ("Needs Earth") (S13-28).
- The spawn form, the ship inspector's **Fleet** select, and a ship's context menu (**Move to ▸**) also move ships between fleets, without dragging.
- Clicking a ship, in the list or on the map, selects it; double-clicking also focuses the camera on it. Selecting never changes the active ship: **A**, or the map toolbar's **Fly** button, makes the selected ship active ("Fly Kestrel (A)", then "★ Kestrel"). The Fly button always shows the active ship; when it reads "★ Kestrel", a click selects the active ship and shows the inspector's ★ tab, and a second click focuses it, as F does (S12-13). **`]` / `[`** cycle to the next or previous ship, **`}` / `{`** within the active ship's fleet, and **I** to the next idle ship, in the Fleets tab's order; cycling activates, selects and focuses the ship. A new ship is selected, not flown.
- Clicking a fleet header selects the whole fleet, and its inspector shows its ships and alarms, Rename, Show on timeline and Delete fleet… (confirmed when it has ships or alarms, which move to Unassigned or are deleted). Selecting a fleet sets the timeline's Show ▾ to it (and so the trajectories, when the Trajectories filter is "Shown on timeline"), but no ship becomes active. Double-click a header to rename the fleet in place.

**Only the active ship's nodes and arcs are shown as editable.** Other ships' plans are drawn as small markers. Clicking one selects it, and the inspector shows that ship's plan **read-only** ("fly this ship to edit (A)"). Alarms and the ship's fleet can be changed on any ship; only plan editing needs it to be active. Whether the inspector should edit any ship's plan is open (decisions.md, open question 10).

## Maneuver node and thrust arc editing

The core interaction should be quick, direct, and precise. It always applies to the active ship. Which tools the editor offers depends on the selected engine: **nodes** for high-thrust engines, **thrust arcs** for low-thrust ones. A ship with both kinds of engine can use both.

**Nodes (finite burns)**

- **Create:** hover over the active ship's trajectory. A ghost node (◇) follows the cursor along the path, showing the time from now and the altitude. Click to place it, or right-click it for Add node here, Set alarm at this time ▸, Warp to this time and Preview this time. Nodes can also be added from the inspector's **Plan** section ("Add node ▾"): "at next Pe", "at next Ap", "at next AN/DN" (against the parent's equator until targets exist), or "at time T". "Next" means after the plan's last node, so nodes chain: after a trans-lunar injection, "next Pe" is the lunar periapsis.
- **Edit in 3D:** the selected node shows a gizmo with six handles (prograde/retrograde in yellow, normal/anti-normal in magenta, radial in/out in cyan). Dragging a handle changes that Δv component with **nonlinear sensitivity**: small drags give fine adjustments and large drags give coarse ones (10 px ≈ 0.1 m/s, 100 px = 100 m/s, 300 px ≈ 2.7 km/s). Shift switches to fine (×0.1) and Alt to coarse (×10). Handles that point at the camera are hidden. The gizmo sits on the drawn burn at the node's time, in the frame the burn is steered by (the orbit the ship would be on at that time without it), and is sized by the path after the burn. Dragging the node itself along the trajectory changes its time. There is no ghost node on a burn.
- **Edit numerically:** the inspector shows the node's time (as a date, and as "T+" from now) and Δv components as editable fields. They accept scroll-wheel nudges (Δv 1 m/s, time 10 s; Shift finer, Alt coarser) and typed values, with units (`12 m/s`, `3.1 km/s`, `1d 2h 30m`). Plan Δv is always shown in m/s (`3131.0 m/s`). No number anywhere is shown with a thousands separator, so any value shown can be typed back. Delete removes the selected node. The editor opens inside the ship's Plan list, in the selected node's row, so the plan's totals stay in view. "At next Pe/Ap" and Snap to Pe/Ap are unavailable on a circular orbit, which has no Pe/Ap markers either.
- **The burn:** a node *is* its burn (decisions 443, 461); there is no impulsive option and no toggle. The node's time is when half its Δv has been delivered, and its Δv fields and gizmo edit the burn itself. The editor's **Burn** section shows the burn's start, end and duration relative to now (or the preview time), "Starts late" when a heavier stack or the burn before it has pushed its start later, and "Long burn" when it is long compared with the orbit. While the engines are lit it shows a progress bar, the Δv left in the burn, and **Stop burn**, which ends the burn at once, keeping the propellant not yet burnt; the node's other fields are locked ("The burn is running"), and Delete and Disable stop it too.
- **Refusals:** a node is refused when its burn would start in the past ("The burn would start in the past: it starts 4 min 10 s before the node"), overlaps another burn ("The burn overlaps node 2's"), or the ship has no engines.

**Thrust arcs (low-thrust)**

- **Create:** with a low-thrust engine selected, click-drag along the trajectory to sweep out a burn window. The resulting trajectory updates as the window grows.
- **Edit:** drag the start and end handles of the arc along the trajectory. The inspector holds the start time, duration, throttle, and **steering mode** (prograde, retrograde, normal, anti-normal, radial, fixed inertial, toward target).
- Arcs can be chained: for example, a long prograde spiral, a coast, then a retrograde capture spiral.

**Live feedback while editing** (the trajectory recomputes as you drag; long arcs show a coarse preview first, then refine when the drag ends):

- Δv used and the ship's remaining Δv. The remaining Δv turns red when the plan is over budget.
- Propellant used, by tank type.
- The burn's start, end and duration (for nodes), with a warning when it is long relative to the orbital period.
- Transit time, and **the crew's predicted dose** for the planned path. A dose warning appears when the path crosses a radiation belt, or when an unsheltered crew would be exposed during a forecast storm.
- Power: for solar-electric arcs, the available thrust falls with distance from the star, and the arc shows this.
- The resulting orbit: Pe, Ap, inclination, period, or the encounter it produces ("Mars encounter, Pe 230 km, in 212 d").
- With a target set: the closest approach to the target (distance, relative speed, time), and whether it meets the rendezvous criteria.

**Other actions:** delete, disable (keep the node or arc but ignore it), "warp to node/arc" (a minute before the burn's start; to its end while it runs), snap to the nearest Pe/Ap, and Stop burn on a running burn (also in the context menu of its end on the strip).

## Maneuver planning tools

The active ship has a **Plan ▾** menu in the inspector's Plan section, which works much like MechJeb's maneuver planner. Each tool asks for a few parameters, shows a preview of the result on the map, and adds ordinary, editable nodes or arcs when the player confirms.

- Choosing a tool opens its **panel inline at the top of the Plan section**, so the plan's totals stay in view. Its fields are pre-filled from the ship's path after the plan (the current Pe, Ap, inclination or LAN), with units (`400 km`, `28.5°`, `1h 30m`), and a **When** choice (at next Pe, Ap, AN, DN, or after a time) where the tool has one; choices that don't apply to the orbit are disabled with the reason ("Circular orbit").
- As the fields change, the panel shows the **draft**: each node ("Departure · in 1 y 13 d · 3406.0 m/s") with its **burn row**, the burn's start, end and duration and the finite correction ("Burn in 58 min → 1 h 20 min (21 min 40 s) · 3182.0 m/s, +32.0 m/s for the finite burn"), the tool's Δv and the **Δv left** after it (red when over budget), the resulting orbit or encounter, the tool's readouts (Hohmann: phase angle now and needed, the departure date, transfer time, relative inclination) and its warnings, or why it can't be done.
- The tools solve impulsively, then correct each proposed burn so that, flown as a finite burn, it meets the tool's goal; the correction runs live as the fields change, and a burn too long to correct is the tool's refusal ("This burn is too long for the tool to correct (the Ap is 12 km off)"). "As soon as possible" and "after a time" mean the first burn starts then.
- The map draws the draft path from its first burn's start, its burns as ribbons, dashed short in the ship's colour lightened, with hollow ◇ nodes, its Pe/Ap and SOI markers and the body at its SOI entry; the strip shows the draft nodes as hollow ◇. Nothing in the draft can be picked, and the world doesn't change until **Apply** (Enter), which adds the corrected burns as ordinary nodes and opens the first one's editor. **Cancel** (Esc) closes it; so does flying another ship.
- Tools that need a target (Match planes, Hohmann) are disabled without one. Tools start from the end of the plan, so they chain: after a Hohmann departure, Circularise at next Pe is the capture.
- Hohmann to target works for a target orbiting the same body as the ship, or, by an ejection burn from a near-circular parking orbit, a target orbiting the parent's parent (low Earth orbit → Mars). With **Capture**, it also adds the capture burn: circularising at the target's orbit for a ship, or at the encounter's periapsis for a body, when the departure produces an encounter. Planes are not matched: the readout warns when they differ.
- Hohmann to target, Intercept at time and the porkchop planner aim for an **Arrival Pe** above a body with an SOI (default 300 km, or 100 km above the atmosphere), so the transfer meets the body; for a ship or an asteroid, the arrival is a velocity match.
- **Intercept at time:** the departure (from now), the time of flight, the revolutions (those too short for a solution disabled, with their minimum time) and the branch, Capture and Arrival Pe. It opens at the next Hohmann window, with the cheapest time of flight around it.
- **Bi-elliptic:** the final altitude, the intermediate apoapsis, When, and Circularise at the end; the readouts compare it with Hohmann. **Return from moon** (enabled only around a moon): the periapsis altitude above the planet, and Circularise at the periapsis.
- Built so far (milestone 1, sprints 7 and 8): Change Pe, Change Ap, Circularise, Change inclination, Change LAN, Match planes with target, Hohmann to target, Intercept at time, Porkchop planner, Bi-elliptic, Return from moon. The other tools are not listed until they exist.

| Group      | Tools                                                                                                                             |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Orbit      | Change Pe · Change Ap · Circularise (at Pe / Ap / after time) · Change inclination · Change LAN                                   |
| Plane      | Match planes with target (at AN/DN)                                                                                               |
| Transfer   | Hohmann to target · Bi-elliptic · Intercept at time (Lambert) · Return from moon · Porkchop planner (below)                      |
| Rendezvous | Match velocity at closest approach · Fine-tune closest approach · Intercept target                                                |
| Low-thrust | Spiral out to escape · Spiral in to capture · Raise/lower orbit · Edelbaum transfer estimate                                      |

**The game does not suggest tools.** It shows no hints like "you could circularise here", raises no tool prompts on events, and does nothing automatically. The tools stay in the menu until the player opens it. Working out which maneuver to make is the game; the tools only save the player from the arithmetic.

## Rendezvous, docking and towing

- **Target:** the active ship's target is set from the context menu of a body, minor body, ship or station (on the map, in the System tab or the Fleets tab: **Set as target**, or **Clear target** on the current target), from the **Set as target** button of a body or ship inspector, or with **T** over the hovered object (else the selection; T on the target clears it). It needs an active ship. The ship inspector's **Target** section shows the target's name, distance (and altitude for a body), relative speed (closing or separating) and, for a target orbiting the same body, the phase angle; ✕ clears it. The target is marked on the map with corner ticks in the active ship's colour, and the filters never hide it. The inspector of the target says "◎ Target of ★ Kestrel".
- **Rendezvous** is done entirely on the map, using nodes, arcs and the rendezvous tools (Plan ▾ → Rendezvous). There is no close-range docking view. For a ship or minor-body target, the active ship's path shows **CA 1** and **CA 2**, its next two closest approaches, and **CA min**, the closest in the search span if it is neither: distance (metres below 1 km, from a minor body's surface), relative speed and "in 3 h 12 m", with **✓ Rendezvous** when it meets the criteria (within 500 m, under 2 m/s). The **target's ghost** is drawn where the target will be at CA 1 (or at the marker clicked), as a hollow marker in its style, joined to the ship's point by a thin line. A tool draft has the same markers and ghost on its path. The active ship's target ship has a faint ring while they are in rendezvous.
- The **Target** section adds the next approach and the closest one, **In rendezvous** with **Dock** while in rendezvous with the target, the **Dock on rendezvous** toggle (arming: dock with the target at the start of the next rendezvous, even at high warp; disabled with the reason for a major body), and **Frame pair** within 1,000 km, which frames the ship and its target together.
- **Docking is never automatic.** The active ship docks with **Dock** (the Target section, **Dock with ★ Kestrel** in the context menu or inspector of its target while they are in rendezvous, or **D**). Only the target can be docked with: rendezvous are searched between a ship and its target only, or by arming. No notification follows, since the player asked for it. The docked objects are shown as one stack: members are nested under their root's row in the Fleets tab with 🔗 (⚓ for a root anchored to a minor body), the **Docked** filter lists them, and on the map only the root has a marker and a label, "Kestrel +2".
- The **Stack** section of a member's inspector lists the root (which flies the stack) and its members in docking order, the total mass, the stack's Δv and acceleration, "Anchored to Bennu" when anchored, and **Undock**. A docked member's Plan section reads "Docked to Kestrel: undock to plan".
- **Docked actions** (in the inspector of a docked stack):
  - **Undock**, for the active ship only ("Fly Tern to undock"), with **no separation impulse**: the ships keep the same path and stay in rendezvous until one burns, and the undocking ship's target becomes the stack (or the body) it left, so Dock is still offered.
  - **Transfer cargo:** a two-column panel lists both sides' stockpiles. The player sets quantities to move, and sees the transfer time from the pump or crane rate.
  - **Refit**, at a shipyard: opens the ship designer for this ship.
  - **Start or stop mining**, when anchored to a minor body: deploys the rig.
- **Towing:** a tug docked to a station, a habitat segment or an asteroid flies the combined stack (the ship that docked flies it). Its inspector shows the stack's total mass and the resulting Δv and acceleration, so the cost of moving something big is visible before planning.

## Logistics routes

Routes are repeatable programs, stored as short text scripts, that can start from a manual plan (see [features.md](features.md#logistics-routes)). The text form comes first; the step editing described here is a later view of the same lines.

- **Create a route** from a plan: with the active ship's plan going from A to B, choose "Save as route…". The plan becomes a list of planning-tool steps (for example: wait for window → Hohmann to B → match velocity → dock → unload → return). Steps can be reordered, edited, added or removed. Then set:
  - cargo rules, such as "load all volatiles above 20 t at A, unload everything at B";
  - repeat mode: return trip, loop, or one-way;
  - departure rule: next launch window, or when the cargo threshold is reached.
- **The Routes tab** lists routes with their ships, throughput (t/year), next departure, and status. A route can be clicked to highlight it on the map.
- **Assign ships** by dragging them onto a route. Ships on a route fly automatically. They show a route badge, and their plans are read-only until the ship is taken off the route.
- Problems stop the ship and raise an alarm: a missed window, not enough propellant, the destination full, a storm forecast along the path.

## Economy screen

- **Locations table:** each station, depot, ship hold and the generation ship, with stockpiles by resource, net rates (+/− per day), and **time to empty / time to full**. Rows that will run out are highlighted.
- **Flows view:** a diagram of production chains and of routes between locations, for spotting bottlenecks. (Possibly drawn on the map as the logistics layer instead.)
- **Crew & life support:** crew and population by location, consumption of O₂, water and food, habitat capacity, and dose levels.
- **Power:** generation vs. demand per location, and what is cut first if there is a shortfall.
- Clicking a location focuses it on the map.

## Construction screen

- **Blueprints**, grouped by category: ship modules, engines, shielding, station modules, habitats (work pods → Bernal sphere → O'Neill cylinder segments).
  - Nothing is locked (decision 601). Each blueprint shows its bill of materials and high-tech parts, build time, and the facility and production level it needs, with **what is missing** marked (for example, "uranium 1.2 / 2.0 t"). That is what the player plans toward.
- **Build queues** per shipyard or construction site: projects, the materials delivered so far against what is needed, the current build rate, and the estimated completion time. A project that is waiting for deliveries shows what is missing, and which routes are supplying it.

## Ship designer

The designer is free-form, with no hull classes and no 3D layout (see [features.md](features.md#ships-and-ship-design)).

- Add modules (engines, tanks, cargo, crew, power, radiators, shielding and tools), each with a count and settings. Start from scratch, or clone a saved design.
- There are no caps (decision 605). The **structural mass** that the design's size and thrust require is shown, and how each module added changes it and the Δv.
- **Live stats:**
  - dry and wet mass;
  - Δv when empty and when fully loaded;
  - thrust-to-weight, acceleration, Isp;
  - power balance, heat vs. radiator capacity;
  - shielding factor and the expected dose per month;
  - the material bill.
- Problems are flagged inline: "radiators insufficient for reactor", "no storm shelter for crew", and so on.
- **Capability badges** ("can land", "atmospheric flight"). Each one lists what is missing (for example, "needs landing gear" or "solar array not landing-compatible").
- Designs are saved to a design library, which shipyards then build from.

## Survey screen

- **Survey campaigns:** assign an instrument (on the generation ship, or a survey probe) to a sky region or a target, and see the expected detection limit and the time the campaign will take.
- **Detection log:** newly detected bodies, newly refined orbits, assay results, and newly mapped radiation belts.
- **Body knowledge** is also shown in the body inspector:
  - detection state, and orbit uncertainty (with a bar showing the threshold needed for transfer planning);
  - composition: unknown, a spectral estimate (shown as ranges), or assayed (exact).

## Timeline and time control

- The **×1 button** (Space), warp rate steps (×1 … ×10⁷), "warp to next event", and "warp to selected node". The game is never paused while you play it: ×1 takes the place of the pause (S10-1). Above ×1, the ×1 button (and Space) drops to ×1; at ×1 it returns to the last warp, or ×10. A warp-to runs at up to ×10⁷, slows into its stop, and drops to ×1 there: **1 minute before a burn's start** (so it can still be edited; at its end for a running burn), or **just after any other event** (so the map shows the new frame). The ×1 button or changing the warp cancels it. While a warp-to runs, its ⏩ readout ("⏩ Burn start · node 1 · 4 h 07 min · ×10⁵") floats just above the timeline at the end of the Warp to buttons, so the strip never changes width (S12-30). The true pause is the **game menu** (Esc once nothing else is open, or ≡): a full-screen overlay that stops the sim and blocks the interface until Resume or Esc.
- The timeline strip shows upcoming events for **the selected ships, fleets or stations**, as set by the "Show" selector, which defaults to the active ship. Events shown:
  - burns, and thrust arcs (drawn as bars). A node's burn is one item: a **bar** from its start to its end, bookended by ▸ and ◂ in the ship's colour, with the node's ◆ inside it where half its Δv has been delivered when the bar is wide enough. On the logarithmic axis a burn far ahead is too narrow for both bookends and is drawn as the single ◆ at the node's time; it becomes a bar as it nears. A running burn's bar starts at now. A disabled node is a hollow ◇. Hovering reads "Burn start · node 2 · 4 min" or "Burn end · node 2"; clicking selects the node and previews its time;
  - SOI changes, the target's next closest approach (◎), rendezvous with the ship's target or a ship targeting it (a bar from start to end, bookended by ⊂ and ⊃ like a burn's ▸ ◂, or the single ⊂⊃ when too narrow; a rendezvous under way stays on the strip until it ends, its bar starting at now with no ⊂ and its tooltip reading "ends in …"), armed dockings (⊕), arrivals;
  - stockpile limits, construction completion, survey results;
  - solar storms, game events.

  Events are coloured per object. Alarms show as ⏰ markers at the time they fire. Hovering shows details; clicking jumps the _preview_ to that time. **Show ▾** offers the active ship, the selection (a ship, or a fleet's ships), any fleet, or all ships; "warp to next event" searches the ships shown.

  The strip's time axis is **logarithmic** and **fixed**: from now at the left edge to 10 years ahead, with its knee at 10 minutes, so a node in 20 minutes and an arrival in 200 days fit together and the ticks never move (1 h at 15%, 1 d at 38%, 1 yr at 83%). The time past the end of the active ship's prediction is shaded. Close events stack, then fold into a "+n".

- Right-clicking an event in the timeline strip opens its menu: **Set alarm ▸** (at the event, 1 min, 10 min or 1 h before, or Custom…), Preview, and Warp to. Right-clicking anywhere else on the strip offers **Warp to 2031-01-13 06:00 (T+42 d 3 h)** for the time under the pointer: the clock eases in and drops to ×1 there (Drop to ×1 on still stops it on the way), and a thin tick marks the stop on the strip.
- **Preview scrubbing:** dragging on the strip looks at the future: the whole map is drawn at that time, with the route each ship flies until then drawn faded. It does not commit time, and the clock keeps running. A clear visual mode (a tinted border and a "PREVIEW" badge with a "Now" button) shows when the map is not at "now". Release to return. Clicking an event, or clicking anywhere on the strip without dragging, keeps the preview at that time until Esc, "Now", or the clock catching up. Map editing (the gizmo and placing nodes) is off during a preview. The inspector shows the selection at the preview time: a ship's SOI and orbit, its mass, propellant and Δv left after the nodes passed, its target's distance and relative velocity, and the events after then; a body's orbit. Each previewed section is marked "PREVIEW · T+3 d 4 h", with its values in the preview tint. The plan, modules, fleet and alarms aren't "at a time" and are unchanged.
- An alarm drops the warp to ×1. No event drops it otherwise: the clock already stops at every event exactly, and Drop to ×1 on, alarms and warp-to arrivals are the only automatic stops.
- **Drop to ×1 on ▾:** a popover beside the time controls with a checkbox per event type (burn start, SOI change, impact) and "All events". When an event of a ticked type happens, the warp drops to ×1 exactly at it. By default it drops at a burn's start only. Alarms (per event, with lead times; see [Alarms and alerts](#alarms-and-alerts)) drop to ×1 too.

## Alarms and alerts

- **Setting alarms:**
  - On a single event: right-click an event in the timeline strip, a trajectory marker (SOI change, impact), a node glyph, a node in the Plan list, or an upcoming event in the inspector, and choose **Set alarm ▸** and a lead time. A node (either end of its burn) gets an alarm on that node, which leads the burn's start; the form's When and the alarm list read "Node 2's burn start" (its number in the plan), and the notification "Burn for node 2 starts in 5 min"; any other event an alarm on the next event of its kind at that body ("next SOI entry into the Moon").
  - On a ship, fleet or station: from its context menu (right-click its row, header or marker) or its inspector's Alarms section, choose "Add alarm…": **When** (node, SOI change, SOI entry, SOI exit, impact, closest approach to the target, rendezvous, docking; later arc start, low propellant, stockpile empty, construction complete, …), the **body** (or any; for a rendezvous alarm set on one rendezvous, that object), **only the next one**, and a **lead time** (`10 min`, `1h 30m`). Every alarm drops the warp to ×1 when it fires. The alarm list adds alarms at a time.
- A fleet-wide alarm also applies to ships added to the fleet later.
- **Default alerts**, on unless turned off: solar storm warnings (listing the crewed ships and stations that are not sheltered), a stockpile about to run out, crew dose near its limit, a predicted impact (an alarm an hour before it, for every ship), and a route stopped.
- When an alarm fires, the warp drops to ×1. A notification at the map's top right names the object and event ("⏰ Haulers · Tern: Earth SOI exit in 10 min"), and offers "Go to", which makes that ship active, or selects the station, and focuses the camera on it. Notifications stay until dismissed (×, or Dismiss all).
- **Storm response:** a storm warning offers "Shelter all crew in affected region". Sheltered crew don't work, so the facilities they run drop in output until the storm passes.
- An **alarm list** (⏰ n in the top bar, counting the enabled alarms) shows every alarm, who it covers and when it next fires. Each alarm can be enabled or disabled, edited or deleted from there (snoozing comes later).

## Inspector panel

The content depends on the selection:

- **Body:**
  - physical data, orbital elements and their uncertainty, SOI radius;
  - knowledge state, composition (estimate or assay), radiation belts;
  - actions: "set as target", "plan transfer here".
- **Ship:**
  - modules, mass, propellant, Δv remaining, structural mass, engines (type, thrust, Isp);
  - power and heat balance, cargo, crew and dose;
  - current orbit, fleet, route, target;
  - node and arc list, alarms; while burning, mass and propellant falling with the burn;
  - the **Plan ▾** menu, and docked actions.
- **Station:**
  - modules and facilities (each with its status and rates), stockpiles, crew and population;
  - power, shielding;
  - docked ships, build queue, alarms.
- **Node / arc:** the editor, timing, and resulting orbit (see above), inline in its ship's Plan list.

The inspector is an **accordion** (sprint 10, S10-27): under a header that stays open, each part is a collapsible section with ▸ / ▾, a PREVIEW chip when it is shown at the preview time, and a badge that stays visible while it is closed (⚠ for a plan over budget, an impact or low propellant; a count of nodes, alarms or stack members). Which sections are open is remembered per section (every ship shares the ship inspector's choices) and across sessions. As built in milestone 1:

- **Ship:** the header (name and status, "burning" while a burn runs, Fly / ★, Focus, Target, Dock with, and the Fleet); **Plan** (the node list and totals, the node editor, Plan ▾ and the inline tool panel); **Target**; **Stack** (stack members only); **Orbit** (the current orbit, then the upcoming events); **Alarms**; and **Details** (modules, mass and propellant, engines). Plan, Target and Orbit are open by default. Selecting one of the ship's nodes, opening a tool or pressing N opens Plan (since sprint 12, in the ★ tab; see Tabs below).
- **Body:** a header with Focus, Set as target and Dock with; Physical, Orbit and Sphere of influence, open by default. A star's subtitle is its type ("M-type star"), and a **Star** section comes first (sprint 13, S13-30): spectral type with its name ("M (red dwarf)"), luminosity in L☉, temperature in K and mass in M☉, for the real Sun and generated stars alike. A star past the main sequence (sprint 16b, S16b-25) reads "F-type star · red giant" and "F (red giant)", never a dwarf, and has two more lines: its radius in R☉ (and in AU from 0.05 AU) and the mass it has lost, left out for a save of another generator version (S16b-53). A star with belts has a **Belts** section after Physical: for each, its edges, mass, largest body, counts by size, make-up, eccentricity and inclination. Physical also gives a body's temperatures (sprint 16c, S16c-47): **Surface temperature** (**Temperature at 1 bar** for a giant or under an envelope) for a generated planet or large moon, and **Equilibrium temperature**, by its star's light alone ("254 K (at albedo 0.3)"; a moon's is its planet's), for every body that goes round a star, real ones too; the real bodies have no surface temperature in the data, so they show none, and a star has neither. Under them **Cratering** (S16c-37) says how cratered a generated planet's or large moon's surface is and its basins, the craters of 300 km or more ("Saturated with craters; 48 basins, 4 flooded with lava, the largest 2500 km across"; "Lightly cratered"), and up to three rows, **Largest basin**, **Second basin** and **Third basin**, give their sizes and ages ("2500 km, 4.1 Gyr old, flooded"; sprint 16d). A ringed planet's Physical section gives its **Rings** ("Bright, ice"), their span in planet radii and their mass. A generated planet or large moon has a **World** section after Physical, for every player (sprint 15, S15-37): surface, air and pressure (the main gas and the whole pressure, then the other gases of at least 1% by share, and oxygen: "Nitrogen, 1.50 bar, with 5% methane"; sprint 16c), ice and where it lies ("Polar caps down to 62° of latitude", "In craters near the poles", "A cap on the night side, over 3.1% of the surface"; sprint 16d), ocean and how much of the surface it covers ("On the surface, over 71% of it"), interior heat (against Earth's, and whether it is radioactive or tidal; not for giants, nor in a save of another generator version, S16b-68), volcanism and life, in words (life none, simple, oxygen-making, complex or sentient; under the ice, "Under the ice" or "Complex, under the ice"; S16c-34). Sprint 16c adds the surface's age, its traits and what is going on now (the last two only when there are any), under a one-sentence character line that opens the section ("A small moon of old, dark ice, never separated into rock and ice"; S16c-22). Sprint 16e adds an ocean's salt ("36 g to the kg of water (36 in the Earth’s sea)"), the magnetic field ("27 µT, its poles 12° off the spin axis", or None) and Molten all over, whether the ground ever was ("Until 10 million years after its star began to form", Never or Today; left out under hydrogen; S16e-8). With Settings → Developer → Show generator history on, a generated body (the star too) ends with a **History** section, closed at first: one line per entry, oldest first, the time ("1.2 Gyr", "450 Myr", "12 kyr") in a narrow column, the line, and under it in small text the values a stage 6 entry changed that the line doesn't already say. A large impact is one line, as applied ("A large impact left a crater 707 km across"), though the generator logs it twice, drawn by stage 5 and applied by stage 6; only a body's three largest are dated, and one line says how many basins formed since its crust could hold them (S16c-38). A giant impact's line says what it left ("…, stripping away much of its mantle"; S16c-29), and a snowball or an overturn has a line when it began and one when it ended, with how long it lasted if that was short (S16c-23). The star's says when its giants' orbits went unstable and how hard the late rain of comets was. The history is made again from the scenario's seed once per game; for a save of another generator version it says "The generator has changed since this save, so its history can't be shown" (S15-38, S15-5). With the same setting on, a body with deposits (sprint 16; generated planets and moons with a surface, and small bodies) has a **Deposits** section after History, closed at first (a deposit's rarity, how much of its setting holds it, is shown nowhere, S16c-35), with a count badge (S16-31, decision 646; until sprint 17 decides what the player knows): one line per deposit, "Rich phosphate · old sea beds · 9.1% phosphorus · 2.3 × 10¹⁵ t, large · life in shallow seas": the grade and material (bulk has no word), the setting, the hidden number by what it measures (g/t for the platinum group, % otherwise; carbonaceous rock by its carbon, ammonia of the ice, bulk materials of the body or the air), the estimated tonnes within reach in scientific notation (body masses have no unit setting) with a size class (small under 10¹¹ t, medium to 10¹⁴, large to 10¹⁷, huge above), and the rule that placed it in words (its id in the tooltip). The body keeps the rule but not the log entries it rests on, so the line names the rule only. With the same setting on, a generated world with a surface of its own has a **Features** section under Deposits, closed at first (sprint 16d, S16d-4): a line per deposit with the feature that holds it, the ground there, whether newer ground has buried it, its place and its rule ("Rich phosphate · in dry sea 1, on dry sea bed · 12° N, 140° W · life in shallow seas"), then the surface's features with their places, sizes and ages. No player is told where a deposit lies: salt flats and pale crust on the map are there for anyone to read, with a deposit or without.
- **Fleet:** a header with Rename, Show on timeline and Delete fleet…; Ships and Alarms.

**Tabs** (sprint 12, S12-1 to S12-6). The right sidebar has two tabs under its heading, one shown at a time:

- **★ Kestrel**, the active ship's tab (named after it; "No active ship" and disabled when there is none): a compact header (name, design, status and the ship's Δv, Focus), then **Plan** (the node list and totals, the node editor, Plan ▾ and the tool panel), **Burn** while a burn runs (hidden while that burn's node is selected, since the node editor shows it) and **Target**: the controls that need the active ship, always one click away.
- **Selection**, named after the selected object ("Moon", "Haulers", "Tern · node 2"): the inspector above for it. For the active ship (or one of its nodes) it has no Plan or Target, but a line "Plan and Target are on the ★ tab" that switches tabs; another ship keeps its read-only Plan.

**Selecting never switches tabs by itself**: the Selection tab's label changes and its accent fades once, so the change is seen. The ★ tab is shown by an action that needs it: selecting one of the active ship's nodes, opening a tool, N's Add node ▾ (these also open Plan), Fly, A, the cycling keys, and the toolbar's ★. **Inspect** (in a ship's, body's and fleet's context menu) and a double-click in the System tab or on a Fleets row show the Selection tab. **V** toggles the tabs (with the right sidebar hidden, it shows it); with no active ship the Selection tab shows. The tab is view state, not saved.

**Sticky titles** (S12-7, S12-8). Every section title stays on screen: a title scrolled above the pane's top sticks there, stacked under the titles before it, and one below the bottom sticks there, stacked above those after it. Titles are one line of fixed height (a long PREVIEW chip is cut short). Clicking a stuck title opens its section if closed and scrolls the pane so the title sits in its own place under the titles above, showing as much of the section as fits; clicking a title in its place opens or closes it as before.

## Transfer planner

The porkchop planner is the most detailed of the transfer tools. It opens from the Plan ▾ menu, for the active ship and its target, as a tool panel inline in the Plan section like the others:

- The ranges: the first departure (from now) and the span of departures, and the shortest and longest flights; Capture and Arrival Pe. It opens over two synodic periods and 0.4–1.6 times the Hohmann flight time.
- A **porkchop plot** of total Δv by departure date (across) and time of flight (up), computed with the Lambert solver in the background, with a progress bar and Cancel. One blue ramp from the cheapest cell (brightest) to three times its Δv; cells with no transfer (too soon, past the prediction, or too far out of the parking orbit's plane) are hatched. The cheapest cell is ringed. Hovering a cell shows its dates, flight time and Δv split (departure + capture).
- Clicking a cell (or moving with the arrow keys) picks it: the draft becomes that transfer, refined on the real path, and is drawn on the map with its nodes. "Apply" adds the departure node, and the capture node if Capture is on.
- Under the plot, the **next three Hohmann windows** with their date, flight time and Δv estimate, for players who don't want to read a porkchop plot; each picks the cheapest transfer around its window.
- **Dose overlay:** a toggle colours the plot by crew dose (time of flight × environment) instead of Δv. This shows the trade-off between a cheap, slow transfer and a fast, expensive one.
- A quick Hohmann estimate and the phase angle / next window, shown as a list for players who don't want to read a porkchop plot.
- For low-thrust ships, the dialog shows an Edelbaum Δv and time estimate instead of a porkchop plot.

## Look and feel

- A dark, low-clutter "mission control" style. Thin lines and monospaced numeric readouts. A restrained colour palette, with colour reserved for meaning:
  - ship identity;
  - resources (each with a consistent colour and glyph everywhere it appears);
  - warnings.
- As built (sprint 10, S10-26): every colour comes from a meaning-named token in `ui/theme.css` (warning, active, preview, the player and other ship colours, the fleet palette), shared with the map's colours. Numeric readouts are monospaced with tabular figures, so countdowns and fields don't jitter, and the unit is in the dim text colour. One 1 px border colour, one corner radius, a 4 px spacing scale, two text sizes plus section titles, visible focus rings, and ⚠ always in the warning colour. Every disabled control says why in its tooltip.
- Every number has units, and the units can be switched in the game menu's Settings (km / AU, m/s / km/s, kg / t). **Auto** picks as before: km below 10⁷ km and AU above, km/s from 1 km/s (plan Δv in m/s), t from 10 t. Body masses, close-range readouts (metres below 1 km, m/s below 1 m/s; the Target section's relative speed in m/s with two decimals up to 1 km/s), durations, dates and angles don't switch. A typed number without a unit is read in the unit the field shows.
- **Fixed decimals** (sprint 12, S12-11, S12-34): a unit always prints the same count of decimals, whatever the value, so readouts don't change width as they count: km always one (`412.0 km`, `6771.4 km`), m/s whole and auto km/s two (`7.67 km/s`), plan Δv one decimal of m/s, auto t one (`10.0 t`); a unit fixed in Settings prints the precision of the auto band below it (km/s with three decimals, t with three). AU keeps 4 significant figures below 0.01 AU. Where the unit or band changes with size, it is chosen from the value as rounded for display, so `99.96 km` is `100.0 km` and `999.6 m/s` is `1.00 km/s`, never a flicker between the two. Input fields are right-aligned like the readouts.
- **Durations and countdowns** pad the lower unit to two digits: `2 min 03 s`, `4 h 07 min`, `3 d 05 h`. Under an hour they show seconds (`41 min 30 s`). A duration below a minute keeps one decimal (`42.0 s`); a countdown doesn't (`42 s`).
- Keyboard first for frequent actions. Every shortcut is in one keymap (`ui/keymap.ts`), which drives both the keys and the **Keyboard shortcuts** sheet (a page of the game menu, also opened with `?`):
  - **Views:** M shows the map and S the sensors view (sprint 16e), as the Map and Sensors tabs in the top bar do. Keys that act on the map do nothing in the sensors view.
  - **Time:** Space switches ×1 and the last warp; `,` and `.` step the warp down and up; `>` (Shift+.) warps to the next event of the shown ships; G warps to the active ship's next node.
  - **Camera:** F focuses the selection; E and P snap to the ecliptic and to the selection's orbit plane; the held arrow keys orbit the camera, as a drag does (Shift for finer).
  - **Ships:** A flies the selected ship; `]` and `[` cycle the active ship, `}` and `{` within its fleet, and I jumps to the next idle ship; T targets the hovered object or the selection for the active ship (T on the target clears it); D docks the active ship with its target, in rendezvous.
  - **Planning:** N adds a node to the active ship at the ghost node under the pointer, or else opens the Plan section's Add node ▾ (not in a preview); Delete or Backspace deletes the selected node of the active ship (or stops its running burn).
  - **Panels:** 1 and 2 show the System and Fleets tabs; L and O turn labels and orbit lines on and off (the Filters panel's layers); `\` hides both side panels, or shows them again; V switches the inspector's ★ and Selection tabs; Z enters or leaves full screen.
  - **Game:** Esc closes the open tool, then ends a preview, then clears the selection, and at the end opens the game menu; in the sensors view it goes back to the map and leaves all that as it was; Ctrl+S (⌘S) saves to the current slot; `?` opens the Keyboard shortcuts sheet. In dev builds, the backquote shows the performance overlay.
  - Keys that need an active ship do nothing without one. Every key but Ctrl+S is ignored while a text field has focus or the game menu is open, and Space and the arrows stay with the buttons, the System tree, the Fleets list, the tabs and the menus that use them (a click on the map gives the arrows back).

## Open questions and decisions

Interface questions and decisions are tracked in [decisions.md](decisions.md).
