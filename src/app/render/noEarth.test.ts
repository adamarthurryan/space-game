// @vitest-environment jsdom
/**
 * The map in a world with no Earth (sprint 13's risk, S13-28 in planning/sprint-13.md): a
 * generated system goes through the frame's stages, the start view's framing and the labels
 * with nothing named after the real system.
 */
import { describe, expect, it } from 'vitest';
import { createScenario, generatedParams } from '../../generation/scenarios/scenario';
import { DEFAULT_LAYERS } from '../store/mapFilters';
import { AUTO_UNITS } from '../store/settings';
import { defaultBody, startShip } from '../store/viewHint';
import { framingDistanceOf, minDistanceOf } from './camera/framing';
import { createMapFrame, frameWorldInto } from './mapFrame';
import { createLabelRegistry } from './overlays/labelLayout';
import { createTrajectoryMarkerRegistry } from './overlays/trajectoryMarkerLayout';
import { setFrameCamera } from './projection';
import { bodiesStage, labelsStage, projectionStage, shipsStage, type ViewSnapshot } from './stages';
import { bodyStyle } from './bodyStyle';
import { vec3 } from '../../foundation/math/vec3';

describe('the map with no Earth', () => {
  for (const seed of ['1', '7', 'Tavira']) {
    it(`seed ${seed}: frames, projects and labels the stand-in's planet`, () => {
      const world = createScenario(generatedParams(seed));
      expect(world.system.bodies['earth']).toBeUndefined();
      const shipId = startShip(world)!;
      const planet = defaultBody(world);
      expect(world.ships[shipId]!.orbit.parentId).toBe(planet);
      const focus = { kind: 'body' as const, id: planet };
      const d = framingDistanceOf(world, focus, 0);
      expect(d).toBeGreaterThan(minDistanceOf(world, focus, 0));
      expect(Number.isFinite(d)).toBe(true);
      // No real body's map; the star borrows the Sun's, tinted (S13-29).
      for (const b of Object.values(world.system.bodies)) {
        const { texture, mapColor } = bodyStyle(b).surface;
        if (b.class === 'star') {
          expect(texture).toBe('textures/bodies/sun.webp');
          expect(mapColor).toHaveLength(3);
        } else expect(texture).toBe(undefined);
      }

      const f = createMapFrame(world.system);
      bodiesStage(f, world, 0);
      shipsStage(f, world);
      expect(f.ships.ids).toEqual([shipId]);
      frameWorldInto(f, f.indexOf[planet]!, f.origin);
      // Straight down from the framing distance, as the start view (S5b-10).
      setFrameCamera(
        f,
        { offset: vec3(0, 0, d), forward: vec3(0, 0, -1), up: vec3(0, 1, 0) },
        (50 * Math.PI) / 180,
        800,
        600,
      );
      const view: ViewSnapshot = {
        focus,
        selected: null,
        hovered: null,
        frameBodyId: planet,
        activeShipId: shipId,
        previewing: false,
        flash: null,
        layers: DEFAULT_LAYERS,
        trajectoryShips: 'all',
        draft: null,
        targetBodyId: null,
        approachPick: null,
        units: AUTO_UNITS,
        surfaceDetail: 'standard',
        bareGround: false,
      };
      projectionStage(f, world, view);
      const k = f.indexOf[planet]!;
      expect(f.screenX[k]).toBeCloseTo(400, 0);
      expect(f.screenY[k]).toBeCloseTo(300, 0);
      const labels = createLabelRegistry(f);
      const markers = createTrajectoryMarkerRegistry((km) => `${km} km`);
      markers.attach(document.createElement('div'));
      expect(() => labelsStage(labels, markers, f, world, view)).not.toThrow();
    });
  }
});
