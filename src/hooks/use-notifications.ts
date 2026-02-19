"use client";

import { useState, useEffect, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import type {
  Notification,
  NotificationPreference,
  NotificationType,
} from "@/services/notifications";
import {
  getNotifications,
  getUnreadNotificationCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  getNotificationPreferences,
  updateNotificationPreference,
} from "@/services/notifications";

interface UseNotificationsOptions {
  unreadOnly?: boolean;
  limit?: number;
}

interface UseNotificationsResult {
  notifications: Notification[];
  unreadCount: number;
  isLoading: boolean;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  isMarkingAsRead: boolean;
  isMarkingAllAsRead: boolean;
}

/**
 * Hook for managing notifications
 * 
 * @example
 * ```tsx
 * const { notifications, unreadCount, markAsRead } = useNotifications({ unreadOnly: true });
 * ```
 */
export function useNotifications(options: UseNotificationsOptions = {}): UseNotificationsResult {
  const queryClient = useQueryClient();

  const { data: notifications = [], isLoading } = useQuery({
    queryKey: ["notifications", options],
    queryFn: () => getNotifications(options),
    refetchInterval: 30000,
  });

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: getUnreadNotificationCount,
    refetchInterval: 30000,
  });

  const markAsReadMutation = useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAllAsReadMutation = useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const markAsRead = useCallback(
    async (notificationId: string) => {
      await markAsReadMutation.mutateAsync(notificationId);
    },
    [markAsReadMutation]
  );

  const markAllAsRead = useCallback(async () => {
    await markAllAsReadMutation.mutateAsync();
  }, [markAllAsReadMutation]);

  return {
    notifications,
    unreadCount,
    isLoading,
    markAsRead,
    markAllAsRead,
    isMarkingAsRead: markAsReadMutation.isPending,
    isMarkingAllAsRead: markAllAsReadMutation.isPending,
  };
}

interface UseNotificationPreferencesResult {
  preferences: NotificationPreference[];
  isLoading: boolean;
  updatePreference: (
    type: NotificationType,
    updates: { pushEnabled?: boolean; emailEnabled?: boolean; inAppEnabled?: boolean }
  ) => Promise<void>;
  getPreference: (type: NotificationType) => NotificationPreference | undefined;
  isUpdating: boolean;
}

/**
 * Hook for managing notification preferences
 */
export function useNotificationPreferences(): UseNotificationPreferencesResult {
  const queryClient = useQueryClient();

  const { data: preferences = [], isLoading } = useQuery({
    queryKey: ["notification-preferences"],
    queryFn: getNotificationPreferences,
  });

  const updateMutation = useMutation({
    mutationFn: (params: {
      type: NotificationType;
      updates: { pushEnabled?: boolean; emailEnabled?: boolean; inAppEnabled?: boolean };
    }) => updateNotificationPreference(params.type, params.updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notification-preferences"] });
    },
  });

  const updatePreference = useCallback(
    async (
      type: NotificationType,
      updates: { pushEnabled?: boolean; emailEnabled?: boolean; inAppEnabled?: boolean }
    ) => {
      await updateMutation.mutateAsync({ type, updates });
    },
    [updateMutation]
  );

  const getPreference = useCallback(
    (type: NotificationType): NotificationPreference | undefined => {
      return preferences.find((p) => p.notificationType === type);
    },
    [preferences]
  );

  return {
    preferences,
    isLoading,
    updatePreference,
    getPreference,
    isUpdating: updateMutation.isPending,
  };
}

interface UseRealtimeNotificationsResult {
  latestNotification: Notification | null;
}

/**
 * Hook for real-time notification updates
 * Uses polling as a fallback for real-time updates
 */
export function useRealtimeNotifications(): UseRealtimeNotificationsResult {
  const [latestNotification, setLatestNotification] = useState<Notification | null>(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    // In a real implementation, this would connect to Supabase realtime
    // For now, we'll use polling as a fallback
    const interval = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    }, 30000);

    return () => clearInterval(interval);
  }, [queryClient]);

  return { latestNotification };
}
