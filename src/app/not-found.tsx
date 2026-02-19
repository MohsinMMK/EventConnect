"use client";

import Link from "next/link";
import { Search, Home, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * 404 Not Found page
 * Provides helpful navigation options for users who reach a non-existent page
 */
export default function NotFoundPage() {
  return (
    <main className="flex min-h-[70vh] items-center justify-center px-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex size-20 items-center justify-center rounded-full bg-zinc-100">
            <Search className="size-10 text-zinc-400" aria-hidden="true" />
          </div>
          <CardTitle className="text-3xl font-bold">Page not found</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="text-center">
            <p className="text-sm text-zinc-600">
              Sorry, we couldn&apos;t find the page you&apos;re looking for. It might have been
              moved, deleted, or you entered the wrong URL.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            <Link href={"/" as any}>
              <Button className="w-full" aria-label="Return to homepage">
                <Home className="mr-2 size-4" aria-hidden="true" />
                Back to home
              </Button>
            </Link>

            <Link href={"/explore" as any}>
              <Button variant="outline" className="w-full" aria-label="Browse event vendors">
                <Search className="mr-2 size-4" aria-hidden="true" />
                Explore vendors
              </Button>
            </Link>

            <Button
              variant="ghost"
              className="w-full"
              onClick={() => window.history.back()}
              aria-label="Go back to previous page"
            >
              <ArrowLeft className="mr-2 size-4" aria-hidden="true" />
              Go back
            </Button>
          </div>

          <div className="border-t border-zinc-200 pt-4">
            <p className="text-center text-xs text-zinc-500">
              Need help? Contact us at{" "}
              <a
                href="mailto:support@eventconnect.app"
                className="text-sky-600 hover:underline"
              >
                support@eventconnect.app
              </a>
            </p>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
