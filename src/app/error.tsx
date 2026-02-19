"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCcw, Home } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Global error boundary for the application
 * Catches runtime errors and provides user-friendly recovery options
 */
export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    // Log error to monitoring service
    // eslint-disable-next-line no-console
    console.error("Application error:", error);

    // In production, send to error tracking service
    // Example: Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-full bg-rose-100">
            <AlertTriangle className="size-8 text-rose-600" aria-hidden="true" />
          </div>
          <CardTitle className="text-2xl">Something went wrong</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-center text-sm text-zinc-600">
            We apologize for the inconvenience. An unexpected error has occurred.
          </p>

          {process.env.NODE_ENV === "development" && (
            <details className="rounded-lg bg-zinc-50 p-3">
              <summary className="cursor-pointer text-sm font-medium text-zinc-700">
                Error details
              </summary>
              <pre className="mt-2 overflow-auto text-xs text-rose-600">
                {error.message}
                {"\n"}
                {error.stack}
              </pre>
            </details>
          )}

          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              onClick={reset}
              className="flex-1"
              aria-label="Try loading the page again"
            >
              <RefreshCcw className="mr-2 size-4" aria-hidden="true" />
              Try again
            </Button>
            <Link href={"/" as any} className="flex-1">
              <Button variant="outline" className="w-full" aria-label="Return to homepage">
                <Home className="mr-2 size-4" aria-hidden="true" />
                Go home
              </Button>
            </Link>
          </div>

          <p className="text-center text-xs text-zinc-500">
            If the problem persists, please contact support at{" "}
            <a
              href="mailto:support@eventconnect.app"
              className="text-sky-600 hover:underline"
            >
              support@eventconnect.app
            </a>
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
