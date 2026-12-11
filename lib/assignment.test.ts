import { describe, expect, it } from "vitest";
import type { Experiment, Holdout } from "@/experiments";
import {
  assignVariant,
  isHeldOut,
  isRunning,
  validateExperiment,
  validateHoldout,
} from "@/lib/assignment";

const experiment: Experiment<"a" | "b"> = {
  key: "test-experiment",
  hypothesis: "Test",
  status: "running",
  startDate: "2027-01-10",
  endDate: "2027-01-20",
  primaryMetric: "sign_up_click",
  control: "a",
  variants: [
    { id: "a", label: "A", weight: 0 },
    { id: "b", label: "B", weight: 1 },
  ],
};

const during = new Date("2027-01-15T12:00:00Z");
const noHoldout: Holdout = { key: "holdout", percentage: 0 };
const everyoneHeldOut: Holdout = { key: "holdout", percentage: 99.9999 };
const visitorId = "6ffb6436-68e6-4522-bbb0-5559b3d6a7ce";

describe("isRunning", () => {
  it("is true from the start of the start date to the end of the end date (UTC)", () => {
    expect(isRunning(experiment, new Date("2027-01-09T23:59:59Z"))).toBe(false);
    expect(isRunning(experiment, new Date("2027-01-10T00:00:00Z"))).toBe(true);
    expect(isRunning(experiment, new Date("2027-01-20T23:59:59Z"))).toBe(true);
    expect(isRunning(experiment, new Date("2027-01-21T00:00:00Z"))).toBe(false);
  });

  it("has no end when endDate is left out", () => {
    const openEnded = { ...experiment, endDate: undefined };

    expect(isRunning(openEnded, new Date("2099-01-01T00:00:00Z"))).toBe(true);
  });

  it("is false for draft and stopped experiments, whatever the date", () => {
    expect(isRunning({ ...experiment, status: "draft" }, during)).toBe(false);
    expect(isRunning({ ...experiment, status: "stopped" }, during)).toBe(false);
  });
});

describe("assignVariant", () => {
  // All the weight is on "b", so any assigned visitor gets "b" and the
  // control "a" shows that the visitor was not assigned.
  it("assigns a visitor while the experiment runs", async () => {
    expect(await assignVariant(experiment, visitorId, during, noHoldout)).toBe("b");
  });

  it("serves control to a visitor in the holdout", async () => {
    expect(await assignVariant(experiment, visitorId, during, everyoneHeldOut)).toBe("a");
  });

  it("serves control when there is no visitor ID", async () => {
    expect(await assignVariant(experiment, undefined, during, noHoldout)).toBe("a");
  });

  it("serves control outside the experiment's dates or status", async () => {
    expect(
      await assignVariant(experiment, visitorId, new Date("2027-02-01"), noHoldout),
    ).toBe("a");
    expect(
      await assignVariant({ ...experiment, status: "stopped" }, visitorId, during, noHoldout),
    ).toBe("a");
  });
});

describe("isHeldOut", () => {
  const ids = Array.from(
    { length: 2000 },
    (_, index) => `00000000-0000-4000-8000-${index.toString(16).padStart(12, "0")}`,
  );

  it("holds out about the configured share of visitors", async () => {
    const holdout: Holdout = { key: "holdout", percentage: 10 };
    let heldOut = 0;
    for (const id of ids) if (await isHeldOut(id, holdout)) heldOut += 1;

    // 200 expected; 4 standard deviations is about 54.
    expect(Math.abs(heldOut - 200)).toBeLessThanOrEqual(4 * Math.sqrt(2000 * 0.1 * 0.9));
  });

  it("holds out nobody at 0% and never a visitor without an ID", async () => {
    for (const id of ids.slice(0, 200)) expect(await isHeldOut(id, noHoldout)).toBe(false);
    expect(await isHeldOut(undefined, everyoneHeldOut)).toBe(false);
  });

  it("keeps held-out visitors when the percentage grows", async () => {
    const small: Holdout = { key: "holdout", percentage: 5 };
    const large: Holdout = { key: "holdout", percentage: 10 };
    for (const id of ids) {
      if (await isHeldOut(id, small)) expect(await isHeldOut(id, large)).toBe(true);
    }
  });
});

describe("validateHoldout", () => {
  it("accepts 0 up to under 100 percent", () => {
    expect(validateHoldout({ key: "holdout", percentage: 0 })).toEqual([]);
    expect(validateHoldout({ key: "holdout", percentage: 10 })).toEqual([]);
  });

  it("rejects out-of-range percentages and bad keys", () => {
    expect(validateHoldout({ key: "holdout", percentage: 100 })).toHaveLength(1);
    expect(validateHoldout({ key: "holdout", percentage: -1 })).toHaveLength(1);
    expect(validateHoldout({ key: "holdout", percentage: Number.NaN })).toHaveLength(1);
    expect(validateHoldout({ key: "Hold Out", percentage: 10 })).toHaveLength(1);
  });
});

describe("validateExperiment", () => {
  it("accepts a valid experiment", () => {
    expect(validateExperiment(experiment)).toEqual([]);
  });

  it.each<[string, Partial<Experiment>, RegExp]>([
    ["a key that is not kebab-case", { key: "Hero Headline" }, /key must be/],
    ["a single variant", { variants: [{ id: "a", label: "A", weight: 1 }] }, /at least two/],
    [
      "duplicate variant ids",
      {
        variants: [
          { id: "a", label: "A", weight: 1 },
          { id: "a", label: "A again", weight: 1 },
        ],
      },
      /unique/,
    ],
    ["a control that is not a variant", { control: "c" }, /control "c"/],
    [
      "a negative weight",
      {
        variants: [
          { id: "a", label: "A", weight: -1 },
          { id: "b", label: "B", weight: 2 },
        ],
      },
      /zero or more/,
    ],
    [
      "weights that add up to zero",
      {
        variants: [
          { id: "a", label: "A", weight: 0 },
          { id: "b", label: "B", weight: 0 },
        ],
      },
      /more than zero/,
    ],
    ["a malformed start date", { startDate: "10/01/2027" }, /startDate/],
    ["a start date that does not exist", { startDate: "2027-02-31" }, /startDate/],
    ["a month that does not exist", { startDate: "2027-13-01" }, /startDate/],
    ["an end date before the start", { endDate: "2027-01-01" }, /before startDate/],
  ])("reports %s", (_, change, message) => {
    const problems = validateExperiment({ ...experiment, ...change });

    expect(problems).toEqual(expect.arrayContaining([expect.stringMatching(message)]));
  });
});
