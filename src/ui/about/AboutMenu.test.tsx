// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AboutMenu } from './AboutMenu';

afterEach(cleanup);

describe('AboutMenu (S8b-1)', () => {
  it('opens About with the texture credits and their licences', () => {
    render(<AboutMenu />);
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }));
    const about = screen.getByRole('region', { name: 'About' });
    expect(about.textContent).toContain('Solar System Scope');
    expect(about.textContent).toContain('CC BY 4.0');
    expect(about.textContent).toContain('NASA 3D Resources');
  });
});
