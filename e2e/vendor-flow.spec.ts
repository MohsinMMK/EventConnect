import { test, expect } from "@playwright/test";

test.describe("Vendor Critical Flows", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/vendor/dashboard");
  });

  test("vendor can view dashboard", async ({ page }) => {
    // Verify vendor dashboard loads
    await expect(page).toHaveURL("/vendor/dashboard");

    // Verify dashboard elements
    await expect(
      page.locator("h1:has-text('Dashboard'), text=Pending Requests")
    ).toBeVisible();
  });

  test("vendor can view and respond to booking requests", async ({ page }) => {
    // Look for pending requests section
    const pendingSection = page.locator("text=Pending Requests");
    await expect(pendingSection).toBeVisible();

    // Check if there are any pending requests
    const requestCards = page.locator('[data-testid="booking-request-card"]');

    // If no requests, skip detailed test
    const count = await requestCards.count();
    if (count === 0) {
      test.skip();
      return;
    }

    // Click on first request
    await requestCards.first().click();

    // Verify request detail page
    await expect(page).toHaveURL(/\/vendor\/bookings\//);

    // Verify accept and reject buttons
    const acceptButton = page.locator('button:has-text("Accept")');
    const rejectButton = page.locator('button:has-text("Decline")');

    await expect(acceptButton).toBeVisible();
    await expect(rejectButton).toBeVisible();
  });

  test("vendor can update availability", async ({ page }) => {
    await page.goto("/vendor/availability");

    // Verify availability page loads
    await expect(page).toHaveURL("/vendor/availability");

    // Verify calendar or availability form
    await expect(
      page.locator("h1:has-text('Availability'), [data-testid='availability-calendar']")
    ).toBeVisible();
  });

  test("vendor can view earnings", async ({ page }) => {
    await page.goto("/vendor/earnings");

    // Verify earnings page loads
    await expect(page).toHaveURL("/vendor/earnings");

    // Verify earnings elements
    await expect(
      page.locator("h1:has-text('Earnings'), text=Total Earnings")
    ).toBeVisible();
  });
});
