# 2. Self-host fonts with next/font/local

- Status: Accepted
- Date: 2026-12-04

## Context

The design uses Outfit (display), Inter (headings) and Lato (body). `next/font/google` downloads the font files from Google Fonts during `next build`. If the build machine cannot reach Google Fonts, the build fails; this happened in a network-restricted build environment while setting the project up.

## Decision

Install the Fontsource packages (`@fontsource-variable/outfit`, `@fontsource-variable/inter`, `@fontsource/lato`) and load their Latin `woff2` files with `next/font/local` in `lib/fonts.ts`.

## Consequences

- Builds only need the npm registry. Font versions are pinned in the lockfile like any other dependency.
- `next/font` still self-hosts the files, preloads them and generates size-adjusted fallback fonts to limit layout shift.
- Only the Latin subset is loaded. Other scripts would need their files added to `lib/fonts.ts`.
- Switching to `next/font/google` is a change to `lib/fonts.ts` only, if build machines can always reach Google Fonts.
