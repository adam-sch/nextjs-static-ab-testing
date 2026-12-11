import { generatePermutations, getPrecomputed } from "flags/next";
import { notFound } from "next/navigation";
import { ExperimentExposure } from "@/components/experiment-exposure";
import { LandingPage } from "@/components/landing-page";
import { heroCtaVariants, heroHeadlineVariants } from "@/content/landing";
import { ctaLayoutExperiment, heroHeadlineExperiment } from "@/experiments";
import { precomputeFlags } from "@/flags";

// The landing page with the visitor's variants. proxy.ts rewrites "/" to
// "/<code>", where the code is a signed encoding of the variants this
// visitor is assigned. Every combination is prerendered below, so each
// visitor still gets static HTML with their variants already in it.

// The build fails if this route, or a layout above it, reads request data or
// does uncached work. See docs/adr/0001-fully-static-landing-page.md.
export const ensureStatic = "navigation";

/** One page per combination of variants: 2 headlines x 2 CTA layouts. */
export async function generateStaticParams() {
  const codes = await generatePermutations(precomputeFlags);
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
  const [heroHeadlineVariant, ctaLayoutVariant] = variants;

  return (
    <>
      <LandingPage
        heroHeadline={heroHeadlineVariants[heroHeadlineVariant]}
        heroCta={heroCtaVariants[ctaLayoutVariant]}
      />
      <ExperimentExposure
        assignments={[
          { experimentId: heroHeadlineExperiment.key, variantId: heroHeadlineVariant },
          { experimentId: ctaLayoutExperiment.key, variantId: ctaLayoutVariant },
        ]}
      />
    </>
  );
}
