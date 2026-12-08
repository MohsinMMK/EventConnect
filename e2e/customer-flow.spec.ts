import { test, expect } from "@playwright/test";

// These positive flows require an authenticated customer and seeded vendors.
test.describe("Customer Critical Flows", () => {
  // CI has no Supabase instance or role fixtures; run with E2E_FIXTURES=1 against a seeded environment.
  test.skip(!process.env.E2E_FIXTURES, "Requires an authenticated customer session and seeded vendors (set E2E_FIXTURES=1)");

  test.beforeEach(async ({ page }) => {
    await page.goto("/explore");
    await expect(page).toHaveURL("/explore");
  });

  test("customer can browse vendors and add to cart", async ({ page }) => {
    const vendor = page.getByRole("list", { name: "Vendor listings" }).getByRole("article").first();
    await expect(vendor, "The customer fixture must include an available vendor").toBeVisible();
    const vendorName = await vendor.getByRole("heading", { level: 2 }).innerText();

    await vendor.getByRole("link", { name: `View details for ${vendorName}` }).click();
    await expect(page).toHaveURL(/\/explore\/[^/?]+$/);
    await page.getByRole("link", { name: "Request to Book", exact: true }).click();

    const addButton = page.getByRole("button", { name: `Add ${vendorName} to event cart`, exact: true });
    await expect(addButton).toBeEnabled();
    await addButton.click();
    await expect(page.getByText(`${vendorName} added to cart`, { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Event Cart (1)", exact: true })).toBeVisible();
  });

  test("customer can view cart and submit request", async ({ page }) => {
    // Each test adds its own seeded vendor; the cart is an inline sheet on /explore.
    const vendor = page.getByRole("list", { name: "Vendor listings" }).getByRole("article").first();
    await expect(vendor, "The customer fixture must include an available vendor").toBeVisible();
    const vendorName = await vendor.getByRole("heading", { level: 2 }).innerText();
    const addButton = vendor.getByRole("button", { name: `Add ${vendorName} to event cart`, exact: true });
    await expect(addButton).toBeEnabled();
    await addButton.click();

    await page.getByRole("button", { name: "Event Cart (1)", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Event Cart", exact: true })).toBeVisible();
    await expect(page.getByRole("complementary").getByText(vendorName, { exact: true })).toBeVisible();

    const submitButton = page.getByRole("button", { name: "Submit Request", exact: true });
    await expect(submitButton).toBeEnabled();
    await submitButton.click();
    await expect(page.getByText("Submitted 1 booking request(s). Vendors have 12 hours to respond.", { exact: true })).toBeVisible();
  });

  test("customer can view my events", async ({ page }) => {
    await page.goto("/my-events");
    await expect(page).toHaveURL("/my-events");
    await expect(page.getByRole("heading", { name: "My Bookings", exact: true })).toBeVisible();
    await expect(page.getByRole("list", { name: "Event list", exact: true })).toBeVisible();
  });
});
