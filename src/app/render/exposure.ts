/**
 * How light becomes a picture (sprint 16d's closing changes). The map has one exposure for all it draws, the day side's: every world is lit alike
 * however far its star, as if each were exposed for its own daylight.
 */

/** What the lights of the scene call full starlight (`BodyLayer`), whatever it is in truth: a white ground square to it gives back this over π. */
export const STARLIGHT = 3;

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
