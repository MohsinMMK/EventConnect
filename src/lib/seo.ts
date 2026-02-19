import type { Metadata } from "next";

// Site configuration
export const SITE_CONFIG = {
  name: "EventConnect",
  description:
    "Request-to-book event services marketplace connecting customers with verified event vendors for weddings, corporate events, and celebrations.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://eventconnect.app",
  locale: "en_IN",
  twitterHandle: "@eventconnect",
};

// Default metadata shared across pages
export const defaultMetadata: Metadata = {
  title: {
    default: SITE_CONFIG.name,
    template: `%s | ${SITE_CONFIG.name}`,
  },
  description: SITE_CONFIG.description,
  keywords: [
    "event planning",
    "wedding vendors",
    "corporate events",
    "event services",
    "venue booking",
    "catering services",
    "event decor",
    "photography services",
    "birthday party",
    "event management",
    "India",
  ],
  authors: [{ name: "EventConnect Team" }],
  creator: "EventConnect",
  publisher: "EventConnect",
  metadataBase: new URL(SITE_CONFIG.url),
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: SITE_CONFIG.locale,
    siteName: SITE_CONFIG.name,
    title: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "EventConnect - Event Services Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE_CONFIG.twitterHandle,
    creator: SITE_CONFIG.twitterHandle,
    title: SITE_CONFIG.name,
    description: SITE_CONFIG.description,
    images: ["/og-image.jpg"],
  },
  robots: {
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
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
  },
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/site.webmanifest",
};

// Page-specific metadata generators

export function generatePageMetadata({
  title,
  description,
  path,
  ogImage,
  noIndex = false,
}: {
  title: string;
  description: string;
  path: string;
  ogImage?: string;
  noIndex?: boolean;
}): Metadata {
  const url = `${SITE_CONFIG.url}${path}`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      images: ogImage
        ? [
            {
              url: ogImage,
              width: 1200,
              height: 630,
              alt: title,
            },
          ]
        : defaultMetadata.openGraph?.images,
    },
    twitter: {
      ...defaultMetadata.twitter,
      title,
      description,
      images: ogImage ? [ogImage] : defaultMetadata.twitter?.images,
    },
    robots: noIndex
      ? {
          index: false,
          follow: false,
        }
      : undefined,
  };
}

export function generateVendorMetadata(
  vendor: {
    businessName: string;
    description: string;
    businessType: string;
    serviceAreas: string[];
  },
  vendorId: string
): Metadata {
  const title = `${vendor.businessName} - ${vendor.businessType} in ${vendor.serviceAreas[0] ?? "India"}`;
  const description = `${vendor.description} Book ${vendor.businessName} for your event through EventConnect. Verified vendor with secure payments.`;
  const url = `${SITE_CONFIG.url}/explore/${vendorId}`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title,
      description,
      url,
      type: "profile",
      locale: SITE_CONFIG.locale,
      siteName: SITE_CONFIG.name,
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export function generateEventMetadata(
  event: {
    eventName: string;
    eventDate: string;
    eventCity: string;
  },
  eventId: string
): Metadata {
  const title = `Event: ${event.eventName}`;
  const description = `Manage your event "${event.eventName}" scheduled for ${event.eventDate} in ${event.eventCity}. View bookings, communicate with vendors, and track payments.`;
  const url = `${SITE_CONFIG.url}/my-events/${eventId}`;

  return {
    title,
    description,
    alternates: {
      canonical: url,
    },
    robots: {
      index: false,
      follow: false,
    },
  };
}

// Breadcrumb helpers
export interface BreadcrumbItem {
  name: string;
  item?: string;
}

export function generateBreadcrumbs(items: BreadcrumbItem[]): BreadcrumbItem[] {
  return [{ name: "Home", item: SITE_CONFIG.url }, ...items];
}
