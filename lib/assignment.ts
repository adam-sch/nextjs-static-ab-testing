import type { Experiment } from "@/experiments";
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

/**
 * The variant a visitor sees. Visitors without an ID (for example, before
 * consent when bucketing waits for it) and every visitor of an experiment
 * that is not running get the control.
 */
export async function assignVariant<Id extends string>(
  experiment: Experiment<Id>,
  visitorId: string | undefined,
  now: Date = new Date(),
): Promise<Id> {
  if (!visitorId || !isRunning(experiment, now)) return experiment.control;

  return pickVariant(experiment.variants, await bucketValue(visitorId, experiment.key));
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
