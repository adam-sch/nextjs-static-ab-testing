import type { Experiment } from "@/experiments";
import { validateExperiment } from "@/lib/assignment";

/**
 * Weights set outside the code, by experiment key and then variant id:
 * `{ "hero-headline": { "a": 90, "b": 10 } }`.
 */
export type WeightOverrides = Readonly<Record<string, Readonly<Record<string, number>>>>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Checks the shape of a stored overrides item. Returns undefined, with the
 * problem, for anything that is not an object of objects of numbers.
 */
export function parseWeightOverrides(
  value: unknown,
): { overrides: WeightOverrides | undefined; problem?: string } {
  if (value === undefined || value === null) return { overrides: undefined };
  if (!isRecord(value)) {
    return { overrides: undefined, problem: "weight overrides must be an object" };
  }
  for (const [key, weights] of Object.entries(value)) {
    if (!isRecord(weights) || !Object.values(weights).every((w) => typeof w === "number")) {
      return {
        overrides: undefined,
        problem: `${key}: weights must be an object of variant ids to numbers`,
      };
    }
  }
  return { overrides: value as WeightOverrides };
}

/**
 * The experiment with its weights replaced by the overrides for its key.
 *
 * Only weights can change. Variant ids, their order, the status and the dates
 * stay as they are in experiments.ts: the prerendered pages and the exposure
 * events in the browser depend on them. Overrides that name a different set
 * of variants, or that make the experiment invalid, are ignored and reported.
 */
export function applyWeights<Id extends string>(
  experiment: Experiment<Id>,
  overrides: WeightOverrides | undefined,
): { experiment: Experiment<Id>; problem?: string } {
  const weights = overrides?.[experiment.key];
  if (!weights) return { experiment };

  const ids = experiment.variants.map((variant) => variant.id);
  const overrideIds = Object.keys(weights);
  if (overrideIds.length !== ids.length || !ids.every((id) => id in weights)) {
    return {
      experiment,
      problem: `${experiment.key}: weight overrides must name exactly the variants ${ids.join(", ")}`,
    };
  }

  const updated: Experiment<Id> = {
    ...experiment,
    variants: experiment.variants.map((variant) => ({
      ...variant,
      weight: weights[variant.id] as number,
    })),
  };
  const problems = validateExperiment(updated);
  if (problems.length > 0) return { experiment, problem: problems.join("; ") };

  return { experiment: updated };
}
