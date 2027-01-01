/**
 * How light becomes a picture (sprint 16d's closing changes). The map has one exposure for all it draws, the day side's: every world is lit alike
 * however far its star, as if each were exposed for its own daylight. Aurorae alone are given in real units, cd/m², and in an exposure of their choosing
 * (`AURORA_EXPOSURE`), which a camera can take over later.
 */

/** What the lights of the scene call full starlight (`BodyLayer`), whatever it is in truth: a white ground square to it gives back this over π. */
export const STARLIGHT = 3;

/**
 * W/m²/sr in each band of the brightest of the Earth's city lights, for pictures in real units (sprint 16e): 100 nW/cm²/sr in all, as the cores of large cities
 * are from orbit (general knowledge, of the order that the VIIRS satellites' maps give).
 */
export const CITY_LIGHTS = 3e-4;

/** The two exposures there are: for a world's day side, beside which its aurorae are thousands to millions of times too faint to show, and for the night. */
export type Exposure = 'day' | 'night';

/** What aurorae are drawn at. */
export const AURORA_EXPOSURE: Exposure = 'night';

/**
 * The night's: a real photograph's, of an aurora from the International Space Station (M. Dominick, posted 2 August 2024: f/1.4, a quarter of a second, ISO 6400). A
 * light meter puts K N² / t S on a picture's middle grey, with K = 12.5 cd s/m² (ISO 2720): 0.015 cd/m². An eye used to
 * the dark sees about as much, though with little colour.
 */
const PHOTO = { stop: 1.4, seconds: 1 / 4, iso: 6400 };
const METER = 12.5;
/** Middle grey, over white. */
const GREY = 0.18;
const NIGHT_UNIT = (METER * PHOTO.stop ** 2) / (PHOTO.seconds * PHOTO.iso) / GREY;

/** cd/m² that a picture shows as 1 of the scene's units: at night, and by a day of so many lux of starlight. */
export const unitOf = (exposure: Exposure, lux: number): number =>
  exposure === 'night' ? NIGHT_UNIT : lux / STARLIGHT;

/** How a picture shows an amount of light, in the scene's units: the renderer's own film curve and the screen's. For shaders that write what is shown themselves. */
export const FILM = /* glsl */ `
vec3 film( const in vec3 light ) {
#ifdef TONE_MAPPING
  return linearToOutputTexel( vec4( toneMapping( light ), 1.0 ) ).rgb;
#else
  return linearToOutputTexel( vec4( light, 1.0 ) ).rgb;
#endif
}
`;
