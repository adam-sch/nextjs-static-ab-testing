import type { Page } from "@playwright/test";
import { test as base, expect } from "./fixtures";
import { heldOutAssignment, useVisitor, visitorIdFor } from "./visitors";

// Every dataLayer push is copied to sessionStorage by an init script, so the
// tests can read pushes from earlier page loads in the same session. Google
// requests are answered locally with an empty script and recorded.

const DATA_LAYER_LOG = "__e2e_data_layer";
const GOOGLE_HOSTS =
  /^https:\/\/([a-z0-9-]+\.)*(googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net)\//;

/** Whether this build has a Tag Manager container ID (CI sets a fake one). */
const gtmConfigured = Boolean(process.env.NEXT_PUBLIC_GTM_ID);

const test = base.extend<{ googleRequests: string[] }>({
  // Automatic, so every test records pushes and blocks Google requests.
  googleRequests: [
    async ({ page }, provide) => {
      const requests: string[] = [];
      await page.route(GOOGLE_HOSTS, (route) => {
        requests.push(route.request().url());
        return route.fulfill({ status: 200, contentType: "text/javascript", body: "" });
      });
      await page.addInitScript((logKey) => {
        const dataLayer: unknown[] = [];
        const push = Array.prototype.push;
        dataLayer.push = function (...items: unknown[]) {
          const log = JSON.parse(sessionStorage.getItem(logKey) ?? "[]") as unknown[];
          for (const item of items) {
            // Consent commands are pushed as `arguments` objects.
            const isArguments =
              Object.prototype.toString.call(item) === "[object Arguments]";
            log.push(isArguments ? Array.from(item as ArrayLike<unknown>) : item);
          }
          sessionStorage.setItem(logKey, JSON.stringify(log));
          return push.apply(this, items);
        };
        (window as unknown as { dataLayer: unknown[] }).dataLayer = dataLayer;
      }, DATA_LAYER_LOG);
      await provide(requests);
    },
    { auto: true },
  ],
});

async function dataLayerLog(page: Page): Promise<unknown[]> {
  return page.evaluate(
    (logKey) => JSON.parse(sessionStorage.getItem(logKey) ?? "[]") as unknown[],
    DATA_LAYER_LOG,
  );
}

const exposures = (log: unknown[]) =>
  log.filter(
    (item) => (item as { event?: string } | null)?.event === "experiment_exposure",
  );

/** Waits until the page is hydrated and the consent state has been read. */
async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await expect(page.locator("footer").getByRole("button", { name: "Cookie settings" })).toBeEnabled();
}

test.beforeEach(async ({ context, baseURL }) => {
  await useVisitor(context, baseURL, await visitorIdFor({ heroHeadline: "b", ctaLayout: "one-button" }));
});

test.describe("before consent", () => {
  test.use({ consent: null });

  test("no exposure event, no Google request and no GA cookie", async ({
    page,
    context,
    googleRequests,
  }) => {
    await page.goto("/");
    await settle(page);
    await expect(page.getByRole("region", { name: "Cookies on this demo" })).toBeVisible();

    expect(await dataLayerLog(page)).toEqual([]);
    expect(googleRequests).toEqual([]);
    expect(await page.locator('script[src*="googletagmanager"]').count()).toBe(0);
    expect((await context.cookies()).filter((cookie) => cookie.name.startsWith("_ga"))).toEqual([]);
  });

  test("rejecting analytics keeps it that way", async ({ page, googleRequests }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Reject analytics" }).click();
    await page.reload();
    await settle(page);

    expect(await dataLayerLog(page)).toEqual([]);
    expect(googleRequests).toEqual([]);
  });

  test("allowing analytics sends the exposures and loads Tag Manager", async ({
    page,
    googleRequests,
  }) => {
    await page.goto("/");
    await settle(page);
    await page.getByRole("button", { name: "Allow analytics" }).click();

    await expect.poll(async () => exposures(await dataLayerLog(page))).toEqual([
      { event: "experiment_exposure", experiment_id: "hero-headline", variant_id: "b" },
      { event: "experiment_exposure", experiment_id: "cta-layout", variant_id: "one-button" },
      { event: "experiment_exposure", experiment_id: "holdout", variant_id: "included" },
    ]);

    if (gtmConfigured) {
      await expect.poll(() => googleRequests.length).toBe(1);
      expect(googleRequests[0]).toContain(
        `googletagmanager.com/gtm.js?id=${process.env.NEXT_PUBLIC_GTM_ID}`,
      );
      const log = await dataLayerLog(page);
      expect(log).toContainEqual([
        "consent",
        "default",
        {
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
          analytics_storage: "denied",
        },
      ]);
      expect(log).toContainEqual(["consent", "update", { analytics_storage: "granted" }]);
    } else {
      expect(googleRequests).toEqual([]);
    }
  });
});

