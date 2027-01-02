# sensing/

What a telescope's sensors make of a world, in real units (sprint 16e; `S16e-<n>` in the code is a decision of `planning/sprint-16e.md`). Pure functions. Imports only `math/`, `content/`, `system/` and `surface/`, by lint: no ships, so a viewer's place comes in as a plain vector.

The sensors view uses it: `store/useSensors.ts` (framing) and `ui/sensors/` (limits, sharpness, the histogram's words) from step 10 of sprint 16e; `app/render/sensor/` draws the picture: the CCD's since step 11, the eye's since step 12, the thermal sensor's since step 13, smear since step 14, the exposures of `auto.ts` and `stack.ts` since 14c and 14d, and shadows (`foundation/math/shadows.ts`, drawn by `app/render/shadows.ts`) since 14e.

Import from `index.ts`:

- `light.ts`: a star's light on a body, what the body sends back or gives off by its heat, and the light of a body seen as a point. `Bands` is red, green, blue, as the colour maps are, and `BAND_RANGES` their wavelengths. `luminanceOf` turns them into cd/m², and `nightLuminanceOf` into the same by the eye's rods.
- `optics.ts`: how sharp an aperture is, and the blur to draw; `SENSOR_GRID`, the height of every picture in pixels, and `pixelAngleOf`; the wavelengths a sensor counts through a filter (`bandOf`). `pointShare` is how a point's light spreads over pixels, with its rings once they are wide enough to draw (`RINGS_FROM`), and `pointReach` how far out it matters.
- `halo.ts`: the light a telescope spreads far from where it belongs (`haloOf`: diffraction's wings, roughness, dust), as `Wing`s, in rad or by `inPixels`; `haloLevels` splits it into the bell curves it is drawn by (`Levels`).
- `glare.ts`: the same for the light that the eye scatters itself (`glareAt`, by angle; `EYE_GLARE`, its bell curves in pixels of `EYE_PIXEL`).
- `framing.ts`: `View` (the field and the pan), its limits by the instrument alone (`fieldLimits`, `heldWithin`), the camera of a sensor on a telescope (`cameraOf`) and the frames a view is put together from (`mosaicOf`), a step of easing from one to another (`glide`), and the eye's magnification; `hides`, whether one body stands before another.
- `auto.ts`: **the automatic exposure, all its rules in their order** (step 14c): what it goes by (`goesBy`), and for how long (`autoExposure`): until full, a pixel of smear (`steadyTime`), the camera's shortest with dark filters, the longest; and how that splits into subframes (`inSubframes`, step 14d).
- `stack.ts`: **exposures that take game time** (step 14d): a `Stack` of subframes, its filters in turns; what a stretch of time adds (`sliceOf`, `addedBy`), the first look, the noise of a mean, and when the next begins (`repeats`, `pauseAfter`). It knows no clock: times are seconds since an exposure began.
- `ccd.ts`: electrons, noise, an exposure's dark filters, and smear, for the CCD and the thermal sensor. **What is counted is counted by the camera's real pixels** (`Camera.pixel`), not the picture's: `pixelsIn` says how many of them one of the picture's is the mean of. `unwanted` is what comes to a pixel from no world: the dark current and the telescope's `ownWarmth`; `roomIn` what that leaves of the well. `smearPixels` and `turnPixels` say how far ground goes, and `momentsOf` at how many moments that is drawn.
- `grain.ts`: chance for a pixel of a picture, the same on the GPU.
- `stretch.ts`: the histogram, the stretch (`autoStretchOf` for the bands of a colour picture, one for all) and the balance of colours.
- `warmth.ts`: how hot what a thermal camera sees of a body is, by place and time of day (`warmthOf`, then `warmthAt`): bare ground, sea, and cloud or a giant's high air. It costs some 50 to 75 ms for a disc, so keep the result. `sunwardOf` says where its star stands.
- `heatScale.ts`: from counts to kelvin (`radianceAt`, `kelvinAt`, by tables), the scale (`autoScale`) and its colours (`HEAT_COLOURS`).
- `eye.ts`: what an eye looks at (`gazeOf`), how it gets used to that (`adapt`, `adaptWhite`; `conditionOf` in a word), what it then shows of a light (`sees`), how bright that is by its cones and rods together (`brightnessOf`, `seenLuminance`), and what is lost in dim light.

The telescopes, sensors and filters are data, in `foundation/content/telescopes.ts`.

Rules:

- **Real units.** Light is W/m² per band, or cd/m² where an eye is meant; wavelengths and apertures are metres; distances and radii km, as in `system/`; angles rad. No constant is set for looks, but for how bright a screen shows what the eye is used to (`shownAt`, `DAY`), and how dark an empty sky is in an automatic stretch (`OVER_NOISE`).
- **A sensor reads the true world and loses some of it:** to blur, to noise, to saturation.
- **The eye and the CCD share the light and the optics, and nothing after.**
- What a shader does (`app/render/sensor/`) has its twin here. Those that have one, or will, say so in their comments, and are closed-form: `grain`, `electrons` and `noiseOf` (`counted`), `addedBy` (`added`), `shown` (`stretched`), `pointShare` (with `wingAt`), `sees` (with `response`, `colourLeft` and `brightnessOf`), `towardsEdge`, and by tables `radianceAt` and `kelvinAt` (`thermalRadiance`). Change both together: `test/smoke/shaders.mjs` compares them. The halo of discs and the eye's glare are drawn by passes, and checked there against `wingAt` and `glareAt`.
- `shown` and `response` give linear light, which the screen's encoding (sRGB) comes after.

Tests: `sensing.test.ts`, `stack.test.ts`, and `warmth.test.ts` for heat, against what was measured of the Moon, the Earth, Venus and Jupiter.
