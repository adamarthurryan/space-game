import {
  AmbientLight,
  Color,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PointLight,
  SphereGeometry,
  Vector3,
  type Scene,
  type Texture,
} from 'three';
import { getBody, type Body, type BodySystem } from '../../sim/body';
import { bodyOrientation } from '../bodyOrientation';
import { bodyStyle } from '../bodyStyle';
import { wantsTexture, type BodyTextures } from '../bodyTextures';
import type { MapFrame } from '../mapFrame';
import { setObjectPositionAt } from '../precision';
import type { MapLayer } from '../stages';

/** Light from the Sun, with no distance decay (S2-6). */
const SUN_INTENSITY = 3;
/** A faint ambient, so night sides are visible. */
const AMBIENT_INTENSITY = 0.12;

/** One body's sphere. */
interface BodyMesh {
  body: Body;
  mesh: Mesh<SphereGeometry, MeshLambertMaterial | MeshBasicMaterial>;
  /** Its own map's URL, if it has one (S8b-10). */
  textureUrl: string | undefined;
  /** The texture has been asked for (S8b-3). */
  requested: boolean;
}

const basis = new Matrix4();
const bx = new Vector3();
const by = new Vector3();
const bz = new Vector3();

/**
 * The body layer: one sphere of true radius per body (S2-6) and the Sun's light, positioned
 * relative to the scene origin every frame. A sphere under 0.5 px is hidden (S2-7). Built for
 * one body system; the renderer is rebuilt when the system changes.
 *
 * Each sphere starts flat in its surface tint, and takes its map once its disc is big enough
 * (S8b-3, S8b-4); it is turned to its body-fixed frame at the map's time (S8b-5). The Sun is
 * unlit, and its map is requested at once.
 */
export class BodyLayer implements MapLayer {
  private readonly group = new Group();
  private readonly geometry = new SphereGeometry(1, 64, 32);
  private readonly bodies: BodyMesh[];
  private readonly light = new PointLight(0xffffff, SUN_INTENSITY, 0, 0);
  private readonly sunIndex: number;
  private readonly textures: BodyTextures;

  private readonly scene: Scene;

  constructor(scene: Scene, frame: MapFrame, system: BodySystem, textures: BodyTextures) {
    this.scene = scene;
    this.textures = textures;
    this.group.name = 'bodies';
    this.group.add(new AmbientLight(0xffffff, AMBIENT_INTENSITY), this.light);
    this.bodies = frame.order.map((id) => {
      const body = getBody(system, id);
      const { tint, texture } = bodyStyle(body).surface;
      const material =
        body.class === 'star'
          ? new MeshBasicMaterial({ color: tint, toneMapped: false })
          : new MeshLambertMaterial({ color: tint });
      const mesh = new Mesh(this.geometry, material);
      mesh.scale.setScalar(body.radius);
      mesh.name = id;
      this.group.add(mesh);
      return { body, mesh, textureUrl: texture, requested: false };
    });
    this.sunIndex = frame.indexOf[system.rootId] ?? 0;
    // The Sun is nearly always seen close up at some point, and its map is small (S8b-3).
    const sun = this.bodies[this.sunIndex];
    if (sun) this.requestTexture(sun);
    scene.add(this.group);
  }

  private requestTexture(b: BodyMesh): void {
    b.requested = true;
    if (!b.textureUrl) return;
    this.textures.request(b.textureUrl, (t: Texture) => {
      const m = b.mesh.material;
      m.map = t;
      m.color = new Color(0xffffff);
      m.needsUpdate = true;
    });
  }

  update(frame: MapFrame): void {
    const { world, origin } = frame;
    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i]!;
      const mesh = b.mesh;
      mesh.visible = frame.sphereShown[i] === 1;
      if (!mesh.visible) continue;
      setObjectPositionAt(mesh, world, i, origin);
      if (!b.requested && wantsTexture(frame.discPx[i]!)) this.requestTexture(b);
      const o = bodyOrientation(b.body, frame.t);
      basis.makeBasis(
        bx.set(o.x.x, o.x.y, o.x.z),
        by.set(o.y.x, o.y.y, o.y.z),
        bz.set(o.z.x, o.z.y, o.z.z),
      );
      mesh.quaternion.setFromRotationMatrix(basis);
    }
    setObjectPositionAt(this.light, world, this.sunIndex, origin);
  }

  /** For the debug handle: each body's texture state and the orientation drawn (S8b smoke). */
  debug(id: string): { requested: boolean; textured: boolean; quaternion: number[] } | null {
    const b = this.bodies.find((x) => x.body.id === id);
    if (!b) return null;
    return {
      requested: b.requested,
      textured: b.mesh.material.map !== null,
      quaternion: b.mesh.quaternion.toArray(),
    };
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.geometry.dispose();
    for (const b of this.bodies) b.mesh.material.dispose();
  }
}
