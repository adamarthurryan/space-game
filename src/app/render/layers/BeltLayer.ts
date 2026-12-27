import { Mesh, RingGeometry, type Scene, type ShaderMaterial } from 'three';
import type { Belt, BeltKind, BodySystem } from '../../../model/system/body';
import { beltAlpha, beltFade } from '../beltBands';
import { createBeltMaterial } from '../beltMaterial';
import type { MapFrame } from '../mapFrame';
import { setObjectPositionAt } from '../precision';
import type { MapLayer, ViewSnapshot } from '../stages';

/** The bands' colours: rock for an asteroid belt, ice for a Kuiper belt. */
export const BELT_COLORS: Readonly<Record<BeltKind, string>> = {
  asteroid: '#c9a77c',
  kuiper: '#8fb4d8',
};

const SEGMENTS = 128;

interface Band {
  belt: Belt;
  mesh: Mesh<RingGeometry, ShaderMaterial>;
  /** Its opacity in full. */
  alpha: number;
}

/**
 * The belts (S16b-26 in planning/sprint-16b.md): one flat band each in the ecliptic round its star,
 * drawn first so that everything else is on top. A hidden band costs no draw call. Not pickable. The
 * strength each is drawn at goes in `frame.beltShown`, which its name follows.
 */
export class BeltLayer implements MapLayer {
  private readonly bands: Band[];
  private readonly scene: Scene;

  constructor(scene: Scene, system: BodySystem) {
    this.scene = scene;
    this.bands = (system.belts ?? []).map((belt) => {
      const ratio = belt.inner / belt.outer;
      const mesh = new Mesh(
        new RingGeometry(ratio, 1, SEGMENTS, 1),
        createBeltMaterial(BELT_COLORS[belt.kind], ratio),
      );
      mesh.scale.setScalar(belt.outer);
      mesh.name = `belt:${belt.id}`;
      mesh.renderOrder = -1;
      mesh.visible = false;
      scene.add(mesh);
      return { belt, mesh, alpha: beltAlpha(belt.mass) };
    });
  }

  update(frame: MapFrame, view: ViewSnapshot): void {
    const { origin, camera: cam, world } = frame;
    for (let k = 0; k < this.bands.length; k++) {
      const { belt, mesh, alpha } = this.bands[k]!;
      const i = frame.indexOf[belt.parentId] ?? 0;
      const distance = Math.hypot(
        world[3 * i]! - origin.x - cam.position.x,
        world[3 * i + 1]! - origin.y - cam.position.y,
        world[3 * i + 2]! - origin.z - cam.position.z,
      );
      const shown = view.layers.belts ? beltFade(belt.outer, distance, cam) : 0;
      frame.beltShown[k] = shown;
      mesh.visible = shown > 0;
      if (!mesh.visible) continue;
      setObjectPositionAt(mesh, world, i, origin);
      mesh.material.uniforms['uAlpha']!.value = alpha * shown;
    }
  }

  /** For the debug handle: each belt's band as drawn last frame. */
  debug(frame: MapFrame) {
    return this.bands.map(({ belt, mesh }, k) => ({
      id: belt.id,
      drawn: mesh.visible,
      shown: frame.beltShown[k]!,
      alpha: mesh.visible ? (mesh.material.uniforms['uAlpha']!.value as number) : 0,
      label: document.querySelector<HTMLElement>(`[data-belt="${belt.id}"]`)?.style.visibility,
    }));
  }

  dispose(): void {
    for (const { mesh } of this.bands) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
