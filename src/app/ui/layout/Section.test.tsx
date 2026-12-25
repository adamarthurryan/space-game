// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SETTINGS_KEY, useSettings } from '../../store/settings';
import { useView } from '../../store/useView';
import { useWorld } from '../../store/useWorld';
import { BodyInspector } from '../panels/BodyInspector';
import { FleetInspector } from '../panels/FleetInspector';
import { ShipInspector } from '../panels/ShipInspector';
import { resetStores } from '../panels/testStores';
import { Section } from './Section';
import { useStickySections } from './useStickySections';

/** Test 22 of planning/archive/sprint-10.md (S10-27): the accordion inspector. */

beforeEach(() => {
  resetStores();
  localStorage.clear();
});
afterEach(cleanup);

const toggle = (name: string) => screen.getByRole('button', { name });

function Demo(props: { reveal?: string | null; defaultOpen?: boolean; previewT?: number | null }) {
  return (
    <Section
      id="test.demo"
      title="Demo"
      defaultOpen={props.defaultOpen ?? false}
      reveal={props.reveal ?? null}
      previewT={props.previewT ?? null}
      now={0}
      badge={{ count: 3, warning: 'Plan over budget' }}
      actions={<button type="button">Act</button>}
    >
      <p>Body text</p>
    </Section>
  );
}

describe('Section (S10-27)', () => {
  it('toggles with its heading button, with ▸ / ▾ and aria-expanded', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByRole('heading', { name: 'Demo' })).toBeTruthy();
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    expect(toggle('Demo').textContent).toBe('▸Demo');
    expect(screen.queryByText('Body text')).toBeNull();
    await user.click(toggle('Demo'));
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
    expect(toggle('Demo').textContent).toBe('▾Demo');
    expect(screen.getByText('Body text')).toBeTruthy();
    expect(document.getElementById(toggle('Demo').getAttribute('aria-controls')!)).toBeTruthy();
    await user.click(toggle('Demo'));
    expect(screen.queryByText('Body text')).toBeNull();
  });

  it('keeps its badge visible while closed; its actions show only while open', async () => {
    const user = userEvent.setup();
    render(<Demo />);
    expect(screen.getByLabelText('Demo: 3').textContent).toBe('3');
    expect(screen.getByRole('img', { name: 'Plan over budget' }).textContent).toBe('⚠');
    expect(screen.queryByRole('button', { name: 'Act' })).toBeNull();
    await user.click(toggle('Demo'));
    expect(screen.getByRole('button', { name: 'Act' })).toBeTruthy();
    expect(screen.getByLabelText('Demo: 3')).toBeTruthy();
  });

  it('shows the PREVIEW chip in its heading', () => {
    render(<Demo previewT={3 * 86_400} />);
    expect(screen.getByLabelText('Previewed').textContent).toBe('PREVIEW · T+3 d 00 h');
  });

  it('remembers its state across remounts and in the stored settings', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<Demo defaultOpen />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
    await user.click(toggle('Demo'));
    unmount();
    render(<Demo defaultOpen />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    expect(JSON.parse(localStorage.getItem(SETTINGS_KEY)!).sections).toEqual({
      'test.demo': false,
    });
  });

  it('opens on a new reveal value, and can be closed again', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Demo reveal={null} />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    rerender(<Demo reveal="node:1" />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
    expect(useSettings.getState().sections['test.demo']).toBe(true);
    await user.click(toggle('Demo'));
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('false');
    rerender(<Demo reveal="node:2" />);
    expect(toggle('Demo').getAttribute('aria-expanded')).toBe('true');
  });
});

describe('the inspectors in sections (S10-27)', () => {
  it("opens the ship inspector's Plan, Target and Orbit by default", () => {
    render(<ShipInspector id="ship-1" />);
    const open = ['Plan', 'Target', 'Orbit', 'Alarms', 'Details'].map((n) =>
      toggle(n).getAttribute('aria-expanded'),
    );
    expect(open).toEqual(['true', 'true', 'true', 'false', 'false']);
    // The header stays open, outside the sections.
    expect(screen.getByRole('button', { name: 'Fly (A)' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Fleet' })).toBeTruthy();
  });

  it('opens the Plan section for a selected node, and for N', () => {
    act(() => {
      useSettings.getState().setSectionOpen('ship.plan', false);
      useView.getState().activate('ship-1');
    });
    render(<ShipInspector id="ship-1" />);
    expect(toggle('Plan').getAttribute('aria-expanded')).toBe('false');
    act(() => {
      const r = useWorld.getState().addNodeAt('ship-1', { t: 600 });
      if (!r.ok) throw new Error(r.error);
      useView.getState().select({ kind: 'node', shipId: 'ship-1', id: r.value });
    });
    expect(toggle('Plan').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('region', { name: 'Node editor' })).toBeTruthy();
    act(() => useSettings.getState().setSectionOpen('ship.plan', false));
    act(() => useView.getState().requestAddNodeMenu('ship-1'));
    expect(toggle('Plan').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menu', { name: 'Add node' })).toBeTruthy();
  });

  it('shares a section state between ships, by section ID', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<ShipInspector id="ship-1" />);
    await user.click(toggle('Orbit'));
    unmount();
    render(<ShipInspector id="ship-2" />);
    expect(toggle('Orbit').getAttribute('aria-expanded')).toBe('false');
  });

  it('puts the body inspector in sections, open by default', () => {
    act(() => useView.getState().select({ kind: 'body', id: 'mars' }));
    render(<BodyInspector />);
    for (const n of ['Physical', 'Orbit', 'Sphere of influence']) {
      expect(toggle(n).getAttribute('aria-expanded')).toBe('true');
    }
    expect(screen.getByRole('button', { name: 'Focus' })).toBeTruthy();
  });

  it('puts the fleet inspector in sections, with counts', () => {
    act(() => {
      const s = useWorld.getState();
      const r = s.createFleet('Survey');
      if (!r.ok) throw new Error(r.error);
      s.assignShip('ship-1', r.value);
      s.assignShip('ship-2', r.value);
    });
    render(<FleetInspector id="fleet-1" />);
    const ships = screen.getByRole('region', { name: 'Ships' });
    expect(within(ships).getByLabelText('Ships: 2')).toBeTruthy();
    expect(toggle('Ships').getAttribute('aria-expanded')).toBe('true');
    expect(toggle('Alarms').getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: 'Delete fleet…' })).toBeTruthy();
  });
});

