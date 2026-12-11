# nextjs-static-ab-testing

[![CI](https://github.com/adam-sch/nextjs-static-ab-testing/actions/workflows/ci.yml/badge.svg)](https://github.com/adam-sch/nextjs-static-ab-testing/actions/workflows/ci.yml)

A/B testing on statically rendered Next.js marketing pages: variants that are prerendered and cached, so visitors get no flicker and no extra server work.

This repository is being built in phases. Phase 1, a fully static landing page for a fictional product called **Acme Cloud**, is in place. Experiments start in Phase 2; see the [roadmap](#roadmap).

## What it demonstrates

- **A marketing page that stays static.** Next.js 16 App Router with Cache Components, and `ensureStatic = "navigation"` on each page, so the build fails if anything starts rendering per request.
- **Tests that prove it.** Playwright checks the prerender manifest, that the server returns the prerendered HTML byte for byte, and the cache headers.
- **Components ready for variants.** The hero headline and the CTA area (one or two buttons) are driven entirely by props, so an experiment only has to choose which props to pass.
- **Accessibility, checked in CI.** axe (WCAG 2.2 A/AA and best-practice rules) on every route at desktop and phone widths, a tested skip link and focus ring, the full `jsx-a11y` recommended lint rules, and a palette whose text colors meet AA contrast.
- **Performance basics.** Every section is a Server Component. Fonts are self-hosted through `next/font` with fallback metrics, and the hero image goes through `next/image` with a responsive `srcset`.
- **CI on every pull request.** Typecheck, lint, unit tests, production build and Playwright.

## Architecture

### Request flow today

Every request for a page is answered with HTML generated at build time.

```mermaid
flowchart LR
  subgraph build["next build"]
    page["app/page.tsx<br/>ensureStatic = 'navigation'"] --> html[("Prerendered HTML<br/>.next/server/app/index.html")]
  end
  browser["Browser"] -->|"GET /"| server["next start or CDN"]
  server -->|"x-nextjs-cache: HIT"| html
```

### Request flow with experiments (Phase 2)

Experiments are not part of the code yet. The plan is to keep the page static by choosing the variant before the page renders:

1. `proxy.ts` reads or sets a visitor ID cookie.
2. It buckets the visitor into each running experiment and encodes the result into a short code.
3. It rewrites the request to a route for that code, such as `/[code]`.
4. Every combination of variants is prerendered at build time, so the rewritten request is still served from cache.

Tracking: [Phase 2 issue](https://github.com/adam-sch/nextjs-static-ab-testing/issues/2).

### Key decisions

- [ADR 1: Serve the landing page as fully static output](docs/adr/0001-fully-static-landing-page.md)
- [ADR 2: Self-host fonts with next/font/local](docs/adr/0002-self-hosted-fonts.md)

### Project layout

| Path | What it holds |
| --- | --- |
| `app/` | Routes: the landing page (`/`) and a placeholder sign-up page (`/signup`) that the CTAs point to |
| `components/` | Page sections and the prop-driven `HeroHeadline`, `CtaGroup` and `ButtonLink` |
| `content/landing.ts` | Typed copy and sample data for the page |
| `lib/` | Font setup and small helpers |
| `e2e/` | Playwright specs and shared fixtures |
| `docs/adr/` | Architecture decision records |

## Running it locally

Requirements: Node.js 26, the current LTS (see `.nvmrc`), and pnpm 10 (pinned in `package.json` under `packageManager`). Node.js 25 and later no longer bundle Corepack, so install it first: `npm install -g corepack && corepack enable`.

```bash
pnpm install
pnpm dev        # http://localhost:3000
```

No environment variables are needed for the app at this stage. The Playwright suite reads one optional variable:

| Variable | Default | Used by |
| --- | --- | --- |
| `E2E_PORT` | `3210` | Port that Playwright starts `next start` on |

## Tests and CI

| Command | What it runs |
| --- | --- |
| `pnpm typecheck` | `next typegen`, then `tsc --noEmit` in strict mode |
| `pnpm lint` | ESLint (flat config) with `eslint-config-next` and `jsx-a11y`; warnings fail the run |
| `pnpm test` | Vitest: logic tests in Node and component tests in jsdom with Testing Library |
| `pnpm build` | Production build |
| `pnpm test:e2e` | Playwright against `next start`; run `pnpm build` first |

Every Playwright test fails if the page logs a console error or throws an uncaught exception.

[CI](.github/workflows/ci.yml) runs on every pull request and on pushes to `main`, in two parallel jobs: typecheck, lint and unit tests; then build and Playwright. The Playwright HTML report is uploaded as a workflow artifact.

## Roadmap

1. [Phase 1: Scaffold, CI and static landing page](https://github.com/adam-sch/nextjs-static-ab-testing/issues/1)
2. [Phase 2: Flags, precompute, proxy rewrite and permutations](https://github.com/adam-sch/nextjs-static-ab-testing/issues/2)
3. [Phase 3: Consent, exposure events and GA4/GTM docs](https://github.com/adam-sch/nextjs-static-ab-testing/issues/3)
4. [Phase 4: QA overrides, bot handling, holdout and SRM check](https://github.com/adam-sch/nextjs-static-ab-testing/issues/4)
5. [Phase 5: README and request-flow diagram](https://github.com/adam-sch/nextjs-static-ab-testing/issues/5)

## About the demo content

Acme Cloud and every company in the logo strip are fictional. The logos, product details and console illustration are sample content, not real customers or data.

## License

[MIT](LICENSE)
