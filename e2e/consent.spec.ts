import { CONSENT_COOKIE } from "../lib/consent";
import { expect, expectNoAxeViolations, test } from "./fixtures";

const consentCookie = async (context: import("@playwright/test").BrowserContext) =>
  (await context.cookies()).find((cookie) => cookie.name === CONSENT_COOKIE);

test.describe("consent banner on a first visit", () => {
  test.use({ consent: null });

  test("asks for a choice without taking focus from the page", async ({ page }) => {
    await page.goto("/");

    const banner = page.getByRole("region", { name: "Cookies on this demo" });
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("button", { name: "Allow analytics" })).toBeVisible();
    await expect(banner.getByRole("button", { name: "Reject analytics" })).toBeVisible();
    await expect(page.locator("body")).toBeFocused();

    // The skip link is still the first thing keyboard users reach.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  });

  test("has no detectable accessibility violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Cookies on this demo" })).toBeVisible();

    await expectNoAxeViolations(page);
  });

  test("allowing analytics stores the choice and hides the banner for good", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Allow analytics" }).click();

    await expect(page.getByRole("region", { name: "Cookies on this demo" })).toBeHidden();
    expect(await consentCookie(context)).toMatchObject({
      value: "analytics",
      path: "/",
      sameSite: "Lax",
    });

    await page.reload();
    await page.goto("/signup");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "Cookies on this demo" })).toBeHidden();
  });

  test("rejecting analytics stores the choice and hides the banner", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Reject analytics" }).click();

    await expect(page.getByRole("region", { name: "Cookies on this demo" })).toBeHidden();
    expect((await consentCookie(context))?.value).toBe("necessary");
  });
});

test.describe("cookie settings", () => {
  test.use({ consent: "necessary" });

  test("the footer reopens the banner, moves focus to it and lets the visitor change their choice", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    const banner = page.getByRole("region", { name: "Cookies on this demo" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(banner).toBeHidden();

    await page
      .getByRole("navigation", { name: "Footer" })
      .getByRole("button", { name: "Cookie settings" })
      .click();

    await expect(banner).toBeVisible();
    await expect(banner).toContainText("You currently do not allow analytics.");
    await expect(banner.getByRole("button", { name: "Allow analytics" })).toBeFocused();

    await banner.getByRole("button", { name: "Allow analytics" }).click();
    await expect(banner).toBeHidden();
    expect((await consentCookie(context))?.value).toBe("analytics");
  });
});