test.describe("with analytics allowed", () => {
  test.use({ consent: "analytics" });

  test("exposures are sent once per session", async ({ page }) => {
    await page.goto("/");
    await expect.poll(async () => exposures(await dataLayerLog(page)).length).toBe(3);

    await page.reload();
    await settle(page);
    await page.goto("/signup");
    await page.goBack();
    await settle(page);

    expect(exposures(await dataLayerLog(page))).toHaveLength(3);
  });

  test("a new session sends them again", async ({ browser, baseURL }) => {
    const context = await browser.newContext({ baseURL });
    await context.addCookies([
      { name: "acme_consent", value: "analytics", url: baseURL! },
    ]);
    await useVisitor(context, baseURL, await visitorIdFor({ heroHeadline: "a", ctaLayout: "two-buttons" }));
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.dataLayer = [];
    });

    await page.goto("/");

    await expect
      .poll(() =>
        page.evaluate(() =>
          (window.dataLayer ?? []).filter(
            (item) => (item as { event?: string }).event === "experiment_exposure",
          ),
        ),
      )
      .toEqual([
        { event: "experiment_exposure", experiment_id: "hero-headline", variant_id: "a" },
        { event: "experiment_exposure", experiment_id: "cta-layout", variant_id: "two-buttons" },
        { event: "experiment_exposure", experiment_id: "holdout", variant_id: "included" },
      ]);
    await context.close();
  });

  test("a held-out visitor reports only the holdout", async ({ page, context, baseURL }) => {
    await context.clearCookies({ name: "acme_vid" });
    await useVisitor(context, baseURL, await visitorIdFor(heldOutAssignment));

    await page.goto("/");

    await expect.poll(async () => exposures(await dataLayerLog(page))).toEqual([
      { event: "experiment_exposure", experiment_id: "holdout", variant_id: "held-out" },
    ]);
  });

  test("clicking a sign-up link sends sign_up_click with its location", async ({ page }) => {
    await page.goto("/");
    await settle(page);

    await page.getByRole("region", { name: "Push your code. Acme Cloud runs it." })
      .getByRole("link", { name: "Start free trial" })
      .click();
    await expect(page).toHaveURL(/\/signup$/);
    await page.getByRole("banner").getByRole("link", { name: "Start free trial" }).click();

    const clicks = (await dataLayerLog(page)).filter(
      (item) => (item as { event?: string }).event === "sign_up_click",
    );
    expect(clicks).toEqual([
      { event: "sign_up_click", cta_location: "hero" },
      { event: "sign_up_click", cta_location: "header" },
    ]);
  });

  test("withdrawing consent removes GA cookies and stops events", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      { name: "_ga", value: "GA1.1.123.456", url: baseURL! },
      { name: "_ga_TEST123", value: "GS1.1.1", url: baseURL! },
    ]);
    await page.goto("/");
    await settle(page);

    await page.getByRole("button", { name: "Cookie settings" }).click();
    await page.getByRole("button", { name: "Reject analytics" }).click();

    await expect
      .poll(async () => (await context.cookies()).map((cookie) => cookie.name).filter((name) => name.startsWith("_ga")))
      .toEqual([]);

    const before = (await dataLayerLog(page)).length;
    await page.getByRole("region", { name: "Push your code. Acme Cloud runs it." })
      .getByRole("link", { name: "Start free trial" })
      .click();
    await expect(page).toHaveURL(/\/signup$/);
    const after = await dataLayerLog(page);
    expect(after.slice(before).filter((item) => (item as { event?: string }).event === "sign_up_click")).toEqual([]);
  });
});
