import type { Page } from "@playwright/test";
import { heroCtaVariants, heroHeadlineVariants } from "../content/landing";
import { ctaLayoutExperiment, heroHeadlineExperiment } from "../experiments";
import { isRunning } from "../lib/assignment";
import { VISITOR_ID_COOKIE, VISITOR_ID_MAX_AGE_SECONDS } from "../lib/visitor-id";
import { expect, expectNoAxeViolations, test } from "./fixtures";
import {
  allAssignments,
  assignmentFor,
  heldOutAssignment,
  useVisitor,
  visitorIdFor,
} from "./visitors";

const bothRunning =
  isRunning(heroHeadlineExperiment, new Date()) && isRunning(ctaLayoutExperiment, new Date());

/** The links in the hero, the first region inside main. */
const heroLinks = (page: Page) =>
  page.getByRole("main").getByRole("region").first().getByRole("link");

test.describe("visitor ID", () => {
  test("a first visit gets a visitor ID cookie and keeps the URL at /", async ({
    page,
    context,
  }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/$/);

    const cookie = (await context.cookies()).find((c) => c.name === VISITOR_ID_COOKIE);
    expect(cookie).toMatchObject({ path: "/", httpOnly: true, sameSite: "Lax" });
    expect(cookie?.value).toMatch(/^[0-9a-f-]{36}$/);
    // Within a minute of 180 days from now.
    expect(cookie!.expires - Date.now() / 1000).toBeGreaterThan(VISITOR_ID_MAX_AGE_SECONDS - 60);
    expect(cookie!.expires - Date.now() / 1000).toBeLessThanOrEqual(VISITOR_ID_MAX_AGE_SECONDS);
  });

  test("a malformed visitor ID is replaced rather than used", async ({ request }) => {
    const response = await request.get("/", {
      headers: { cookie: `${VISITOR_ID_COOKIE}=../../etc/passwd` },
      maxRedirects: 0,
    });

    expect(response.status()).toBe(200);
    expect(response.headers()["set-cookie"]).toMatch(
      new RegExp(`^${VISITOR_ID_COOKIE}=[0-9a-f-]{36};`),
    );
  });

  test("a returning visitor's cookie is left alone", async ({ request }) => {
    const visitorId = await visitorIdFor({ heroHeadline: "a", ctaLayout: "two-buttons" });

    const response = await request.get("/", {
      headers: { cookie: `${VISITOR_ID_COOKIE}=${visitorId}` },
    });

    expect(response.headers()["set-cookie"]).toBeUndefined();
  });
});

test.describe("sticky assignment", () => {
  test("the same visitor sees the same variants across 10 reloads", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    const visitorId = (await context.cookies()).find((c) => c.name === VISITOR_ID_COOKIE)!
      .value;
    const expected = await assignmentFor(visitorId);
    const expectedHeadline = heroHeadlineVariants[expected.heroHeadline].headline;
    const expectedLinkCount = "secondary" in heroCtaVariants[expected.ctaLayout] ? 2 : 1;

    for (let reload = 1; reload <= 10; reload += 1) {
      await page.reload();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(expectedHeadline);
      await expect(heroLinks(page)).toHaveCount(expectedLinkCount);
    }

    const after = (await context.cookies()).find((c) => c.name === VISITOR_ID_COOKIE)!;
    expect(after.value).toBe(visitorId);
  });
});

