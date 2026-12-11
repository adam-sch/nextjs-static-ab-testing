import {
  ctaBand,
  features,
  heroCta,
  heroHeadline,
  logoStrip,
  logos,
} from "../content/landing";
import { expect, expectNoAxeViolations, test } from "./fixtures";
import { useVisitor, visitorIdFor } from "./visitors";

// These tests check the page itself, so they pin the visitor to the control
// of every experiment. e2e/experiments.spec.ts covers the variants.
test.beforeEach(async ({ context, baseURL }) => {
  const controlVisitor = await visitorIdFor({
    heroHeadline: "a",
    ctaLayout: "two-buttons",
  });
  await useVisitor(context, baseURL, controlVisitor);
});

test.describe("landing page", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("has a title, landmarks and one h1 from the hero copy", async ({ page }) => {
    await expect(page).toHaveTitle(/Acme Cloud/);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("heading", { level: 1, name: heroHeadline.headline }),
    ).toBeVisible();
  });

  test("hero shows the two CTAs from the content config", async ({ page }) => {
    const hero = page.getByRole("region", { name: heroHeadline.headline });

    const links = hero.getByRole("link");
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAccessibleName(heroCta.primary.label);
    await expect(links.nth(0)).toHaveAttribute("href", heroCta.primary.href);
    await expect(links.nth(1)).toHaveAccessibleName(heroCta.secondary.label);
    await expect(links.nth(1)).toHaveAttribute("href", heroCta.secondary.href);
  });

  test("hero image is served through the image optimizer", async ({ page }) => {
    const image = page
      .getByRole("region", { name: heroHeadline.headline })
      .getByRole("img");

    await expect(image).toHaveAttribute("src", /\/_next\/image\?url=/);
    await expect(image).toHaveAttribute("srcset", /\d+w/);
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  });

  test("logo strip lists every sample logo and labels them as fictional", async ({
    page,
  }) => {
    const strip = page.getByRole("region", { name: logoStrip.heading });

    await expect(strip.getByText(logoStrip.note)).toBeVisible();
    await expect(strip.getByRole("listitem")).toHaveCount(logos.length);
    for (const logo of logos) {
      await expect(strip.getByRole("img", { name: logo.name })).toBeVisible();
    }
  });

  test("feature grid shows a card per feature", async ({ page }) => {
    const grid = page.locator("#features");

    await expect(grid.getByRole("listitem")).toHaveCount(features.length);
    for (const feature of features) {
      await expect(
        grid.getByRole("heading", { level: 3, name: feature.title }),
      ).toBeVisible();
    }
  });

  test("CTA band links to sign-up", async ({ page }) => {
    const band = page.getByRole("region", { name: ctaBand.heading });

    await expect(band.getByRole("link")).toHaveCount(1);
    await band.getByRole("link", { name: ctaBand.cta.primary.label }).click();

    await expect(page).toHaveURL(/\/signup$/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("has no detectable accessibility violations", async ({ page }) => {
    await expectNoAxeViolations(page);
  });

  test("has no detectable accessibility violations at a phone width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    await expectNoAxeViolations(page);
  });
});

test.describe("keyboard use", () => {
  test("the skip link is the first stop and moves focus into main", async ({
    page,
  }) => {
    await page.goto("/");

    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", { name: "Skip to main content" });
    await expect(skipLink).toBeFocused();
    await expect(skipLink).toBeInViewport();

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);

    await page.keyboard.press("Tab");
    await expect(
      page
        .getByRole("main")
        .getByRole("link", { name: heroCta.primary.label }),
    ).toBeFocused();
  });

  test("focused links show a visible focus ring that suits the surface", async ({
    page,
  }) => {
    await page.goto("/");

    const outlineOf = async (region: string, name: string) => {
      const link = page
        .getByRole("region", { name: region })
        .getByRole("link", { name });
      await link.focus();
      // Programmatic focus only matches :focus-visible after keyboard use.
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");
      await expect(link).toBeFocused();
      return link.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          style: style.outlineStyle,
          width: style.outlineWidth,
          color: style.outlineColor,
        };
      });
    };

    expect(await outlineOf(heroHeadline.headline, heroCta.primary.label)).toEqual({
      style: "solid",
      width: "3px",
      color: "rgb(61, 69, 65)",
    });
    expect(await outlineOf(ctaBand.heading, ctaBand.cta.primary.label)).toEqual({
      style: "solid",
      width: "3px",
      color: "rgb(255, 255, 255)",
    });
  });
});

test.describe("sign-up placeholder page", () => {
  test("renders and has no detectable accessibility violations", async ({
    page,
  }) => {
    await page.goto("/signup");

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Back to the landing page" }),
    ).toHaveAttribute("href", "/");
    await expectNoAxeViolations(page);
  });
});
