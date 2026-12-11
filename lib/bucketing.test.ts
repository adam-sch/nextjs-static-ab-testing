import { describe, expect, it } from "vitest";
import { bucketValue, pickVariant, type WeightedVariant } from "@/lib/bucketing";

/** Deterministic, well-formed visitor IDs, so the tests never flake. */
function visitorIds(count: number): string[] {
  return Array.from({ length: count }, (_, index) => {
    const hex = index.toString(16).padStart(12, "0");
    return `00000000-0000-4000-8000-${hex}`;
  });
}

async function countAssignments<Id extends string>(
  variants: readonly WeightedVariant<Id>[],
  ids: readonly string[],
  experimentKey: string,
) {
  const counts = new Map<Id, number>(variants.map((variant) => [variant.id, 0]));
  for (const id of ids) {
    const variant = pickVariant(variants, await bucketValue(id, experimentKey));
    counts.set(variant, counts.get(variant)! + 1);
  }
  return counts;
}

describe("bucketValue", () => {
  it("returns the same number for the same visitor and experiment", async () => {
    const id = "6ffb6436-68e6-4522-bbb0-5559b3d6a7ce";

    expect(await bucketValue(id, "hero-headline")).toBe(
      await bucketValue(id, "hero-headline"),
    );
  });

  it("returns numbers in [0, 1)", async () => {
    for (const id of visitorIds(500)) {
      const value = await bucketValue(id, "hero-headline");
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("places a visitor independently in each experiment", async () => {
    // If the experiment key were not part of the hash, every visitor would
    // land in the same slice of every experiment and the two experiments
    // would be confounded. Count visitors whose halves agree: with
    // independent placement that is about half of them.
    const ids = visitorIds(2000);
    let sameHalf = 0;
    for (const id of ids) {
      const first = (await bucketValue(id, "hero-headline")) < 0.5;
      const second = (await bucketValue(id, "cta-layout")) < 0.5;
      if (first === second) sameHalf += 1;
    }

    expect(sameHalf / ids.length).toBeGreaterThan(0.45);
    expect(sameHalf / ids.length).toBeLessThan(0.55);
  });
});

describe("pickVariant", () => {
  const abVariants = [
    { id: "a", weight: 50 },
    { id: "b", weight: 50 },
  ] as const;

  it("lays variants out as adjacent slices in listed order", () => {
    expect(pickVariant(abVariants, 0)).toBe("a");
    expect(pickVariant(abVariants, 0.4999)).toBe("a");
    expect(pickVariant(abVariants, 0.5)).toBe("b");
    expect(pickVariant(abVariants, 0.9999)).toBe("b");
  });

  it("treats weights as relative shares", () => {
    const variants = [
      { id: "a", weight: 1 },
      { id: "b", weight: 3 },
    ];

    expect(pickVariant(variants, 0.24)).toBe("a");
    expect(pickVariant(variants, 0.25)).toBe("b");
  });

  it("never picks a variant with zero weight", () => {
    const variants = [
      { id: "a", weight: 1 },
      { id: "b", weight: 0 },
    ];

    expect(pickVariant(variants, 0.9999999)).toBe("a");
  });

  it("rejects values outside [0, 1) and unusable weights", () => {
    expect(() => pickVariant(abVariants, 1)).toThrow(RangeError);
    expect(() => pickVariant(abVariants, -0.1)).toThrow(RangeError);
    expect(() => pickVariant([], 0.5)).toThrow();
    expect(() => pickVariant([{ id: "a", weight: 0 }], 0.5)).toThrow();
    expect(() =>
      pickVariant(
        [
          { id: "a", weight: -1 },
          { id: "b", weight: 2 },
        ],
        0.5,
      ),
    ).toThrow();
  });
});

describe("distribution", () => {
  const ids = visitorIds(2000);

  // Each count should sit within 4 standard deviations of its expected value
  // (binomial: sqrt(n * p * (1 - p))). For 2,000 visitors at 50% that is
  // 1,000 +/- 89. The IDs are fixed, so a pass is not luck on this run.
  function expectWithinTolerance(count: number, share: number) {
    const expected = ids.length * share;
    const tolerance = 4 * Math.sqrt(ids.length * share * (1 - share));
    expect(Math.abs(count - expected)).toBeLessThanOrEqual(tolerance);
  }

  it.each([
    { name: "50/50", variants: [{ id: "a", weight: 50 }, { id: "b", weight: 50 }] },
    {
      name: "70/20/10",
      variants: [
        { id: "a", weight: 70 },
        { id: "b", weight: 20 },
        { id: "c", weight: 10 },
      ],
    },
    { name: "90/10", variants: [{ id: "a", weight: 9 }, { id: "b", weight: 1 }] },
  ])("2,000 visitors split $name within tolerance", async ({ variants }) => {
    const counts = await countAssignments(variants, ids, "hero-headline");
    const total = variants.reduce((sum, variant) => sum + variant.weight, 0);

    for (const variant of variants) {
      expectWithinTolerance(counts.get(variant.id)!, variant.weight / total);
    }
  });
});

describe("changing weights", () => {
  it("moves only the visitors in the slice that changes hands", async () => {
    const before = [
      { id: "a", weight: 50 },
      { id: "b", weight: 50 },
    ];
    const after = [
      { id: "a", weight: 60 },
      { id: "b", weight: 40 },
    ];

    let moved = 0;
    const ids = visitorIds(2000);
    for (const id of ids) {
      const value = await bucketValue(id, "hero-headline");
      const from = pickVariant(before, value);
      const to = pickVariant(after, value);
      if (from !== to) {
        moved += 1;
        // Nobody moves from A to B: A only grows.
        expect([from, to]).toEqual(["b", "a"]);
      }
    }

    // About 10% of visitors (the [0.5, 0.6) slice) move, not half of them.
    expect(moved / ids.length).toBeGreaterThan(0.07);
    expect(moved / ids.length).toBeLessThan(0.13);
  });

  it("adds a variant by moving only the slice it takes from the last variant", async () => {
    const before = [
      { id: "a", weight: 50 },
      { id: "b", weight: 50 },
    ];
    const after = [
      { id: "a", weight: 50 },
      { id: "b", weight: 40 },
      { id: "c", weight: 10 },
    ];

    for (const id of visitorIds(2000)) {
      const value = await bucketValue(id, "hero-headline");
      const from = pickVariant(before, value);
      const to = pickVariant(after, value);
      if (from !== to) expect([from, to]).toEqual(["b", "c"]);
    }
  });

  it("rescales every slice when the total changes, so keep it fixed", () => {
    // 50/50 to 50/50/20: A's slice shrinks from [0, 0.5) to [0, 0.4167),
    // so visitors at 0.45 move from A to B even though A's weight is the same.
    const before = [
      { id: "a", weight: 50 },
      { id: "b", weight: 50 },
    ];
    const after = [...before, { id: "c", weight: 20 }];

    expect(pickVariant(before, 0.45)).toBe("a");
    expect(pickVariant(after, 0.45)).toBe("b");
  });

  it("keeps every existing assignment when a variant is appended with weight 0", async () => {
    const before = [
      { id: "a", weight: 50 },
      { id: "b", weight: 50 },
    ];
    const after = [...before, { id: "c", weight: 0 }];

    for (const id of visitorIds(500)) {
      const value = await bucketValue(id, "hero-headline");
      expect(pickVariant(after, value)).toBe(pickVariant(before, value));
    }
  });
});