test.describe("every combination of variants", () => {
  for (const assignment of allAssignments) {
    const name = `${assignment.heroHeadline} / ${assignment.ctaLayout}`;
    const isControl =
      assignment.heroHeadline === heroHeadlineExperiment.control &&
      assignment.ctaLayout === ctaLayoutExperiment.control;

    test.describe(name, () => {
      test.skip(!isControl && !bothRunning, "Only control is served while an experiment is not running");

      test.beforeEach(async ({ context, baseURL }) => {
        await useVisitor(context, baseURL, await visitorIdFor(assignment));
      });

      test("is in the initial HTML, before any JavaScript runs", async ({ request }) => {
        const visitorId = await visitorIdFor(assignment);
        const html = await (
          await request.get("/", { headers: { cookie: `${VISITOR_ID_COOKIE}=${visitorId}` } })
        ).text();

        expect(html).toContain(
          heroHeadlineVariants[assignment.heroHeadline].headline.replace("'", "&#x27;"),
        );
        const secondary = heroCtaVariants["two-buttons"].secondary.label;
        expect(html.includes(`>${secondary}<`)).toBe(assignment.ctaLayout === "two-buttons");
      });

      test("loads with no layout shift, even with the consent banner", async ({ page }) => {
        // Start with no consent choice, so the banner appears after hydration.
        await page.context().clearCookies({ name: "acme_consent" });
        await page.addInitScript(() => {
          const shifts: { value: number; nodes: string[] }[] = [];
          (window as unknown as { __shifts: typeof shifts }).__shifts = shifts;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as unknown as {
              value: number;
              sources?: { node?: Node | null }[];
            }[]) {
              shifts.push({
                value: entry.value,
                nodes: (entry.sources ?? []).map((source) => source.node?.nodeName ?? "?"),
              });
            }
          }).observe({ type: "layout-shift", buffered: true });
        });

        await page.goto("/");
        await expect(page.getByRole("region", { name: "Cookies on this demo" })).toBeVisible();
        await page.evaluate(async () => {
          await document.fonts.ready;
          await Promise.all(
            Array.from(document.images, (image) => image.decode().catch(() => undefined)),
          );
          // Two frames, so any shift from the last change has been reported.
          await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        });

        const shifts = await page.evaluate(
          () => (window as unknown as { __shifts: { value: number; nodes: string[] }[] }).__shifts,
        );
        expect(shifts).toEqual([]);
      });

      test("renders its headline and CTA layout with no accessibility violations", async ({
        page,
      }) => {
        await page.goto("/");

        const headline = heroHeadlineVariants[assignment.heroHeadline];
        const cta = heroCtaVariants[assignment.ctaLayout];
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(headline.headline);
        await expect(heroLinks(page)).toHaveCount("secondary" in cta ? 2 : 1);
        await expect(heroLinks(page).first()).toHaveAccessibleName(cta.primary.label);
        await expectNoAxeViolations(page);
      });
    });
  }
});

test.describe("holdout and bots", () => {
  test("a held-out visitor sees the control of every experiment", async ({
    page,
    context,
    baseURL,
  }) => {
    await useVisitor(context, baseURL, await visitorIdFor(heldOutAssignment));

    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      heroHeadlineVariants[heroHeadlineExperiment.control].headline,
    );
    await expect(heroLinks(page)).toHaveCount(2);
  });

  for (const userAgent of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
    "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  ]) {
    test(`a known bot gets control and no cookie: ${userAgent.split(/[ /;(]/).find((part) => /bot/i.test(part))}`, async ({
      request,
    }) => {
      // Even a visitor ID assigned to variant B is ignored for a bot.
      const visitorId = await visitorIdFor({ heroHeadline: "b", ctaLayout: "one-button" });
      const response = await request.get("/", {
        headers: { "user-agent": userAgent, cookie: `${VISITOR_ID_COOKIE}=${visitorId}` },
      });
      const html = await response.text();

      expect(response.headers()["set-cookie"]).toBeUndefined();
      expect(html).toContain(heroHeadlineVariants.a.headline);
      expect(html).not.toContain(heroHeadlineVariants.b.headline.replace("'", "&#x27;"));
    });
  }
});

test.describe("routing", () => {
  test("client-side navigation back to / shows the visitor's variant", async ({
    page,
    context,
    baseURL,
  }) => {
    test.skip(!bothRunning, "Needs a non-control variant");
    const assignment = { heroHeadline: "b", ctaLayout: "one-button" } as const;
    await useVisitor(context, baseURL, await visitorIdFor(assignment));

    await page.goto("/signup");
    await page.getByRole("link", { name: "Back to the landing page" }).click();

    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      heroHeadlineVariants.b.headline,
    );
    await expect(heroLinks(page)).toHaveCount(1);
  });
});
