/**
 * pages/LoginPage.test.tsx
 * The login flow: validation, server errors, signing in and redirecting, and that no demo logins are shown.
 * fetch is faked, so no server is needed.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Routes } from 'react-router';
import { jsonResponse, renderWithProviders } from '../test/render';
import { LoginPage } from './LoginPage';

function renderLogin() {
  return renderWithProviders(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<p>Dashboard home</p>} />
    </Routes>,
    { route: '/login' },
  );
}

describe('LoginPage', () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('asks for missing fields without calling the server', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    renderLogin();
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('shows the server’s error message in an alert', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse({ error: { code: 'UNAUTHORIZED', message: 'Invalid email or password' } }, 401),
      ),
    );
    renderLogin();
    await userEvent.type(screen.getByLabelText('Email'), 'sandeep@demo.local');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('does not show demo accounts or passwords on the page', () => {
    renderLogin();
    expect(screen.queryByText('Demo accounts')).not.toBeInTheDocument();
    expect(screen.queryByText(/demo\.local/)).not.toBeInTheDocument();
    expect(screen.queryByText(/@123/)).not.toBeInTheDocument();
  });

  it('signs in with typed details and goes to the dashboard', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        token: 'abc',
        user: { id: 1, name: 'Sandeep Reddy', email: 'sandeep@demo.local', role: 'Planner', locationId: null },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    renderLogin();

    await userEvent.type(screen.getByLabelText('Email'), 'sandeep@demo.local');
    await userEvent.type(screen.getByLabelText('Password'), 'Sandeep@123');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({ method: 'POST' }));
    expect(window.localStorage.getItem('ivd.session')).toContain('"token":"abc"');
  });

  it('toggles password visibility', async () => {
    renderLogin();
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });
});
