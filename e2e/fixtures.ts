import AxeBuilder from "@axe-core/playwright";
import { test as base, expect, type Page } from "@playwright/test";
import { CONSENT_COOKIE, type ConsentChoice } from "../lib/consent";

type Options = {
  /**
   * The cookie choice the browser starts with. Defaults to a choice already
   * made (analytics rejected), so the banner stays out of tests about the
   * page. Set to null with `test.use` to start with no choice.
   */
  consent: ConsentChoice | null;
};

type Fixtures = {
  /** Console errors and uncaught exceptions seen during the test. */
  consoleErrors: string[];
  /** Applies the `consent` option to the browser context. */
  consentCookie: void;
};

/**
 * Every test fails if the page logs a console error or throws an uncaught
 * exception, without each spec having to remember to check.
 */
export const test = base.extend<Options & Fixtures>({
  consent: ["necessary", { option: true }],
  consentCookie: [
    async ({ consent, context, baseURL }, use) => {
      if (consent) {
        await context.addCookies([
          { name: CONSENT_COOKIE, value: consent, url: baseURL ?? "http://127.0.0.1" },
        ]);
      }
      await use();
    },
    { auto: true },
  ],
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error") errors.push(message.text());
      });
      page.on("pageerror", (error) => errors.push(error.message));

      await use(errors);

      expect(errors, "console errors or uncaught exceptions").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Runs axe against WCAG 2.2 A/AA plus best-practice rules. */
export async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags([
      "wcag2a",
      "wcag2aa",
      "wcag21a",
      "wcag21aa",
      "wcag22aa",
      "best-practice",
    ])
    .analyze();

  expect(results.violations).toEqual([]);
}
