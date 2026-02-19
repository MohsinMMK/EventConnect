"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { useNotificationPreferences } from "@/hooks/use-notifications";
import { Bell, Mail, Smartphone, Loader2 } from "lucide-react";
import type { NotificationType } from "@/services/notifications";

const notificationCategories: Array<{
  type: NotificationType;
  label: string;
  description: string;
  audience: "vendor" | "customer" | "all";
}> = [
  {
    type: "NEW_BOOKING_REQUEST",
    label: "New Booking Requests",
    description: "When a customer sends you a booking request",
    audience: "vendor",
  },
  {
    type: "BOOKING_EXPIRY_WARNING",
    label: "Booking Expiry Warnings",
    description: "Reminders before your booking requests expire",
    audience: "vendor",
  },
  {
    type: "PAYMENT_RECEIVED",
    label: "Payment Received",
    description: "When a customer completes payment for your service",
    audience: "vendor",
  },
  {
    type: "VENDOR_ACCEPTED",
    label: "Vendor Accepted",
    description: "When a vendor accepts your booking request",
    audience: "customer",
  },
  {
    type: "VENDOR_REJECTED",
    label: "Vendor Rejected",
    description: "When a vendor declines your booking request",
    audience: "customer",
  },
  {
    type: "PAYMENT_REMINDER",
    label: "Payment Reminders",
    description: "Reminders to complete payment for accepted bookings",
    audience: "customer",
  },
  {
    type: "EVENT_REMINDER",
    label: "Event Reminders",
    description: "Reminders about upcoming events (7 days, 1 day, day of)",
    audience: "customer",
  },
  {
    type: "REVIEW_REQUEST",
    label: "Review Requests",
    description: "Requests to review vendors after your event",
    audience: "customer",
  },
  {
    type: "SYSTEM_ANNOUNCEMENT",
    label: "System Announcements",
    description: "Important updates about the platform",
    audience: "all",
  },
];

export default function NotificationSettingsPage() {
  const {
    isSupported,
    isSubscribed,
    isLoading: isPushLoading,
    subscribe,
    unsubscribe,
  } = usePushNotifications();

  const {
    preferences,
    isLoading: isPrefsLoading,
    updatePreference,
    isUpdating,
  } = useNotificationPreferences();

  const handlePushToggle = async () => {
    if (isSubscribed) {
      await unsubscribe();
    } else {
      await subscribe();
    }
  };

  const getPreference = (type: NotificationType) => {
    return preferences.find(p => p.notificationType === type) || {
      notificationType: type,
      pushEnabled: true,
      emailEnabled: true,
      inAppEnabled: true,
    };
  };

  const handleToggle = async (
    type: NotificationType,
    channel: "push" | "email" | "inApp",
    enabled: boolean
  ) => {
    const pref = getPreference(type);
    await updatePreference(type, {
      pushEnabled: channel === "push" ? enabled : pref.pushEnabled,
      emailEnabled: channel === "email" ? enabled : pref.emailEnabled,
      inAppEnabled: channel === "inApp" ? enabled : pref.inAppEnabled,
    });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Notification Settings</h1>
        <p className="text-muted-foreground mt-1">
          Choose how and when you want to be notified
        </p>
      </div>

      {/* Push Notifications Toggle */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" />
            Push Notifications
          </CardTitle>
          <CardDescription>
            Receive notifications on your device even when the app is closed
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!isSupported ? (
            <div className="text-amber-600 text-sm">
              Push notifications are not supported in your browser.
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">
                  {isSubscribed ? "Push notifications enabled" : "Push notifications disabled"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {isSubscribed
                    ? "You'll receive notifications on this device"
                    : "Enable to receive notifications on this device"}
                </p>
              </div>
              <Switch
                checked={isSubscribed}
                onCheckedChange={handlePushToggle}
                disabled={isPushLoading}
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notification Preferences */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Notification Preferences
          </CardTitle>
          <CardDescription>
            Customize which notifications you receive and through which channels
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Channel Headers */}
          <div className="grid grid-cols-[1fr,auto,auto,auto] gap-4 items-center text-sm font-medium text-muted-foreground">
            <div>Notification Type</div>
            <div className="w-20 text-center">Push</div>
            <div className="w-20 text-center">Email</div>
            <div className="w-20 text-center">In-App</div>
          </div>

          <Separator />

          {/* Vendor Notifications */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Vendor Notifications
            </h3>
            {notificationCategories
              .filter(cat => cat.audience === "vendor" || cat.audience === "all")
              .map(category => {
                const pref = getPreference(category.type);
                return (
                  <div
                    key={category.type}
                    className="grid grid-cols-[1fr,auto,auto,auto] gap-4 items-center py-2"
                  >
                    <div>
                      <p className="font-medium">{category.label}</p>
                      <p className="text-sm text-muted-foreground">
                        {category.description}
                      </p>
                    </div>
                    <div className="w-20 flex justify-center">
                      <Switch
                        checked={pref.pushEnabled}
                        onCheckedChange={checked =>
                          handleToggle(category.type, "push", checked)
                        }
                        disabled={!isSubscribed || isUpdating || isPrefsLoading}
                        aria-label={`Push notifications for ${category.label}`}
                      />
                    </div>
                    <div className="w-20 flex justify-center">
                      <Switch
                        checked={pref.emailEnabled}
                        onCheckedChange={checked =>
                          handleToggle(category.type, "email", checked)
                        }
                        disabled={isUpdating || isPrefsLoading}
                        aria-label={`Email notifications for ${category.label}`}
                      />
                    </div>
                    <div className="w-20 flex justify-center">
                      <Switch
                        checked={pref.inAppEnabled}
                        onCheckedChange={checked =>
                          handleToggle(category.type, "inApp", checked)
                        }
                        disabled={isUpdating || isPrefsLoading}
                        aria-label={`In-app notifications for ${category.label}`}
                      />
                    </div>
                  </div>
                );
              })}
          </div>

          <Separator />

          {/* Customer Notifications */}
          <div className="space-y-4">
            <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wide">
              Customer Notifications
            </h3>
            {notificationCategories
              .filter(cat => cat.audience === "customer" || cat.audience === "all")
              .map(category => {
                const pref = getPreference(category.type);
                return (
                  <div
                    key={category.type}
                    className="grid grid-cols-[1fr,auto,auto,auto] gap-4 items-center py-2"
                  >
                    <div>
                      <p className="font-medium">{category.label}</p>
                      <p className="text-sm text-muted-foreground">
                        {category.description}
                      </p>
                    </div>
                    <div className="w-20 flex justify-center">
                      <Switch
                        checked={pref.pushEnabled}
                        onCheckedChange={checked =>
                          handleToggle(category.type, "push", checked)
                        }
                        disabled={!isSubscribed || isUpdating || isPrefsLoading}
                        aria-label={`Push notifications for ${category.label}`}
                      />
                    </div>
                    <div className="w-20 flex justify-center">
                      <Switch
                        checked={pref.emailEnabled}
                        onCheckedChange={checked =>
                          handleToggle(category.type, "email", checked)
                        }
                        disabled={isUpdating || isPrefsLoading}
                        aria-label={`Email notifications for ${category.label}`}
                      />
                    </div>
                    <div className="w-20 flex justify-center">
                      <Switch
                        checked={pref.inAppEnabled}
                        onCheckedChange={checked =>
                          handleToggle(category.type, "inApp", checked)
                        }
                        disabled={isUpdating || isPrefsLoading}
                        aria-label={`In-app notifications for ${category.label}`}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
