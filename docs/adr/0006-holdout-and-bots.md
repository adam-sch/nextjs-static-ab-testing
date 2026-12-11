# 6. A global holdout, and control for known bots

- Status: Accepted
- Date: 2026-12-10

## Context

Two groups of requests should not take part in experiments:

- **A holdout.** Each experiment is compared against its own control. That says nothing about the combined effect of everything shipped through experiments, or about whether running experiments has a cost of its own. A small group that never sees any experiment gives a baseline for both.
- **Bots.** Crawlers and link previewers do not convert, and they should index and preview the page that most visitors see. Bucketing them would also add noise to exposure counts if they ever ran the page's scripts.

## Decision

**Holdout.** `experiments.ts` sets `holdout.percentage` (10% in the demo; 0 turns it off).

- `isHeldOut` hashes `holdout:<visitor ID>` with the same SHA-256 bucketing as the experiments. The holdout is independent of every experiment's split, and a held-out visitor stays held out.
- Raising the percentage only adds visitors to the holdout. Nobody already held out leaves it, because the held-out slice grows from 0 upward.
- A held-out visitor sees the control of every experiment. The holdout is a third precomputed flag, so the page knows whether the visitor is held out or merely assigned to control.
- `generatePermutations` gets a filter that drops impossible combinations (held out, but not on every control). The build prerenders 4 + 1 = 5 pages instead of 8.
- With analytics consent, visitors in the experiments report `experiment_exposure { experiment_id: "holdout", variant_id: "included" }` alongside their experiments. Held-out visitors report only `variant_id: "held-out"`. Comparing the two groups on `sign_up_click` measures the combined effect.

**Bots.** The proxy uses Next.js's `userAgent(request).isBot`, which matches known crawlers and link previewers (Googlebot, Bingbot, Slackbot and others) by user agent.

- Bots get no visitor ID and no cookie, and see the control of every experiment, like any visitor who has not been assigned.
- An existing visitor ID cookie is ignored for a bot.

## Consequences

- The experiments run on the 90% of visitors who are not held out, which slows them down by that share. The holdout makes the most sense once several experiments ship over time. It can be set to 0 while traffic is low.
- Changing the holdout's key reassigns everyone in and out of it. Treat that like renaming an experiment.
- User-agent detection only catches bots that identify themselves. Bots that pose as browsers are bucketed like visitors. They rarely give analytics consent or run the page's scripts, so they seldom reach the exposure counts, but they can skew a test. A sample ratio mismatch check on exposures (Phase 4) is the safeguard.
- Search engines see the control. When an experiment ends, ship the winner as the new control so crawlers see it too.
