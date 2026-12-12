# 7. Read experiment weights from Global Config

- Status: Accepted
- Date: 2026-12-10

## Context

Every experiment setting lives in `experiments.ts`, so changing one needs a deploy. Some changes should not wait for one:

- ramping a new variant up from a small share of traffic
- sending everyone back to the control when a variant turns out to be broken

The Flags SDK works with any flag provider, and this demo should show that its bucketing does too. Vercel's Global Config (formerly Edge Config) is a key-value store built for reads on every request, and `@vercel/global-config` reads it from any server with a connection string, not only on Vercel.

Not every setting can move out of the code, though:

- **Variant ids and their order** decide which pages `next build` prerenders and where each variant's slice of the bucket range sits. Changing them at runtime would ask for pages that do not exist.
- **Status and dates** are also read in the browser: `ExperimentExposure` only sends exposures for running experiments. If the proxy stopped an experiment but the browser still thought it was running, the browser would report visitors as exposed to the control when they were never assigned.

## Decision

Only weights can be set outside the code.

- When `GLOBAL_CONFIG` (or the older name, `EDGE_CONFIG`) holds a connection string, the proxy reads the `experiment-weights` item once per request, before deciding any flag:

  ```json
  {
    "hero-headline": { "a": 90, "b": 10 },
    "cta-layout": { "two-buttons": 50, "one-button": 50 }
  }
  ```

- An experiment's override must name exactly its variants. Anything else is ignored with a warning in the server log: a missing or extra variant, a negative weight, all weights at zero, or a malformed item. The experiment then uses the weights in `experiments.ts`.
- If the read fails or takes longer than 300 ms, every experiment uses the weights in `experiments.ts`. A config problem never stops the page from being served.
- The holdout percentage stays in the code. Changing it reshuffles which visitors are in the experiments, which should be a reviewed change.

## Consequences

- Weights change without a deploy and without a rebuild, because the prerendered pages do not depend on them.
- The rules in [ADR 4](0004-visitor-id-cookie-and-consent.md) still apply. To move only the visitors that need to move, keep the total weight the same: going from 90/10 to 50/50 moves visitors from A to B and never from B to A.
- Setting a variant's weight to 0 sends its visitors to the other variants. Those visitors then report exposures to the variant they now see, so the same visitor can appear in both variants. Analyze only the period after the last weight change, or deduplicate by GA4's client ID and keep each visitor's first exposure (see [reading results](../reading-results.md)).
- A request to `/` waits for one Global Config read. On Vercel that read is served close to the function; on a self-hosted server it is a network round trip, bounded by the timeout.
- Without a connection string, nothing changes: the demo runs from `experiments.ts` alone.
- `e2e/weights.spec.ts` runs a second server against a fake Global Config and checks that the overrides decide the variants. The fallback rules are covered by unit tests.
