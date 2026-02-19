"use client";

import { useState, useEffect, useCallback } from "react";
import { subscribeToPushNotifications, unsubscribeFromPushNotifications, getVapidPublicKey } from "@/services/notifications";

interface PushNotificationState {
  isSupported: boolean;
  isSubscribed: boolean;
  isLoading: boolean;
  error: string | null;
}

export function usePushNotifications() {
  const [state, setState] = useState<PushNotificationState>({
    isSupported: false,
    isSubscribed: false,
    isLoading: true,
    error: null,
  });

  const [subscription, setSubscription] = useState<PushSubscription | null>(null);

  // Check support and existing subscription on mount
  useEffect(() => {
    const checkSupport = async () => {
      try {
        // Check if push notifications are supported
        if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
          setState(prev => ({
            ...prev,
            isSupported: false,
            isLoading: false,
          }));
          return;
        }

        // Get existing service worker registration
        const registration = await navigator.serviceWorker.ready;
        
        // Check for existing subscription
        const existingSubscription = await registration.pushManager.getSubscription();
        
        setSubscription(existingSubscription);
        setState({
          isSupported: true,
          isSubscribed: !!existingSubscription,
          isLoading: false,
          error: null,
        });
      } catch (err) {
        setState({
          isSupported: false,
          isSubscribed: false,
          isLoading: false,
          error: err instanceof Error ? err.message : "Failed to check push notification support",
        });
      }
    };

    checkSupport();
  }, []);

  // Subscribe to push notifications
  const subscribe = useCallback(async (): Promise<boolean> => {
    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Get VAPID public key
      const vapidKey = await getVapidPublicKey();
      
      if (!vapidKey) {
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: "Push notification configuration not available",
        }));
        return false;
      }

      // Get service worker registration
      const registration = await navigator.serviceWorker.ready;

      // Subscribe
      const newSubscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey) as BufferSource,
      });

      // Send subscription to server
      const result = await subscribeToPushNotifications(newSubscription.toJSON());

      if (result.success) {
        setSubscription(newSubscription);
        setState(prev => ({
          ...prev,
          isSubscribed: true,
          isLoading: false,
        }));
        return true;
      } else {
        // Unsubscribe if server save failed
        await newSubscription.unsubscribe();
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: result.error || "Failed to save subscription",
        }));
        return false;
      }
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to subscribe",
      }));
      return false;
    }
  }, []);

  // Unsubscribe from push notifications
  const unsubscribe = useCallback(async (): Promise<boolean> => {
    if (!subscription) {
      return false;
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Unsubscribe from browser
      await subscription.unsubscribe();

      // Remove from server
      const result = await unsubscribeFromPushNotifications(subscription.endpoint);

      if (result.success) {
        setSubscription(null);
        setState(prev => ({
          ...prev,
          isSubscribed: false,
          isLoading: false,
        }));
        return true;
      } else {
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: result.error || "Failed to unsubscribe",
        }));
        return false;
      }
    } catch (err) {
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: err instanceof Error ? err.message : "Failed to unsubscribe",
      }));
      return false;
    }
  }, [subscription]);

  return {
    ...state,
    subscribe,
    unsubscribe,
  };
}

// Helper to convert VAPID key
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  
  return outputArray;
}
