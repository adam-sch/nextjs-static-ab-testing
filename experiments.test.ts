import { describe, expect, it } from "vitest";
import { experiments } from "@/experiments";
import { validateExperiment } from "@/lib/assignment";

describe("experiment config", () => {
  it.each(experiments.map((experiment) => [experiment.key, experiment] as const))(
    "%s is valid",
    (_, experiment) => {
      expect(validateExperiment(experiment)).toEqual([]);
    },
  );

  it("uses each key once", () => {
    const keys = experiments.map((experiment) => experiment.key);

    expect(new Set(keys).size).toBe(keys.length);
  });
});
