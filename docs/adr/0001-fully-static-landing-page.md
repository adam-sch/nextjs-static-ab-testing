# 1. Serve the landing page as fully static output

- Status: Accepted
- Date: 2026-12-04

## Context

A marketing landing page should be answered from a CDN or the server's cache on every request: fast first byte, no render cost per visit, and the same HTML for everyone until the next deploy.

Next.js 16 with Cache Components lets one route mix prerendered UI, cached content and request-time content. That flexibility makes it easy to turn a page partly dynamic by accident, for example by reading a cookie in a shared component. The build then reports a partial prerender and the page renders on the server for every visit.

The experiments planned for this repo must not change that. Choosing a variant has to happen before the page, not inside it.

## Decision

- Keep Cache Components on (`cacheComponents: true`, the `create-next-app` default in 16.4+).
- Export `ensureStatic = "navigation"` from each marketing page (`app/[code]/page.tsx`, which serves `/`, and `app/signup/page.tsx`). This is the strictest level: the complete route, including the layouts above the page, must be produced at build time.
- Put page copy in a typed module (`content/landing.ts`) and pass it to the sections as props. There is no data fetching yet, so there is nothing to mark with `'use cache'`.
- Pick experiment variants in `proxy.ts` and rewrite to a prerendered route for that combination, instead of reading cookies or headers in components. See [ADR 3](0003-precompute-variants-in-the-proxy.md).

## Consequences

- `next build` fails if the page or its layouts read `cookies()`, `headers()` or `searchParams`, or do uncached I/O. Adding `await cookies()` to the page produces: "Next.js encountered uncached or runtime data on a route that must be fully static."
- `e2e/static.spec.ts` checks the result from the outside: the prerender manifest entry, that `next start` returns the prerendered HTML byte for byte, and the cache headers.
- Anything visitor-specific has to happen before the page (in the proxy) or in the browser.
- The setting lives on the pages, not the root layout, so a future route that really needs request-time rendering does not force the landing page's guarantee to be loosened.
