import { describe, expect, it } from "vitest";
import { resolveVisitor, waitForConsentFromEnv } from "@/lib/visitor";

const existingId = "6ffb6436-68e6-4522-bbb0-5559b3d6a7ce";

describe("resolveVisitor", () => {
  describe("when bucketing does not wait for consent", () => {
    it("keeps an existing visitor ID and sets no cookie", () => {
      expect(
        resolveVisitor({
          visitorIdCookie: existingId,
          consentCookie: undefined,
          waitForConsent: false,
        }),
      ).toEqual({ visitorId: existingId, setCookie: false });
    });

    it("creates an ID for a new visitor and sets the cookie", () => {
      const decision = resolveVisitor({
        visitorIdCookie: undefined,
        consentCookie: undefined,
        waitForConsent: false,
      });

      expect(decision.setCookie).toBe(true);
      expect(decision.visitorId).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("replaces a malformed ID", () => {
      const decision = resolveVisitor({
        visitorIdCookie: "tampered",
        consentCookie: undefined,
        waitForConsent: false,
      });

      expect(decision.setCookie).toBe(true);
      expect(decision.visitorId).not.toBe("tampered");
    });
  });

  describe("when bucketing waits for consent", () => {
    it("serves control and sets no cookie before consent", () => {
      expect(
        resolveVisitor({
          visitorIdCookie: undefined,
          consentCookie: undefined,
          waitForConsent: true,
        }),
      ).toEqual({ visitorId: undefined, setCookie: false });
    });

    it("ignores an existing ID when analytics consent is missing or withdrawn", () => {
      expect(
        resolveVisitor({
          visitorIdCookie: existingId,
          consentCookie: "functional",
          waitForConsent: true,
        }),
      ).toEqual({ visitorId: undefined, setCookie: false });
    });

    it("buckets as usual once analytics consent is given", () => {
      expect(
        resolveVisitor({
          visitorIdCookie: existingId,
          consentCookie: "functional, analytics",
          waitForConsent: true,
        }),
      ).toEqual({ visitorId: existingId, setCookie: false });

      const newVisitor = resolveVisitor({
        visitorIdCookie: undefined,
        consentCookie: "analytics",
        waitForConsent: true,
      });
      expect(newVisitor.setCookie).toBe(true);
    });
  });
});

describe("known bots", () => {
  it("get no visitor ID and no cookie, even with an existing one", () => {
    expect(
      resolveVisitor({
        visitorIdCookie: existingId,
        consentCookie: "analytics",
        waitForConsent: false,
        isBot: true,
      }),
    ).toEqual({ visitorId: undefined, setCookie: false });
  });
});

describe("waitForConsentFromEnv", () => {
  it("is on only for the exact value true", () => {
    expect(waitForConsentFromEnv("true")).toBe(true);
    expect(waitForConsentFromEnv(undefined)).toBe(false);
    expect(waitForConsentFromEnv("false")).toBe(false);
    expect(waitForConsentFromEnv("1")).toBe(false);
  });
});