/** Sticky section titles (S12-7, S12-8 in planning/archive/sprint-12.md), with mocked layout. */
describe('sticky section titles (S12-7, S12-8)', () => {
  const H = 28;

  function Pane() {
    const ref = useRef<HTMLDivElement>(null);
    useStickySections(ref);
    return (
      <div ref={ref} data-sticky-pane="" data-testid="pane">
        {['a', 'b', 'c'].map((k) => (
          <Section key={k} id={`test.${k}`} title={k.toUpperCase()}>
            <p>Body {k}</p>
          </Section>
        ))}
      </div>
    );
  }

  const rect = (top: number, height: number) =>
    ({ top, bottom: top + height, height, left: 0, right: 300, width: 300 }) as DOMRect;

  /** Lays out the pane (top 100, 300 px tall, scrolled 500) and header `k` at `top`. */
  function layout(k: string, top: number, anchorTop: number) {
    const pane = screen.getByTestId('pane');
    pane.getBoundingClientRect = () => rect(100, 300);
    Object.defineProperty(pane, 'clientHeight', { value: 300, configurable: true });
    pane.scrollTop = 500;
    const scrollTo = vi.fn();
    pane.scrollTo = scrollTo as typeof pane.scrollTo;
    const header = toggle(k.toUpperCase()).closest('h4')!.parentElement!;
    header.getBoundingClientRect = () => rect(top, H);
    (header.previousElementSibling as HTMLElement).getBoundingClientRect = () => rect(anchorTop, 0);
    return scrollTo;
  }

  it('numbers the sections of the pane', () => {
    render(<Pane />);
    const sections = [...document.querySelectorAll<HTMLElement>('section[data-section-id]')];
    expect(sections.map((s) => s.style.getPropertyValue('--section-index'))).toEqual([
      '0',
      '1',
      '2',
    ]);
    expect(sections.every((s) => s.style.getPropertyValue('--section-count') === '3')).toBe(true);
  });

  it('opens a closed title stuck at the top and scrolls it under the headers above', async () => {
    const user = userEvent.setup();
    render(<Pane />);
    // B (index 1) sits in its top slot; its own place is 200 px above the pane.
    const scrollTo = layout('b', 100 + H, -100);
    await user.click(toggle('B'));
    expect(toggle('B').getAttribute('aria-expanded')).toBe('true');
    expect(scrollTo).toHaveBeenCalledWith({ top: 500 - 100 - (100 + H) });
    // Clicked again while still stuck, it stays open.
    await user.click(toggle('B'));
    expect(toggle('B').getAttribute('aria-expanded')).toBe('true');
    expect(scrollTo).toHaveBeenCalledTimes(2);
  });

  it('opens a title stuck at the bottom and scrolls down to it', async () => {
    const user = userEvent.setup();
    render(<Pane />);
    // C (index 2 of 3) sits in its bottom slot; its own place is far below.
    const scrollTo = layout('c', 400 - H, 1200);
    await user.click(toggle('C'));
    expect(toggle('C').getAttribute('aria-expanded')).toBe('true');
    expect(scrollTo).toHaveBeenCalledWith({ top: 500 + 1200 - (100 + 2 * H) });
  });

  it('toggles a title in its place, with no scroll', async () => {
    const user = userEvent.setup();
    render(<Pane />);
    const scrollTo = layout('b', 250, 250);
    await user.click(toggle('B'));
    expect(toggle('B').getAttribute('aria-expanded')).toBe('true');
    await user.click(toggle('B'));
    expect(toggle('B').getAttribute('aria-expanded')).toBe('false');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('renumbers when a section comes or goes', async () => {
    function Changing({ extra }: { extra: boolean }) {
      const ref = useRef<HTMLDivElement>(null);
      useStickySections(ref);
      return (
        <div ref={ref}>
          {extra && (
            <Section id="test.x" title="X">
              <p>x</p>
            </Section>
          )}
          <Section id="test.y" title="Y">
            <p>y</p>
          </Section>
        </div>
      );
    }
    const { rerender } = render(<Changing extra={false} />);
    const y = () => document.querySelector<HTMLElement>('[data-section-id="test.y"]')!;
    expect(y().dataset['sectionIndex']).toBe('0');
    rerender(<Changing extra />);
    // The observer runs as a microtask.
    await act(async () => {});
    expect(y().dataset['sectionIndex']).toBe('1');
    expect(y().dataset['sectionCount']).toBe('2');
  });
});
