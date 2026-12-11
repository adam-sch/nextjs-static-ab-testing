import { hasAnalyticsConsent } from "@/lib/consent";
import { createVisitorId, parseVisitorId } from "@/lib/visitor-id";

export type VisitorDecision = {
  /** The ID to bucket with, or undefined to serve every experiment's control. */
  visitorId: string | undefined;
  /** True when the response must set the visitor ID cookie. */
  setCookie: boolean;
};

/**
 * Decides which visitor ID a request is bucketed with, from its cookies.
 *
 * With `waitForConsent` on, a visitor without analytics consent gets no new
 * ID and sees control. An ID set before consent was withdrawn is not used
 * either, so withdrawing consent also stops bucketing.
 */
export function resolveVisitor({
  visitorIdCookie,
  consentCookie,
  waitForConsent,
  isBot = false,
}: {
  visitorIdCookie: string | undefined;
  consentCookie: string | undefined;
  waitForConsent: boolean;
  /** Known crawlers get no ID, so they always see control and get no cookie. */
  isBot?: boolean;
}): VisitorDecision {
  if (isBot) return { visitorId: undefined, setCookie: false };

  if (waitForConsent && !hasAnalyticsConsent(consentCookie)) {
    return { visitorId: undefined, setCookie: false };
  }

  const existingId = parseVisitorId(visitorIdCookie);
  if (existingId) return { visitorId: existingId, setCookie: false };

  return { visitorId: createVisitorId(), setCookie: true };
}

/**
 * The switch that delays bucketing until consent, from the
 * NEXT_PUBLIC_EXPERIMENTS_WAIT_FOR_CONSENT environment variable. It is
 * inlined at build time, so the proxy and the exposure events in the browser
 * always agree; changing it needs a rebuild.
 * See docs/adr/0004-visitor-id-cookie-and-consent.md.
 */
export function waitForConsentFromEnv(
  value = process.env.NEXT_PUBLIC_EXPERIMENTS_WAIT_FOR_CONSENT,
) {
  return value === "true";
}
