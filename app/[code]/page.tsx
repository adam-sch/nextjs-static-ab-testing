import { generatePermutations, getPrecomputed } from "flags/next";
import { notFound } from "next/navigation";
import { ExperimentExposure } from "@/components/experiment-exposure";
import { LandingPage } from "@/components/landing-page";
import { heroCtaVariants, heroHeadlineVariants } from "@/content/landing";
import { ctaLayoutExperiment, heroHeadlineExperiment, holdout } from "@/experiments";
import { isPossibleCombination, precomputeFlags } from "@/flags";
import type { Assignment } from "@/lib/analytics";

// The landing page with the visitor's variants. proxy.ts rewrites "/" to
// "/<code>", where the code is a signed encoding of the variants this
// visitor is assigned. Every combination is prerendered below, so each
// visitor still gets static HTML with their variants already in it.

// The build fails if this route, or a layout above it, reads request data or
// does uncached work. See docs/adr/0001-fully-static-landing-page.md.
export const ensureStatic = "navigation";

/**
 * One page per possible combination: 2 headlines x 2 CTA layouts for
 * visitors in the experiments, plus the all-control page for the holdout.
 */
export async function generateStaticParams() {
  const codes = await generatePermutations(precomputeFlags, isPossibleCombination);
  return codes.map((code) => ({ code }));
}

export default async function VariantLandingPage({ params }: PageProps<"/[code]">) {
  const { code } = await params;

  let variants;
  try {
    variants = await getPrecomputed(precomputeFlags, precomputeFlags, code);
  } catch {
    // Not a code this deployment signed, for example a hand-typed URL.
    notFound();
  }
  const [heroHeadlineVariant, ctaLayoutVariant, heldOut] = variants;

  // What the visitor is reported as seeing. Held-out visitors are in no
  // experiment, so they report only the holdout.
  const assignments: Assignment[] = heldOut
    ? [{ experimentId: holdout.key, variantId: "held-out" }]
    : [
        { experimentId: heroHeadlineExperiment.key, variantId: heroHeadlineVariant },
        { experimentId: ctaLayoutExperiment.key, variantId: ctaLayoutVariant },
        ...(holdout.percentage > 0
          ? [{ experimentId: holdout.key, variantId: "included" }]
          : []),
      ];

  return (
    <>
      <LandingPage
        heroHeadline={heroHeadlineVariants[heroHeadlineVariant]}
        heroCta={heroCtaVariants[ctaLayoutVariant]}
      />
      <ExperimentExposure assignments={assignments} />
    </>
  );
}
