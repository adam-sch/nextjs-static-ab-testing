# 5. Load Tag Manager only after analytics consent

- Status: Accepted
- Date: 2026-12-10

## Context

The experiments need exposure and conversion events in an analytics tool, here GA4 through Google Tag Manager. Those events must respect the visitor's cookie choice.

Google's Consent Mode supports two setups:

- **Basic:** no Google tag loads until the visitor consents.
- **Advanced:** tags load on every page with storage denied and send cookieless pings, which GA4 can use to model the behavior of visitors who did not consent.

Advanced mode gives fuller numbers, but it sends requests to Google before any choice is made. Whether that is acceptable depends on the jurisdiction and on legal advice, and it cannot be checked from the outside as simply as "nothing was sent".

## Decision

- Use the basic setup. Before analytics consent, the site pushes nothing to the `dataLayer`, loads no Google script and makes no request to a Google domain.
- After consent, push Consent Mode defaults (all denied), then grant `analytics_storage` only, and only then load Tag Manager. The defaults and the grant are in place before any tag can fire. Advertising storage stays denied, because the site has no advertising tags.
- Send `experiment_exposure` from the browser when the page renders, not from the proxy. The proxy runs before consent is known for a first visit, and events must not leave the browser without consent.
- Send each exposure once per session (tracked in `sessionStorage`, written only after consent), so reloads and back navigation do not inflate exposure counts.
- If consent is withdrawn, deny `analytics_storage`, delete the `_ga` cookies and stop pushing events.

## Consequences

- `e2e/analytics.spec.ts` can prove the guarantee directly: no `dataLayer` pushes, no Google requests and no `_ga` cookies before consent or after a rejection.
- GA4 sees only visitors who allowed analytics. Results describe that group, and GA4's modeling of non-consenting visitors is not available. Exposure counts are the denominator for every analysis, so the experiment arms stay comparable: both are limited to consenting visitors in the same way.
- An exposure is recorded only after the page hydrates. A visitor who leaves before that is not counted in either arm. A variant that made the page slower to hydrate could lose more exposures than the other arm, so a sample ratio mismatch check on exposure counts is part of reading results (Phase 4).
- Changing the consent approach later (for example, to advanced Consent Mode) is a change to `components/analytics.tsx` and to this ADR. The events and their parameters stay the same.
