import type { Experiment } from "@/experiments";

/** Query parameter for forcing variants: ?variant=hero-headline:b,cta-layout:one-button */
export const VARIANT_PARAM = "variant";

/**
 * Session cookie the proxy sets once variants are forced, by ?variant= or by
 * Flags Explorer. The browser sends no analytics events for the rest of the
 * session, so QA visits never reach the results, even after the override
 * is removed.
 */
export const QA_COOKIE = "acme_qa";

/** Flags Explorer (Vercel Toolbar) stores its overrides in this cookie. */
export const TOOLBAR_OVERRIDES_COOKIE = "vercel-flag-overrides";

type Env = Record<string, string | undefined>;

/**
 * Whether ?variant= may force variants. Never on a Vercel production
 * deployment. Allowed on Vercel preview and development deployments, in
 * `next dev`, and wherever ALLOW_VARIANT_OVERRIDE is "true", such as a
 * self-hosted staging server or the end-to-end tests.
 */
export function variantOverrideAllowed(env: Env = process.env): boolean {
  if (env.VERCEL_ENV === "production") return false;
  return (
    env.VERCEL_ENV === "preview" ||
    env.VERCEL_ENV === "development" ||
    env.NODE_ENV === "development" ||
    env.ALLOW_VARIANT_OVERRIDE === "true"
  );
}

/**
 * The forced variants in a ?variant= value, keyed by experiment. Pairs are
 * `experiment:variant`, separated by commas. Unknown experiments and
 * variants are ignored, so a typo falls back to normal bucketing.
 */
export function parseVariantOverride(
  value: string | null,
  experiments: readonly Experiment[],
): Record<string, string> {
  const overrides: Record<string, string> = {};
  for (const pair of (value ?? "").split(",")) {
    const [key, variantId] = pair.split(":").map((part) => part.trim());
    const experiment = experiments.find((item) => item.key === key);
    if (experiment && experiment.variants.some((variant) => variant.id === variantId)) {
      overrides[experiment.key] = variantId!;
    }
  }
  return overrides;
}
