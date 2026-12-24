// @vitest-environment jsdom
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createSandboxWorld } from '../../../generation/scenarios/scenario';
import { createMapFrame } from '../mapFrame';
import { attachLabelContainer, createLabelRegistry } from './labelLayout';
import { createTrajectoryMarkerRegistry } from './trajectoryMarkerLayout';
import { TrajectoryMarkerOverlay } from './TrajectoryMarkerOverlay';

/** A pooled marker span, as the labels stage would append it. */
function poolSpan(container: HTMLElement) {
  const root = document.createElement('span');
  const text = document.createElement('span');
  root.append(document.createElement('span'), text);
  container.append(root);
  return { root, text, textKey: '', width: 0, height: 0 };
}

describe('overlay containers keep no orphaned spans', () => {
  it('a re-rendered marker overlay keeps its container and pool', () => {
    const reg = createTrajectoryMarkerRegistry();
    const { rerender, getByTestId } = render(<TrajectoryMarkerOverlay registry={reg} />);
    const el = getByTestId('trajectory-marker-overlay');
    expect(reg.container).toBe(el);
    reg.pool.push(poolSpan(el));
    rerender(<TrajectoryMarkerOverlay registry={reg} />);
    expect(reg.container).toBe(el);
    expect(reg.pool).toHaveLength(1);
    expect(el.children).toHaveLength(1);
  });

  it('detaching the marker container removes the pooled spans from the DOM', () => {
    const reg = createTrajectoryMarkerRegistry();
    const el = document.createElement('div');
    reg.attach(el);
    reg.pool.push(poolSpan(el), poolSpan(el));
    reg.attach(null);
    expect(reg.pool).toHaveLength(0);
    expect(el.children).toHaveLength(0);
    // Reattaching the same element starts from an empty pool, with nothing left behind.
    reg.attach(el);
    expect(reg.container).toBe(el);
    expect(el.children).toHaveLength(0);
  });

  it('detaching the label container removes the pooled "+N" spans from the DOM', () => {
    const reg = createLabelRegistry(createMapFrame(createSandboxWorld().system));
    const el = document.createElement('div');
    attachLabelContainer(reg, el);
    const more = document.createElement('span');
    el.append(more);
    reg.moreSpans.push(more);
    attachLabelContainer(reg, el);
    expect(reg.moreSpans).toEqual([more]);
    attachLabelContainer(reg, null);
    expect(reg.moreSpans).toHaveLength(0);
    expect(el.children).toHaveLength(0);
  });
});
