import { heroCtaVariants, heroHeadlineVariants } from "../content/landing";
import { ctaLayoutExperiment, heroHeadlineExperiment } from "../experiments";
import { isRunning } from "../lib/assignment";
import { VISITOR_ID_COOKIE } from "../lib/visitor-id";
import { expect, test } from "./fixtures";
import { weightsPort } from "./support/servers";
import { assignmentFor } from "./visitors";

// These requests go to the second server, which reads the weights from the
// fake Global Config in e2e/support/fake-global-config.ts: headline B and two
// buttons for everyone in the experiments.
const weightsURL = `http://127.0.0.1:${weightsPort}/`;

const visitorIds = Array.from(
  { length: 40 },
  (_, index) => `00000000-0000-4000-8000-${index.toString(16).padStart(12, "0")}`,
);

test.skip(
  !isRunning(heroHeadlineExperiment, new Date()) || !isRunning(ctaLayoutExperiment, new Date()),
  "both experiments must be running",
);

test("weights from Global Config replace the weights in experiments.ts", async ({
  request,
}) => {
  const fileAssignments = await Promise.all(visitorIds.map(assignmentFor));
  // With the weights in experiments.ts these visitors are split, so the
  // overrides are what puts them all in one variant.
  expect(new Set(fileAssignments.map((a) => a.heroHeadline)).size).toBe(2);
  expect(new Set(fileAssignments.map((a) => a.ctaLayout)).size).toBe(2);

  for (const [index, visitorId] of visitorIds.entries()) {
    const response = await request.get(weightsURL, {
      headers: { cookie: `${VISITOR_ID_COOKIE}=${visitorId}` },
    });
    expect(response.status()).toBe(200);
    const html = await response.text();

    // Held-out visitors still see every control.
    const heldOut = fileAssignments[index]!.heldOut;
    const headline = heroHeadlineVariants[heldOut ? "a" : "b"].headline;
    const secondary = heroCtaVariants["two-buttons"].secondary.label;

    expect(html, visitorId).toContain(headline);
    expect(html, visitorId).toContain(`>${secondary}<`);
  }
});
