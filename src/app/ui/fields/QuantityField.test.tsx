// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseSpeed } from '../parse';
import { useSettings } from '../../store/settings';
import { useFormat } from '../useFormat';
import { QuantityField } from './QuantityField';

afterEach(cleanup);

const fmt = (kmps: number) => `${(kmps * 1000).toFixed(1)} m/s`;

function Harness({ onCommit }: { onCommit?: (v: number) => string | null }) {
  const [v, setV] = useState(0.1);
  return (
    <>
      <QuantityField
        label="Prograde"
        value={v}
        format={fmt}
        parse={(text) => parseSpeed(text)}
        nudge={{ step: 0.001 }}
        onCommit={(x) => {
          const e = onCommit?.(x) ?? null;
          if (!e) setV(x);
          return e;
        }}
      />
      <output aria-label="value">{v}</output>
    </>
  );
}

const input = () => screen.getByLabelText('Prograde') as HTMLInputElement;
const value = () => Number(screen.getByLabelText('value').textContent);

describe('QuantityField', () => {
  it('puts its label on a line above the input (S5b-19)', () => {
    render(<Harness />);
    const label = input().closest('label')!;
    expect([...label.children].map((e) => e.tagName)).toEqual(['SPAN', 'INPUT']);
    expect(label.children[0]!.textContent).toBe('Prograde');
  });

  it('commits a typed value with units on Enter', () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: '3.1 km/s' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(value()).toBe(3.1);
    expect(input().value).toBe('3100.0 m/s');
  });

  it('shows an error and keeps the value for unreadable text', () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: 'abc' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toContain('abc');
    expect(value()).toBe(0.1);
  });

  it('shows the commit’s error', () => {
    render(<Harness onCommit={() => 'Too much'} />);
    fireEvent.change(input(), { target: { value: '5' } });
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(screen.getByRole('alert').textContent).toBe('Too much');
  });

  it('reverts on Escape', () => {
    render(<Harness />);
    fireEvent.change(input(), { target: { value: '999' } });
    fireEvent.keyDown(input(), { key: 'Escape' });
    expect(input().value).toBe('100.0 m/s');
    expect(value()).toBe(0.1);
  });

  it('nudges with the wheel when focused: 1 m/s, Shift 0.1, Alt 10', () => {
    render(<Harness />);
    const el = input();
    fireEvent.wheel(el, { deltaY: -1 });
    expect(value()).toBe(0.1); // not focused
    el.focus();
    fireEvent.wheel(el, { deltaY: -1 });
    expect(value()).toBeCloseTo(0.101, 12);
    fireEvent.wheel(el, { deltaY: 1, shiftKey: true });
    expect(value()).toBeCloseTo(0.1009, 12);
    fireEvent.wheel(el, { deltaY: -1, altKey: true });
    expect(value()).toBeCloseTo(0.1109, 12);
  });

  it('commits on blur', () => {
    const spy = vi.fn(() => null);
    render(<Harness onCommit={spy} />);
    fireEvent.change(input(), { target: { value: '250' } });
    fireEvent.blur(input());
    expect(spy).toHaveBeenCalledWith(0.25);
  });
});

describe('QuantityField with the unit settings (S10-23, test 18)', () => {
  afterEach(() => useSettings.getState().reset());

  function DistanceHarness({ initial }: { initial: number }) {
    const f = useFormat();
    const [v, setV] = useState(initial);
    return (
      <>
        <QuantityField
          label="Altitude"
          value={v}
          format={f.distance}
          parse={f.parseDistance}
          onCommit={(x) => (setV(x), null)}
        />
        <output aria-label="value">{v}</output>
      </>
    );
  }
  const field = () => screen.getByLabelText('Altitude') as HTMLInputElement;
  const commit = (text: string) => {
    fireEvent.change(field(), { target: { value: text } });
    fireEvent.keyDown(field(), { key: 'Enter' });
  };

  it('reads a bare number in the unit the field shows', () => {
    render(<DistanceHarness initial={2.28e8} />);
    expect(field().value).toBe('1.524 AU');
    commit('2');
    expect(value()).toBeCloseTo(2 * 149_597_870.7, 3);
    commit('400 km');
    expect(value()).toBe(400);
    expect(field().value).toBe('400.0 km');
    commit('500');
    expect(value()).toBe(500);
  });

  it('follows a change of the setting, and reads back what it shows', () => {
    render(<DistanceHarness initial={6771} />);
    expect(field().value).toBe('6771.0 km');
    act(() => useSettings.getState().setUnit('distance', 'AU'));
    expect(field().value).toBe('0.00004526 AU');
    commit(field().value);
    expect(Math.abs(value() - 6771)).toBeLessThan(0.5e-8 * 149_597_870.7);
    commit('0.00005');
    expect(value()).toBeCloseTo(0.00005 * 149_597_870.7, 6);
  });
});
