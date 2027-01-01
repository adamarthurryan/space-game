// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SurfaceFill } from '../../store/surfaceFill';
import { SurfaceProgress } from './SurfaceProgress';

const fill = vi.hoisted(() => ({ now: null as unknown as SurfaceFill }));
vi.mock('../../store/surfaceFill', () => ({ useSurfaceFill: () => fill.now }));

const state = (more: Partial<SurfaceFill>): SurfaceFill => ({
  worlds: { done: 5, total: 14 },
  maps: { done: 33, total: 48 },
  share: 0.456,
  running: true,
  ...more,
});
afterEach(cleanup);

describe('SurfaceProgress (S16e-4)', () => {
  it('says that maps are being made, and how far along', () => {
    fill.now = state({});
    render(<SurfaceProgress />);
    const bar = screen.getByRole('progressbar', { name: 'Making maps' });
    expect(bar.textContent).toBe('Making maps: 5 of 14 worlds');
    expect(bar.getAttribute('aria-valuetext')).toBe('Making maps: 5 of 14 worlds');
    expect(bar.getAttribute('aria-valuenow')).toBe('45');
    expect(bar.querySelector<HTMLElement>('[style]')!.style.width).toBe('45.6%');
  });

  it('a system with one world', () => {
    fill.now = state({ worlds: { done: 0, total: 1 } });
    render(<SurfaceProgress />);
    expect(screen.getByRole('progressbar').textContent).toBe('Making maps: 0 of 1 world');
  });

  it('is not there when nothing is being made', () => {
    fill.now = state({ running: false });
    const { container } = render(<SurfaceProgress />);
    expect(container.innerHTML).toBe('');
  });
});
