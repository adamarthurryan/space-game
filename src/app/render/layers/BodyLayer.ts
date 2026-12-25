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
  type Material,
  type Scene,
  type Texture,
} from 'three';
import { getBody, type Body, type BodySystem } from '../../../model/system/body';
import { bodyOrientation } from '../bodyOrientation';
import { atmosphereStyle, bodyStyle, genericTexture, RINGS_BY_ID, starLight } from '../bodyStyle';
import { createAtmosphereShell } from '../atmosphereMaterial';
import { desaturateMap } from '../starMaterial';
import { addNightLights, cloudDrift, createCloudShell } from '../earthMaterial';
import { createRingMesh } from '../planetRings';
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
  /** The texture has been asked for (S8b-3). */
  requested: boolean;
  /** Earth's cloud shell (S8b-7), a child of the sphere, made with the texture request. */
  clouds?: Mesh;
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
      const { tint } = bodyStyle(body).surface;
      const material =
        body.class === 'star'
          ? new MeshBasicMaterial({ color: tint, toneMapped: false })
          : new MeshLambertMaterial({ color: tint });
      const mesh = new Mesh(this.geometry, material);
      mesh.scale.setScalar(body.radius);
      mesh.name = id;
      this.group.add(mesh);
      return { body, mesh, requested: false };
    });
    this.sunIndex = frame.indexOf[system.rootId] ?? 0;
    // A cooler star's light is warmer (S13-29); the Sun's is white.
    const star = system.bodies[system.rootId]?.star;
    if (star) this.light.color = new Color(starLight(star.temperature));
    // The Sun is nearly always seen close up at some point, and its map is small (S8b-3).
    const sun = this.bodies[this.sunIndex];
    if (sun) this.requestTexture(sun);
    scene.add(this.group);
  }

  /**
   * Asks for the body's maps, and makes its extras: Earth's night lights and clouds (S8b-7),
   * rings (S8b-6) and the atmosphere shell (S8b-20), all children of the sphere.
   */
  private requestTexture(b: BodyMesh): void {
    b.requested = true;
    const { texture, mapColor, desaturate, night, clouds, generic } = bodyStyle(b.body).surface;
    const m = b.mesh.material;
    if (texture) {
      this.textures.request(texture, (t: Texture) => {
        m.map = t;
        // A borrowed map is greyed and tinted (S13-29); a body's own is drawn as it is.
        m.color = mapColor ? new Color().setRGB(...mapColor) : new Color(0xffffff);
        if (desaturate) desaturateMap(m, desaturate);
        m.needsUpdate = true;
      });
    } else if (b.body.class !== 'star') {
      // No map of its own: the generic look, tinted by the material's colour (S8b-8); a generic
      // map in colour by its near-white `mapColor` instead (S15-34).
      this.textures.request(genericTexture(generic), (t: Texture) => {
        m.map = t;
        if (mapColor) m.color = new Color().setRGB(...mapColor);
        m.needsUpdate = true;
      });
    }
    if (night && m instanceof MeshLambertMaterial) {
      this.textures.request(night, (t) => addNightLights(m, t));
    }
    if (clouds) {
      const shell = createCloudShell(this.geometry);
      b.mesh.add(shell);
      b.clouds = shell;
      this.textures.request(clouds, (t) => {
        shell.material.alphaMap = t;
        shell.material.needsUpdate = true;
        shell.visible = true;
      });
    }
    const ring = RINGS_BY_ID[b.body.id];
    if (ring) {
      const mesh = createRingMesh(ring.inner / b.body.radius, ring.outer / b.body.radius);
      b.mesh.add(mesh);
      this.textures.request(ring.texture, (t) => {
        mesh.material.map = t;
        mesh.material.emissiveMap = t;
        mesh.material.needsUpdate = true;
        mesh.visible = true;
      });
    }
    const atmosphere = atmosphereStyle(b.body);
    if (atmosphere) {
      b.mesh.add(createAtmosphereShell(this.geometry, atmosphere, () => this.light.position));
    }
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
      b.clouds?.rotation.set(0, cloudDrift(frame.t), 0);
    }
    setObjectPositionAt(this.light, world, this.sunIndex, origin);
  }

  /** For the debug handle: each body's texture state and the orientation drawn (S8b smoke). */
  debug(id: string) {
    const b = this.bodies.find((x) => x.body.id === id);
    if (!b) return null;
    const child = (name: string) => b.mesh.children.find((c) => c.name === name);
    const surface = bodyStyle(b.body).surface;
    return {
      requested: b.requested,
      textured: b.mesh.material.map !== null,
      /** The material's colour: the tint, or white under a body's own map (S13-29). */
      color: `#${b.mesh.material.color.getHexString()}`,
      /** The light's colour, the star's (S13-29). */
      light: `#${this.light.color.getHexString()}`,
      quaternion: b.mesh.quaternion.toArray(),
      /** Each extra: absent, made, or shown (its map loaded). */
      rings: child('rings')?.visible ?? null,
      clouds: child('clouds')?.visible ?? null,
      atmosphere: child('atmosphere') ? true : null,
      /** The generic map it wears when it has none of its own (S8b-8, S15-34). */
      generic: surface.texture ? null : surface.generic,
      /** The atmosphere shell's colour and haze, as styled (S15-35). */
      atmosphereStyle: atmosphereStyle(b.body),
      nightLights:
        b.mesh.material instanceof MeshLambertMaterial && b.mesh.material.emissiveMap !== null,
    };
  }

  dispose(): void {
    this.scene.remove(this.group);
    this.geometry.dispose();
    for (const b of this.bodies) {
      b.mesh.material.dispose();
      for (const c of b.mesh.children) {
        if (c instanceof Mesh) {
          (c.material as Material).dispose();
          if (c.geometry !== this.geometry) c.geometry.dispose();
        }
      }
    }
  }
}
