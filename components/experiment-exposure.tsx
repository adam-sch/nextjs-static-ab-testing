"use client";

import { useEffect, useRef } from "react";
import { experiments } from "@/experiments";
import { type Assignment, SENT_EXPOSURES_KEY, planExposures, pushToDataLayer } from "@/lib/analytics";
import { isRunning } from "@/lib/assignment";
import type { ConsentState } from "@/lib/consent";
import { useConsent } from "@/lib/consent-store";
import { waitForConsentFromEnv } from "@/lib/visitor";

/**
 * Pushes an experiment_exposure event for each experiment the visitor is
 * in, once per session and only with analytics consent. If consent is given
 * later in the session, the events are pushed then.
 *
 * Exceptions, where the visitor sees control without being assigned to it:
 *
 * - An experiment that is not running sends nothing.
 * - When bucketing waits for consent, a page requested before consent shows
 *   control to an unassigned visitor, so allowing analytics on that page
 *   sends nothing. The next page load is bucketed and sends the exposure.
 */
export function ExperimentExposure({ assignments }: { assignments: readonly Assignment[] }) {
  const consent = useConsent();
  const consentAtLoad = useRef<ConsentState | undefined>(undefined);

  useEffect(() => {
    if (consent === undefined) return;
    consentAtLoad.current ??= consent;

    if (consent !== "granted") return;
    if (waitForConsentFromEnv() && consentAtLoad.current !== "granted") return;

    const now = new Date();
    const running = assignments.filter((assignment) => {
      const experiment = experiments.find((item) => item.key === assignment.experimentId);
      return experiment !== undefined && isRunning(experiment, now);
    });

    const { events, sent } = planExposures(running, sessionStorage.getItem(SENT_EXPOSURES_KEY));
    for (const event of events) pushToDataLayer(event);
    sessionStorage.setItem(SENT_EXPOSURES_KEY, JSON.stringify(sent));
  }, [consent, assignments]);

  return null;
}
