import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Manrope, Space_Grotesk } from "next/font/google";
import "@/app/globals.css";
import { AppHeader } from "@/components/shared/app-header";
import { Providers } from "@/app/providers";
import { SkipLink } from "@/components/shared/skip-link";
import { GlobalLiveRegionProvider } from "@/components/shared/live-region";
import { WebVitals } from "@/components/shared/web-vitals";
import { JsonLd } from "@/components/shared/json-ld";
import { generateOrganizationSchema, generateWebSiteSchema } from "@/components/shared/json-ld";
import { defaultMetadata } from "@/lib/seo";
import { AnalyticsProvider, ErrorBoundary } from "@/components/analytics";

// Font optimization with next/font
const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
  preload: true,
  fallback: ["system-ui", "sans-serif"],
});

// Metadata for the application
export const metadata: Metadata = defaultMetadata;

// Viewport configuration
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  userScalable: true,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fa" },
    { media: "(prefers-color-scheme: dark)", color: "#111827" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${spaceGrotesk.variable}`}
      dir="ltr"
    >
      <head>
        {/* Preconnect to external domains */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        
        {/* Structured data */}
        <JsonLd schema={[generateOrganizationSchema(), generateWebSiteSchema()]} />
      </head>
      <body className="min-h-screen font-[family-name:var(--font-body)] antialiased">
        <Suspense>
          <AnalyticsProvider>
            <Providers>
            <ErrorBoundary>
              {/* Skip link for keyboard navigation */}
              <SkipLink />
              
              {/* Web Vitals monitoring */}
              <WebVitals />
              
              {/* Global live region for screen reader announcements */}
              <GlobalLiveRegionProvider />
              
              {/* App header with navigation */}
              <AppHeader />
              
              {/* Main content area with skip link target */}
              <main
                id="main-content"
                className="mx-auto w-full max-w-7xl px-4 py-6 md:px-6 lg:px-8"
                tabIndex={-1}
              >
                {children}
              </main>
              
              {/* Footer */}
              <footer className="border-t border-zinc-200 bg-white/80 py-8">
                <div className="mx-auto max-w-7xl px-4 md:px-6 lg:px-8">
                  <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
                    <p className="text-sm text-zinc-500">
                      © {new Date().getFullYear()} EventConnect. All rights reserved.
                    </p>
                    <nav aria-label="Footer navigation">
                      <ul className="flex items-center gap-4 text-sm text-zinc-500">
                        <li>
                          <a href="#" className="hover:text-zinc-700">
                            Privacy Policy
                          </a>
                        </li>
                        <li>
                          <a href="#" className="hover:text-zinc-700">
                            Terms of Service
                          </a>
                        </li>
                        <li>
                          <a href="#" className="hover:text-zinc-700">
                            Contact
                          </a>
                        </li>
                      </ul>
                    </nav>
                  </div>
                </div>
              </footer>
            </ErrorBoundary>
          </Providers>
          </AnalyticsProvider>
        </Suspense>
      </body>
    </html>
  );
}
