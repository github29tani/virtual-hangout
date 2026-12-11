import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { screen } from '@testing-library/dom';
import userEvent from '@testing-library/user-event';
import { BrowserRouter } from 'react-router-dom';
import { Register } from '../pages/Register.tsx';
import { ToastProvider } from '../components/layout/Toast.tsx';

function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <BrowserRouter>
      <ToastProvider>{children}</ToastProvider>
    </BrowserRouter>
  );
}

describe('Register form', () => {
  it('renders all required fields', () => {
    render(<Register />, { wrapper: Wrapper });
    expect(screen.getByLabelText(/Full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Username/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Confirm password/i)).toBeInTheDocument();
  });

  it('shows validation errors for empty submission', async () => {
    render(<Register />, { wrapper: Wrapper });
    await userEvent.click(screen.getByRole('button', { name: /Create account/i }));
    expect(await screen.findByText(/Full name must be at least/i)).toBeInTheDocument();
  });

  it('shows error when passwords do not match', async () => {
    render(<Register />, { wrapper: Wrapper });
    await userEvent.type(screen.getByLabelText(/Full name/i), 'Alice Smith');
    await userEvent.type(screen.getByLabelText(/Username/i), 'alice_123');
    await userEvent.type(screen.getByLabelText(/Email/i), 'alice@example.com');
    const pwInput = screen.getAllByPlaceholderText(/At least 8 characters/i)[0];
    await userEvent.type(pwInput, 'Password1');
    await userEvent.type(screen.getByLabelText(/Confirm password/i), 'DifferentPass1');
    await userEvent.click(screen.getByRole('button', { name: /Create account/i }));
    expect(await screen.findByText(/Passwords do not match/i)).toBeInTheDocument();
  });
});
