import { describe, expect, it } from "vitest";
import {
  CONSENT_MAX_AGE_SECONDS,
  consentCookieString,
  consentStateFromCookie,
  hasAnalyticsConsent,
  readCookie,
} from "@/lib/consent";

describe("hasAnalyticsConsent", () => {
  it("is true only when analytics is one of the listed categories", () => {
    expect(hasAnalyticsConsent("analytics")).toBe(true);
    expect(hasAnalyticsConsent("functional, analytics")).toBe(true);
    expect(hasAnalyticsConsent("necessary")).toBe(false);
    expect(hasAnalyticsConsent("analytics-lite")).toBe(false);
    expect(hasAnalyticsConsent(undefined)).toBe(false);
  });
});

describe("consentStateFromCookie", () => {
  it("maps a missing or empty cookie to unset", () => {
    expect(consentStateFromCookie(undefined)).toBe("unset");
    expect(consentStateFromCookie("  ")).toBe("unset");
  });

  it("maps a choice to granted or denied", () => {
    expect(consentStateFromCookie("analytics")).toBe("granted");
    expect(consentStateFromCookie("necessary")).toBe("denied");
  });
});

describe("readCookie", () => {
  it("finds a cookie by exact name", () => {
    const cookies = "acme_consent_old=x; acme_consent=analytics; other=1";

    expect(readCookie(cookies, "acme_consent")).toBe("analytics");
    expect(readCookie(cookies, "missing")).toBeUndefined();
    expect(readCookie("", "acme_consent")).toBeUndefined();
  });

  it("decodes encoded values", () => {
    expect(readCookie("acme_consent=functional%2Canalytics", "acme_consent")).toBe(
      "functional,analytics",
    );
  });
});

describe("consentCookieString", () => {
  it("stores the choice site-wide for 180 days", () => {
    expect(consentCookieString("analytics", false)).toBe(
      `acme_consent=analytics; Path=/; Max-Age=${CONSENT_MAX_AGE_SECONDS}; SameSite=Lax`,
    );
  });

  it("adds Secure on HTTPS", () => {
    expect(consentCookieString("necessary", true)).toMatch(/; Secure$/);
  });
});
