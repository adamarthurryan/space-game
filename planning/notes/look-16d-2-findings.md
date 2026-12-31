# Sprint 16d: what we found at look 2

**A record of the pictures made at step 11;** the sheets linked here have since been replaced by new ones (step 14). Step 12 mended faults 1 to 5 and 7 to 10, and much of 6 and 12. Fault 11 is mostly left, as are, of 12, Callisto's red, the pale crust, the lone stained pool, salt pans and the red tops of aurorae.

Our own reading of look 2's pictures (step 11 of [sprint-16d.md](../sprint-16d.md)), as input for step 12. Nothing was changed. About 170 worlds were looked at: the Shortlist's 83, by kind from `seed-1` to `seed-360`, and the three sea-under-hydrogen worlds found up to `seed-2400`. The sheets are in [look-16d-2/](look-16d-2/), and the user's page is [look-16d-2.md](look-16d-2.md).

Faults come worst first: a picture that says something false is worse than one that is only ugly. Causes marked *(likely)* were read from the code, not tried out. Sizes: small is a few lines in one place, medium a new rule or pattern in one or two files, large several of those.

## The questions put to this look

- **Do lava, sand and ice still look like stickers?** Yes on ground without air or cloud, which is most volcanic worlds, cratered worlds with lava, and frosty ones. Under real cloud and air it is far less noticeable, and on arid and desert worlds it is no longer the main fault (that is fault 1). Sand and thin ice are now mostly fine. Lava and frost are not.
- **Do worlds of one kind look alike?** Some do: closed cloud decks, hazy worlds, plain sub-Neptunes, molten worlds under steam (fault 6). Cratered, living, icy and giant worlds differ well.
- **Do facts contradict the picture?** Yes, one often: dry ground that reads as sea (fault 1). It also hides life (fault 3).
- **Seams, pinched poles, blocks, straight lines, odd shapes?** No seam and no pinch, on 12 worlds seen from over a pole and 6 where the map's sides meet. Straight lines and odd shapes: faults 2, 5 and 9. Blocks: only small salt pans close up.
- **Is the real Earth's cloud map drawn too faintly?** Yes, by a mistake in how the file is read, not by choice (fault 4).
- **Do the sizes of map jump?** No. Places, colours and brightness agree at 6, 48 and 500 pixels. At 48 the relief appears, at 500 it only gets sharper.
- **Do aurorae move well?** They neither freeze nor flicker, as far as this can be told. At normal speed the folds take four minutes, so they look almost still for 15 seconds at a time (from one frame to the next, 2.5 s later, light moves by 4% of its mean). At ×100 the change is smooth (about 30%). At ×10,000 and faster the planet's spin carries the ring round in jumps, as it does everything on the ground. Software rendering gives a few frames a second: flicker at 60 needs a look on a real screen.

## Faults

### 1. Dry, dark ground reads as sea

- **Where:** `seed-111` gen-p5 (sea 2%, lava 98%), `seed-126` gen-p3 (1.6%), `seed-148` gen-p5 (0.7%, lava 90%) and Usa VII a (8%, lava 85%) look like ocean worlds. Lava patches look like lakes on Brindeisos VI, Ono VI and `seed-14` gen-p4. Kava IV d, at 103 K, has blue "seas". Kriaka IV, at 787 K, has them under steam.
- **Measured:** the lava of `seed-148` gen-p5 is (27, 23, 21) without its air and (59, 76, 102) with it. The deep sea of `seed-138` gen-p4 is (8, 29, 54).
- **Cause:** `airLight` in `src/app/render/bodyLight.ts` adds clear air's blue light to whatever lies below. That is the right physics for clean air. But no dry world has clean air, and `clearAir` knows only gas, no dust.
- **Fix, medium:** dust in the air of dry worlds, by the facts (share of dry ground, wind, pressure, no rain): a warm haze over the blue, as Mars has, thinning with sea cover. Weathered lava under air should also be lighter and browner than fresh lava (the `lava` colours in `palette.ts`, `dusted` in `makeup.ts`): `dusted` now falls to nothing between 2 and 40 bar. Check that seas stay the only dark blue thing on the map.

### 2. Lava lies on the ground like a sticker

- **Where:** Usa I, Eileso I, Iandarras II and IV, Ono III, Fabates III and IV, Kriaka I and IV a, `seed-11` gen-p1. The same in reverse where lava covers nearly all: what is left of the older ground lies on it as tan chips (Goda III, Thiandi II, `seed-4` gen-p1). Volcanoes are small black splats, like maple leaves or ink, all of one sort: Usa I, Cialuda III, Kriaka I, Iandarras II.
- **Cause** *(likely):* two flat tones that meet at a line. `lavaMargin` in `kinds/rocky.ts` makes the shore 0.012 of the relief wide, a pixel or less from afar, and lava has one tone inside. Flows in `volcanoes.ts` are fingers round a centre with three ages, whose darkest stands out against everything.
- **Fix, large, best in two:** (a) medium: lava plains of several ages and tones that lap over each other, edges that fade where flows are old and dusty, some old ground showing through thin lava; (b) small to medium: volcanoes that differ (wide shields with faint long flows, fissures, a few fresh dark ones), older flows close to the ground's own tone. The user has put blotchy volcanic worlds off to a later sprint; (b) and the edges can be done without that.

