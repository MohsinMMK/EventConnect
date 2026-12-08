import { test, expect } from "@playwright/test";

// These positive flows require an authenticated vendor with a seeded pending booking.
test.describe("Vendor Critical Flows", () => {
  // CI has no Supabase instance or role fixtures; run with E2E_FIXTURES=1 against a seeded environment.
  test.skip(!process.env.E2E_FIXTURES, "Requires an authenticated vendor session with a seeded pending booking (set E2E_FIXTURES=1)");

  test.beforeEach(async ({ page }) => {
    await page.goto("/vendor/dashboard");
    await expect(page).toHaveURL("/vendor/dashboard");
  });

  test("vendor can view dashboard", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Vendor Dashboard", exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "All bookings", exact: true })).toBeVisible();
  });

  test("vendor can view booking response controls", async ({ page }) => {
    const pendingBooking = page.getByRole("list", { name: "Pending bookings", exact: true }).getByRole("listitem").first();
    await expect(pendingBooking, "The vendor fixture must include a pending booking").toBeVisible();
    await pendingBooking.getByRole("link", { name: /^View details for booking / }).click();
    await expect(page).toHaveURL(/\/vendor\/bookings\/[^/?]+$/);
    await expect(page.getByRole("button", { name: "Accept", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Reject", exact: true })).toBeVisible();
  });

  test("vendor can update availability", async ({ page }) => {
    await page.goto("/vendor/availability");
    await expect(page).toHaveURL("/vendor/availability");
    await expect(page.getByRole("heading", { name: "Availability", exact: true })).toBeVisible();
  });

  test("vendor can view earnings", async ({ page }) => {
    await page.goto("/vendor/earnings");
    await expect(page).toHaveURL("/vendor/earnings");
    await expect(page.getByRole("heading", { name: "Earnings & Penalties", exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Total Earnings", exact: true })).toBeVisible();
  });
});
