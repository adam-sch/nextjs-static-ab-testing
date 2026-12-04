import { expect, expectNoAxeViolations, test } from "./fixtures";

test.describe("home page", () => {
  test("renders the page heading", async ({ page }) => {
    await page.goto("/");

    await expect(page).toHaveTitle(/Acme Cloud/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Acme Cloud" }),
    ).toBeVisible();
  });

  test("has no detectable accessibility violations", async ({ page }) => {
    await page.goto("/");

    await expectNoAxeViolations(page);
  });
});
