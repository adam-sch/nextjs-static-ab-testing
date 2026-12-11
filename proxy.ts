import { serialize } from "flags/next";
import { type NextRequest, NextResponse, userAgent } from "next/server";
import { precomputeFlags } from "@/flags";
import { CONSENT_COOKIE } from "@/lib/consent";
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
  // request's cookies yet.
  const entities = visitorId ? { visitor: { id: visitorId } } : {};
  const values = await Promise.all(
    precomputeFlags.map((flag) => flag.run({ identify: entities, request })),
  );
  const code = await serialize(precomputeFlags, values);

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

  return response;
}

export const config = {
  // Only the landing page runs experiments. Static assets, /signup and the
  // prerendered variant URLs themselves never reach the proxy.
  matcher: ["/"],
};
