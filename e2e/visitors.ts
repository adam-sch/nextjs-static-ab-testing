import type { BrowserContext } from "@playwright/test";
import {
  type CtaLayoutVariant,
  ctaLayoutExperiment,
  type HeroHeadlineVariant,
  heroHeadlineExperiment,
} from "../experiments";
import { assignVariant } from "../lib/assignment";
import { VISITOR_ID_COOKIE } from "../lib/visitor-id";

export type Assignment = {
  heroHeadline: HeroHeadlineVariant;
  ctaLayout: CtaLayoutVariant;
};

/** The variants a visitor ID is assigned, using the same code as the proxy. */
export async function assignmentFor(visitorId: string): Promise<Assignment> {
  return {
    heroHeadline: await assignVariant(heroHeadlineExperiment, visitorId),
    ctaLayout: await assignVariant(ctaLayoutExperiment, visitorId),
  };
}

/**
 * A visitor ID that the proxy will assign to `wanted`. Tests search a fixed
 * sequence of IDs, so they always use the same visitor for a combination.
 */
export async function visitorIdFor(wanted: Assignment): Promise<string> {
  for (let index = 0; index < 1000; index += 1) {
    const id = `00000000-0000-4000-8000-${index.toString(16).padStart(12, "0")}`;
    const assignment = await assignmentFor(id);
    if (
      assignment.heroHeadline === wanted.heroHeadline &&
      assignment.ctaLayout === wanted.ctaLayout
    ) {
      return id;
    }
  }
  throw new Error(
    `No visitor is assigned ${JSON.stringify(wanted)}. Is each experiment running?`,
  );
}

/** Makes the browser context send `visitorId` as its visitor cookie. */
export async function useVisitor(
  context: BrowserContext,
  baseURL: string | undefined,
  visitorId: string,
) {
  await context.addCookies([
    { name: VISITOR_ID_COOKIE, value: visitorId, url: baseURL ?? "http://127.0.0.1" },
  ]);
}

/** Every combination of variants: what the build prerenders. */
export const allAssignments: Assignment[] = heroHeadlineExperiment.variants.flatMap(
  (hero) =>
    ctaLayoutExperiment.variants.map((cta) => ({
      heroHeadline: hero.id,
      ctaLayout: cta.id,
    })),
);
