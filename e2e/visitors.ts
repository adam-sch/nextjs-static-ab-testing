import type { BrowserContext } from "@playwright/test";
import {
  type CtaLayoutVariant,
  ctaLayoutExperiment,
  type HeroHeadlineVariant,
  heroHeadlineExperiment,
} from "../experiments";
import { assignVariant, isHeldOut } from "../lib/assignment";
import { VISITOR_ID_COOKIE } from "../lib/visitor-id";

export type Assignment = {
  heroHeadline: HeroHeadlineVariant;
  ctaLayout: CtaLayoutVariant;
  /** Left out, it means a visitor in the experiments (not held out). */
  heldOut?: boolean;
};

/** The variants a visitor ID is assigned, using the same code as the proxy. */
export async function assignmentFor(visitorId: string): Promise<Required<Assignment>> {
  return {
    heroHeadline: await assignVariant(heroHeadlineExperiment, visitorId),
    ctaLayout: await assignVariant(ctaLayoutExperiment, visitorId),
    heldOut: await isHeldOut(visitorId),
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
      assignment.ctaLayout === wanted.ctaLayout &&
      assignment.heldOut === (wanted.heldOut ?? false)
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

/** Every combination of variants for visitors in the experiments. */
export const allAssignments: Assignment[] = heroHeadlineExperiment.variants.flatMap(
  (hero) =>
    ctaLayoutExperiment.variants.map((cta) => ({
      heroHeadline: hero.id,
      ctaLayout: cta.id,
    })),
);

/** What a held-out visitor is assigned: every control. */
export const heldOutAssignment: Assignment = {
  heroHeadline: heroHeadlineExperiment.control,
  ctaLayout: ctaLayoutExperiment.control,
  heldOut: true,
};
