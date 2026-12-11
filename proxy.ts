import { serialize } from "flags/next";
import { type NextRequest, NextResponse, userAgent } from "next/server";
import { experiments, holdout } from "@/experiments";
import { entitiesFor, isPossibleCombination, precomputeFlags } from "@/flags";
import { CONSENT_COOKIE } from "@/lib/consent";
import {
  QA_COOKIE,
  TOOLBAR_OVERRIDES_COOKIE,
  VARIANT_PARAM,
  parseVariantOverride,
  variantOverrideAllowed,
} from "@/lib/qa-override";
import { resolveVisitor, waitForConsentFromEnv } from "@/lib/visitor";
import { VISITOR_ID_COOKIE, VISITOR_ID_MAX_AGE_SECONDS } from "@/lib/visitor-id";

/**
 * Picks the visitor's variants before the page renders, then rewrites to the
 * prerendered page for that combination. The browser's URL stays "/".
 */
export async function proxy(request: NextRequest) {
  const { visitorId, setCookie } = resolveVisitor({
    visitorIdCookie: request.cookies.get(VISITOR_ID_COOKIE)?.value,
    consentCookie: request.cookies.get(CONSENT_COOKIE)?.value,
    waitForConsent: waitForConsentFromEnv(),
    // Next.js's list of known crawlers and link previewers. Bots see what a
    // visitor with no assignment sees, and are never counted.
    isBot: userAgent(request).isBot,
  });

  // The visitor is passed in directly because a new ID is not in the
  // request's cookies yet, and the weight overrides are read once for every
  // flag. flag.run also applies Flags Explorer overrides from the request's
  // cookies.
  const entities = await entitiesFor(visitorId);
  const decided = await Promise.all(
    precomputeFlags.map((flag) => flag.run({ identify: entities, request })),
  );
  const values: Record<string, unknown> = Object.fromEntries(
    precomputeFlags.map((flag, index) => [flag.key, decided[index]]),
  );

  // QA: ?variant=experiment:variant forces variants outside production.
  const forced = variantOverrideAllowed()
    ? parseVariantOverride(request.nextUrl.searchParams.get(VARIANT_PARAM), experiments)
    : {};
  Object.assign(values, forced);

  // Forcing a variant on a held-out visitor (here or in Flags Explorer)
  // would ask for a page that is never prerendered. Forced variants win.
  if (!isPossibleCombination(values)) values[holdout.key] = false;

  const code = await serialize(
    precomputeFlags,
    precomputeFlags.map((flag) => values[flag.key]),
  );

  const response = NextResponse.rewrite(
    new URL(`/${code}${request.nextUrl.search}`, request.url),
  );

  if (setCookie && visitorId) {
    response.cookies.set(VISITOR_ID_COOKIE, visitorId, {
      path: "/",
      maxAge: VISITOR_ID_MAX_AGE_SECONDS,
      sameSite: "lax",
      httpOnly: true,
      secure: request.nextUrl.protocol === "https:",
    });
  }

  // Mark the browser as a QA browser for the rest of its session, so it
  // sends no analytics events, even after the override is removed.
  const isQaView =
    Object.keys(forced).length > 0 || request.cookies.has(TOOLBAR_OVERRIDES_COOKIE);
  if (isQaView && !request.cookies.has(QA_COOKIE)) {
    response.cookies.set(QA_COOKIE, "1", { path: "/", sameSite: "lax" });
  }

  return response;
}

export const config = {
  // Only the landing page runs experiments. Static assets, /signup and the
  // prerendered variant URLs themselves never reach the proxy.
  matcher: ["/"],
};
