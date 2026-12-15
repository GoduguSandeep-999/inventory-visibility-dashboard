/**
 * api/notifications.ts
 * Alert notifications (email, chat webhook, or the in-app outbox when none is set up).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import type { Paged } from './audit';

export interface NotificationItem {
  id: number;
  channel: 'Email' | 'Webhook' | 'Outbox';
  recipient: string;
  subject: string;
  body: string;
  status: 'Sent' | 'Failed' | 'Logged';
  error: string | null;
  createdAt: string;
}

export interface NotificationSettings {
  email: { configured: boolean; recipients: string[] };
  webhook: { configured: boolean };
  minSeverity: 'High' | 'Medium' | 'Low';
}

export function useNotifications(page: number) {
  return useQuery({
    queryKey: ['notifications', page],
    queryFn: ({ signal }) =>
      apiFetch<Paged<NotificationItem>>('/notifications', { query: { page, pageSize: 20 }, signal }),
  });
}

export function useNotificationSettings() {
  return useQuery({
    queryKey: ['notifications', 'settings'],
    queryFn: ({ signal }) => apiFetch<NotificationSettings>('/notifications/settings', { signal }),
  });
}

export function useSendTestNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiFetch<{ sent: NotificationItem[] }>('/notifications/test', { method: 'POST' }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });
}
