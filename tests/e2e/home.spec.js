// Optional Playwright E2E test template
// To run E2E tests:
//   npm install -D @playwright/test
//   npx playwright install
//   npx playwright test

import { test, expect } from "@playwright/test";

test.describe("CarsAI E2E Flows", () => {
  test("should load the home page and navigate to cars listing", async ({ page }) => {
    await page.goto("http://localhost:3000");
    await expect(page).toHaveTitle(/Cars|Vehiql|Car/i);

    // Navigate to /cars page
    await page.goto("http://localhost:3000/cars");
    await expect(page.locator("body")).toBeVisible();
  });
});

