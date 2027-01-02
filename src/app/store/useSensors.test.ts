import { beforeEach, describe, expect, it } from 'vitest';
import { createSandboxWorld, SANDBOX_PARAMS } from '../../generation/scenarios/scenario';
import { bodyStateIn } from '../../model/system/body';
import { norm, scale } from '../../foundation/math/vec3';
import {
  chosenOf,
  inTheWay,
  limitsOf,
  openSensors,
  sensorShipOf,
  drawnView,
  settingsOf,
  shownView,
  viewOf,
  targetOf,
  useSensors,
  viewThroughTelescope,
} from './useSensors';
import { useView } from './useView';
import { useWorld } from './useWorld';

const S = () => useSensors.getState();
const V = () => useView.getState();
const W = () => useWorld.getState();

beforeEach(() => {
  W().replaceWorld(createSandboxWorld(), { seed: 0, params: SANDBOX_PARAMS });
});

describe('the sensors view (S16e-9 to S16e-11 in planning/sprint-16e.md)', () => {
  it('opens on the active ship, at the body it orbits, and changes nothing of the map', () => {
    V().activate('ship-2');
    V().focusOn({ kind: 'body', id: 'mars' });
    const before = V();
    expect(openSensors()).toBe(true);
    expect(V()).toEqual({ ...before, mainView: 'sensors' });
    expect(S().ship).toBe('ship-2');
    expect(S().telescope).toBe('reflector-400mm');
    expect(targetOf(S())).toBe('earth');
    S().selectShip('ship-1');
    S().setTarget('moon');
    expect(V()).toEqual({ ...before, mainView: 'sensors' });
    expect(W().world.ships['ship-1']!.target).toBeNull();
  });

  it("starts at the ship's navigation target, and stays when that changes", () => {
    V().activate('ship-1');
    W().setTarget('ship-1', { kind: 'body', id: 'mars' });
    openSensors();
    expect(targetOf(S())).toBe('mars');
    W().setTarget('ship-1', { kind: 'body', id: 'venus' });
    expect(targetOf(S())).toBe('mars');
  });

  it('starts at the body it orbits when the navigation target is a ship', () => {
    V().activate('ship-1');
    W().setTarget('ship-1', { kind: 'ship', id: 'ship-2' });
    openSensors();
    expect(targetOf(S())).toBe('earth');
  });

  it("sets the selected ship's target and no other's, for all its telescopes and sensors", () => {
    openSensors({ ship: 'ship-1' });
    S().setTarget('jupiter');
    S().selectShip('ship-2');
    expect(targetOf(S())).toBe('earth');
    S().selectShip('ship-1');
    expect(targetOf(S())).toBe('jupiter');
    S().setTelescope('class-30m');
    S().setSensor('thermal');
    expect(targetOf(S())).toBe('jupiter');
  });

  it("gives back each sensor's settings, by sensor, by telescope and by ship", () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    S().setTelescope('class-30m');
    S().setSensor('ccd');
    S().change({
      filter: 'red',
      exposure: { seconds: 0.5 },
      stretch: { black: 10, white: 900, curve: 'log' },
      balance: 'each',
    });
    const set = settingsOf(S());
    expect(set).toMatchObject({ filter: 'red', balance: 'each' });
    S().setSensor('thermal');
    expect(settingsOf(S())).toMatchObject({ filter: 'clear', exposure: 'auto', stretch: 'auto' });
    S().change({ exposure: { seconds: 3 } });
    S().setSensor('ccd');
    expect(settingsOf(S())).toEqual(set);
    S().setTelescope('refractor-100mm');
    expect(settingsOf(S())).toMatchObject({ filter: 'colour', exposure: 'auto' });
    S().setTelescope('class-30m');
    expect(settingsOf(S())).toEqual(set);
    // Another ship takes the telescope in hand, and its own settings; coming back gives all of it.
    S().selectShip('ship-2');
    expect(S()).toMatchObject({ telescope: 'class-30m', sensor: 'ccd' });
    expect(settingsOf(S()).filter).toBe('colour');
    S().setTelescope('refractor-100mm');
    S().setSensor('eye');
    S().selectShip('ship-1');
    expect(S()).toMatchObject({ telescope: 'class-30m', sensor: 'ccd' });
    expect(settingsOf(S())).toEqual(set);
    S().selectShip('ship-2');
    expect(S()).toMatchObject({ telescope: 'refractor-100mm', sensor: 'eye' });
  });

  it('has one view for each ship, which each telescope and sensor holds within its own limits', () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    S().setTelescope('class-30m');
    const near = { field: limitsOf(S())!.min, offset: [1e-8, -2e-8] } as const;
    S().setView(near);
    expect(shownView(S())).toEqual(near);
    // Too near for a smaller one, which shows its nearest…
    S().setTelescope('refractor-100mm');
    expect(shownView(S())).toEqual({ ...near, field: limitsOf(S())!.min });
    expect(shownView(S()).field).toBeGreaterThan(near.field);
    // …and a drag there leaves the zoom that was chosen: it comes back.
    S().pan([0, 3e-8]);
    S().setTelescope('class-30m');
    S().setSensor('thermal');
    S().setSensor('ccd');
    expect(shownView(S())).toEqual({ field: near.field, offset: [0, 3e-8] });
    // Another ship has its own.
    S().selectShip('ship-2');
    expect(viewOf(S()).framed).toBe('earth');
    S().selectShip('ship-1');
    expect(shownView(S()).field).toBe(near.field);
  });

  it('frames a new target afresh and keeps the rest; an old one again too', () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    S().change({ filter: 'blue', exposure: { seconds: 2 } });
    S().setView({ field: limitsOf(S())!.max, offset: [1e-5, 0] });
    const mars = viewOf(S());
    S().setTarget('mars');
    expect(viewOf(S())).toEqual(mars);
    S().setTarget('jupiter');
    expect(settingsOf(S())).toMatchObject({ filter: 'blue', exposure: { seconds: 2 } });
    const jupiter = viewOf(S());
    expect(jupiter.framed).toBe('jupiter');
    expect(jupiter.view.offset).toEqual([0, 0]);
    expect(jupiter.view.field).not.toBe(mars.view.field);
    S().setTarget('mars');
    expect(viewOf(S()).view.offset).toEqual([0, 0]);
    expect(viewOf(S()).view.field).toBeLessThan(mars.view.field);
  });

  it('keeps what is marked for the exposure, by ship, through all its telescopes and views, until another target', () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    expect(viewOf(S()).region).toBeNull();
    const region = { offset: [1e-6, 0], size: 1e-6 } as const;
    S().setRegion(region);
    S().setView({ field: 1e-4, offset: [1e-5, 0] });
    S().setTelescope('class-30m');
    S().frameTarget();
    expect(viewOf(S()).region).toBe(region);
    S().selectShip('ship-2');
    expect(viewOf(S()).region).toBeNull();
    S().selectShip('ship-1');
    expect(viewOf(S()).region).toBe(region);
    S().setRegion(null);
    expect(viewOf(S()).region).toBeNull();
    S().setRegion(region);
    S().setTarget('jupiter');
    expect(viewOf(S()).region).toBeNull();
  });

  it('keeps the zoom it was framed with as the clock runs, drawn within the limits of the moment', () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    const { view } = viewOf(S());
    W().world.clock.t += 200 * 86_400;
    expect(viewOf(S()).view).toBe(view);
    const { min, max } = limitsOf(S())!;
    expect(shownView(S()).field).toBeGreaterThanOrEqual(min);
    expect(shownView(S()).field).toBeLessThanOrEqual(max);
    S().setView({ field: 1, offset: [0, 0] });
    expect(shownView(S()).field).toBe(max);
  });

  it('eases to a view that is chosen so, from where it has got to, and is there at once for another picture', () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    const from = shownView(S());
    const to = { field: limitsOf(S())!.max, offset: [0, 0] } as const;
    S().glideTo(to);
    expect(shownView(S())).toEqual(to);
    expect(drawnView(S())).toEqual(from);
    S().stepGlide(0.05);
    const between = drawnView(S());
    expect(between.field).toBeGreaterThan(from.field);
    expect(between.field).toBeLessThan(to.field);
    S().glideTo(from);
    expect(drawnView(S())).toEqual(between);
    // A drag meanwhile goes with the pointer, and the zoom goes on.
    S().pan([1e-6, 0]);
    expect(drawnView(S())).toEqual({ ...between, offset: [1e-6, 0] });
    S().stepGlide(Infinity);
    expect(S().gliding).toBeNull();
    expect(drawnView(S())).toEqual({ ...from, offset: [1e-6, 0] });
    S().glideTo(to);
    S().setSensor('eye');
    expect(drawnView(S())).toEqual(shownView(S()));
  });

  it('keeps the sensor where the next telescope carries it, and else takes the CCD', () => {
    openSensors();
    S().setTelescope('webb-class');
    S().setSensor('thermal');
    S().setTelescope('class-30m');
    expect(S().sensor).toBe('thermal');
    S().setTelescope('hubble-class');
    expect(S().sensor).toBe('ccd');
    S().setSensor('thermal');
    expect(S().sensor).toBe('ccd');
  });

  it('looks through what took the place of a telescope that is no more, by the sensor', () => {
    openSensors();
    S().setTelescope('class-6m');
    expect(S()).toMatchObject({ telescope: 'class-8m', sensor: 'ccd' });
    S().setTelescope('class-30m');
    S().setSensor('thermal');
    S().setTelescope('class-6m');
    expect(S()).toMatchObject({ telescope: 'webb-class', sensor: 'thermal' });
    // A state that names it, as one remembered would.
    const old = { ...S(), telescope: 'class-6m' };
    expect(chosenOf(old).telescope.id).toBe('webb-class');
    expect(chosenOf({ ...old, sensor: 'ccd' }).telescope.id).toBe('class-8m');
    expect(chosenOf({ ...old, sensor: 'eye' }).telescope.id).toBe('class-8m');
  });

  it('starts with colour where a telescope has it, and never has a filter that it lacks', () => {
    openSensors();
    S().setTelescope('webb-class');
    expect(settingsOf(S()).filter).toBe('red');
    S().change({ filter: 'colour' });
    expect(settingsOf(S()).filter).toBe('red');
    S().setTelescope('hubble-class');
    expect(settingsOf(S()).filter).toBe('colour');
  });

  it('zooms out by the instrument and the window, whatever the target', () => {
    openSensors({ ship: 'ship-1', target: 'mars' });
    const { max } = limitsOf(S())!;
    S().setTarget('earth');
    expect(limitsOf(S())!.max).toBe(max);
    S().setAspect(2);
    expect(limitsOf(S())!.max).toBeLessThan(max);
    S().setAspect(1);
  });

  it('drops the reading when another picture is looked at, and not for a setting of the same', () => {
    openSensors({ target: 'mars' });
    const reading = {
      exposure: { seconds: 1 },
      stack: { exposure: { seconds: 1 }, subframes: 1, filters: 1 },
      stretch: { black: 0, white: 1, curve: 'linear' },
      histograms: [],
    } as const;
    S().setReading(reading);
    S().change({ exposure: { seconds: 2 } });
    expect(S().reading).toBe(reading);
    for (const other of [
      () => S().change({ filter: 'green' }),
      () => S().setTarget('venus'),
      () => S().setTelescope('class-1m'),
      () => S().setSensor('eye'),
      () => S().selectShip('ship-2'),
    ]) {
      S().setReading(reading);
      other();
      expect(S().reading).toBeNull();
    }
  });

  it('looks from the active ship on the map, and from its own in the view', () => {
    V().activate('ship-1');
    openSensors({ ship: 'ship-2' });
    viewThroughTelescope('mars');
    expect([S().ship, targetOf(S())]).toEqual(['ship-2', 'mars']);
    V().setMainView('map');
    viewThroughTelescope('venus');
    expect([S().ship, targetOf(S())]).toEqual(['ship-1', 'venus']);
    expect(V().mainView).toBe('sensors');
  });

  it('refuses without a ship, and is left without one when its ship is destroyed', () => {
    openSensors({ ship: 'ship-1' });
    W().world.ships['ship-1']!.status = 'destroyed';
    expect(sensorShipOf(S(), W().world)).toBeNull();
    expect(targetOf(S())).toBeNull();
    V().setMainView('map');
    openSensors();
    expect(S().ship).toBe('ship-2');
    for (const s of Object.values(W().world.ships)) s.status = 'destroyed';
    V().setMainView('map');
    expect(openSensors()).toBe(false);
    expect(V().mainView).toBe('map');
  });

  it('is dropped by a load or a new game, which opens on the map', () => {
    openSensors({ ship: 'ship-2', target: 'mars' });
    W().replaceWorld(createSandboxWorld(), { seed: 0, params: SANDBOX_PARAMS });
    expect(V().mainView).toBe('map');
    expect(S()).toMatchObject({ ship: null, targets: {}, settings: {}, last: {} });
  });

  it('a focus and a preview, which only the map shows, go to the map', () => {
    openSensors();
    V().focusOn({ kind: 'body', id: 'mars' });
    expect(V().mainView).toBe('map');
    openSensors();
    V().startPreview(1000, true);
    expect(V().mainView).toBe('map');
  });
});

describe('what stands in the way (sprint 16e)', () => {
  /** A ship 7,000 km from the Earth's middle, on the Moon's side of it (1) or the other (−1). */
  const beside = (side: number) => {
    const { world, spawnShip } = W();
    const moon = bodyStateIn(world.system, 'moon', 'earth', world.clock.t).r;
    const made = spawnShip({
      designId: 'starship',
      orbit: {
        parentId: 'earth',
        t: world.clock.t,
        r: scale(moon, (side * 7000) / norm(moon)),
        v: { x: 0, y: 0, z: 0.1 },
      },
    });
    if (!made.ok) throw new Error(made.error);
    return made.value;
  };

  it('is the Earth, for the Moon from behind it, and nothing from before it', () => {
    expect(inTheWay(W().world, beside(-1), 'moon')).toBe('earth');
    expect(inTheWay(W().world, beside(1), 'moon')).toBeNull();
    expect(inTheWay(W().world, beside(-1), 'earth')).toBeNull();
  });
});
