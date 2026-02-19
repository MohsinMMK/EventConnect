import type { Metadata } from "next";

interface SEOProps {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;
  ogType?: "website" | "article" | "profile";
  twitterCard?: "summary" | "summary_large_image";
  twitterCreator?: string;
  noIndex?: boolean;
  keywords?: string[];
  author?: string;
  publishedTime?: string;
  modifiedTime?: string;
}

/**
 * Generate comprehensive metadata for Next.js pages
 * 
 * @example
 * ```tsx
 * export const metadata = generateSEO({
 *   title: "Explore Vendors",
 *   description: "Find the best event vendors for your special occasion",
 *   canonical: "https://eventconnect.com/explore",
 * });
 * ```
 */
export function generateSEO({
  title,
  description,
  canonical,
  ogImage,
  ogType = "website",
  twitterCard = "summary_large_image",
  twitterCreator,
  noIndex = false,
  keywords,
  author,
  publishedTime,
  modifiedTime,
}: SEOProps): Metadata {
  const siteName = "EventConnect";
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://eventconnect.app";
  
  return {
    title: `${title} | ${siteName}`,
    description,
    keywords: keywords?.join(", "),
    authors: author ? [{ name: author }] : undefined,
    metadataBase: new URL(siteUrl),
    alternates: {
      canonical: canonical ?? undefined,
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
    openGraph: {
      type: ogType,
      siteName,
      title,
      description,
      url: canonical,
      images: ogImage
        ? [
            {
              url: ogImage,
              width: 1200,
              height: 630,
              alt: title,
            },
          ]
        : undefined,
      ...(publishedTime && { publishedTime }),
      ...(modifiedTime && { modifiedTime }),
    },
    twitter: {
      card: twitterCard,
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
      creator: twitterCreator,
      site: "@eventconnect",
    },
  };
}

/**
 * Default metadata for the application
 */
export const defaultMetadata: Metadata = {
  title: "EventConnect - Request-to-Book Event Services Marketplace",
  description:
    "Find and book top-rated event vendors for weddings, corporate events, birthdays, and more. Secure payments, verified vendors, and seamless event planning.",
  keywords: [
    "event planning",
    "wedding vendors",
    "corporate events",
    "event services",
    "venue booking",
    "catering services",
    "event decor",
    "photography services",
  ],
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "https://eventconnect.app"),
  openGraph: {
    type: "website",
    siteName: "EventConnect",
    title: "EventConnect - Request-to-Book Event Services Marketplace",
    description:
      "Find and book top-rated event vendors for weddings, corporate events, birthdays, and more.",
  },
  twitter: {
    card: "summary_large_image",
    site: "@eventconnect",
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
};
