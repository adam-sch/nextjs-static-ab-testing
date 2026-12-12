# Reading experiment results

This repository shows how to run experiments on a static marketing page. It has no real traffic and no results. This guide covers how to read results once a site like this one has them, and where they can mislead.

## What you are measuring

- **Who is in the experiment:** visitors with an `experiment_exposure` event. Count exposures, not page views. Only exposed visitors were assigned a variant, and with the consent requirement, only visitors who allowed analytics are counted ([ADR 5](adr/0005-load-tag-manager-only-after-consent.md)).
- **The primary metric:** `sign_up_click`, as set in `experiments.ts`. Decide the primary metric before the experiment starts, and judge the experiment on it. Other metrics can explain a result, but picking whichever one moved after the fact finds effects that are not there.
- **The unit:** exposures are sent once per session, so the natural unit is the session. A visitor who comes back in a new session sees the same variant and is counted again. For a per-visitor analysis, export the data (for example to BigQuery) and deduplicate by GA4's client ID.
- **Weight changes:** if the weights changed while the experiment ran ([ADR 7](adr/0007-weights-from-global-config.md)), some visitors moved from one variant to another. Run the SRM check against the weights for the period you analyze, and analyze one period at a time.

## Before you start: sample size

Decide in advance how many exposed visitors each variant needs, and run until you have them.

The usual approximation for comparing two conversion rates, per variant:

```
n = (z_{1-α/2} + z_{1-β})² × (p₁(1 − p₁) + p₂(1 − p₂)) / (p₂ − p₁)²
```

- `p₁` is the baseline conversion rate, and `p₂` the rate you want to be able to detect. The difference is the minimum detectable effect.
- `α` is the false-positive rate you accept (usually 0.05, so `z = 1.96`).
- `1 − β` is the power, the chance of detecting a real effect of that size (usually 0.8, so `z = 0.84`).

As an illustration only, with assumed numbers rather than data from any site: with a 4% baseline, detecting a rise to 5% needs about **6,743 visitors per variant**. Detecting a rise to 4.4% needs about **39,473**. Smaller effects need many more visitors, roughly four times as many for half the effect. If the traffic can't reach the number in a reasonable time, test a bolder change rather than running a test that can't detect anything.

The holdout ([ADR 6](adr/0006-holdout-and-bots.md)) takes 10% of visitors out of every experiment, so each experiment gets 90% of the traffic. Account for that when estimating how long a test will run.

## While it runs: check the split first

Before reading any metric, check that the visitors split the way the weights say. A **sample ratio mismatch** (SRM) means something is excluding or double-counting visitors in one variant. Any comparison of the variants is then untrustworthy, however good it looks.

Export the exposure counts from a GA4 exploration with **Experiment ID** and **Variant ID** as rows and **Event count** as the value (File → Download → CSV), then run:

```bash
pnpm srm path/to/export.csv
pnpm srm path/to/export.csv --experiment cta-layout --threshold 0.001
```

The script runs a chi-square goodness-of-fit test of the counts against the weights in `experiments.ts`, including the holdout's split. It exits with 1 when any experiment has p below the threshold. The default threshold is 0.001 rather than 0.05, because a mismatch check is run often and should only fire on real problems.

Common causes of a mismatch in this setup:

- **A CDN in front of a self-hosted deployment caching `/`.** Everyone then gets one visitor's variants ([ADR 3](adr/0003-precompute-variants-in-the-proxy.md)).
- **Exposure only after hydration.** A variant that loads or hydrates more slowly loses more visitors before the event fires.
- **Bots that pose as browsers** and are bucketed like visitors ([ADR 6](adr/0006-holdout-and-bots.md)).
- **A weight change during the test** ([ADR 4](adr/0004-visitor-id-cookie-and-consent.md)), or a renamed experiment key.
- **Consent prompts that behave differently per variant**, for example a variant whose layout changes whether visitors see or answer the banner.

`scripts/fixtures/` holds two made-up exports, one balanced and one with a deliberate mismatch. The script's tests use them.

## Don't stop early

A p-value is valid only for the sample size chosen in advance. Checking results every day and stopping the first time p drops below 0.05 makes a false positive far more likely than 5%. Random noise crosses the line at some point in most long-enough runs.

- Run to the planned sample size, in whole weeks, so weekday and weekend visitors are both represented.
- If you need to look early, use a method designed for it (sequential testing, or a Bayesian analysis with a stopping rule set in advance) rather than repeated fixed-sample tests.
- Stopping early for a large, clearly harmful effect is reasonable. Stopping early for a win is how false wins get shipped.

## When a result is just noise

- **Look at the confidence interval, not just the p-value.** An interval for the lift from −2% to +9% says the data cannot tell a small loss from a large gain, even if the point estimate looks good.
- **Two experiments and several metrics mean several chances to be fooled.** At α = 0.05, roughly one in twenty comparisons of variants with no real difference comes out "significant". Correct for multiple comparisons, or trust only the pre-registered primary metric.
- **Novelty fades.** Returning visitors may react to a change because it is new. Compare the first and second halves of the test before trusting a lift.
- **Concurrent experiments.** The two experiments are bucketed independently, so each is balanced across the other's variants. If you suspect the headline and CTA layout interact, compare all four combinations, which needs much more traffic.
- **Holdout comparisons** (`holdout: included` against `held-out`) measure the combined effect of all experiments. The holdout is small, so expect wide intervals, and read it over months, not one test.

## What this demo can and can't show

It can show:

- that visitors are bucketed deterministically and stay in their variant (unit and Playwright tests)
- that every variant is served as static, cached HTML with no flicker or layout shift
- that no analytics event or Google request happens before consent, or in a QA session
- that the split of 2,000 simulated visitors matches the weights, and that the SRM check flags a skewed export

It can't show:

- **Whether either variant is better.** Acme Cloud is fictional, there are no visitors, and the variant copy was written for the demo. No result in this repository is a real measurement.
- **GA4's behavior with real traffic.** That includes data thresholds and sampling in explorations, processing delays, and consent-mode effects on reported numbers.
- **Behavior across devices.** The visitor ID is per browser, so one person on two devices can see both variants.
