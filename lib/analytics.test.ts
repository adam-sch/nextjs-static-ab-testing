// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { analyticsCookieNames, ctaLocation, parseGtmId, planExposures } from "@/lib/analytics";

const assignments = [
  { experimentId: "hero-headline", variantId: "b" },
  { experimentId: "cta-layout", variantId: "one-button" },
];

describe("planExposures", () => {
  it("sends every assignment when nothing was sent this session", () => {
    const { events, sent } = planExposures(assignments, null);

    expect(events).toEqual([
      { event: "experiment_exposure", experiment_id: "hero-headline", variant_id: "b" },
      { event: "experiment_exposure", experiment_id: "cta-layout", variant_id: "one-button" },
    ]);
    expect(sent).toEqual(["hero-headline:b", "cta-layout:one-button"]);
  });

  it("sends nothing twice in a session", () => {
    const first = planExposures(assignments, null);
    const second = planExposures(assignments, JSON.stringify(first.sent));

    expect(second.events).toEqual([]);
    expect(second.sent).toEqual(first.sent);
  });

  it("sends only what is new", () => {
    const { events } = planExposures(assignments, JSON.stringify(["hero-headline:b"]));

    expect(events.map((event) => event.experiment_id)).toEqual(["cta-layout"]);
  });

  it("treats a corrupt stored value as nothing sent", () => {
    expect(planExposures(assignments, "{not json").events).toHaveLength(2);
    expect(planExposures(assignments, '{"a":1}').events).toHaveLength(2);
  });
});

describe("parseGtmId", () => {
  it("accepts container IDs and rejects anything else", () => {
    expect(parseGtmId("GTM-ABC1234")).toBe("GTM-ABC1234");
    expect(parseGtmId(undefined)).toBeUndefined();
    expect(parseGtmId("")).toBeUndefined();
    expect(parseGtmId("G-ABC1234")).toBeUndefined();
    expect(parseGtmId("GTM-abc\"><script>")).toBeUndefined();
  });
});

describe("ctaLocation", () => {
  function linkIn(html: string) {
    document.body.innerHTML = html;
    return document.querySelector("a")!;
  }

  it("names the header, footer and known sections", () => {
    expect(ctaLocation(linkIn('<header><a href="/signup">x</a></header>'))).toBe("header");
    expect(ctaLocation(linkIn('<footer><a href="/signup">x</a></footer>'))).toBe("footer");
    expect(
      ctaLocation(
        linkIn('<section aria-labelledby="hero-heading"><div><a href="/signup">x</a></div></section>'),
      ),
    ).toBe("hero");
    expect(
      ctaLocation(linkIn('<section aria-labelledby="get-started-heading"><a href="/signup">x</a></section>')),
    ).toBe("cta-band");
  });

  it("falls back to other", () => {
    expect(ctaLocation(linkIn('<main><a href="/signup">x</a></main>'))).toBe("other");
    expect(
      ctaLocation(linkIn('<section aria-labelledby="unknown"><a href="/signup">x</a></section>')),
    ).toBe("other");
  });
});

describe("analyticsCookieNames", () => {
  it("finds the Google Analytics cookies only", () => {
    expect(
      analyticsCookieNames("_ga=GA1.1.1; acme_vid=x; _ga_ABC123=GS1; _gat=1; acme_consent=analytics"),
    ).toEqual(["_ga", "_ga_ABC123"]);
  });
});
