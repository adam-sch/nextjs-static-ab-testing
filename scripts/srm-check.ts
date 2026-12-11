// Checks a GA4 export of exposure counts for sample ratio mismatch (SRM).
//
//   pnpm srm path/to/export.csv [--experiment hero-headline] [--threshold 0.001]
//
// Exits with 1 when any experiment shows a mismatch, so it can gate a
// pipeline, and with 2 on bad input. See docs/reading-results.md.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { experiments, holdout } from "../experiments.ts";
import { readGa4Exposures, srmTest } from "../lib/srm.ts";

const usage = `Usage: pnpm srm <ga4-export.csv> [options]

Options:
  --experiment <key>          Check one experiment (default: every one in the file)
  --threshold <p>             Flag a mismatch below this p-value (default: 0.001)
  --experiment-column <name>  Default: "Experiment ID"
  --variant-column <name>     Default: "Variant ID"
  --count-column <name>       Default: "Event count"`;

/** Configured weights per experiment key, including the holdout's split. */
function configuredWeights(): Record<string, Record<string, number>> {
  const weights: Record<string, Record<string, number>> = Object.fromEntries(
    experiments.map((experiment) => [
      experiment.key,
      Object.fromEntries(experiment.variants.map((variant) => [variant.id, variant.weight])),
    ]),
  );
  if (holdout.percentage > 0) {
    weights[holdout.key] = { included: 100 - holdout.percentage, "held-out": holdout.percentage };
  }
  return weights;
}

const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

function main(): number {
  let args;
  try {
    args = parseArgs({
      allowPositionals: true,
      options: {
        experiment: { type: "string" },
        threshold: { type: "string", default: "0.001" },
        "experiment-column": { type: "string", default: "Experiment ID" },
        "variant-column": { type: "string", default: "Variant ID" },
        "count-column": { type: "string", default: "Event count" },
        help: { type: "boolean", short: "h" },
      },
    });
  } catch (error) {
    console.error(`${(error as Error).message}\n\n${usage}`);
    return 2;
  }
  const { values, positionals } = args;
  if (values.help || positionals.length !== 1) {
    console.error(usage);
    return values.help ? 0 : 2;
  }

  const threshold = Number(values.threshold);
  if (!(threshold > 0 && threshold < 1)) {
    console.error(`--threshold must be between 0 and 1, got ${values.threshold}`);
    return 2;
  }

  let counts;
  try {
    counts = readGa4Exposures(readFileSync(positionals[0]!, "utf8"), {
      experiment: values["experiment-column"],
      variant: values["variant-column"],
      count: values["count-column"],
    });
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }

  const weights = configuredWeights();
  const keys = values.experiment ? [values.experiment] : Object.keys(counts);
  if (keys.length === 0) {
    console.error("No exposure rows found in the file.");
    return 2;
  }

  let mismatches = 0;
  for (const key of keys) {
    const configured = weights[key];
    if (!configured) {
      console.error(`${key}: not an experiment in experiments.ts`);
      return 2;
    }
    if (!counts[key]) {
      console.error(`${key}: no rows for this experiment in the file`);
      return 2;
    }

    let result;
    try {
      result = srmTest(counts[key], configured);
    } catch (error) {
      console.error(`${key}: ${(error as Error).message}`);
      return 2;
    }

    const mismatch = result.pValue < threshold;
    if (mismatch) mismatches += 1;

    console.log(`\n${key}  (${result.total} exposures)`);
    console.table(
      result.rows.map((row) => ({
        variant: row.variantId,
        observed: row.observed,
        expected: Math.round(row.expected),
        "observed share": percent(row.observedShare),
        "configured share": percent(row.expectedShare),
      })),
    );
    console.log(
      `chi-square = ${result.chiSquare.toFixed(3)}, df = ${result.degreesOfFreedom}, p = ${result.pValue.toPrecision(3)}`,
    );
    console.log(
      mismatch
        ? `SAMPLE RATIO MISMATCH (p < ${threshold}). Do not read this experiment's results until the cause is found.`
        : `No sample ratio mismatch detected (p >= ${threshold}).`,
    );
  }

  return mismatches > 0 ? 1 : 0;
}

process.exitCode = main();
