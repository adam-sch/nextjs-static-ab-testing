// The events this site sends to the Google Tag Manager dataLayer, and the
// pure helpers behind them. Everything here runs only after analytics
// consent; see components/analytics.tsx.

export type ExperimentExposureEvent = {
  event: "experiment_exposure";
  /** The experiment's key, for example "hero-headline". */
  experiment_id: string;
  /** The variant the visitor saw, for example "b". */
  variant_id: string;
};

export type SignUpClickEvent = {
  event: "sign_up_click";
  /** Where the link was: "header", "hero", "cta-band" or "other". */
  cta_location: string;
};

export type DataLayerEvent = ExperimentExposureEvent | SignUpClickEvent;

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

export function pushToDataLayer(event: DataLayerEvent) {
  window.dataLayer ??= [];
  window.dataLayer.push(event);
}

/**
 * Google's gtag() command format. Consent commands must be pushed as an
 * `arguments` object, not an array, for Tag Manager to recognize them.
 */
export const gtag = function () {
  window.dataLayer ??= [];
  // eslint-disable-next-line prefer-rest-params -- see the comment above
  window.dataLayer.push(arguments);
} as (...args: unknown[]) => void;

/** Tag Manager container IDs look like GTM-XXXXXXX. */
const GTM_ID_PATTERN = /^GTM-[A-Z0-9]{4,12}$/;

/** The container ID if it is well formed, otherwise undefined (no Tag Manager). */
export function parseGtmId(value: string | undefined): string | undefined {
  return value && GTM_ID_PATTERN.test(value) ? value : undefined;
}

/** sessionStorage key listing the exposures already sent this session. */
export const SENT_EXPOSURES_KEY = "acme_sent_exposures";

export type Assignment = { experimentId: string; variantId: string };

const exposureKey = ({ experimentId, variantId }: Assignment) =>
  `${experimentId}:${variantId}`;

/**
 * The exposures to send now, and the updated list of sent ones. Each
 * experiment and variant pair is sent once per session.
 */
export function planExposures(
  assignments: readonly Assignment[],
  sentStorageValue: string | null,
): { events: ExperimentExposureEvent[]; sent: string[] } {
  let sent: string[] = [];
  try {
    const parsed: unknown = JSON.parse(sentStorageValue ?? "[]");
    if (Array.isArray(parsed)) sent = parsed.filter((item) => typeof item === "string");
  } catch {
    // A corrupt value is treated as nothing sent yet.
  }

  const events = assignments
    .filter((assignment) => !sent.includes(exposureKey(assignment)))
    .map(
      (assignment): ExperimentExposureEvent => ({
        event: "experiment_exposure",
        experiment_id: assignment.experimentId,
        variant_id: assignment.variantId,
      }),
    );

  return {
    events,
    sent: [...sent, ...events.map((event) => `${event.experiment_id}:${event.variant_id}`)],
  };
}

/**
 * Where a sign-up link sits, from the nearest header, footer or labelled
 * section: "header", "hero", "cta-band" and so on.
 */
export function ctaLocation(link: Element): string {
  const container = link.closest("header, footer, section[aria-labelledby]");
  if (!container) return "other";
  if (container.tagName === "HEADER") return "header";
  if (container.tagName === "FOOTER") return "footer";
  const labelId = container.getAttribute("aria-labelledby") ?? "";
  return CTA_LOCATIONS[labelId] ?? "other";
}

const CTA_LOCATIONS: Record<string, string> = {
  "hero-heading": "hero",
  "get-started-heading": "cta-band",
};

/** Google Analytics cookies, removed when analytics consent is withdrawn. */
export function analyticsCookieNames(cookieString: string): string[] {
  return cookieString
    .split(";")
    .map((part) => part.split("=")[0]!.trim())
    .filter((name) => name === "_ga" || name.startsWith("_ga_"));
}
