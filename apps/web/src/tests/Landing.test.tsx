import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import { BrowserRouter } from 'react-router-dom';
import { Landing } from '../pages/Landing.tsx';

describe('Landing page smoke test', () => {
  it('renders hero heading', () => {
    render(
      <BrowserRouter>
        <Landing />
      </BrowserRouter>,
    );
    expect(screen.getByText(/Your People/i)).toBeInTheDocument();
  });

  it('renders CTA buttons', () => {
    render(
      <BrowserRouter>
        <Landing />
      </BrowserRouter>,
    );
    expect(screen.getByRole('link', { name: /Get Started Free/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Browse Rooms/i })).toBeInTheDocument();
  });

  it('renders features section', () => {
    render(
      <BrowserRouter>
        <Landing />
      </BrowserRouter>,
    );
    expect(screen.getByText(/Everything in one room/i)).toBeInTheDocument();
    expect(screen.getByText(/Synchronized Watch Parties/i)).toBeInTheDocument();
    expect(screen.getByText(/Music Listening Rooms/i)).toBeInTheDocument();
  });
});
