import type { WeightedVariant } from "@/lib/bucketing";

// The experiments running on the landing page. Each one is decided in
// proxy.ts before the page renders, and every combination of variants is
// prerendered, so adding a variant adds pages to the build.
//
// Variant copy lives with the rest of the page copy in content/landing.ts;
// this file holds only what is needed to assign visitors and read results.

export type ExperimentStatus = "draft" | "running" | "stopped";

export type ExperimentVariant<Id extends string = string> = WeightedVariant<Id> & {
  /** Human-readable name, shown in flag tooling and reports. */
  label: string;
};

export type Experiment<Id extends string = string> = {
  /**
   * Stable identifier: the flag key, the `experiment_id` in analytics, and
   * part of the bucketing hash. Changing it reassigns every visitor, so treat
   * a new key as a new experiment.
   */
  key: string;
  /** What the experiment changes and what it is expected to move. */
  hypothesis: string;
  /** Only `running` experiments assign variants; the others serve control. */
  status: ExperimentStatus;
  /** First day visitors are assigned, as a UTC date (YYYY-MM-DD). */
  startDate: string;
  /** Last day visitors are assigned (UTC, inclusive). Leave out to run until stopped. */
  endDate?: string;
  /** The event the experiment is judged on, decided before it starts. */
  primaryMetric: string;
  /** Served whenever the visitor is not assigned: before the start, after the end, or with no visitor ID. */
  control: Id;
  /**
   * In the order their slices of the bucket range are laid out. To change
   * weights without reassigning visitors, keep the total the same and add
   * new variants at the end. See docs/adr/0004-visitor-id-cookie-and-consent.md.
   */
  variants: readonly ExperimentVariant<Id>[];
};

function defineExperiment<const Id extends string>(experiment: Experiment<Id>) {
  return experiment;
}

export const heroHeadlineExperiment = defineExperiment({
  key: "hero-headline",
  hypothesis:
    "A headline about the workflow (push code, it runs) gets more trial sign-ups than one about the outcome (no servers to manage).",
  status: "running",
  startDate: "2026-12-10",
  endDate: "2027-12-31",
  primaryMetric: "sign_up_click",
  control: "a",
  variants: [
    { id: "a", label: "A: No servers to manage", weight: 50 },
    { id: "b", label: "B: Push code, it runs", weight: 50 },
  ],
});

export const ctaLayoutExperiment = defineExperiment({
  key: "cta-layout",
  hypothesis:
    "A single call to action in the hero gets more trial sign-ups than offering a second, lower-commitment link next to it.",
  status: "running",
  startDate: "2026-12-10",
  endDate: "2027-12-31",
  primaryMetric: "sign_up_click",
  control: "two-buttons",
  variants: [
    { id: "two-buttons", label: "Two buttons: trial and features", weight: 50 },
    { id: "one-button", label: "One button: trial only", weight: 50 },
  ],
});

export type HeroHeadlineVariant = (typeof heroHeadlineExperiment)["variants"][number]["id"];
export type CtaLayoutVariant = (typeof ctaLayoutExperiment)["variants"][number]["id"];

export const experiments: readonly Experiment[] = [heroHeadlineExperiment, ctaLayoutExperiment];

export type Holdout = {
  /** Part of the hash, like an experiment key. Changing it reassigns everyone. */
  key: string;
  /**
   * Share of visitors, from 0 to under 100, who see the control of every
   * experiment and are reported as held out. 0 turns the holdout off.
   */
  percentage: number;
};

/**
 * Visitors excluded from every experiment, to measure the combined effect
 * of experimentation against a group that never sees a change. Held-out
 * visitors are chosen with their own hash, so the holdout is independent of
 * every experiment's split.
 */
export const holdout: Holdout = {
  key: "holdout",
  percentage: 10,
};
