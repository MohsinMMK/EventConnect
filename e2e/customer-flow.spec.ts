import { test, expect } from "@playwright/test";

test.describe("Customer Critical Flows", () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to explore page
    await page.goto("/explore");
  });

  test("customer can browse vendors and add to cart", async ({ page }) => {
    // Verify explore page loads
    await expect(page).toHaveURL("/explore");
    
    // Look for vendor cards (adjust selector based on actual UI)
    const vendorCards = page.locator('[data-testid="vendor-card"]').first();
    
    // Click on first vendor to view details
    await vendorCards.click();

    // Verify vendor detail page loads
    await expect(page).toHaveURL(/\/vendor\//);

    // Click "Add to Event" button
    const addButton = page.locator('button:has-text("Add to Event")');
    await expect(addButton).toBeVisible();
    await addButton.click();

    // Verify success toast or cart update
    await expect(page.locator("text=Added to cart")).toBeVisible();
  });

  test("customer can view cart and submit request", async ({ page }) => {
    // Navigate to cart
    await page.goto("/cart");

    // Verify cart page loads
    await expect(page).toHaveURL("/cart");

    // Check if cart has items or show empty state
    const emptyCart = page.locator("text=Your cart is empty");
    const cartItems = page.locator('[data-testid="cart-item"]');

    // If cart is empty, we can't test full flow
    if (await emptyCart.isVisible().catch(() => false)) {
      test.skip();
      return;
    }

    // Verify at least one cart item
    await expect(cartItems.first()).toBeVisible();

    // Click submit request button
    const submitButton = page.locator('button:has-text("Submit Request")');
    await submitButton.click();

    // Verify confirmation or redirect
    await expect(page.locator("text=Request submitted")).toBeVisible();
  });

  test("customer can view my events", async ({ page }) => {
    await page.goto("/my-events");

    // Verify page loads
    await expect(page).toHaveURL("/my-events");

    // Verify events list or empty state
    await expect(
      page.locator("h1:has-text('My Events'), text=No events found")
    ).toBeVisible();
  });
});
