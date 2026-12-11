# 4. A first-party visitor ID cookie, with a switch to wait for consent

- Status: Accepted
- Date: 2026-12-10

## Context

A visitor has to see the same variant on every visit, or the experiment measures nothing. That needs something stable to bucket on. This site has no logins, so a cookie is the only option.

Under the ePrivacy Directive in the EU and PECR in the UK, storing an identifier on a device needs consent unless it is strictly necessary for a service the visitor asked for. Whether an A/B testing cookie meets that bar is debated. Some teams treat it as part of delivering the page. Others treat it like analytics. The answer depends on the jurisdiction, the regulator's guidance and the company's own legal advice, so the code should support both stances.

## Decision

**The cookie.** `proxy.ts` sets `acme_vid` when a visitor has none, or when the value is not a well-formed ID:

| Attribute | Value | Why |
| --- | --- | --- |
| Value | A random v4 UUID | Identifies a browser, not a person. It is not derived from anything about the visitor. |
| `HttpOnly` | Yes | Only the proxy reads it. Scripts have no need for it. |
| `SameSite` | `Lax` | First-party only. |
| `Secure` | On HTTPS | Not set on plain-HTTP local development. |
| `Max-Age` | 180 days | Long enough for an experiment and its follow-up. Short enough that the ID does not become a long-lived identifier. |

The ID is used only for bucketing. It is not sent to analytics, and bucketing reveals nothing beyond which variant the visitor sees. Exposure events go to analytics only after analytics consent.

**Bucketing.** `lib/bucketing.ts` hashes `<experiment key>:<visitor ID>` with SHA-256 and scales the first 32 bits to a number in [0, 1). Variants own adjacent slices of that range in the order they are listed in `experiments.ts`, each as wide as its share of the weights.

- The same visitor and experiment always give the same number, so nothing about the assignment has to be stored.
- Including the experiment key makes a visitor's position in one experiment independent of their position in another.
- **Changing weights.** A visitor's number never changes. As long as the weights keep the same total, a weight change moves only the visitors in the part of a slice that changes hands. Going from 50/50 to 60/40 moves the [0.5, 0.6) slice, about 10% of visitors, from B to A, and nobody from A to B. To add a variant, append it at the end of the list and give it weight taken from the variant before it: 50/50 to 50/40/10 moves only the [0.9, 1) slice, from B to C. Changing the total rescales every slice, and reordering variants or renaming the key reassigns everyone, so treat any of those as a new experiment.
- Even a move that touches only a few visitors mixes exposures for them. Results from before and after a weight change should be read separately.

**The consent switch.** Default: bucketing does not wait for consent. The cookie holds only a random ID used to serve a consistent page. When `NEXT_PUBLIC_EXPERIMENTS_WAIT_FOR_CONSENT=true`:

- A visitor without analytics consent gets no visitor ID cookie and sees the control of every experiment.
- An existing ID is ignored while analytics consent is missing, so withdrawing consent also stops bucketing.
- Once the consent cookie (`acme_consent`, a comma-separated list of accepted categories) includes `analytics`, the next request gets an ID and is bucketed as usual.

The switch is read at build time. The proxy and the exposure events in the browser both need it, and building it in keeps them in agreement: with the switch on, a page requested before consent shows control to a visitor who was never assigned, so allowing analytics on that page must not report an exposure. Changing the switch needs a rebuild. (Until exposure events existed, the switch was read at request time.)

## Consequences

- With the switch on, only visitors who gave consent are in the experiment, and every other visitor sees control. That skews the sample toward people who accept cookies. Results apply to that group, and the control's traffic includes visitors who were never part of the test, so analysis must use exposure events rather than page views.
- Clearing cookies or switching browsers gives a visitor a new ID and possibly a different variant. Cross-device consistency would need a logged-in user ID, which this site does not have.
- The consent cookie's name and format are fixed here so the proxy can read them. The consent banner (`components/consent-banner.tsx`) writes the cookie.
