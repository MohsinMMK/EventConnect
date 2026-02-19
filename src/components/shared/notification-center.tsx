"use client";

import { useState } from "react";
import { Bell, Check, CheckCheck, Settings, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useNotifications } from "@/hooks/use-notifications";
import { formatDistanceToNow } from "@/lib/utils";
import type { Notification } from "@/services/notifications";
import Link from "next/link";

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead, isLoading } = useNotifications({
    limit: 20,
  });

  const handleNotificationClick = async (notification: Notification) => {
    if (!notification.readAt) {
      await markAsRead(notification.id);
    }
    
    // Navigate based on notification data
    const action = notification.data?.action as string;
    if (action) {
      setIsOpen(false);
    }
  };

  return (
    <>
      <Button variant="ghost" size="icon" className="relative" onClick={() => setIsOpen(true)}>
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-xs text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      {isOpen && (
        <div className="fixed inset-0 z-50">
          <button
            type="button"
            aria-label="Close notifications"
            onClick={() => setIsOpen(false)}
            className="absolute inset-0 bg-zinc-950/45"
          />
          <aside
            className="absolute bottom-0 right-0 top-0 w-full max-w-md border-l border-zinc-200 bg-white shadow-2xl animate-[slideIn_250ms_ease-out]"
          >
            <div className="flex h-full flex-col">
              {/* Header */}
              <div className="flex items-center justify-between border-b p-4">
                <div>
                  <h2 className="text-lg font-semibold">Notifications</h2>
                </div>
                <div className="flex items-center gap-2">
                  {unreadCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={markAllAsRead}
                      className="gap-1"
                    >
                      <CheckCheck className="h-4 w-4" />
                      <span className="hidden sm:inline">Mark all read</span>
                    </Button>
                  )}
                  <Link href={"/settings/notifications" as any} onClick={() => setIsOpen(false)}>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <Settings className="h-4 w-4" />
                    </Button>
                  </Link>
                  <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setIsOpen(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Notification List */}
              <div className="flex-1 overflow-y-auto p-4 space-y-2">
                {isLoading ? (
                  <div className="text-center py-8 text-muted-foreground">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Bell className="h-12 w-12 mx-auto mb-3 opacity-20" />
                    <p>No notifications yet</p>
                  </div>
                ) : (
                  notifications.map((notification) => (
                    <NotificationItem
                      key={notification.id}
                      notification={notification}
                      onClick={() => handleNotificationClick(notification)}
                    />
                  ))
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </>
  );
}

function NotificationItem({
  notification,
  onClick,
}: {
  notification: Notification;
  onClick: () => void;
}) {
  const isUnread = !notification.readAt;

  return (
    <button
      onClick={onClick}
      className={`w-full text-left p-3 rounded-lg transition-colors ${
        isUnread
          ? "bg-sky-50 hover:bg-sky-100"
          : "hover:bg-zinc-50"
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <p className={`text-sm ${isUnread ? "font-medium" : ""}`}>
            {notification.title}
          </p>
          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
            {notification.body}
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            {formatDistanceToNow(notification.createdAt)}
          </p>
        </div>
        {isUnread && (
          <div className="w-2 h-2 bg-sky-500 rounded-full mt-1.5 flex-shrink-0" />
        )}
      </div>
    </button>
  );
}
