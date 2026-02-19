import Link from "next/link";
import type { Metadata } from "next";
import { ArrowRight, Clock3, ShieldCheck, WalletCards } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { JsonLd } from "@/components/shared/json-ld";
import { generateOrganizationSchema, generateWebSiteSchema } from "@/components/shared/json-ld";

// SEO Metadata for homepage
export const metadata: Metadata = {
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
  openGraph: {
    type: "website",
    title: "EventConnect - Event Services Marketplace",
    description:
      "Find and book top-rated event vendors for weddings, corporate events, birthdays, and more.",
  },
};

const phaseCards = [
  {
    phase: "Phase 1 - MVP",
    desc: "Explore, cart, request flow, vendor accept/reject, 12-hour timer, bookings stack.",
    href: "/explore",
    icon: Clock3,
  },
  {
    phase: "Phase 2 - Payments",
    desc: "Split payouts, penalties, refunds, vendor earnings ledger.",
    href: "/vendor/earnings",
    icon: WalletCards,
  },
  {
    phase: "Phase 3 - Trust & Safety",
    desc: "Masked contacts, booking chat, review gating, verification workflow.",
    href: "/messages/booking-decor-1",
    icon: ShieldCheck,
  },
];

export default function HomePage() {
  return (
    <>
      {/* Structured data */}
      <JsonLd schema={[generateOrganizationSchema(), generateWebSiteSchema()]} />

      <section className="space-y-8" aria-label="Welcome">
        {/* Hero section */}
        <div className="rounded-3xl border border-zinc-200 bg-white/80 p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-700">
            Rapido for Events
          </p>
          <h1 className="mt-2 font-[family-name:var(--font-heading)] text-4xl font-bold tracking-tight text-zinc-900 md:text-5xl">
            EventConnect Platform
          </h1>
          <p className="mt-3 max-w-3xl text-sm text-zinc-600 md:text-base">
            Built from the February 17, 2026 PRD using Next.js 16, React 19, TypeScript 5, Tailwind 4, and
            shadcn-style component patterns. Request-to-book event services marketplace with verified
            vendors, secure payments, and seamless event planning.
          </p>

          {/* CTA buttons */}
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={"/explore" as any}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-sky-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
            >
              Explore Vendors
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href={"/vendor/dashboard" as any}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-5 py-2.5 text-sm font-medium text-zinc-900 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2"
            >
              Vendor Dashboard
            </Link>
          </div>
        </div>

        {/* Feature cards */}
        <nav aria-label="Platform features">
          <div className="grid gap-4 md:grid-cols-3">
            {phaseCards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.phase}
                  href={card.href as any}
                  className="group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 rounded-xl"
                >
                  <Card className="h-full transition hover:-translate-y-1 hover:shadow-md group-hover:border-sky-200">
                    <CardHeader>
                      <CardTitle as="h2" className="flex items-center gap-2 text-base">
                        <Icon className="size-4 text-sky-600" aria-hidden="true" />
                        {card.phase}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 text-sm text-zinc-600">
                      <p>{card.desc}</p>
                      <span className="inline-flex items-center gap-1 text-sky-700">
                        Open module
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </span>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </nav>

        {/* Stats section for SEO */}
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-6">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-semibold">
            Why Choose EventConnect?
          </h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <dt className="text-2xl font-bold text-sky-600">Verified</dt>
              <dd className="text-sm text-zinc-600">All vendors are verified and background-checked</dd>
            </div>
            <div>
              <dt className="text-2xl font-bold text-sky-600">Secure</dt>
              <dd className="text-sm text-zinc-600">Escrow-based payments with split payouts</dd>
            </div>
            <div>
              <dt className="text-2xl font-bold text-sky-600">Fast</dt>
              <dd className="text-sm text-zinc-600">12-hour vendor response guarantee</dd>
            </div>
          </dl>
        </div>

        {/* Service types section */}
        <div className="rounded-2xl border border-zinc-200 bg-white/80 p-6">
          <h2 className="font-[family-name:var(--font-heading)] text-xl font-semibold">
            Event Services Available
          </h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 md:grid-cols-4">
            <li className="flex items-center gap-2 text-sm">
              <span className="size-2 rounded-full bg-sky-500" aria-hidden="true" />
              Venue Booking
            </li>
            <li className="flex items-center gap-2 text-sm">
              <span className="size-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Catering Services
            </li>
            <li className="flex items-center gap-2 text-sm">
              <span className="size-2 rounded-full bg-amber-500" aria-hidden="true" />
              Event Decor
            </li>
            <li className="flex items-center gap-2 text-sm">
              <span className="size-2 rounded-full bg-rose-500" aria-hidden="true" />
              Photography
            </li>
          </ul>
        </div>
      </section>
    </>
  );
}
