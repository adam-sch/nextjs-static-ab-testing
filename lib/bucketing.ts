// Deterministic bucketing: the same visitor and experiment always produce the
// same number, so a visitor sees the same variant on every request without the
// assignment being stored anywhere.

export type WeightedVariant<Id extends string = string> = {
  id: Id;
  /** Relative share of traffic. Weights do not have to add up to 1 or 100. */
  weight: number;
};

const UINT32_RANGE = 2 ** 32;
const encoder = new TextEncoder();

/**
 * Maps a visitor and an experiment to a number in [0, 1).
 *
 * SHA-256 is used for its even spread, not for secrecy: any two inputs that
 * differ in one character land in unrelated places. Including the experiment
 * key means a visitor's position in one experiment says nothing about their
 * position in another, so experiments run independently of each other.
 */
export async function bucketValue(
  visitorId: string,
  experimentKey: string,
): Promise<number> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`${experimentKey}:${visitorId}`),
  );
  // The first 4 bytes as an unsigned 32-bit integer, scaled to [0, 1).
  return new DataView(digest).getUint32(0) / UINT32_RANGE;
}

/**
 * Picks the variant whose slice of [0, 1) contains `value`.
 *
 * Variants own adjacent slices in the order they are listed, each as wide as
 * its share of the total weight. With A: 50 and B: 50, A owns [0, 0.5) and B
 * owns [0.5, 1). Because a visitor's value never changes, changing the
 * weights while keeping their total only moves the visitors whose value
 * falls in the part of a slice that changes hands: going from 50/50 to 60/40
 * moves [0.5, 0.6) from B to A and leaves everyone else where they were.
 */
export function pickVariant<Id extends string>(
  variants: readonly WeightedVariant<Id>[],
  value: number,
): Id {
  if (variants.length === 0) {
    throw new Error("pickVariant needs at least one variant");
  }
  if (!(value >= 0 && value < 1)) {
    throw new RangeError(`Bucket value must be in [0, 1), got ${value}`);
  }

  const total = variants.reduce((sum, variant) => sum + variant.weight, 0);
  if (!(total > 0) || variants.some((variant) => variant.weight < 0)) {
    throw new Error("Variant weights must be zero or more and add up to more than zero");
  }

  let upperBound = 0;
  for (const variant of variants) {
    upperBound += variant.weight / total;
    if (value < upperBound) return variant.id;
  }

  // Floating-point rounding can leave the last bound a hair under 1. The
  // value then belongs to the last variant that has any weight.
  return variants.findLast((variant) => variant.weight > 0)!.id;
}
