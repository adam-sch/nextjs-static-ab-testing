import { type Experiment, type Holdout, holdout as defaultHoldout } from "@/experiments";
import { bucketValue, pickVariant } from "@/lib/bucketing";

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Midnight UTC of a YYYY-MM-DD date in ms, or NaN if the date does not exist. */
function parseUtcDate(date: string): number {
  if (!DATE_PATTERN.test(date)) return Number.NaN;
  const time = Date.parse(`${date}T00:00:00Z`);
  // Date.parse rolls impossible days over (2027-02-31 becomes March 3), so
  // only accept dates that survive the round trip unchanged.
  if (Number.isNaN(time)) return Number.NaN;
  return new Date(time).toISOString().startsWith(date) ? time : Number.NaN;
}

/** True when the experiment is running and `now` is inside its date range. */
export function isRunning(experiment: Experiment, now: Date): boolean {
  if (experiment.status !== "running") return false;

  const time = now.getTime();
  if (time < parseUtcDate(experiment.startDate)) return false;
  if (experiment.endDate && time >= parseUtcDate(experiment.endDate) + DAY_MS) {
    return false;
  }
  return true;
}

/** True when the visitor falls in the holdout, which no experiment assigns. */
export async function isHeldOut(
  visitorId: string | undefined,
  holdout: Holdout = defaultHoldout,
): Promise<boolean> {
  if (!visitorId || holdout.percentage <= 0) return false;
  return (await bucketValue(visitorId, holdout.key)) < holdout.percentage / 100;
}

/**
 * The variant a visitor sees. These visitors get the control:
 *
 * - visitors without an ID (bots, and visitors before consent when bucketing
 *   waits for it)
 * - visitors in the holdout
 * - every visitor of an experiment that is not running
 */
export async function assignVariant<Id extends string>(
  experiment: Experiment<Id>,
  visitorId: string | undefined,
  now: Date = new Date(),
  holdout: Holdout = defaultHoldout,
): Promise<Id> {
  if (!visitorId || !isRunning(experiment, now)) return experiment.control;
  if (await isHeldOut(visitorId, holdout)) return experiment.control;

  return pickVariant(experiment.variants, await bucketValue(visitorId, experiment.key));
}

/** Problems with the holdout config, as readable messages. Empty when valid. */
export function validateHoldout(holdout: Holdout): string[] {
  const problems: string[] = [];
  if (!KEY_PATTERN.test(holdout.key)) {
    problems.push(`${holdout.key}: key must be lowercase words joined by hyphens`);
  }
  if (!(holdout.percentage >= 0 && holdout.percentage < 100)) {
    problems.push(`${holdout.key}: percentage must be at least 0 and under 100`);
  }
  return problems;
}

/** Problems with an experiment's config, as readable messages. Empty when valid. */
export function validateExperiment(experiment: Experiment): string[] {
  const problems: string[] = [];
  const { key, variants } = experiment;

  if (!KEY_PATTERN.test(key)) {
    problems.push(`${key}: key must be lowercase words joined by hyphens`);
  }
  if (variants.length < 2) {
    problems.push(`${key}: needs at least two variants`);
  }

  const ids = variants.map((variant) => variant.id);
  if (new Set(ids).size !== ids.length) {
    problems.push(`${key}: variant ids must be unique`);
  }
  if (!ids.includes(experiment.control)) {
    problems.push(`${key}: control "${experiment.control}" is not one of the variants`);
  }

  if (variants.some((variant) => !Number.isFinite(variant.weight) || variant.weight < 0)) {
    problems.push(`${key}: weights must be finite numbers of zero or more`);
  }
  if (!(variants.reduce((sum, variant) => sum + variant.weight, 0) > 0)) {
    problems.push(`${key}: weights must add up to more than zero`);
  }

  const start = parseUtcDate(experiment.startDate);
  if (Number.isNaN(start)) {
    problems.push(`${key}: startDate must be a valid YYYY-MM-DD date`);
  }
  if (experiment.endDate !== undefined) {
    const end = parseUtcDate(experiment.endDate);
    if (Number.isNaN(end)) {
      problems.push(`${key}: endDate must be a valid YYYY-MM-DD date`);
    } else if (end < start) {
      problems.push(`${key}: endDate is before startDate`);
    }
  }

  return problems;
}
