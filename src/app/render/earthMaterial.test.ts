import { MeshLambertMaterial, Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { addNightLights, CLOUD_DRIFT_PERIOD, cloudDrift } from './earthMaterial';
import { createRingMesh } from './planetRings';

describe("Earth's extras and rings (S8b-6, S8b-7)", () => {
  it('drifts the clouds one turn per period', () => {
    expect(cloudDrift(0)).toBe(0);
    expect(cloudDrift(CLOUD_DRIFT_PERIOD / 4)).toBeCloseTo(Math.PI / 2, 12);
  });

  it('gates the night map by the night side in the shader', () => {
    const m = new MeshLambertMaterial();
    addNightLights(m, new Texture());
    const shader = { fragmentShader: '#include <emissivemap_fragment>\n' } as Parameters<
      NonNullable<typeof m.onBeforeCompile>
    >[0];
    m.onBeforeCompile(shader, undefined as never);
    expect(shader.fragmentShader).toContain('smoothstep(0.1, -0.1, dot(normal, toSun))');
    expect(m.emissiveMap).not.toBeNull();
  });

  it('lays the rings in the equator plane, u running from the inner to the outer edge', () => {
    const ring = createRingMesh(1.2, 2.4);
    const pos = ring.geometry.attributes['position']!;
    const uv = ring.geometry.attributes['uv']!;
    for (let i = 0; i < pos.count; i += 37) {
      expect(Math.abs(pos.getY(i))).toBeLessThan(1e-9);
      const r = Math.hypot(pos.getX(i), pos.getZ(i));
      expect(uv.getX(i)).toBeCloseTo((r - 1.2) / 1.2, 6);
    }
    expect(ring.visible).toBe(false);
  });
});
