import { describe, expect, it } from "vitest";
import { chiSquarePValue, parseCsv, readGa4Exposures, srmTest } from "@/lib/srm";

describe("chiSquarePValue", () => {
  // Critical values from standard chi-square tables.
  it.each([
    { statistic: 3.841458820694124, df: 1, p: 0.05 },
    { statistic: 6.6348966010212145, df: 1, p: 0.01 },
    { statistic: 10.827566170662733, df: 1, p: 0.001 },
    { statistic: 5.991464547107979, df: 2, p: 0.05 },
    { statistic: 13.815510557964274, df: 2, p: 0.001 },
    { statistic: 18.307038053275146, df: 10, p: 0.05 },
  ])("chi-square $statistic with $df df has p = $p", ({ statistic, df, p }) => {
    expect(chiSquarePValue(statistic, df)).toBeCloseTo(p, 9);
  });

  it("matches the normal distribution for 1 degree of freedom", () => {
    // P(chi-square(1) >= 1) = P(|Z| >= 1) = 0.3173105...
    expect(chiSquarePValue(1, 1)).toBeCloseTo(0.31731050786291404, 9);
  });

  it("is 1 for a statistic of 0", () => {
    expect(chiSquarePValue(0, 1)).toBe(1);
  });
});

describe("srmTest", () => {
  it("finds no mismatch for counts close to the weights", () => {
    const result = srmTest({ a: 4512, b: 4488 }, { a: 50, b: 50 });

    expect(result.total).toBe(9000);
    expect(result.chiSquare).toBeCloseTo((12 ** 2 / 4500) * 2, 10);
    expect(result.degreesOfFreedom).toBe(1);
    expect(result.pValue).toBeGreaterThan(0.5);
  });

  it("flags a 52/48 split of 9,000 on a 50/50 test", () => {
    const result = srmTest({ a: 4700, b: 4300 }, { a: 50, b: 50 });

    // (200^2 / 4500) * 2 = 17.78, far past the 0.001 critical value of 10.83.
    expect(result.chiSquare).toBeCloseTo(17.777777777777779, 10);
    expect(result.pValue).toBeLessThan(0.001);
  });

  it("uses the configured weights, not an even split", () => {
    const result = srmTest({ included: 9000, "held-out": 1000 }, { included: 90, "held-out": 10 });

    expect(result.chiSquare).toBe(0);
    expect(result.pValue).toBe(1);
    expect(result.rows.map((row) => row.expectedShare)).toEqual([0.9, 0.1]);
  });

  it("counts a configured variant with no exposures as 0", () => {
    const result = srmTest({ a: 100 }, { a: 50, b: 50 });

    expect(result.rows[1]).toMatchObject({ variantId: "b", observed: 0, expected: 50 });
    expect(result.pValue).toBeLessThan(1e-20);
  });

  it("treats exposures to a weight-0 variant as a certain mismatch", () => {
    expect(srmTest({ a: 50, b: 50, c: 1 }, { a: 1, b: 1, c: 0 }).pValue).toBe(0);
  });

  it("rejects counts for unknown variants and empty input", () => {
    expect(() => srmTest({ a: 1, z: 1 }, { a: 1, b: 1 })).toThrow(/not configured: z/);
    expect(() => srmTest({}, { a: 1, b: 1 })).toThrow(/No exposures/);
  });
});

describe("parseCsv", () => {
  it("handles quotes, doubled quotes, commas in quotes and CRLF", () => {
    expect(parseCsv('a,"b, c","say ""hi"""\r\n1,2,3')).toEqual([
      ["a", "b, c", 'say "hi"'],
      ["1", "2", "3"],
    ]);
  });
});

describe("readGa4Exposures", () => {
  const csv = [
    "# ----------------------------------------",
    "# Acme Cloud experiments",
    "# ----------------------------------------",
    "",
    "Experiment ID,Variant ID,Event count",
    "hero-headline,a,4512",
    'hero-headline,b,"4,488"',
    "cta-layout,one-button,10",
    "(not set),(not set),3",
    ",,9013",
  ].join("\n");

  it("skips GA4 comment lines, totals and (not set) rows", () => {
    expect(readGa4Exposures(csv)).toEqual({
      "hero-headline": { a: 4512, b: 4488 },
      "cta-layout": { "one-button": 10 },
    });
  });

  it("matches column names case-insensitively, and names a missing column", () => {
    expect(
      readGa4Exposures("experiment id,VARIANT ID,Event Count\nx,a,1"),
    ).toEqual({ x: { a: 1 } });
    expect(() =>
      readGa4Exposures("Experiment ID,Variant ID,Sessions\nx,a,1"),
    ).toThrow(/Column "Event count" not found/);
  });

  it("rejects a count that is not a number", () => {
    expect(() => readGa4Exposures("Experiment ID,Variant ID,Event count\nx,a,lots")).toThrow(
      /Not a count/,
    );
  });
});
