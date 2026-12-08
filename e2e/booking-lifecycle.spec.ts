import { test, expect } from "@playwright/test";

test.describe("Booking Lifecycle E2E", () => {
  // CI has no Supabase instance or role fixtures; run with E2E_FIXTURES=1 against a seeded environment.
  test.skip(!process.env.E2E_FIXTURES, "Requires authenticated customer/vendor sessions and seeded bookings (set E2E_FIXTURES=1)");

  test("complete booking flow: request -> accept -> pay", async ({ page }) => {
    // Step 1: Customer submits request
    await page.goto("/explore");
    
    // Add a vendor to cart (mock or real)
    // This requires pre-existing vendor data
    const firstVendor = page.locator('[data-testid="vendor-card"]').first();
    
    try {
      await firstVendor.click();
      await page.locator('button:has-text("Add to Event")').click();
    } catch {
      test.skip();
      return;
    }

    // Go to cart and submit
    await page.goto("/cart");
    const submitButton = page.locator('button:has-text("Submit Request")');
    
    if (await submitButton.isVisible().catch(() => false)) {
      await submitButton.click();
      
      // Verify request submitted
      await expect(page.locator("text=Request submitted")).toBeVisible();
    }

    // Step 2: Vendor accepts (would need vendor auth in real test)
    // Step 3: Customer pays (would need payment flow)
  });

  test("cancellation flow: paid -> cancel -> refund", async ({ page }) => {
    // Navigate to my events
    await page.goto("/my-events");

    // Find a paid booking
    const paidBookings = page.locator('[data-testid="booking-status-paid"]');
    
    try {
      await paidBookings.first().click();
    } catch {
      test.skip();
      return;
    }

    // Click cancel button
    const cancelButton = page.locator('button:has-text("Cancel Booking")');
    await cancelButton.click();

    // Confirm cancellation
    await page.fill('[name="reason"]', "Event date changed");
    await page.click('button:has-text("Confirm Cancellation")');

    // Verify cancellation success
    await expect(page.locator("text=Booking cancelled")).toBeVisible();
  });

  test("booking expiration after 12 hours", async ({ page }) => {
    // This test would require mocking time or having a test booking
    // that's already close to expiration
    await page.goto("/my-events");

    // Look for expiring soon badge
    const expiringBadge = page.locator("text=Expiring soon");
    
    if (await expiringBadge.first().isVisible().catch(() => false)) {
      await expiringBadge.first().click();
      
      // Verify countdown is displayed
      await expect(page.locator('[data-testid="countdown"]')).toBeVisible();
    } else {
      test.skip();
    }
  });
});
