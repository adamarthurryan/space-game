# Sprint 16b: a last look

**Closed by the user**, with the findings below fixed or passed to 16c.

Twelve systems to look at together before the sprint closed (step 10 of [sprint-16b.md](../sprint-16b.md)). Open one with New game ▾ → Generated system… and its seed, or find it in the system browser (seeds starting with `seed-`). Histories need Settings → Developer → Show generator history. Anything found becomes a fix now or a candidate for 16c.

## Binaries

- **`seed-193`, Golla** (orange dwarf, with a red dwarf at 374 AU). The Kozai case: the companion's orbit is almost at right angles, and has stretched the outermost planet, Golla VIII, from nearly round to e 0.9, 0.6 to 12 AU. Look for its long narrow orbit just inside the outer belt, and the `kozai` line in its history. Its thin nitrogen air is now a deposit too.
- **`seed-255`, Tiallo** (two F stars, almost twins, 99 to 390 AU apart). The companion cut the disk to 20 AU and threw a fourth planet out, leaving three giants. Tiallo II wears dark rock rings, being too warm for ice. Look for the second star in its sky, and a second faint day side.
- **`seed-555`, Imese** (two orange dwarfs, 272 AU). Two neighbouring worlds with oceans and life, one oxygen-making, and a second sun of almost the same colour. Is this the sort of system you'd want to arrive in?
- **`seed-74`, Atu** (two red dwarfs, very eccentric: 145 to 749 AU). Thirteen planets inside 23 AU, one a living ocean world. The companion is at its farthest now. Zoom out from it: does the whole orbit read well at that scale?

## Evolved stars

- **`seed-681`, Deilitu** (red giant, 0.45 AU in radius, 1 044 Suns). It swallowed six planets; an ice giant at 871 K is now the innermost. In the browser, look for the hollow ghosts of the lost planets.
- **`seed-957`, Fadarrir** (red giant near the tip: 0.68 AU, 1 930 Suns). The most extreme: it lost a fifth of its mass, so every orbit widened by about a quarter; it swallowed five planets and one's four moons. The rings of Fadarrir I and IV lost their ice and are now faint rock. "Fadarrir C-1" is listed with the asteroids: a comet that dried out.
- **`seed-354`, Stuleika** (a young red giant, 3 Suns across). The thaw: its heat melted the water under Stuleika VI's hydrogen. Is a thaw nobody can see worth telling? The visible kind waits for 16c.
- **`seed-72`, Nukende** (a young red giant), which you have seen. Check what you raised: nitrogen on VII, the star's swelling in the histories, and the star's type. Life at 381 K is now a candidate for 16c.

## Bright rings

- **`seed-249`, Treisi.** Treisi VII has some of the widest and heaviest rings there are: ice, out to 3.8 radii, about eight times the mass of Saturn's, on a planet tipped by 63°. Turn round it, and look from behind.
- **`seed-262`, Ceivi.** Two ringed planets to compare: Ceivi IV, a warm sub-Neptune with dark rock rings, and Ceivi VIII, an ice giant with pale ones. Ceivi V, between them, has oxygen-making life at 290 K.
- **`seed-115`, Rileri** (F subgiant). Rock rings on Rileri III and wide ice rings on V, the largest giant, for scale; also an asteroid belt between the two.
- **`seed-764`, Heviabi** (F subgiant, just past the main sequence). A living world tilted by 83°, two belts of different colours seen from above, and an ice giant with bright rings out in the cold.

## Seen already

All twelve were opened, on software rendering, with no errors in the console and nothing broken in the new kinds of system. Faults noted:

- **Focusing a star from close to a small planet can fill the view with it.** A body already on screen keeps the camera's distance (S5b), and from low over a planet that is right at the star's surface. Zoom out to see it whole. The rule is older than this sprint, and applies to the main star too, but a companion in a planet's sky invites it.
- ~~With a companion framed, markers pile up in a white smudge over the main star and its name.~~ Fixed (S16b-69).
- **Planets cast no shadow on their rings** (known, as before for Saturn).

## Found while looking

**`seed-957`, Fadarrir** (the user's questions). The first two are fixed (S16b-66 and S16b-67); the rest are for 16c.

- **"The surface water boiled" is the wrong line for an airless moon** (III c at 291 K, II d at 368 K). Under water's triple-point pressure ice can't become liquid: it turns straight to vapour, at any temperature warm enough. It now says so.
- **"Life: None" on IV a, which has life under its ice.** The life is alive (began at 1.1 Gyr, never ended). It is hidden from the player on purpose (S15-27), but "None" states something false, and the developer history gives it away. The inspector now says "Under the ice" for such life.
- **Ice on airless bodies is lost at the wrong temperature and pace.** It is safe up to 273 K, so IV a to d keep their ice at 213 K, though in a vacuum it should go well below that (small bodies use 180 K, rings 120 K). Past 273 K it goes with an e-folding time of 50 million years, meant for a steam atmosphere, and for the whole last step of 136 million years, though III c passed 273 K only about 6 million years ago. Without air, on so small a moon, it should be gone in far less.
- **What is left doesn't add up.** II d and III c still hold about 5% of an Earth ocean as vapour with no air to be in, and keep their radius and mass, though ice was over half of them.
- **Steam worlds.** II d (escape speed 0.67 km/s, water vapour at 368 K moving at about 0.58) can't hold steam at all. A moon the size of Ganymede (2.7 km/s) could for a while. With the thawing already moved to 16c.
**`seed-193`, Golla VIII** (e 0.9, 6.29 AU, so 0.63 to 11.96 AU every 18 years).

- **One temperature for the whole orbit.** Stage 6 uses the light at the semi-major axis: 69 K. Averaged over the orbit the light is 2.3 times that (1/√(1 − e²)), about 85 K; with the same air and ice it would swing from about 50 K to 220 K if it answered at once. The user is content to leave it; a candidate for 16c.
- **Interior heat** is now in the inspector (S16b-68).
- **Volcanoes under a deep ocean.** Volcanism looks only at heat, so VIII, over half water, counts as volcanic and its rock feeds its air, though its volcanoes would be under a deep ocean and high-pressure ice. For 16c.
