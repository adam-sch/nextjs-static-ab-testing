import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { heroHeadline } from "../content/landing";

// Proves the pages are served from build output rather than rendered per
// request. Run after `next build`; the assertions read `.next` directly.

const buildDir = path.join(process.cwd(), ".next");

/** The fields of `.next/prerender-manifest.json` this suite relies on. */
type PrerenderManifest = {
  routes: Record<
    string,
    {
      compute?: string;
      response?: string;
      initialRevalidateSeconds?: number | false;
    }
  >;
};

const manifest = JSON.parse(
  readFileSync(path.join(buildDir, "prerender-manifest.json"), "utf8"),
) as PrerenderManifest;

const routes = [
  { route: "/", htmlFile: "index.html", heading: heroHeadline.headline },
  { route: "/signup", htmlFile: "signup.html", heading: "Sign-up isn't part of this demo" },
];

for (const { route, htmlFile, heading } of routes) {
  test.describe(`${route} is prerendered static`, () => {
    const prerenderedHtml = readFileSync(
      path.join(buildDir, "server", "app", htmlFile),
      "utf8",
    );

    test("the build records complete static output that never revalidates", () => {
      expect(manifest.routes[route]).toMatchObject({
        compute: "static",
        response: "complete",
        initialRevalidateSeconds: false,
      });
      expect(prerenderedHtml).toContain(heading.replace("'", "&#x27;"));
    });

    test("the server returns the prerendered HTML byte for byte", async ({
      request,
    }) => {
      const response = await request.get(route);

      expect(response.status()).toBe(200);
      expect(await response.text()).toBe(prerenderedHtml);
    });

    test("the response headers mark a cache hit on prerendered output", async ({
      request,
    }) => {
      const response = await request.get(route);
      const headers = response.headersArray();
      const values = (name: string) =>
        headers
          .filter((header) => header.name.toLowerCase() === name)
          .map((header) => header.value);

      expect(values("x-nextjs-prerender")).toContain("1");
      expect(values("x-nextjs-cache")).toEqual(["HIT"]);
      expect(values("cache-control")).toEqual(["s-maxage=31536000"]);
    });
  });
}
