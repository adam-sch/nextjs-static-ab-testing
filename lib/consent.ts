/**
 * First-party cookie recording which optional cookie categories the visitor
 * accepted, as a comma-separated list such as "analytics". The consent
 * banner that writes it arrives with the exposure events; until then the
 * cookie can be set by hand to try the consent switch.
 */
export const CONSENT_COOKIE = "acme_consent";

/** True when the consent cookie includes the analytics category. */
export function hasAnalyticsConsent(cookieValue: string | undefined): boolean {
  return (cookieValue ?? "")
    .split(",")
    .map((category) => category.trim())
    .includes("analytics");
}
