import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { formatCurrencyInr } from "@/lib/utils";
import { getAvailabilityScore, getAvailabilityState, getVendorById } from "@/services/vendors";
import { JsonLd, generateLocalBusinessSchema, generateBreadcrumbSchema } from "@/components/shared/json-ld";
import { generateVendorMetadata, SITE_CONFIG } from "@/lib/seo";
import { MapPin, Star, CheckCircle, AlertCircle, Calendar } from "lucide-react";

interface VendorDetailPageProps {
  params: Promise<{ vendorId: string }>;
}

/**
 * Generate dynamic metadata for vendor detail pages
 * Improves SEO for individual vendor profiles
 */
export async function generateMetadata({ params }: VendorDetailPageProps): Promise<Metadata> {
  const { vendorId } = await params;
  const vendor = await getVendorById(vendorId);

  if (!vendor) {
    return {
      title: "Vendor Not Found",
      robots: { index: false },
    };
  }

  return generateVendorMetadata(vendor, vendorId);
}

/**
 * Generate static params for known vendors
 * Enables static generation at build time
 */
export async function generateStaticParams() {
  // In production, fetch from database
  return [
    { vendorId: "vendor-venue-1" },
    { vendorId: "vendor-catering-1" },
    { vendorId: "vendor-decor-1" },
    { vendorId: "vendor-photo-1" },
  ];
}

export default async function VendorDetailPage({ params }: VendorDetailPageProps) {
  const { vendorId } = await params;
  const vendor = await getVendorById(vendorId);

  if (!vendor) {
    notFound();
  }

  const availabilityScore = getAvailabilityScore(vendor);
  const availabilityState = getAvailabilityState(vendor);
  const vendorUrl = `${SITE_CONFIG.url}/explore/${vendorId}`;

  // Determine availability color
  const availabilityColorClass =
    availabilityScore >= 70
      ? "text-emerald-600"
      : availabilityScore >= 30
      ? "text-amber-600"
      : "text-rose-600";

  return (
    <>
      {/* Structured data for SEO */}
      <JsonLd schema={generateLocalBusinessSchema(vendor, vendorUrl)} />
      <JsonLd
        schema={generateBreadcrumbSchema([
          { name: "Explore", item: `${SITE_CONFIG.url}/explore` },
          { name: vendor.businessName },
        ])}
      />

      <section className="mx-auto max-w-3xl space-y-4" aria-label={`${vendor.businessName} profile`}>
        {/* Main vendor card */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle as="h1" className="text-2xl font-bold">
                  {vendor.businessName}
                </CardTitle>
                <p className="mt-1 flex items-center gap-1 text-sm text-zinc-600">
                  <MapPin className="size-4" aria-hidden="true" />
                  {vendor.serviceAreas.join(", ")}
                </p>
              </div>
              <Badge variant={vendor.isVerified ? "default" : "secondary"}>
                {vendor.isVerified ? (
                  <>
                    <CheckCircle className="mr-1 size-3" aria-hidden="true" />
                    Verified
                  </>
                ) : (
                  <>
                    <AlertCircle className="mr-1 size-3" aria-hidden="true" />
                    Unverified
                  </>
                )}
              </Badge>
            </div>
            <p className="text-sm text-zinc-600">{vendor.description}</p>
          </CardHeader>

          <CardContent className="space-y-6 text-sm text-zinc-700">
            {/* Availability section */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="font-medium">Availability</p>
                <span className={`font-semibold ${availabilityColorClass}`}>
                  {availabilityScore}%
                </span>
              </div>
              <Progress
                value={availabilityScore}
                aria-label={`Availability: ${availabilityScore}%`}
                aria-valuenow={availabilityScore}
                aria-valuemin={0}
                aria-valuemax={100}
              />
              <p className="mt-1 text-xs text-zinc-500">
                Status: <span className="font-medium">{availabilityState}</span>
              </p>
            </div>

            {/* Service details */}
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-lg bg-zinc-50 p-4">
                <p className="text-xs text-zinc-500">Service Type</p>
                <p className="font-semibold">{vendor.businessType}</p>
              </div>
              <div className="rounded-lg bg-zinc-50 p-4">
                <p className="text-xs text-zinc-500">Price Range</p>
                <p className="font-semibold">
                  {formatCurrencyInr(vendor.pricingMin)} -{" "}
                  {formatCurrencyInr(vendor.pricingMax)}
                </p>
              </div>
            </div>

            {/* Service areas */}
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-500">
                Service Areas
              </p>
              <div className="flex flex-wrap gap-2">
                {vendor.serviceAreas.map((area) => (
                  <Badge key={area} variant="outline">
                    {area}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Reliability score */}
            <div className="rounded-lg bg-zinc-50 p-4">
              <div className="flex items-center gap-2">
                <Star className="size-5 fill-amber-400 text-amber-400" aria-hidden="true" />
                <span className="font-semibold">{vendor.reliabilityScore.toFixed(1)}</span>
                <span className="text-zinc-500">Reliability Score</span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                Based on response time, completion rate, and customer feedback
              </p>
            </div>

            {/* Monthly capacity */}
            <div className="rounded-lg bg-zinc-50 p-4">
              <div className="flex items-center gap-2">
                <Calendar className="size-5 text-sky-600" aria-hidden="true" />
                <span className="font-medium">
                  {vendor.usedMonthlySlots} / {vendor.totalMonthlySlots} bookings this month
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500">
                {vendor.totalMonthlySlots - vendor.usedMonthlySlots} slots remaining
              </p>
            </div>

            {/* CTA */}
            <div className="flex gap-3 pt-2">
              <Link
                href={`/explore?date=${new Date().toISOString().split("T")[0]}`}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
              >
                Request to Book
              </Link>
              <Link
                href="/explore"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
              >
                Back to Explore
              </Link>
            </div>
          </CardContent>
        </Card>

        {/* Additional info for SEO */}
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-5">
          <h2 className="font-semibold text-zinc-900">About {vendor.businessName}</h2>
          <p className="mt-2 text-sm text-zinc-600">
            {vendor.businessName} is a professional {vendor.businessType.toLowerCase()} service
            provider based in {vendor.serviceAreas[0]}. They offer services for weddings, corporate
            events, and private celebrations. With a reliability score of{" "}
            {vendor.reliabilityScore.toFixed(1)}, they are a trusted vendor on EventConnect.
          </p>
        </div>
      </section>
    </>
  );
}
