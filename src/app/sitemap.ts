import type { MetadataRoute } from "next";
import { SITE_CONFIG } from "@/lib/seo";
import { listVendors } from "@/services/vendors";

/**
 * Generate sitemap.xml for SEO
 * 
 * Priority levels:
 * - 1.0: Homepage
 * - 0.8: Main landing pages
 * - 0.6: Vendor profiles
 * - 0.4: Secondary pages
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = SITE_CONFIG.url;
  const currentDate = new Date();

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: currentDate,
      changeFrequency: "daily",
      priority: 1.0,
    },
    {
      url: `${baseUrl}/explore`,
      lastModified: currentDate,
      changeFrequency: "hourly",
      priority: 0.9,
    },
    {
      url: `${baseUrl}/login`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${baseUrl}/signup`,
      lastModified: currentDate,
      changeFrequency: "monthly",
      priority: 0.5,
    },
  ];

  // Vendor pages - dynamically generated from vendor data
  const vendors = await listVendors();
  const vendorPages: MetadataRoute.Sitemap = vendors.map((vendor) => ({
    url: `${baseUrl}/explore/${vendor.id}`,
    lastModified: currentDate,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  return [...staticPages, ...vendorPages];
}
