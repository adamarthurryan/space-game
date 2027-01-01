import {
  Color,
  Mesh,
  MeshLambertMaterial,
  Vector3,
  type SphereGeometry,
  type Texture,
} from 'three';
import type { CloudMap } from '../../model/surface/clouds';
import type { GlowLook } from '../../model/surface/heat';
import { STAR_ON_MAP } from './bodyLight';
import { addGlow } from './glowMaterial';
import { patchShader, replaceChunk } from './shaderPatches';

/**
 * A generated world's cloud shell (sprint 16d's step 9a): the cover `model/surface/clouds.ts` made, thick cloud in its
 * bright colour and thin in its dark one. Its material is three.js's, lit as the ground is and black at night, but for
 * what hot ground lights it with from below.
 */

/** The shell's radius over the body's: just clear of the ground's facets, so that its edge doesn't stand off the disc. */
const SHELL = 1.005;

/** How far apart the two places are whose thickness tells how a cloud's top leans, over the radius. */
const STEP = 0.004;

const PARS = /* glsl */ `
uniform vec3 uThick;
uniform vec3 uThin;
uniform vec3 uCloudStar;
float cloudTone = 0.0;
${STAR_ON_MAP}
`;

const COVER = /* glsl */ `
#ifdef USE_MAP
{
  vec4 cloud = texture2D( map, vMapUv );
  cloudTone = cloud.r;
  vec3 star = starOnMap( vMapUv, uCloudStar );
  vec2 dx = dFdx( vMapUv );
  vec2 dy = dFdy( vMapUv );
  float lean = 0.0;
  // Tops stand out where the star is low: brighter on the side towards it.
  if ( star.z > -0.1 && star.z < 0.6 ) {
    vec4 there = textureGrad( map, vMapUv + ${STEP} * star.xy * max( star.z, 0.06 ), dx, dy );
    lean = ( cloud.r * cloud.g - there.r * there.g ) * smoothstep( 0.6, 0.15, star.z );
  }
  diffuseColor.rgb *= mix( uThin, uThick, cloud.r ) * clamp( 1.0 + 1.2 * lean, 0.5, 1.4 );
  // A slanting look goes through more of it.
  float slant = 1.0 / max( dot( normalize( vNormal ), normalize( vViewPosition ) ), 0.3 );
  diffuseColor.a *= 1.0 - pow( 1.0 - min( cloud.g, 0.999 ), 0.5 + 0.5 * slant );
}
#endif
`;

/** What comes up from below comes through thin cloud best. */
const FROM_BELOW = /* glsl */ `
totalEmissiveRadiance *= mix( 1.45, 0.6, cloudTone );
#include <lights_lambert_fragment>
`;

/** After three.js's own constants, which the code uses. */
const withPars = (code: string): string =>
  replaceChunk(code, 'common', `#include <common>\n${PARS}`);

/** The mean colour of a deck that hides all: what its edge is taken to be of. */
export function meanOfDeck({ cover, color, dark }: CloudMap): [number, number, number] {
  let [sum, all] = [0, 0];
  // Here and there is enough: rows twice as long as high, each for as much of the ball as it is.
  const width = Math.round(Math.sqrt(cover.length));
  for (let at = 0; 2 * at < cover.length; at += 37) {
    const weight = Math.cos(Math.PI * ((Math.floor(at / width) + 0.5) / (width / 2) - 0.5));
    sum += weight * (cover[2 * at]! / 255);
    all += weight;
  }
  const thick = sum / all;
  return color.map((c, k) => dark[k]! + thick * (c - dark[k]!)) as never;
}

export interface GeneratedClouds {
  mesh: Mesh<SphereGeometry, MeshLambertMaterial>;
  /** Its star's direction, in the shell's own frame. */
  star: Vector3;
  /** Puts a map on: `glowLook` is how a glow from below is drawn by day. */
  wear(cover: Texture, glow: Texture | null, look: CloudMap, glowLook: GlowLook): void;
}

/** A shell for a sphere of unit radius, as its child; hidden until it wears a map. */
export function createClouds(geometry: SphereGeometry): GeneratedClouds {
  const uniforms = {
    uThick: { value: new Color(0xffffff) },
    uThin: { value: new Color(0xffffff) },
    uCloudStar: { value: new Vector3(1, 0, 0) },
  };
  const material = new MeshLambertMaterial({ transparent: true, depthWrite: false });
  patchShader(material, 'clouds', (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = withPars(
      replaceChunk(
        replaceChunk(shader.fragmentShader, 'map_fragment', COVER),
        'lights_lambert_fragment',
        FROM_BELOW,
      ),
    );
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'clouds';
  mesh.scale.setScalar(SHELL);
  mesh.visible = false;
  return {
    mesh,
    star: uniforms.uCloudStar.value,
    wear(cover, glow, { color, dark, opaque }, glowLook) {
      if (!material.map) material.needsUpdate = true;
      material.map = cover;
      if (glow && !material.emissiveMap) addGlow(material, glowLook);
      material.emissiveMap = glow;
      uniforms.uThick.value.setRGB(...color);
      uniforms.uThin.value.setRGB(...dark);
      // A closed deck takes the ground's place: what is behind the world is hidden by it.
      material.transparent = !opaque;
      material.depthWrite = opaque;
    },
  };
}
