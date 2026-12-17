/**
 * pages/notifications/notifications.test.tsx
 * Notifications: channel status, env help, test send, history with expandable body, and
 * Managers blocked.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NotificationItem } from '../../api/notifications';
import { callsTo, jsonResponse, expectAccessible, renderPage } from '../reports/pageTestUtils';
import { NotificationsPage } from './NotificationsPage';

const ITEM: NotificationItem = {
  id: 1,
  channel: 'Outbox',
  recipient: 'In-app outbox',
  subject: '3 new stock alerts',
  body: 'Toor Dal 1kg is out of stock at Bengaluru Indiranagar Store',
  status: 'Logged',
  error: null,
  createdAt: '2026-12-15T10:00:00.000Z',
};

afterEach(() => {
  vi.unstubAllGlobals();
  window.localStorage.clear();
});

describe('NotificationsPage', () => {
  it('shows channels, history, and sends a test', async () => {
    const { fetchMock } = renderPage(<NotificationsPage />, 'Planner', (url, init) => {
      if (url.startsWith('/api/notifications/settings')) {
        return jsonResponse({ email: { configured: true, recipients: ['ops@example.com'] }, webhook: { configured: false }, minSeverity: 'High' });
      }
      if (url === '/api/notifications/test' && init?.method === 'POST') return jsonResponse({ sent: [{ ...ITEM, id: 2, channel: 'Email', status: 'Sent' }] });
      if (url.startsWith('/api/notifications')) return jsonResponse({ items: [ITEM], total: 1, page: 1, pageSize: 20, totalPages: 1 });
      return undefined;
    });

    expect(await screen.findByText('To: ops@example.com')).toBeInTheDocument();
    expect(screen.getByText('Not configured')).toBeInTheDocument();
    expect(screen.getByText('ALERT_WEBHOOK_URL')).toBeInTheDocument();
    await expectAccessible();

    const row = await screen.findByRole('button', { name: /3 new stock alerts/ });
    expect(screen.getByText(/Toor Dal 1kg is out of stock/)).not.toBeVisible();
    await userEvent.click(row);
    expect(row).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(/Toor Dal 1kg is out of stock/)).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'Send test notification' }));
    expect(await screen.findByText('Test notification sent on Email')).toBeInTheDocument();
    expect(callsTo(fetchMock, '/notifications/test')).toHaveLength(1);
  });

  it('is not available to Store Managers', () => {
    const { fetchMock } = renderPage(<NotificationsPage />, 'Manager', () => undefined);
    expect(screen.getByText('Not available for your role')).toBeInTheDocument();
    expect(callsTo(fetchMock, '/notifications')).toHaveLength(0);
  });
});
