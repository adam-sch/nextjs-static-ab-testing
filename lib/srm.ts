// Sample ratio mismatch (SRM) check: a chi-square goodness-of-fit test of
// observed exposure counts against the split the experiment was configured
// with. No dependencies, so it runs both in Vitest and as a plain Node
// script (scripts/srm-check.ts).

export type SrmRow = {
  variantId: string;
  observed: number;
  expected: number;
  /** Observed share of all exposures, from 0 to 1. */
  observedShare: number;
  /** Configured share, from 0 to 1. */
  expectedShare: number;
};

export type SrmResult = {
  rows: SrmRow[];
  total: number;
  chiSquare: number;
  degreesOfFreedom: number;
  pValue: number;
};

/** ln Γ(x) for x > 0, by the Lanczos approximation (g = 7, n = 9). */
function logGamma(x: number): number {
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - logGamma(1 - x);
  const z = x - 1;
  let sum = c[0]!;
  for (let i = 1; i < c.length; i += 1) sum += c[i]! / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(sum);
}

/**
 * The regularized upper incomplete gamma function Q(a, x), using a series
 * for x < a + 1 and a continued fraction otherwise.
 */
function upperRegularizedGamma(a: number, x: number): number {
  if (x <= 0) return 1;
  const logPrefix = a * Math.log(x) - x - logGamma(a);

  if (x < a + 1) {
    let term = 1 / a;
    let sum = term;
    for (let n = 1; n < 1000; n += 1) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-15) break;
    }
    return 1 - sum * Math.exp(logPrefix);
  }

  // Lentz's method for the continued fraction.
  const tiny = 1e-300;
  let b = x + 1 - a;
  let c = 1 / tiny;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 1000; i += 1) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < tiny) d = tiny;
    c = b + an / c;
    if (Math.abs(c) < tiny) c = tiny;
    d = 1 / d;
    const delta = d * c;
    h *= delta;
    if (Math.abs(delta - 1) < 1e-15) break;
  }
  return Math.exp(logPrefix) * h;
}

/** P(X >= statistic) for a chi-square distribution with `degreesOfFreedom`. */
export function chiSquarePValue(statistic: number, degreesOfFreedom: number): number {
  return upperRegularizedGamma(degreesOfFreedom / 2, statistic / 2);
}

/**
 * Compares observed counts per variant with the configured weights.
 * `weights` are relative, like the weights in experiments.ts.
 */
export function srmTest(
  observed: Readonly<Record<string, number>>,
  weights: Readonly<Record<string, number>>,
): SrmResult {
  const variantIds = Object.keys(weights);
  const unknown = Object.keys(observed).filter((id) => !(id in weights));
  if (unknown.length > 0) {
    throw new Error(`Counts for variants that are not configured: ${unknown.join(", ")}`);
  }
  if (variantIds.length < 2) throw new Error("Need at least two variants");

  const weightTotal = variantIds.reduce((sum, id) => sum + weights[id]!, 0);
  const total = variantIds.reduce((sum, id) => sum + (observed[id] ?? 0), 0);
  if (total === 0) throw new Error("No exposures to check");

  const rows = variantIds.map((variantId): SrmRow => {
    const expectedShare = weights[variantId]! / weightTotal;
    const count = observed[variantId] ?? 0;
    return {
      variantId,
      observed: count,
      expected: total * expectedShare,
      observedShare: count / total,
      expectedShare,
    };
  });

  // A variant with weight 0 is excluded from the test; any exposures it has
  // are reported, and would make the statistic infinite.
  const tested = rows.filter((row) => row.expectedShare > 0);
  const chiSquare = tested.reduce(
    (sum, row) => sum + (row.observed - row.expected) ** 2 / row.expected,
    rows.some((row) => row.expectedShare === 0 && row.observed > 0) ? Infinity : 0,
  );
  const degreesOfFreedom = tested.length - 1;

  return {
    rows,
    total,
    chiSquare,
    degreesOfFreedom,
    pValue: Number.isFinite(chiSquare) ? chiSquarePValue(chiSquare, degreesOfFreedom) : 0,
  };
}

/** Splits CSV text into rows of fields, handling quotes and doubled quotes. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let field = "";
  let row: string[] = [];
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]!;
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export type ExposureCounts = Record<string, Record<string, number>>;

const normalize = (value: string) => value.trim().toLowerCase();

/**
 * Reads exposure counts per experiment and variant from a GA4 exploration
 * export (File > Download > CSV). GA4 starts the file with "#" comment
 * lines; the first other line is the header. Rows without an experiment or
 * variant, such as a totals row, are skipped.
 */
export function readGa4Exposures(
  csv: string,
  columns: { experiment: string; variant: string; count: string } = {
    experiment: "Experiment ID",
    variant: "Variant ID",
    count: "Event count",
  },
): ExposureCounts {
  const rows = parseCsv(csv).filter(
    (row) => !(row[0] ?? "").trimStart().startsWith("#") && row.some((cell) => cell.trim() !== ""),
  );
  const header = rows.shift()?.map(normalize) ?? [];
  const index = (name: string) => {
    const position = header.indexOf(normalize(name));
    if (position === -1) {
      throw new Error(`Column "${name}" not found. Columns: ${header.join(", ") || "(none)"}`);
    }
    return position;
  };
  const experimentIndex = index(columns.experiment);
  const variantIndex = index(columns.variant);
  const countIndex = index(columns.count);

  const counts: ExposureCounts = {};
  for (const row of rows) {
    const experimentId = row[experimentIndex]?.trim();
    const variantId = row[variantIndex]?.trim();
    if (!experimentId || !variantId || experimentId === "(not set)") continue;

    const count = Number((row[countIndex] ?? "").replaceAll(",", "").trim());
    if (!Number.isFinite(count) || count < 0) {
      throw new Error(`Not a count for ${experimentId} / ${variantId}: "${row[countIndex]}"`);
    }
    counts[experimentId] ??= {};
    counts[experimentId][variantId] = (counts[experimentId][variantId] ?? 0) + count;
  }
  return counts;
}
