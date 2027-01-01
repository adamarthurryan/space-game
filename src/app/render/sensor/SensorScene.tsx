import { useEffect, useRef } from 'react';
import type { World } from '../../../model/sim/world';
import { attachSensorInput } from './sensorInput';
import { SensorRenderer } from './SensorRenderer';

/**
 * The sensors view's picture (sprint 16e), as `Scene` is the map's: it makes a `SensorRenderer` while it is mounted and takes it down after,
 * with all that it holds on the GPU. Give it a `key` by its system: a new one needs a new renderer. Wheel, drag and double click change the view's
 * zoom and offset.
 */
export function SensorScene({ system }: { system: World['system'] }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const renderer = new SensorRenderer(host.current);
    const detach = attachSensorInput(host.current);
    renderer.start();
    return () => {
      detach();
      renderer.dispose();
    };
  }, [system]);
  return (
    <div
      ref={host}
      data-testid="sensor-picture"
      style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none' }}
    />
  );
}
