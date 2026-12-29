import type { Material, WebGLProgramParametersWithUniforms } from 'three';

/** Changes a material's own shader before it is compiled. */
export type ShaderPatch = (shader: WebGLProgramParametersWithUniforms) => void;

const patches = new WeakMap<Material, Map<string, ShaderPatch>>();

/**
 * Adds a named patch to a material's shader, or with null takes it off. A material can wear several (its light, a
 * glow, night lights), run in the order they came. Materials with the same patches share one compiled program,
 * so two patches of one name must write the same code: what differs between bodies goes in uniforms.
 */
export function patchShader(material: Material, name: string, patch: ShaderPatch | null): void {
  let own = patches.get(material);
  if (!own) {
    own = new Map();
    patches.set(material, own);
    const mine = own;
    material.onBeforeCompile = (shader) => {
      for (const p of mine.values()) p(shader);
    };
    material.customProgramCacheKey = () => [...mine.keys()].join();
  }
  if (patch) own.set(name, patch);
  else own.delete(name);
  material.needsUpdate = true;
}

/** Replaces a chunk that must be there: a three.js that renamed it would else lose the patch in silence. */
export function replaceChunk(code: string, chunk: string, by: string): string {
  const include = `#include <${chunk}>`;
  if (!code.includes(include)) throw new Error(`No ${include} in the shader`);
  return code.replace(include, () => by);
}
