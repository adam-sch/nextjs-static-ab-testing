import { describe, expect, it } from "vitest";
import { experiments, holdout } from "@/experiments";
import { validateExperiment, validateHoldout } from "@/lib/assignment";

describe("experiment config", () => {
  it.each(experiments.map((experiment) => [experiment.key, experiment] as const))(
    "%s is valid",
    (_, experiment) => {
      expect(validateExperiment(experiment)).toEqual([]);
    },
  );

  it("has a valid holdout", () => {
    expect(validateHoldout(holdout)).toEqual([]);
  });

  it("uses each key once, including the holdout's", () => {
    const keys = [...experiments.map((experiment) => experiment.key), holdout.key];

    expect(new Set(keys).size).toBe(keys.length);
  });
});
