import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/seo";

/**
 * Generate robots.txt for search engine crawlers
 * 
 * Rules:
 * - Allow public pages
 * - Disallow private/admin areas
 * - Point to sitemap
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/explore",
          "/explore/*",
          "/login",
          "/signup",
        ],
        disallow: [
          "/admin",
          "/admin/*",
          "/vendor/dashboard",
          "/vendor/availability",
          "/vendor/earnings",
          "/vendor/bookings/*",
          "/my-events",
          "/my-events/*",
          "/cart",
          "/messages",
          "/messages/*",
          "/api",
          "/api/*",
          "/_next",
          "/_next/*",
        ],
      },
      {
        userAgent: "Googlebot",
        allow: [
          "/",
          "/explore",
          "/explore/*",
        ],
        disallow: [
          "/admin",
          "/admin/*",
          "/my-events",
          "/my-events/*",
          "/messages",
          "/messages/*",
        ],
      },
    ],
    sitemap: `${SITE_CONFIG.url}/sitemap.xml`,
    host: SITE_CONFIG.url,
  };
}
