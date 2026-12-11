/** First-party cookie holding the random visitor ID used for bucketing. */
export const VISITOR_ID_COOKIE = "acme_vid";

/** How long the visitor ID lasts: 180 days. */
export const VISITOR_ID_MAX_AGE_SECONDS = 180 * 24 * 60 * 60;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** A new random visitor ID (a v4 UUID). It identifies a browser, not a person. */
export function createVisitorId(): string {
  return crypto.randomUUID();
}

/**
 * The cookie value if it is a well-formed visitor ID, otherwise undefined.
 * A tampered or malformed cookie is replaced rather than hashed as is.
 */
export function parseVisitorId(value: string | undefined): string | undefined {
  return value && UUID_PATTERN.test(value) ? value : undefined;
}
