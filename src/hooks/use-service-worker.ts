"use client";

import { useEffect, useState } from "react";

interface ServiceWorkerState {
  isSupported: boolean;
  isRegistered: boolean;
  registration: ServiceWorkerRegistration | null;
  error: string | null;
}

export function useServiceWorker() {
  const [state, setState] = useState<ServiceWorkerState>({
    isSupported: false,
    isRegistered: false,
    registration: null,
    error: null,
  });

  useEffect(() => {
    const registerServiceWorker = async () => {
      // Check if service workers are supported
      if (!("serviceWorker" in navigator)) {
        setState(prev => ({
          ...prev,
          isSupported: false,
          error: "Service workers are not supported in this browser",
        }));
        return;
      }

      try {
        // Register service worker
        const registration = await navigator.serviceWorker.register("/service-worker.js", {
          scope: "/",
        });

        setState({
          isSupported: true,
          isRegistered: true,
          registration,
          error: null,
        });

        // Handle updates
        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener("statechange", () => {
              if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
                // New version available
                console.log("New service worker available");
              }
            });
          }
        });
      } catch (error) {
        setState({
          isSupported: true,
          isRegistered: false,
          registration: null,
          error: error instanceof Error ? error.message : "Failed to register service worker",
        });
      }
    };

    registerServiceWorker();
  }, []);

  const updateServiceWorker = async () => {
    if (!state.registration) return;

    try {
      await state.registration.update();
    } catch (error) {
      console.error("Failed to update service worker:", error);
    }
  };

  const unregisterServiceWorker = async () => {
    if (!state.registration) return;

    try {
      await state.registration.unregister();
      setState(prev => ({
        ...prev,
        isRegistered: false,
        registration: null,
      }));
    } catch (error) {
      console.error("Failed to unregister service worker:", error);
    }
  };

  return {
    ...state,
    updateServiceWorker,
    unregisterServiceWorker,
  };
}
