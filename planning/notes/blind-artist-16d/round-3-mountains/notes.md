# Mountain belts from orbit

Files: `belts.c` (the method, one point at a time), `render.py` (belts' lines, map, views, globe), `final.py` (makes every picture), `bench.py` (timing with 32 belts). Pictures: `techniques.png`, `belts.png`, `globe.png`, `extras.png` (sun heights, 2048 against 1024 wide, finer steps, two belts crossing), `height.png` (16-bit, 0 to 9 km = 0 to 65535, 2048 x 1024), `colour.png` (display-encoded and brightened for viewing). Run `python3 final.py` (needs gcc, numpy, Pillow). The plains, sea and air are stand-ins.

## What belts look like, and why

From memory, not checked against photographs.

- From 1,000 to 10,000 km the relief itself is faint unless the sun is low. What shows is colour that follows height: snow, forest, bare rock, valley floor. **The snow line drawn over ridges and valleys is the main sign of mountains**: a white, feathered band, teeth pointing down the spurs.
- There is a clear order: belt, then a few ranges along it, then spurs across the ranges, then smaller spurs across those. Water runs straight down whatever slope is there, so each level stands at right angles to the last. Evenly grainy noise has no order, hence leather.
- Two-sided. The side facing the diving plate is steep, short and often wet (Himalaya: dark forest, then snow, within 150 km). Behind is a long slope or a high, flat, dry plateau with a few low ranges (Tibet, the Altiplano).
- The front is a chain of arcs, bulging towards the plain and meeting in cusps. Width varies by two times along a belt; ends get lower and narrower.
- Squeezed layers make long parallel folds of finite length that overlap and fork (Zagros). Worn down, the hard beds stand up as thin ridges, in canoe shapes and zigzags where a fold dips (Appalachians). Rivers cut straight through in a few places.
- Volcanoes are separate dots 100 to 300 km apart, a little behind the front.
- Real spurs are 10 to 30 km apart, too fine for 20 km pixels. They must be drawn 3 to 6 times too wide, or left out.
- Never seen: even grain, equal spacing, ridges that start nowhere on a slope, snow in round blobs, both sides alike, an outline of constant width, spurs all at one angle.

## Techniques tried (`techniques.png`)

Cost is for a belt pixel at 2 samples, everything included (belt search, colour); one core, gcc -O2, 32 belts on the 2048 map. All five share the same outline, cross-section and colour, so the pattern alone differs.

| | ns | gain | fault |
|---|---|---|---|
| A even ridged noise | 2,180 | none, the old result | felt; snow in a solid mass |
| B ridged noise stretched along the belt | 2,350 | direction | brush strokes or wood grain; no spurs |
| C valley tree: jittered 1-D cells along, then down each valley | 2,480 | true valleys down each side | a row of teeth, plainly regular; ribs run across the plateau |
| D folds: waves in long cells | 2,930 (varied from 2,230 in smaller runs) | ranges that end, overlap and fork; good for old belts | smooth sausages in young belts |
| **E folds + slope-steered spurs** | 2,900 | feathered snow, spurs off every range, plateau stays calm | below |

E costs about a third more than leather.

## Recommended method (E), step by step

Lengths in km. `ss` = smoothstep, `mix(a,b,t)`. `noise(P/L)` = 3-D gradient noise on the sphere point, wavelength L. Shared by all belts: `n1 = noise(620) + .5 noise(300)`, `n2 = noise(170)`, `n3 = noise(900)`.

1. **Belt line.** Smooth curve through the control points, resampled every 70 km (at most 128 points), with tangent T and leftward normal C at each point. The steep front is on the right. Per belt: front width wR, back width wL, height H, age 0 or 1, plateau 0 to 1, range spacing, kind (collision, coast, old), seed.
   Used: collision wL 620, wR 240, H 5.2, plateau 1, spacing 165; coast 290, 190, 4.3, .55, 135; old 200, 190, 1.5, 0, 135.
2. **Skip.** For each 16 x 16 block of the map, list the belts within reach of its centre. Most blocks have none.
3. **Belt coordinates.** Nearest line point, then the segment beside it. Let g0, g1 be the offsets from its two ends dotted with their tangents; the position in the segment is g0/(g0-g1). This is smooth where a simple nearest-segment test would crease. It gives s (along) and d (across). Extend the end segments outward.
4. **Outline.** `fade = ss(-.03,.26,u) ss(-.03,.26,1-u)`, u = s/length. Widths times `(.35+.65 sqrt(fade))(.95+.3 noise1d(s/900))`; H times `(.22+.78 fade)` and slow noise. Shift d by 45 n1 + 22 n2 + 80 n3 (old belt: 30, 22, 30) and, for young belts, by the arcs `95 (sqrt(sin²(pi s/1150 + .6 n3)+.03) - .6)`. Then x = d/width, -1 at the front, +1 at the back; back width times `1 + .4 n1 + .5 n2` for a ragged back.
5. **Cross-section y(x).** Front: 0.6 smoothstep + 0.4 straight. Back: `a^1.5`, a = 1-x, mixed towards a flat 0.8 to 1 by the plateau amount, which is present only in the middle of the belt. Old: a low dome. Strength `m = ss(0,.22,y) fade`; weight w = m². Take the slope of y by a small step in x.
6. **Ranges, or folds.** Cells in (s, d), 430 long by 1.5 spacings across (520 for old belts), each row shifted, one random point per cell. For the 3 x 3 nearest cells: offsets a, b from the point in cell units; weight `(1-a²-b²)²`; a wave in d through that point, its spacing varied ±15% and its line tilted a little. Sum the weighted cosines and sines. **Sum over belts too, weighted by w, and only then divide by their length** (not below .35): this is why two belts meet without a seam.
7. **Old belts only.** Turn the fold wave c into a layer height `S = c(.5+.25 n1) + .55 noise(s/330, d/260) + .12 n2`, and use `cos(2 pi S)` as the ridge. Ridges are then level lines of a folded bed: canoes and zigzags for one extra noise.
8. **Straight slopes.** Turn a cosine c into `1 - 2 acos(c)/pi` (a cheap acos will do): sharp crest and valley, flat faces that catch the light. Mix towards the plain cosine for old belts, and when the spacing nears 3 pixels.
9. **Downhill direction.** G = sum of w · C · (2 x belt slope + slope of the ranges, from the sine in step 6). No differences between pixels. Ranges weaken to .38 at the outer flanks, so spurs run on uninterrupted to the plain.
10. **Spurs A, 115 km.** Points jittered in latitude rows over the whole sphere (cell 1.25 x 115; the number of cells in a row follows the cosine of latitude, so no seam or pole trouble; make the table once). For the 3 x 3 nearest points: weight `(1-r²)^4`, wave in the direction **across** G, passing through the point, spacing varied ±20%. Sum cosines and sines and normalise as before. Where G is small, or on a range's own crest or floor, keep the range's value: spurs then hang from crests.
    `r = ranges · mix(1,.62,f) + .62 f · spurs` (.25 for old), f = the fade just described.
11. **Spurs B, 66 km.** Add spurs A's slope to G and repeat, strength .42. This makes the branching.
12. **Pixel size.** Fade A by `ss(1.8, 4.2, 115/px)` and B by `ss(2, 4.6, 66/px)`. At 2048 A is full and B about 60%; at 1024 A is about 40% and B is gone.
13. **River gaps.** Jittered lines across the belt, about 330 apart (300 old), random strength, many near nothing, wandering with n1 and n2; pull r down to -.85 there. None on the plateau.
14. **Height** = `y H + relief (1.05 r + .15)`, relief = .42 H (young; less on the plateau) or .33 H (old), times `ss(0,.35,strength)`. Old belts' base is .45. Volcanoes (coast): one jittered point every 230 km, about a fifth left out, a bell 26 to 41 wide, up to 2.4 km, dark skirt and white top.
15. **Colour from the same numbers.** Snow: `ss(-1, 1.3, h + r - line)`, line 4.75 km, lower on the wet side, higher on the plateau; adding r is what feathers it. Forest: wet side, below about 2.5 km, reaching up valleys. Pale silt in dry valley floors, darker rock on slopes, grey-tan plateau. Darken valleys and lighten crests by about 28%, so the structure survives a high sun. Let ridges carry belt colour a little further into the plain than valleys do. Old belts: wooded ridges, lowland colour in the valleys.
16. **Two samples per pixel**, a quarter pixel off centre on diagonals that alternate from pixel to pixel, averaged. Needed: snow edges and old ridges look blocky without it.

### Work and time

Per sample, one belt in reach: about 60 to 70 distances to line points, 8 to 9 gradient noises (3-D, 8 corners), 9 fold cells, 2 x 9 spur points (about a third in range and needing a sine and cosine), 1 river, 3 volcanoes. Roughly 1,500 to 2,500 arithmetic steps (estimated, not counted), so 3,000 to 5,000 per pixel at two samples. Sine is a two-term parabola fit.

Measured: 148,000 belt pixels (7.1% of 2048 x 1024) in **0.43 s**, about 2.9 microseconds each; 1024 wide 0.11 s. Scaled to 10%: about **0.6 s**. One sample: about 0.32 s. This is C; plain JavaScript may well be about twice as slow, not measured. Easy saving: the line search and n1, n2, n3 could be shared by a pixel's two samples.

## What still looks fake

- At 20 km a pixel the spurs are only 3 to 6 pixels wide. They read as feathering, not as valleys one can follow.
- Spurs are far too broad for their height. Real ones are finer; this map cannot hold them.
- The dry back of the coastal belt still looks somewhat blocky: spurs meet ranges at right angles and make bricks.
- The green front is too continuous, and there are no fans or river plains beyond it. The belt sits on the plain like an inlay, most visibly on the globe.
- No lakes on the plateau, no rivers drawn along valleys, no glaciers.
- The old belt is faint on the globe, and its ridges run a bit too evenly.
- Two crossing belts have no seam, but the ranges cancel there, leaving a low, snowless knot; a real junction would often be highest. Raising H where weights overlap would probably help (not tried).
- Under a sun 60 degrees up only the colour works; the shading almost vanishes. That is true of photographs as well.
- Closer than about 5 km a pixel, hairline cracks appear where the slope direction flips. Do not use the method at that scale without rounding them off.
- A belt line that bends tighter than its own width will crease on the inside. Not tested.
