"use client";

import Link from "next/link";
import {
  CalendarClock,
  HandCoins,
  LayoutTemplate,
  LogOut,
  MessageCircleMore,
  Search,
  Shield,
  Store,
  BarChart3,
} from "lucide-react";
import { NotificationCenter } from "./notification-center";
import { VisuallyHidden } from "./visually-hidden";
import { signOut } from "@/app/(auth)/actions";

const navGroups = [
  {
    title: "Customer",
    links: [
      { href: "/", label: "Overview", icon: Search },
      { href: "/explore", label: "Explore Vendors", icon: Search },
      { href: "/my-events", label: "My Events", icon: CalendarClock },
      { href: "/customer/templates", label: "Templates", icon: LayoutTemplate },
    ],
  },
  {
    title: "Vendor",
    links: [
      { href: "/vendor/dashboard", label: "Dashboard", icon: Store },
      { href: "/vendor/bookings", label: "Bookings", icon: CalendarClock },
      { href: "/vendor/analytics", label: "Analytics", icon: BarChart3 },
      { href: "/vendor/earnings", label: "Earnings", icon: HandCoins },
    ],
  },
  {
    title: "Admin",
    links: [{ href: "/admin/dashboard", label: "Admin Panel", icon: Shield }],
  },
];

export function AppHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/70 bg-white/80 backdrop-blur">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-3 md:px-6 lg:px-8">
        {/* Top row: Logo and actions */}
        <div className="flex items-center justify-between gap-4">
          <Link
            href={"/" as any}
            className="flex items-center gap-2 text-lg font-semibold tracking-tight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 rounded-lg"
            aria-label="EventConnect Home"
          >
            <span
              className="inline-flex size-8 items-center justify-center rounded-lg bg-sky-600 text-sm font-bold text-white"
              aria-hidden="true"
            >
              EC
            </span>
            <span className="hidden sm:inline">EventConnect</span>
          </Link>

          <div className="flex items-center gap-2">
            <NotificationCenter />
            <Link
              href={"/messages/booking-decor-1" as any}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label="Open messages"
            >
              <MessageCircleMore className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Messages</span>
            </Link>
            <button
              onClick={() => signOut()}
              className="inline-flex items-center gap-2 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
              aria-label="Sign out"
            >
              <LogOut className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation */}
        <nav aria-label="Main navigation">
          <ul className="flex flex-wrap items-center gap-2">
            {navGroups.map((group) => (
              <li key={group.title} className="contents">
                <ul className="flex items-center gap-2">
                  {group.links.map((link) => {
                    const Icon = link.icon;
                    return (
                      <li key={link.href}>
                        <Link
                          href={link.href as any}
                          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                          aria-label={`${group.title}: ${link.label}`}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                          <span>{link.label}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
