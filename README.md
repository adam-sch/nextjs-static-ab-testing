# nextjs-static-ab-testing

[![CI](https://github.com/adam-sch/nextjs-static-ab-testing/actions/workflows/ci.yml/badge.svg)](https://github.com/adam-sch/nextjs-static-ab-testing/actions/workflows/ci.yml)

A/B testing on statically rendered Next.js marketing pages: variants that are prerendered and cached, so visitors get no flicker and no extra server work.

The demo is a landing page for a fictional product called **Acme Cloud**, running two experiments: the hero headline, and whether the hero shows one call to action or two. Each visitor is bucketed before the page renders and gets a prerendered page with their variants already in the HTML.

| Headline A, two buttons | Headline B, one button |
| --- | --- |
| ![Landing page with headline A, "Ship web apps without managing servers", and two buttons](docs/images/variant-a-two-buttons.png) | ![Landing page with headline B, "Push your code. Acme Cloud runs it.", and one button](docs/images/variant-b-one-button.png) |

## What it demonstrates

- **Experiments without flicker or per-request rendering.** `proxy.ts` assigns the visitor's variants before the page renders and rewrites to one of the prerendered combinations, using the Flags SDK's precompute pattern. The variant is in the first byte of HTML, and the page is still served from cache.
- **Sticky, deterministic bucketing.** A SHA-256 hash of the experiment key and a random first-party visitor ID picks the variant, so a visitor sees the same variant on every visit without the assignment being stored. Weights can change without reshuffling visitors, and a switch can delay bucketing until analytics consent.
- **Analytics only after consent.** A consent banner offers allowing and rejecting analytics as equal choices. Before the visitor allows analytics, nothing is pushed to the `dataLayer` and no request reaches Google; a Playwright test proves it. After they allow it, Tag Manager loads with Consent Mode, and `experiment_exposure` and `sign_up_click` events reach GA4. See [docs/analytics.md](docs/analytics.md) for the Tag Manager and GA4 setup.
- **Weights without a deploy.** With a Global Config (formerly Edge Config) connection string, the proxy reads each experiment's weights from it on every request, so a variant can be ramped up or switched off without rebuilding. Anything that would change the prerendered pages stays in the code ([ADR 7](docs/adr/0007-weights-from-global-config.md)).
- **Honest analysis.** `pnpm srm` runs a chi-square sample ratio mismatch check on a GA4 export against the configured weights. [docs/reading-results.md](docs/reading-results.md) covers sample size, why not to stop early, when a result is noise, and what this demo cannot show.
- **A marketing page that stays static.** Next.js 16 App Router with Cache Components, and `ensureStatic = "navigation"` on each page, so the build fails if anything starts rendering per request.
- **Tests that prove it.** Playwright checks the prerender manifest, that the server returns the prerendered HTML byte for byte, the cache headers, and that no variant causes a layout shift.
- **Components ready for variants.** The hero headline and the CTA area (one or two buttons) are driven entirely by props, so an experiment only has to choose which props to pass.
- **Accessibility, checked in CI.** axe (WCAG 2.2 A/AA and best-practice rules) on every route at desktop and phone widths, a tested skip link and focus ring, the full `jsx-a11y` recommended lint rules, and a palette whose text colors meet AA contrast.
- **Performance basics.** Every section is a Server Component. Fonts are self-hosted through `next/font` with fallback metrics, and the hero image goes through `next/image` with a responsive `srcset`.
- **CI on every pull request.** Typecheck, lint, unit tests, production build and Playwright.

## Architecture

### Request flow

```mermaid
flowchart TD
  subgraph build["next build"]
    perms["generatePermutations<br/>2 headlines x 2 CTA layouts, plus the holdout"] --> pages[("5 prerendered pages<br/>/[code]")]
  end

  req["GET /"] --> proxy["proxy.ts"]
  proxy --> bot{"Known bot?"}
  bot -- yes --> noid["No visitor ID"]
  bot -- no --> wait{"Waiting for consent<br/>and none given?"}
  wait -- yes --> noid
  wait -- no --> vid["Read acme_vid,<br/>or create one and set the cookie"]
  vid --> hold{"In the 10% holdout?"}
  hold -- yes --> control["All controls"]
  hold -- no --> bucket["Hash key:visitorId<br/>into each running experiment"]
  gc[("Global Config<br/>experiment-weights<br/>(optional)")] -.->|weights| bucket
  noid --> control
  bucket --> qa
  control --> qa{"QA override?<br/>?variant= or Flags Explorer"}
  qa -- yes --> force["Apply forced variants,<br/>set the acme_qa session cookie"]
  qa -- no --> sign
  force --> sign["serialize: sign the values<br/>into a code with FLAGS_SECRET"]
  sign --> rewrite["Rewrite to /[code]<br/>(the URL stays /)"]
  rewrite -->|"x-nextjs-cache: HIT"| pages
```

1. `proxy.ts` runs for `/` only. Known bots, and visitors who have not allowed analytics when [bucketing waits for consent](docs/adr/0004-visitor-id-cookie-and-consent.md), get no visitor ID and see the controls.
2. Everyone else gets the `acme_vid` cookie: the proxy reads it, or creates a random ID and sets it on the response.
3. If a Global Config connection string is set, the proxy reads the weight overrides once ([ADR 7](docs/adr/0007-weights-from-global-config.md)).
4. The holdout and each running experiment hash `<key>:<visitor ID>` into a number in [0, 1) and pick the variant whose slice of that range contains it. Held-out visitors see only the controls.
5. A `?variant=` parameter or a Flags Explorer override replaces the computed values, and marks the browser as a QA browser for the session.
6. The Flags SDK encodes the values into a short code signed with `FLAGS_SECRET`, and the proxy rewrites the request to `/<code>`.
7. `next build` prerendered every possible combination, so the rewritten request is answered from cache with the variants already in the HTML.

### After the page loads

```mermaid
sequenceDiagram
  participant Visitor
  participant Banner as ConsentBanner
  participant Analytics
  participant Exposure as ExperimentExposure
  participant DL as dataLayer
  participant GTM as Tag Manager
  participant GA4

  Note over Banner,Exposure: hydrate on the prerendered page, read acme_consent
  alt no choice yet, or analytics rejected
    Note over DL,GA4: nothing pushed, no request to Google
  else analytics allowed (now or on an earlier visit)
    Visitor->>Banner: Allow analytics
    Analytics->>DL: consent default denied, then update granted
    Analytics->>GTM: load gtm.js
    Exposure->>DL: experiment_exposure (experiment_id, variant_id), once per session
    Visitor->>Analytics: click a /signup link
    Analytics->>DL: sign_up_click (cta_location)
    GTM->>GA4: events
  end
```

Nothing reaches the `dataLayer` until the visitor allows analytics. QA browsers (the `acme_qa` cookie) send no events at all. The events and the Tag Manager setup are in [docs/analytics.md](docs/analytics.md).

### Experiments

| Key | Variants (weight) | Control | Primary metric |
| --- | --- | --- | --- |
| `hero-headline` | A: "Ship web apps without managing servers" (50), B: "Push your code. Acme Cloud runs it." (50) | A | `sign_up_click` |
| `cta-layout` | Two buttons: trial and features (50), one button: trial only (50) | Two buttons | `sign_up_click` |

Experiments are defined in [`experiments.ts`](experiments.ts) with a key, variants and weights, a status (`draft`, `running` or `stopped`), start and end dates, and a primary metric. A unit test validates every experiment's config.

These visitors see the control without being assigned to it:

- visitors of an experiment that is not running
- visitors without a visitor ID
- known bots, which never get a cookie
- the **holdout**: 10% of visitors, set in `experiments.ts`, who see no experiment at all and serve as a baseline for the combined effect ([ADR 6](docs/adr/0006-holdout-and-bots.md))

To add an experiment:

1. Define it in `experiments.ts`.
2. Add its variant copy to `content/landing.ts`.
3. Wrap it with `experimentFlag` in `flags.ts` and add it to `precomputeFlags` before `holdoutFlag`, then read it in `app/[code]/page.tsx`.

To change weights without a deploy, set `GLOBAL_CONFIG` to a Global Config connection string and store an `experiment-weights` item, such as `{ "hero-headline": { "a": 90, "b": 10 } }`. Each override must name exactly the experiment's variants; anything invalid is ignored and logged, and a failed or slow read falls back to `experiments.ts`.

Each variant multiplies the number of prerendered pages. Today there are 5: four combinations, plus the all-control page for the holdout.

### Forcing a variant (QA)

- **`?variant=`**: `/?variant=hero-headline:b,cta-layout:one-button` forces those variants for that request. Unknown experiments or variants are ignored. It works on Vercel preview and development deployments, in `next dev`, and wherever `ALLOW_VARIANT_OVERRIDE=true` is set. It never works on a Vercel production deployment.
- **Flags Explorer**: the Vercel Toolbar finds the flags through `/.well-known/vercel/flags`, which requires an access proof signed with `FLAGS_SECRET`. Overrides set in the toolbar are applied by the proxy, including in production, because only people with toolbar access can create them.

Either way, the proxy marks the browser with a session cookie (`acme_qa`), and that browser sends no analytics events for the rest of its session.

### Key decisions

- [ADR 1: Serve the landing page as fully static output](docs/adr/0001-fully-static-landing-page.md)
- [ADR 2: Self-host fonts with next/font/local](docs/adr/0002-self-hosted-fonts.md)
- [ADR 3: Choose variants in the proxy and serve prerendered permutations](docs/adr/0003-precompute-variants-in-the-proxy.md), including why a CDN in front of a self-hosted deployment must not cache `/`
- [ADR 4: A first-party visitor ID cookie, with a switch to wait for consent](docs/adr/0004-visitor-id-cookie-and-consent.md), including how to change weights without reshuffling visitors
- [ADR 5: Load Tag Manager only after analytics consent](docs/adr/0005-load-tag-manager-only-after-consent.md)
- [ADR 6: A global holdout, and control for known bots](docs/adr/0006-holdout-and-bots.md)
- [ADR 7: Read experiment weights from Global Config](docs/adr/0007-weights-from-global-config.md)

### Project layout

| Path | What it holds |
| --- | --- |
| `proxy.ts` | Visitor ID, bucketing and the rewrite to a prerendered variant |
| `experiments.ts` | Typed experiment config |
| `flags.ts` | The experiments as Flags SDK flags, and the list the proxy precomputes |
| `app/` | Routes: the landing page (`app/[code]`, served at `/` through the proxy) and a placeholder sign-up page (`/signup`) that the CTAs point to |
| `components/` | Page sections, the prop-driven `HeroHeadline`, `CtaGroup` and `ButtonLink`, and the client components for consent (`ConsentBanner`), Tag Manager (`Analytics`) and exposure events (`ExperimentExposure`) |
| `content/landing.ts` | Typed copy and sample data for the page, including each variant's copy |
| `lib/` | Bucketing, assignment, weight overrides, the visitor ID, consent and `dataLayer` helpers, font setup and small helpers |
| `e2e/` | Playwright specs, shared fixtures, and in `e2e/support/` a fake Global Config server |
| `docs/adr/` | Architecture decision records |
| `docs/analytics.md` | The events, and how to set up Tag Manager and GA4 for them |
| `docs/reading-results.md` | How to read results, and the limits of this demo |
| `scripts/srm-check.ts` | Sample ratio mismatch check for a GA4 export (`pnpm srm`) |

## Running it locally

Requirements: Node.js 26, the current LTS (see `.nvmrc`), and pnpm 10 (pinned in `package.json` under `packageManager`). Node.js 25 and later no longer bundle Corepack, so install it first: `npm install -g corepack && corepack enable`.

```bash
pnpm install
cp .env.example .env.local
# Fill in FLAGS_SECRET in .env.local; the command to generate one is in the file.
pnpm dev        # http://localhost:3000
```

| Variable | Default | Used by |
| --- | --- | --- |
| `FLAGS_SECRET` | none, required outside Vercel | Signing the variant codes. The build and the server must use the same value. |
| `NEXT_PUBLIC_GTM_ID` | unset | Google Tag Manager container ID. Tag Manager loads only after analytics consent. Read at build time. |
| `NEXT_PUBLIC_EXPERIMENTS_WAIT_FOR_CONSENT` | unset | Set to `true` to wait for analytics consent before bucketing ([ADR 4](docs/adr/0004-visitor-id-cookie-and-consent.md)). Read at build time. |
| `GLOBAL_CONFIG` | unset | Global Config (formerly Edge Config) connection string for weight overrides ([ADR 7](docs/adr/0007-weights-from-global-config.md)). `EDGE_CONFIG` also works. Read at request time. |
| `ALLOW_VARIANT_OVERRIDE` | unset | Set to `true` to allow `?variant=` on a production build that is not on Vercel, such as a staging server. Never honored on a Vercel production deployment. Read at request time. |
| `E2E_PORT` | `3210` | Port that Playwright starts `next start` on. The next two ports run a second server with weight overrides and a fake Global Config. |

To see a particular variant locally, delete the `acme_vid` cookie and reload until it changes. The `/<code>` URLs of all five pages are the `/[code]` entries in `.next/prerender-manifest.json` after a build.

## Deploying

### Vercel

1. Import the repository at [vercel.com/new](https://vercel.com/new). Vercel detects Next.js, pnpm (from `packageManager`) and Node.js 26 (from `engines`), so the build settings need no changes.
2. Under **Settings → Environment Variables**, add `FLAGS_SECRET` for Production and Preview. Generate it with the command in `.env.example`.
3. Optional:
   - `NEXT_PUBLIC_GTM_ID` sends events to GA4 through Tag Manager ([docs/analytics.md](docs/analytics.md)). It is read at build time, so redeploy after setting it.
   - Connect a Global Config store under **Storage**. Vercel sets `GLOBAL_CONFIG` for the project, and an `experiment-weights` item then overrides the weights ([ADR 7](docs/adr/0007-weights-from-global-config.md)).
4. Deploy. `?variant=` works on preview deployments and never on production. On preview deployments, Flags Explorer in the Vercel Toolbar lists the flags, using `FLAGS_SECRET` to verify access.

### Self-hosting

Run `pnpm build` and `pnpm start` with the same `FLAGS_SECRET` in both. If a CDN sits in front of the server, it must not cache `/`, because the proxy picks a different page for each visitor at that URL ([ADR 3](docs/adr/0003-precompute-variants-in-the-proxy.md)). The `/<code>` pages can be cached.

## Tests and CI

| Command | What it runs |
| --- | --- |
| `pnpm typecheck` | `next typegen`, then `tsc --noEmit` in strict mode |
| `pnpm lint` | ESLint (flat config) with `eslint-config-next` and `jsx-a11y`; warnings fail the run |
| `pnpm test` | Vitest: logic tests in Node and component tests in jsdom with Testing Library |
| `pnpm build` | Production build |
| `pnpm test:e2e` | Playwright against `next start`; run `pnpm build` first |
| `pnpm srm <export.csv>` | Sample ratio mismatch check on a GA4 export (see [docs/reading-results.md](docs/reading-results.md)) |

Tests worth knowing about:

- **SRM** (`lib/srm.test.ts`, `scripts/srm-check.test.ts`): p-values against standard chi-square table values, GA4 CSV parsing, and the script's exit codes on a balanced and a skewed example export.
- **Distribution** (`lib/bucketing.test.ts`): 2,000 fixed visitor IDs split within four standard deviations of the weights for 50/50, 70/20/10 and 90/10. Changing 50/50 to 60/40 moves only visitors from B to A.
- **Sticky** (`e2e/experiments.spec.ts`): a new visitor sees the same headline and CTA layout across 10 reloads, and keeps the same cookie.
- **Every combination** (`e2e/experiments.spec.ts`): each of the four combinations is in the initial HTML and passes axe.
- **Static** (`e2e/static.spec.ts`): every permutation is complete static output in the build, and `/` returns one of them byte for byte from cache.
- **Consent** (`e2e/analytics.spec.ts`): no `dataLayer` push, no Google request and no `_ga` cookie before consent or after rejecting. Allowing analytics sends each exposure once per session and loads Tag Manager.
- **QA** (`e2e/qa.spec.ts`): `?variant=` and a Flags Explorer override force variants and send no analytics events, and the discovery endpoint rejects requests without an access proof.
- **Weight overrides** (`lib/weights.test.ts`, `lib/weight-source.test.ts`, `e2e/weights.spec.ts`): overrides that name the wrong variants or bad weights are ignored, a failed or slow read falls back to `experiments.ts`, and a second server reading a fake Global Config puts every visitor in the overridden variants.
- **No flicker** (`e2e/experiments.spec.ts`): each combination loads with no layout shift, while the consent banner appears.

Every Playwright test fails if the page logs a console error or throws an uncaught exception.

[CI](.github/workflows/ci.yml) runs on every pull request and on pushes to `main`, in two parallel jobs: typecheck, lint and unit tests; then build and Playwright. The build job generates a fresh `FLAGS_SECRET` for each run. The Playwright HTML report is uploaded as a workflow artifact.

## How it was built

The repository was built in five phases, each tracked in an issue:

1. [Scaffold, CI and static landing page](https://github.com/adam-sch/nextjs-static-ab-testing/issues/1)
2. [Flags, precompute, proxy rewrite and permutations](https://github.com/adam-sch/nextjs-static-ab-testing/issues/2)
3. [Consent, exposure events and GA4/GTM docs](https://github.com/adam-sch/nextjs-static-ab-testing/issues/3)
4. [QA overrides, bot handling, holdout and SRM check](https://github.com/adam-sch/nextjs-static-ab-testing/issues/4)
5. [README and request-flow diagram](https://github.com/adam-sch/nextjs-static-ab-testing/issues/5)

## What I'd do next

- **Deploy it and measure.** Put it on Vercel, check that `/` is served from the edge cache in every region, and measure Core Web Vitals from real visits for each variant.
- **Stop experiments outside the code.** Weights already come from Global Config. Moving status there too would need the browser to learn whether an experiment is running from the page itself, for example as another precomputed value, so that exposures stay accurate.
- **Sequential testing.** Replace the fixed-horizon reading in [docs/reading-results.md](docs/reading-results.md) with a sequential test, so results can be checked while an experiment runs without inflating false positives.
- **Per-visitor analysis.** Export GA4 to BigQuery and analyze conversions per visitor rather than per event, including the holdout comparison.

## About the demo content

Acme Cloud and every company in the logo strip are fictional. The logos, product details and console illustration are sample content, not real customers or data.

## License

[MIT](LICENSE)