### 3. Life hardly shows

- **Where:** living land is mauve or grey, not green, on Brindeisos VI and VII, Ono V and VI, Kesi V, `seed-28` gen-p6, `seed-21` gen-p2, `seed-4` gen-p4. With Clouds off the green is there.
- **Measured:** `seed-21` gen-p2's plants are (42, 43, 18) without air and (76, 98, 122) with it. Goda V and Raka IV, with 1.6 and 0.8 bar, look right.
- **Cause:** fault 1's, on 4 to 10 bar of carbon dioxide. Living worlds are wet, so dust won't mend it.
- **Fix, small, with fault 1:** draw deep air's blue less strongly over land: `AIR_SHOWN` (0.35) as a curve that takes off more the deeper the air is, so that Earth-like air stays as it is. It is a choice for looks already, and question 6 for the user.

### 4. The real Earth's clouds are drawn too faintly

- **Where:** the real Earth beside any of ours ([sheet](look-16d-2/5-real-earth-beside-ours.jpg)): thin grey wisps over a flat royal blue.
- **Cause:** `BodyTextures` (`src/app/render/bodyTextures.ts`) marks every picture as a colour (`SRGBColorSpace`). The cloud map is not a colour but how much is hidden, so the graphics card darkens it before use. Its mean cover is 23% in the file and comes out as 9%; what covers more than half goes from 14% of the world to 2%.
- **Fix, small:** read this map as plain numbers (`NoColorSpace`). If that is still too thin (about two thirds of the real Earth lies under cloud), add a curve in `createCloudShell` (`earthMaterial.ts`). The sea in the colour map is one flat (30, 59, 118); ours is (8, 29, 54). A darker, less saturated sea in `scripts/textures/convert.py` or in the material would make them match.

### 5. Ridges on ice stand like wires

- **Where:** Goda VIII b, Ono XI a, Giavos VIII a, Raka VI a, `seed-11` gen-p11-m1: bright and black double lines that go on past the edge of night. Long arcs drawn as with a compass on Kriaka VIII, Ono X, `seed-2` gen-p1. Raka VI a's straight lines cross like pickup sticks.
- **Cause** *(likely):* the height and width of a ridge in `cracks.ts` and `kinds/freshIce.ts` don't shrink enough on small moons, and doubling all slopes (S16d-22) makes a knife edge of it. `walk` keeps a line's turn nearly even over its whole length.
- **Fix, small to medium:** lower and wider ridges, limited in slope; lines that bend, end and are cut by younger ones; fewer lines over a radian long.

### 6. Some kinds look alike

- **Where:** closed decks of carbon dioxide are one cream ball (Brindeisos V, Giavos IV, Thiandi III and V, Cialuda IV, `seed-74` gen-p5). Hazy worlds are one orange ball (Usa X, Kesi VIII). Sub-Neptunes are plain (Raka V, Giavos V, Goda VII, Eileso IV). Molten worlds under 1,000 bar of steam look alike. Ocean worlds do with Clouds off, which is true to life.
- **Cause:** true to the facts, as far as they go. `skyOf` in `clouds.ts` picks one of five stuffs with fixed colours, and the pattern is faint.
- **Fix, medium:** more from facts we have. Shade by sulfur (`sulfurOf`), temperature and pressure, broader bands or a Y-shaped swirl by spin, a clearer noon bank on locked worlds. Haze by methane's share, with a darker winter half and a layer standing off the limb. No blind chance beyond the seed.

### 7. Thick skies are marbled

- **Where:** Goda VI, Kriaka IV and VII, Ono VI, `seed-126` gen-p3: thin threads all of one width, like marbled or crumpled paper.
- **Cause** *(likely):* `waterClouds` in `clouds.ts` reads `thread` and `lump` from places the winds have carried off. Where the sky is nearly shut only that fine thread is left to see, and it is folded just as finely everywhere.
- **Fix, medium:** as `closed` goes up, less thread and more of the broad pattern (`big`), and shorter carrying (`CARRIED` in `weather.ts`) for the fine parts.

### 8. Frost and old ice are flat patches

- **Where:** `seed-4` gen-p13 (a cream ball with two or three brown blots), Iandarras X, Cialuda VII b, Goda X, `seed-3` gen-p2: one tone, then a hard edge, then another. `seed-3` gen-p1 is even camouflage all over.
- **Cause:** in `kinds/frosts.ts`, `FROST_MARGIN` is 0.02 against `RED_MARGIN`'s 0.07, and the order that decides where frost lies follows one coarse noise.
- **Fix, medium:** frost that thins out over a wide margin, keeps to hollows and shaded slopes, and shows ground through it; a second, finer order.

### 9. Craters close up: steps and rings

