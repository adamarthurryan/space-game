# sensing/

What a telescope's sensors make of a world, in real units (sprint 16e; `S16e-<n>` in the code is a decision of `planning/sprint-16e.md`). Pure functions. Imports only `math/`, `content/`, `system/` and `surface/`, by lint: no ships, so a viewer's place comes in as a plain vector.

The sensors view uses it: `store/useSensors.ts` (framing) and `ui/sensors/` (limits, sharpness, the histogram's words) from step 10 of sprint 16e; `app/render/sensor/` draws the picture: the CCD's since step 11, the eye's, heat and smear in steps 12 to 14.

Import from `index.ts`:

- `light.ts`: a star's light on a body, what the body sends back or gives off by its heat, and the light of a body seen as a point. `Bands` is red, green, blue, as the colour maps are, and `BAND_RANGES` their wavelengths. `luminanceOf` turns them into cd/m².
- `optics.ts`: how sharp an aperture is, and the blur to draw; `SENSOR_GRID`, the height of every picture in pixels, and `pixelAngleOf`; the wavelengths a sensor counts through a filter (`bandOf`). `pointShare` is how a point's light spreads over pixels, with its rings once they are wide enough to draw (`RINGS_FROM`), and `pointReach` how far out it matters.
- `halo.ts`: the light a telescope spreads far from where it belongs (`haloOf`: diffraction's wings, roughness, dust), as `Wing`s, in rad or by `inPixels`; `haloLevels` splits it into the bell curves it is drawn by.
- `framing.ts`: `View` (the field and the pan), its limits, and the eye's magnification; `hides`, whether one body stands before another.
- `ccd.ts`: electrons, noise, exposure and smear, for the CCD and the thermal sensor.
- `grain.ts`: chance for a pixel of a picture, the same on the GPU.
- `stretch.ts`: the histogram, the stretch (`autoStretchOf` for the bands of a colour picture, one for all) and the balance of colours.
- `eye.ts`: adaptation to brightness and colour, and what is lost in dim light.

The telescopes, sensors and filters are data, in `foundation/content/telescopes.ts`.

Rules:

- **Real units.** Light is W/m² per band, or cd/m² where an eye is meant; wavelengths and apertures are metres; distances and radii km, as in `system/`; angles rad. No constant is set for looks.
- **A sensor reads the true world and loses some of it:** to blur, to noise, to saturation.
- **The eye and the CCD share the light and the optics, and nothing after.**
- What a shader does (`app/render/sensor/`) has its twin here. Those that have one, or will, say so in their comments, and are closed-form: `grain`, `electrons` and `noiseOf` (`counted`), `shown` (`stretched`), `pointShare` (with `wingAt`), and by a table `thermalRadiance`; `luminanceOf`, `response` and `colourLeft` to come. Change both together: `test/smoke/shaders.mjs` compares them. The halo of discs is drawn by passes, and checked there against `wingAt`.
- `shown` and `response` give linear light, which the screen's encoding (sRGB) comes after.

Tests: `sensing.test.ts`.
