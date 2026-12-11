import { readFileSync } from "node:fs";
import path from "node:path";
import { type APIResponse, expect, test } from "@playwright/test";
import { heroHeadlineVariants } from "../content/landing";
import { VISITOR_ID_COOKIE } from "../lib/visitor-id";
import { holdout } from "../experiments";
import { allAssignments, heldOutAssignment, visitorIdFor } from "./visitors";

// Proves the pages are served from build output rather than rendered per
// request. Run after `next build`; the assertions read `.next` directly.

const buildDir = path.join(process.cwd(), ".next");

/** The fields of `.next/prerender-manifest.json` this suite relies on. */
type PrerenderManifest = {
  routes: Record<
    string,
    {
      srcRoute?: string;
      compute?: string;
      response?: string;
      initialRevalidateSeconds?: number | false;
    }
  >;
};

const manifest = JSON.parse(
  readFileSync(path.join(buildDir, "prerender-manifest.json"), "utf8"),
) as PrerenderManifest;

const readPrerenderedHtml = (htmlFile: string) =>
  readFileSync(path.join(buildDir, "server", "app", htmlFile), "utf8");

/** Every combination for visitors in the experiments, plus the holdout's. */
const possibleAssignments =
  holdout.percentage > 0 ? [...allAssignments, heldOutAssignment] : allAssignments;

/** The landing page's prerendered variants, one per possible combination. */
const variantRoutes = Object.keys(manifest.routes).filter(
  (route) => manifest.routes[route]?.srcRoute === "/[code]",
);

function expectStaticEntry(route: string) {
  expect(manifest.routes[route]).toMatchObject({
    compute: "static",
    response: "complete",
    initialRevalidateSeconds: false,
  });
}

function expectCacheHit(response: APIResponse) {
  const headers = response.headersArray();
  // A rewritten response can repeat a header (x-nextjs-prerender: "1, 1"),
  // so compare the individual comma-separated values.
  const values = (name: string) =>
    headers
      .filter((header) => header.name.toLowerCase() === name)
      .flatMap((header) => header.value.split(/,\s*/));

  expect(values("x-nextjs-prerender")).toContain("1");
  expect(values("x-nextjs-cache")).toEqual(["HIT"]);
  expect(values("cache-control")).toEqual(["s-maxage=31536000"]);
}

test.describe("the landing page variants are prerendered static", () => {
  test("the build prerenders one page per possible combination", () => {
    expect(variantRoutes).toHaveLength(possibleAssignments.length);
  });

  // The manifest lists codes, not variant names; the next block ties each
  // combination of variants to its page.
  for (let index = 0; index < possibleAssignments.length; index += 1) {
    test(`variant page ${index + 1} of ${possibleAssignments.length} is complete static output served byte for byte`, async ({
      request,
    }) => {
      const route = variantRoutes[index]!;
      expectStaticEntry(route);

      const response = await request.get(route);

      expect(response.status()).toBe(200);
      expect(await response.text()).toBe(readPrerenderedHtml(`${route.slice(1)}.html`));
      expectCacheHit(response);
    });
  }

  test("a variant URL that this deployment did not sign is not found", async ({
    request,
  }) => {
    const response = await request.get("/eyJhbGciOiJIUzI1NiJ9.AAA.not-a-valid-signature");

    expect(response.status()).toBe(404);
  });

  for (const assignment of possibleAssignments) {
    test(`"/" serves the prerendered page for ${assignment.heroHeadline} / ${assignment.ctaLayout}${assignment.heldOut ? " (held out)" : ""}`, async ({
      request,
    }) => {
      const visitorId = await visitorIdFor(assignment);

      const response = await request.get("/", {
        headers: { cookie: `${VISITOR_ID_COOKIE}=${visitorId}` },
      });
      const body = await response.text();

      expect(response.status()).toBe(200);
      const matches = variantRoutes.filter(
        (route) => readPrerenderedHtml(`${route.slice(1)}.html`) === body,
      );
      expect(matches, "the response is exactly one prerendered variant").toHaveLength(1);
      expect(body).toContain(
        heroHeadlineVariants[assignment.heroHeadline].headline.replace("'", "&#x27;"),
      );
      expectCacheHit(response);
    });
  }
});

test.describe("/signup is prerendered static", () => {
  test("the build records complete static output that never revalidates", () => {
    expectStaticEntry("/signup");
    expect(readPrerenderedHtml("signup.html")).toContain(
      "Sign-up isn&#x27;t part of this demo",
    );
  });

  test("the server returns the prerendered HTML byte for byte", async ({ request }) => {
    const response = await request.get("/signup");

    expect(response.status()).toBe(200);
    expect(await response.text()).toBe(readPrerenderedHtml("signup.html"));
    expectCacheHit(response);
  });
});
