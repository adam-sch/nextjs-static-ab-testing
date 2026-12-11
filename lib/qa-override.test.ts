import { describe, expect, it } from "vitest";
import { experiments } from "@/experiments";
import { parseVariantOverride, variantOverrideAllowed } from "@/lib/qa-override";

describe("variantOverrideAllowed", () => {
  it("is never allowed on a Vercel production deployment", () => {
    expect(variantOverrideAllowed({ VERCEL_ENV: "production" })).toBe(false);
    expect(
      variantOverrideAllowed({ VERCEL_ENV: "production", ALLOW_VARIANT_OVERRIDE: "true" }),
    ).toBe(false);
  });

  it("is allowed on preview and development deployments and in next dev", () => {
    expect(variantOverrideAllowed({ VERCEL_ENV: "preview" })).toBe(true);
    expect(variantOverrideAllowed({ VERCEL_ENV: "development" })).toBe(true);
    expect(variantOverrideAllowed({ NODE_ENV: "development" })).toBe(true);
  });

  it("is off for a production build unless explicitly allowed", () => {
    expect(variantOverrideAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(variantOverrideAllowed({})).toBe(false);
    expect(
      variantOverrideAllowed({ NODE_ENV: "production", ALLOW_VARIANT_OVERRIDE: "true" }),
    ).toBe(true);
    expect(
      variantOverrideAllowed({ NODE_ENV: "production", ALLOW_VARIANT_OVERRIDE: "1" }),
    ).toBe(false);
  });
});

describe("parseVariantOverride", () => {
  it("reads experiment:variant pairs", () => {
    expect(parseVariantOverride("hero-headline:b,cta-layout:one-button", experiments)).toEqual({
      "hero-headline": "b",
      "cta-layout": "one-button",
    });
    expect(parseVariantOverride(" hero-headline : b ", experiments)).toEqual({
      "hero-headline": "b",
    });
  });

  it("ignores unknown experiments, unknown variants and junk", () => {
    expect(parseVariantOverride("hero-headline:c,nope:a,cta-layout", experiments)).toEqual({});
    expect(parseVariantOverride("", experiments)).toEqual({});
    expect(parseVariantOverride(null, experiments)).toEqual({});
  });
});
