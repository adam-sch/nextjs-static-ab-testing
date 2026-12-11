/**
 * First-party cookie recording the visitor's cookie choice, as a
 * comma-separated list of accepted categories: "analytics" after accepting
 * analytics, "necessary" after rejecting it. No cookie means no choice yet.
 * The consent banner writes it; proxy.ts and the analytics code read it.
 */
export const CONSENT_COOKIE = "acme_consent";

/** How long a choice is remembered before the banner asks again: 180 days. */
export const CONSENT_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

export type ConsentChoice = "analytics" | "necessary";

/** "unset" until the visitor makes a choice. */
export type ConsentState = "granted" | "denied" | "unset";

/** True when the consent cookie includes the analytics category. */
export function hasAnalyticsConsent(cookieValue: string | undefined): boolean {
  return (cookieValue ?? "")
    .split(",")
    .map((category) => category.trim())
    .includes("analytics");
}

/** The consent state a cookie value records. */
export function consentStateFromCookie(cookieValue: string | undefined): ConsentState {
  if (cookieValue === undefined || cookieValue.trim() === "") return "unset";
  return hasAnalyticsConsent(cookieValue) ? "granted" : "denied";
}

/** The value of one cookie in a `document.cookie` or Cookie header string. */
export function readCookie(cookieString: string, name: string): string | undefined {
  for (const part of cookieString.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() === name) {
      return decodeURIComponent(part.slice(separator + 1).trim());
    }
  }
  return undefined;
}

/** A `document.cookie` assignment that stores the choice. */
export function consentCookieString(choice: ConsentChoice, secure: boolean): string {
  const attributes = [
    `${CONSENT_COOKIE}=${choice}`,
    "Path=/",
    `Max-Age=${CONSENT_MAX_AGE_SECONDS}`,
    "SameSite=Lax",
  ];
  if (secure) attributes.push("Secure");
  return attributes.join("; ");
}
