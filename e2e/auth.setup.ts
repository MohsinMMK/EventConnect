import { test as setup } from "@playwright/test";

const authFile = "playwright/.auth/customer.json";

setup("authenticate as customer", async ({ page }) => {
  // Navigate to login page
  await page.goto("/login");

  // Fill in login credentials (adjust selectors as needed)
  await page.fill('[name="email"]', "test-customer@example.com");
  await page.fill('[name="password"]', "TestPassword123!");
  await page.click('button[type="submit"]');

  // Wait for navigation after successful login
  await page.waitForURL("/explore");

  // Save authentication state
  await page.context().storageState({ path: authFile });
});