- **Where:** large craters of `seed-14` gen-p4-m1 have even steps like a quarry, and outlines with corners ([in play](look-16d-2/8-in-game-useidu-iv-a.jpg)). `seed-5` gen-p4-m3 has fine even rings round a basin, like a fingerprint. Kava IV d has the same faintly. Small craters' rays are drawn stars, on rock and ice.
- **Cause:** `craters.ts`: terraces go all round at one spacing, basin rings (Valhalla's) are as regular, and rays are straight spokes from a point.
- **Fix, medium:** terraces broken into arcs of uneven width; fewer rings, with gaps; rays for small craters as a soft splash.

### 10. Heat that doesn't glow, or glows too much

- **Where:** Kriaka I (1,334 K, no air) is wholly black at night, and so is Kava I (a giant at 1,562 K), while molten crust at 1,450 to 1,520 K is bright red all over. Cialuda VII a has flood lavas now, and one faint dot shows. With Clouds off, molten worlds' nights are brighter than their days: `seed-20` gen-p5 is (200, 135, 53) by night and (137, 85, 44) by day.
- **Cause:** `canGlow` in `glow.ts` lets only molten and volcanic ground glow, and on volcanic ground only open lava. Giants have none. Day and night are drawn on different scales (`glowByDay`).
- **Fix, small to medium:** one curve of brightness by temperature for all bare ground and for hot giants, starting at about 1,000 K very faintly; more open lava where flood lavas are going on now; keep the night side below the day side.

### 11. Dark worlds with nothing to see

- **Where:** Fabates I and II, Kesi III, Brindeisos I, Goda III, Thiandi II, Hedibi IV, `seed-15` gen-p1, `seed-4` gen-p1, `seed-16` gen-p1. Grey blotches look like cloud on worlds without air. Mercury has too little contrast as well, and dark lava plains are smooth.
- **Cause** *(likely):* lava and hot ground are both dark, and what variety there is comes from a soft, wide noise (`patchesOf`, `mottleOf` in `kinds/rocky.ts`).
- **Fix, medium, with 2a:** flow edges, wrinkle ridges and small bright craters in place of soft patches. The later sprint for volcanic worlds may be the place.

### 12. Smaller things

| What | Where | Size |
| --- | --- | --- |
| The Sun's glint is an orange smudge through deep air, and looks like lava | `seed-254` gen-p5, Eileso V; `bodyLight.ts` | small |
| Storms on giants are identical white eggs; Thiandi VII's red one is a ragged smudge | Kava IV, Cialuda VI; `kinds/giant.ts` | small |
| Pink aurorae are too bright beside the planet; the veil has a notch where a ring's ends meet | Hedibi VI and VIII, Giavos II; `auroraMaterial.ts` | small |
| Callisto is a little too grey (red over green 1.03, real 1.11) | `palette.ts` | small |
| Pale crust hardly shows, a stained pool is one lone blot, a salt pan ends at a crisp crater wall, small pans are blocky close up | `seed-2` gen-p1 and others; `rocky.ts`, `kinds/salt.ts`, `freshIce.ts` | small each |
| Clouds: thickest rain cloud flat at noon, wind patches faint in the glint, clouds drift off their coasts, `rain.ts` gives fast spinners one dry belt | `clouds.ts`, `weather.ts`, `rain.ts` | small to medium |
| Straight scratches in the night ice of locked worlds: unseen while the night is black | `kinds/coldEdge.ts` | small |
| Aurorae: red tops hardly show from above, giants' rings are plain, some sources quoted from memory need checking | `aurora.ts` | small |

Known and left: Eileso V is called "oceans and land" with no land; Iandarras's Shortlist line is out of date; a deck hides Thiandi V's frozen seas.

## Suggested order for step 12

4, then 1 and 3 together, 5, 10, 8, 7, 2b; then 9 and 12 as time allows. 1, 3 and 4 between them take away everything the pictures say that is false, except what fault 10 says of heat. 2a, 6 and 11 are the largest gains in beauty, and could be a step of their own or go to the later sprint with the blotchy worlds.

## What works, and should be left alone

- **Cratered moons** from afar: Kava III b, `seed-1` gen-p3-m1, Giavos IV a.
- **Living worlds under thin air:** Goda V, Raka IV, `seed-75` gen-p3.
- **Ocean worlds with their clouds:** Thiandi IV, `seed-138` gen-p4. **Locked worlds' cloud banks:** Hedibi VII, Eileso V. **Seas under hydrogen:** Hedibi VIII.
- **Banded giants with rings:** Kava III, Cialuda VI.
- **The red night of molten worlds through their cloud:** Iandarras V, Raka I. **Sulfur moons:** Cialuda VII a, Kava V a.
- Aurorae in green and blue, the limb, the edge of night, the changes of size, the poles and seams.

## For step 13

- A frame with an aurora filling the view takes 1.6 to 2.1 times as long in software rendering.
- `surfaceFeatures` of wet worlds takes 190 ms whatever the map's size.
- Cratered rock and old ice are 3 to 7% slower since the crater follow-up (`seed-1` gen-p3-m1 5.7 s), and `generatedSurfaces.test.ts` runs close to its 30 s limit.
