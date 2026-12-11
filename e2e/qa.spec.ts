import { createAccessProof, encryptOverrides } from "flags";
import { heroHeadlineVariants } from "../content/landing";
import { QA_COOKIE } from "../lib/qa-override";
import { expect, test } from "./fixtures";
import { heldOutAssignment, useVisitor, visitorIdFor } from "./visitors";

const secret = process.env.FLAGS_SECRET;

const hero = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });
const heroLinks = (page: import("@playwright/test").Page) =>
  page.getByRole("main").getByRole("region").first().getByRole("link");

test.beforeEach(async ({ context, baseURL }) => {
  await useVisitor(context, baseURL, await visitorIdFor({ heroHeadline: "a", ctaLayout: "two-buttons" }));
});

test.describe("?variant= override", () => {
  test("forces the variants and marks the view as QA", async ({ page, context }) => {
    await page.goto("/?variant=hero-headline:b,cta-layout:one-button");

    await expect(hero(page)).toHaveText(heroHeadlineVariants.b.headline);
    await expect(heroLinks(page)).toHaveCount(1);
    expect((await context.cookies()).find((cookie) => cookie.name === QA_COOKIE)?.value).toBe("1");
  });

  test("forces variants for that request only, but keeps the browser marked as QA", async ({
    page,
    context,
  }) => {
    await page.goto("/?variant=hero-headline:b");
    await expect(hero(page)).toHaveText(heroHeadlineVariants.b.headline);

    await page.goto("/");

    await expect(hero(page)).toHaveText(heroHeadlineVariants.a.headline);
    const qaCookie = (await context.cookies()).find((cookie) => cookie.name === QA_COOKIE);
    expect(qaCookie?.value).toBe("1");
    // A session cookie: it ends when the browser session does.
    expect(qaCookie?.expires).toBe(-1);
  });

  test("ignores unknown experiments and variants", async ({ page, context }) => {
    await page.goto("/?variant=hero-headline:z,unknown:b");

    await expect(hero(page)).toHaveText(heroHeadlineVariants.a.headline);
    expect((await context.cookies()).some((cookie) => cookie.name === QA_COOKIE)).toBe(false);
  });

  test("works for a held-out visitor too", async ({ page, context, baseURL }) => {
    await context.clearCookies({ name: "acme_vid" });
    await useVisitor(context, baseURL, await visitorIdFor(heldOutAssignment));

    const response = await page.goto("/?variant=hero-headline:b");

    expect(response?.status()).toBe(200);
    await expect(hero(page)).toHaveText(heroHeadlineVariants.b.headline);
  });

  test.describe("with analytics allowed", () => {
    test.use({ consent: "analytics" });

    test("sends no exposure and no sign-up click", async ({ page }) => {
      // Copy every dataLayer push to sessionStorage, so pushes made just
      // before navigating away can still be read.
      await page.addInitScript(() => {
        const dataLayer: unknown[] = [];
        dataLayer.push = (...items: unknown[]) => {
          const log = JSON.parse(sessionStorage.getItem("__e2e_pushes") ?? "[]") as unknown[];
          sessionStorage.setItem("__e2e_pushes", JSON.stringify([...log, ...items]));
          return Array.prototype.push.apply(dataLayer, items);
        };
        window.dataLayer = dataLayer;
      });
      await page.goto("/?variant=hero-headline:b");
      await expect(hero(page)).toHaveText(heroHeadlineVariants.b.headline);
      await page.waitForLoadState("networkidle");

      await page.getByRole("banner").getByRole("link", { name: "Start free trial" }).click();
      await expect(page).toHaveURL(/\/signup$/);

      const pushed = await page.evaluate(
        () => JSON.parse(sessionStorage.getItem("__e2e_pushes") ?? "[]") as { event?: string }[],
      );
      expect(pushed.filter((item) => item.event === "experiment_exposure")).toEqual([]);
      expect(pushed.filter((item) => item.event === "sign_up_click")).toEqual([]);
    });
  });
});

test.describe("Flags Explorer", () => {
  test.skip(!secret, "Needs FLAGS_SECRET in the test environment");

  test("the discovery endpoint rejects requests without an access proof", async ({
    request,
  }) => {
    expect((await request.get("/.well-known/vercel/flags")).status()).toBe(401);
    expect(
      (
        await request.get("/.well-known/vercel/flags", {
          headers: { authorization: "Bearer not-a-proof" },
        })
      ).status(),
    ).toBe(401);
  });

  test("the discovery endpoint lists every flag and its options", async ({ request }) => {
    const response = await request.get("/.well-known/vercel/flags", {
      headers: { authorization: `Bearer ${await createAccessProof(secret)}` },
    });

    expect(response.status()).toBe(200);
    const body = (await response.json()) as {
      definitions: Record<string, { options?: { value: unknown }[] }>;
    };
    expect(Object.keys(body.definitions).sort()).toEqual(["cta-layout", "hero-headline", "holdout"]);
    expect(body.definitions["hero-headline"]!.options!.map((option) => option.value)).toEqual([
      "a",
      "b",
    ]);
  });

  test("a toolbar override forces the variant and marks the view as QA", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      {
        name: "vercel-flag-overrides",
        value: await encryptOverrides({ "hero-headline": "b" }, secret),
        url: baseURL!,
      },
    ]);

    await page.goto("/");

    await expect(hero(page)).toHaveText(heroHeadlineVariants.b.headline);
    expect((await context.cookies()).find((cookie) => cookie.name === QA_COOKIE)?.value).toBe("1");
  });
});
