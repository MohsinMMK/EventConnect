import { test, expect } from "@playwright/test";

test.describe("Security Tests", () => {
  test("unauthenticated users are redirected to login", async ({ page }) => {
    // Try to access protected route without auth
    await page.goto("/my-events");

    // Should redirect to login
    await expect(page).toHaveURL(/\/login/);
  });

  test("unauthenticated users cannot access vendor routes", async ({ page }) => {
    await page.goto("/vendor/dashboard");

    // Should redirect to unauthorized or login
    await expect(page).toHaveURL(/\/(login|unauthorized)/);
  });

  test("unauthenticated users cannot access admin routes", async ({ page }) => {
    await page.goto("/admin/dashboard");

    // Should redirect to unauthorized or login
    await expect(page).toHaveURL(/\/(login|unauthorized)/);
  });

  test("URL script payload does not execute for an anonymous visitor", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", async (dialog) => {
      dialogs.push(dialog.message());
      await dialog.dismiss();
    });

    // Try to inject script via URL parameter
    await page.goto("/explore?search=<script>alert('xss')</script>");

    // Give time for any potential XSS to execute
    await page.waitForTimeout(500);
    expect(dialogs).toEqual([]);
  });

  test("public landing page renders", async ({ page }) => {
    await page.goto("/");
    
    // Verify page loads normally
    await expect(page.locator("body")).toBeVisible();
  });

  test("public reads tolerate a burst of requests", async ({ page }) => {
    // Request contexts support concurrent requests; page navigations cancel each other.
    const responses = await Promise.all(
      Array.from({ length: 5 }, () => page.request.get("/"))
    );
    for (const response of responses) expect(response.status()).toBe(200);
    await page.goto("/");
    await expect(page).toHaveURL("/");
  });
});
