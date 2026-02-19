import type { ReactNode } from "react";

// JSON-LD Schema Types
interface LocalBusinessSchema {
  "@type": "LocalBusiness";
  name: string;
  description: string;
  image?: string;
  address?: {
    "@type": "PostalAddress";
    addressLocality: string;
    addressRegion?: string;
    addressCountry: string;
  };
  telephone?: string;
  email?: string;
  url?: string;
  priceRange?: string;
  aggregateRating?: {
    "@type": "AggregateRating";
    ratingValue: string;
    reviewCount: string;
  };
  openingHoursSpecification?: Array<{
    "@type": "OpeningHoursSpecification";
    dayOfWeek: string[];
    opens: string;
    closes: string;
  }>;
}

interface EventSchema {
  "@type": "Event";
  name: string;
  description?: string;
  startDate: string;
  endDate?: string;
  location?: {
    "@type": "Place" | "VirtualLocation";
    name?: string;
    address?: {
      "@type": "PostalAddress";
      streetAddress?: string;
      addressLocality: string;
      addressRegion?: string;
      addressCountry: string;
    };
  };
  organizer?: {
    "@type": "Organization" | "Person";
    name: string;
  };
  offers?: {
    "@type": "Offer";
    url: string;
    price: string;
    priceCurrency: string;
    availability: string;
  };
  image?: string;
}

interface BreadcrumbListSchema {
  "@type": "BreadcrumbList";
  itemListElement: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    item?: string;
  }>;
}

interface OrganizationSchema {
  "@type": "Organization";
  name: string;
  url: string;
  logo?: string;
  description?: string;
  sameAs?: string[];
  contactPoint?: Array<{
    "@type": "ContactPoint";
    telephone?: string;
    contactType: string;
    email?: string;
  }>;
}

interface WebSiteSchema {
  "@type": "WebSite";
  name: string;
  url: string;
  potentialAction?: {
    "@type": "SearchAction";
    target: string;
    "query-input": string;
  };
}

type SchemaType =
  | LocalBusinessSchema
  | EventSchema
  | BreadcrumbListSchema
  | OrganizationSchema
  | WebSiteSchema
  | Array<LocalBusinessSchema | EventSchema | BreadcrumbListSchema | OrganizationSchema | WebSiteSchema>;

interface JsonLdProps {
  schema: SchemaType;
}

/**
 * JsonLd component renders structured data for SEO.
 * 
 * @example
 * ```tsx
 * // Vendor profile
 * <JsonLd schema={generateLocalBusinessSchema(vendor)} />
 * 
 * // Breadcrumbs
 * <JsonLd schema={generateBreadcrumbSchema([
 *   { name: "Home", item: "/" },
 *   { name: "Explore", item: "/explore" },
 *   { name: vendor.businessName },
 * ])} />
 * ```
 */
export function JsonLd({ schema }: JsonLdProps) {
  const jsonLd = {
    "@context": "https://schema.org",
    ...schema,
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
    />
  );
}

/**
 * Generate LocalBusiness schema for vendor profiles
 */
export function generateLocalBusinessSchema(
  vendor: {
    businessName: string;
    description: string;
    businessType: string;
    serviceAreas: string[];
    reliabilityScore?: number;
  },
  vendorUrl: string
): LocalBusinessSchema {
  return {
    "@type": "LocalBusiness",
    name: vendor.businessName,
    description: vendor.description,
    url: vendorUrl,
    address: vendor.serviceAreas[0]
      ? {
          "@type": "PostalAddress",
          addressLocality: vendor.serviceAreas[0],
          addressCountry: "IN",
        }
      : undefined,
    aggregateRating: vendor.reliabilityScore
      ? {
          "@type": "AggregateRating",
          ratingValue: vendor.reliabilityScore.toString(),
          reviewCount: "1",
        }
      : undefined,
  };
}

/**
 * Generate Event schema for event listings
 */
export function generateEventSchema(
  event: {
    eventName: string;
    eventDate: string;
    eventCity: string;
    eventAddress?: string;
    estimatedGuests?: number;
  },
  eventUrl: string
): EventSchema {
  return {
    "@type": "Event",
    name: event.eventName,
    startDate: event.eventDate,
    location: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        streetAddress: event.eventAddress,
        addressLocality: event.eventCity,
        addressCountry: "IN",
      },
    },
    offers: {
      "@type": "Offer",
      url: eventUrl,
      price: "0",
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
    },
  };
}

/**
 * Generate BreadcrumbList schema
 */
export function generateBreadcrumbSchema(
  items: Array<{ name: string; item?: string }>
): BreadcrumbListSchema {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.item,
    })),
  };
}

/**
 * Generate Organization schema
 */
export function generateOrganizationSchema(): OrganizationSchema {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://eventconnect.app";
  
  return {
    "@type": "Organization",
    name: "EventConnect",
    url: siteUrl,
    description:
      "Request-to-book event services marketplace connecting customers with verified event vendors.",
    sameAs: [
      "https://twitter.com/eventconnect",
      "https://www.linkedin.com/company/eventconnect",
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "Customer Support",
        email: "support@eventconnect.app",
      },
    ],
  };
}

/**
 * Generate WebSite schema with search action
 */
export function generateWebSiteSchema(): WebSiteSchema {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://eventconnect.app";
  
  return {
    "@type": "WebSite",
    name: "EventConnect",
    url: siteUrl,
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/explore?search={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}
