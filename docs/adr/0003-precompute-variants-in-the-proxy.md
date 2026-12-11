# 3. Choose variants in the proxy and serve prerendered permutations

- Status: Accepted
- Date: 2026-12-10

## Context

The landing page runs two experiments: the hero headline (A or B) and the CTA layout (one or two buttons). [ADR 1](0001-fully-static-landing-page.md) requires the page to stay fully static, so no component may read cookies or headers to choose a variant.

The common alternatives each give something up:

- Choosing the variant in the browser makes the page flicker, or hides it until a script runs, which hurts LCP and CLS.
- Rendering the page per request removes the flicker, but every visit then costs server work and the page is no longer cached.

## Decision

Use the Flags SDK (`flags`, `flags/next`) and its precompute pattern:

- Each experiment in `experiments.ts` becomes a flag in `flags.ts`. The flag's `options` list every variant, and its `decide` function runs the deterministic bucketing in `lib/assignment.ts`.
- `proxy.ts` runs on requests for `/` only. It resolves the visitor ID, evaluates the flags, and encodes the result with `serialize` into a short signed code.
- The proxy rewrites the request to `/<code>`. The browser's URL stays `/`.
- `app/[code]/page.tsx` calls `generatePermutations` in `generateStaticParams`, so `next build` prerenders every combination of variants: 2 x 2 = 4 pages. The page reads its variants with `getPrecomputed` from the code in its params, and keeps `ensureStatic = "navigation"`.
- A code this deployment did not sign fails verification and returns a 404.

The proxy passes the visitor to the flags with `flag.run({ identify, request })` rather than through `identify` reading the cookie. On a first visit the new visitor ID exists only on the response, not in the request's cookies.

## Consequences

- Every visitor gets prerendered HTML with their variants already in it, served from the cache (`x-nextjs-cache: HIT`). `e2e/static.spec.ts` checks that `/` returns one of the prerendered permutations byte for byte.
- The number of prerendered pages is the product of every experiment's variant count. Two more two-variant experiments would make 16 pages. That is fine at this size, but a site with many concurrent experiments should precompute only the flags that change a page and leave the rest out.
- Codes are signed with `FLAGS_SECRET`. The build (which signs the permutations) and the server (which signs each visitor's code) must use the same secret. On Vercel the SDK uses a per-deployment key instead when the variable is not set. Elsewhere, including CI, the variable is required; CI generates a fresh one for each run.
- **Shared caches must not cache `/`.** The response to `/` depends on the visitor's cookie, but Next.js sends the prerendered page's `Cache-Control: s-maxage=31536000` with it and overwrites any header the proxy sets. On Vercel the proxy runs before the edge cache, so this is safe. A self-hosted deployment behind a CDN has to bypass the CDN cache for `/`, or run the bucketing at the CDN, or it will serve one visitor's variants to everyone. The prerendered `/<code>` pages are the same for everyone and can be cached anywhere.
- The variant URLs (`/<code>`) can be opened directly. That shows a variant without bucketing, which is harmless because codes cannot be forged. Forcing a variant on purpose is a QA feature for a later phase.
