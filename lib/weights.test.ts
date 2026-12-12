import { describe, expect, it } from "vitest";
import type { Experiment } from "@/experiments";
import { applyWeights, parseWeightOverrides } from "@/lib/weights";

const experiment: Experiment<"a" | "b"> = {
  key: "test-experiment",
  hypothesis: "Test",
  status: "running",
  startDate: "2027-01-10",
  primaryMetric: "sign_up_click",
  control: "a",
  variants: [
    { id: "a", label: "A", weight: 50 },
    { id: "b", label: "B", weight: 50 },
  ],
};

describe("parseWeightOverrides", () => {
  it("treats a missing item as no overrides", () => {
    expect(parseWeightOverrides(undefined)).toEqual({ overrides: undefined });
    expect(parseWeightOverrides(null)).toEqual({ overrides: undefined });
  });

  it("accepts an object of objects of numbers", () => {
    const value = { "test-experiment": { a: 90, b: 10 } };
    expect(parseWeightOverrides(value)).toEqual({ overrides: value });
  });

  it.each([
    ["a string", "90/10"],
    ["an array", [90, 10]],
    ["weights as an array", { "test-experiment": [90, 10] }],
    ["a weight as a string", { "test-experiment": { a: "90", b: 10 } }],
  ])("rejects %s", (_, value) => {
    const result = parseWeightOverrides(value);
    expect(result.overrides).toBeUndefined();
    expect(result.problem).toBeDefined();
  });
});

describe("applyWeights", () => {
  it("keeps the experiment when there are no overrides for it", () => {
    expect(applyWeights(experiment, undefined)).toEqual({ experiment });
    expect(applyWeights(experiment, { other: { x: 1, y: 2 } })).toEqual({ experiment });
  });

  it("replaces only the weights, keeping the variant order", () => {
    const { experiment: updated, problem } = applyWeights(experiment, {
      "test-experiment": { b: 10, a: 90 },
    });
    expect(problem).toBeUndefined();
    expect(updated.variants).toEqual([
      { id: "a", label: "A", weight: 90 },
      { id: "b", label: "B", weight: 10 },
    ]);
    expect({ ...updated, variants: experiment.variants }).toEqual(experiment);
  });

  it("allows a weight of zero, which sends everyone to the other variants", () => {
    const { experiment: updated, problem } = applyWeights(experiment, {
      "test-experiment": { a: 100, b: 0 },
    });
    expect(problem).toBeUndefined();
    expect(updated.variants.map((variant) => variant.weight)).toEqual([100, 0]);
  });

  it.each([
    ["a missing variant", { a: 100 }],
    ["an unknown variant", { a: 50, b: 25, c: 25 }],
    ["a renamed variant", { a: 50, c: 50 }],
    ["a negative weight", { a: 110, b: -10 }],
    ["all weights zero", { a: 0, b: 0 }],
    ["an infinite weight", { a: Number.POSITIVE_INFINITY, b: 1 }],
  ])("ignores overrides with %s", (_, weights) => {
    const result = applyWeights(experiment, { "test-experiment": weights });
    expect(result.experiment).toBe(experiment);
    expect(result.problem).toContain("test-experiment");
  });
});
