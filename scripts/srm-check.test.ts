import { spawnSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";

const script = path.join(__dirname, "srm-check.ts");
const fixture = (name: string) => path.join(__dirname, "fixtures", name);

function run(...args: string[]) {
  const result = spawnSync(
    process.execPath,
    ["--disable-warning=MODULE_TYPELESS_PACKAGE_JSON", script, ...args],
    { encoding: "utf8" },
  );
  return { code: result.status, output: result.stdout + result.stderr };
}

describe("scripts/srm-check.ts", () => {
  it("passes a balanced export, including the holdout split", () => {
    const { code, output } = run(fixture("ga4-exposures-balanced.csv"));

    expect(output).toContain("hero-headline  (9000 exposures)");
    expect(output).toContain("holdout  (10003 exposures)");
    expect(output).not.toContain("SAMPLE RATIO MISMATCH");
    expect(code).toBe(0);
  });

  it("fails on a mismatch and names the experiment", () => {
    const { code, output } = run(fixture("ga4-exposures-mismatch.csv"));

    expect(output).toMatch(/cta-layout {2}\(9000 exposures\)[\s\S]*SAMPLE RATIO MISMATCH/);
    expect(code).toBe(1);
  });

  it("can check one experiment", () => {
    const { code, output } = run(fixture("ga4-exposures-mismatch.csv"), "--experiment", "hero-headline");

    expect(output).not.toContain("cta-layout");
    expect(code).toBe(0);
  });

  it("exits with 2 on bad input", () => {
    expect(run().code).toBe(2);
    expect(run(fixture("ga4-exposures-balanced.csv"), "--count-column", "Sessions").code).toBe(2);
    expect(run(fixture("ga4-exposures-balanced.csv"), "--experiment", "nope").code).toBe(2);
    expect(run(fixture("ga4-exposures-balanced.csv"), "--threshold", "5").code).toBe(2);
  });
});
