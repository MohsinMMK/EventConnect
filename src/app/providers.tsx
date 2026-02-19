"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState, type ReactNode } from "react";
import { Toaster } from "sonner";

interface ProvidersProps {
  children: ReactNode;
}

/**
 * Create optimized QueryClient configuration
 * Implements stale-while-revalidate and intelligent caching
 */
function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        // Stale-while-revalidate pattern
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 30, // 30 minutes (formerly cacheTime)
        
        // Retry configuration
        retry: 3,
        retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 30000),
        
        // Refetch behavior
        refetchOnWindowFocus: false,
        refetchOnReconnect: true,
        refetchOnMount: "always",
        
        // Error handling
        throwOnError: false,
        
        // Performance
        notifyOnChangeProps: "all",
      },
      mutations: {
        // Retry failed mutations
        retry: 1,
        
        // Optimistic updates support
        onSettled: () => {
          // Invalidate relevant queries after mutation
        },
      },
    },
  });
}

/**
 * Providers component wraps the application with:
 * - TanStack Query for data fetching
 * - Sonner for toast notifications
 * - React Query Devtools (development only)
 */
export function Providers({ children }: ProvidersProps) {
  // Create QueryClient once per session
  const [queryClient] = useState(() => createQueryClient());

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <Toaster
        richColors
        position="top-right"
        closeButton
        toastOptions={{
          duration: 5000,
        }}
      />
      {process.env.NODE_ENV === "development" && (
        <ReactQueryDevtools initialIsOpen={false} />
      )}
    </QueryClientProvider>
  );
}
