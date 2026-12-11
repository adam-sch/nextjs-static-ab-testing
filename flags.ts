import { flag } from "flags/next";
import {
  ctaLayoutExperiment,
  type Experiment,
  experiments,
  heroHeadlineExperiment,
  holdout,
} from "@/experiments";
import { assignVariant, isHeldOut } from "@/lib/assignment";
import { VISITOR_ID_COOKIE, parseVisitorId } from "@/lib/visitor-id";
import { loadWeightOverrides } from "@/lib/weight-source";
import { type WeightOverrides, applyWeights } from "@/lib/weights";

/** What a flag's decide function knows about the request. */
export type Entities = {
  visitor?: { id: string };
  /**
   * Weights set in Global Config, read once per request (see
   * lib/weight-source.ts). Undefined means the weights in experiments.ts.
   */
  weights?: WeightOverrides;
};

/** Entities for a visitor, or none without one. */
export async function entitiesFor(visitorId: string | undefined): Promise<Entities> {
  if (!visitorId) return {};
  return { visitor: { id: visitorId }, weights: await loadWeightOverrides() };
}

/**
 * The SDK types `options` with a conditional type that TypeScript cannot
 * resolve while the variant id type is still generic. Every variant is a
 * `{ value, label }` object, which the SDK accepts for string values.
 */
type FlagOptions<Id extends string> = NonNullable<
  Parameters<typeof flag<Id, Entities>>[0]["options"]
>;

/**
 * Turns an experiment into a Flags SDK flag. The options list every variant,
 * which is what lets generatePermutations prerender each one, and decide runs
 * the deterministic bucketing in lib/assignment.ts.
 */
function experimentFlag<Id extends string>(experiment: Experiment<Id>) {
  return flag<Id, Entities>({
    key: experiment.key,
    description: experiment.hypothesis,
    options: experiment.variants.map((variant) => ({
      value: variant.id,
      label: variant.label,
    })) as FlagOptions<Id>,
    defaultValue: experiment.control,
    // proxy.ts passes the visitor in directly (it may have only just created
    // the ID). This identify covers any other caller, such as Flags Explorer.
    identify({ cookies }) {
      return entitiesFor(parseVisitorId(cookies.get(VISITOR_ID_COOKIE)?.value));
    },
    decide({ entities }) {
      const { experiment: weighted, problem } = applyWeights(experiment, entities?.weights);
      if (problem) console.warn(`Ignoring weight overrides: ${problem}`);
      return assignVariant(weighted, entities?.visitor?.id);
    },
  });
}

export const heroHeadlineFlag = experimentFlag(heroHeadlineExperiment);
export const ctaLayoutFlag = experimentFlag(ctaLayoutExperiment);

/** True for visitors in the holdout, who see the control of every experiment. */
export const holdoutFlag = flag<boolean, Entities>({
  key: holdout.key,
  description: `${holdout.percentage}% of visitors see no experiment, as a baseline.`,
  options: [
    { value: false, label: "Included in experiments" },
    { value: true, label: "Held out" },
  ],
  defaultValue: false,
  identify({ cookies }) {
    const id = parseVisitorId(cookies.get(VISITOR_ID_COOKIE)?.value);
    return id ? { visitor: { id } } : {};
  },
  decide({ entities }) {
    return isHeldOut(entities?.visitor?.id);
  },
});

/**
 * The flags resolved in proxy.ts and encoded into the URL. Their order is
 * part of the encoding, so append new flags at the end.
 */
export const precomputeFlags = [heroHeadlineFlag, ctaLayoutFlag, holdoutFlag] as const;

/**
 * Which combinations can happen, for generatePermutations. A held-out
 * visitor always sees every control, so the holdout adds one page to the
 * build rather than doubling it.
 */
export function isPossibleCombination(values: Record<string, unknown>): boolean {
  if (values[holdout.key] !== true) return true;
  return experiments.every((experiment) => values[experiment.key] === experiment.control);
}
