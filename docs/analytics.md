# Analytics: events, Tag Manager and GA4

This page describes the events the site sends, and how to set up Google Tag Manager and Google Analytics 4 to receive them. The repository contains no Tag Manager container or GA4 property; both are configured in Google's tools, following the steps below.

## When anything is sent

Nothing is sent until the visitor chooses **Allow analytics** in the consent banner. Until then:

- nothing is pushed to `window.dataLayer`
- no Google script is loaded and no request goes to a Google domain
- no `_ga` cookie is set

`e2e/analytics.spec.ts` checks all of this by recording every `dataLayer` push and intercepting every Google request.

After the visitor allows analytics, the browser:

1. pushes Consent Mode defaults (everything denied), then grants `analytics_storage` only
2. loads Tag Manager, if `NEXT_PUBLIC_GTM_ID` is set
3. pushes the events below

Tag Manager processes events pushed before it loaded, so nothing is lost while it downloads. If the visitor later rejects analytics from **Cookie settings** in the footer, the site pushes a Consent Mode update that denies `analytics_storage`, deletes the `_ga` cookies, and stops pushing events. Tag Manager is not loaded on later pages.

A browser that has forced a variant, with `?variant=` or Flags Explorer, sends no events for the rest of its session, even with consent. The proxy marks it with the `acme_qa` session cookie. QA visits never reach the results.

[ADR 5](adr/0005-load-tag-manager-only-after-consent.md) explains why Tag Manager is not loaded before consent, even with Consent Mode.

## Events

### `experiment_exposure`

Sent when a visitor sees a variant of a running experiment. It is sent once per session for each experiment and variant pair, and tracked in `sessionStorage`.

| Parameter | Example | Meaning |
| --- | --- | --- |
| `experiment_id` | `hero-headline` | The experiment's `key` in `experiments.ts` |
| `variant_id` | `b` | The variant the visitor saw |

```js
window.dataLayer.push({
  event: "experiment_exposure",
  experiment_id: "hero-headline",
  variant_id: "b",
});
```

The landing page runs two experiments, so a new session usually sends two of these events, plus one for the holdout ([ADR 6](adr/0006-holdout-and-bots.md)):

- visitors in the experiments also send `experiment_id: "holdout"`, `variant_id: "included"`
- held-out visitors send only `experiment_id: "holdout"`, `variant_id: "held-out"` No exposure is sent for an experiment that is not running. With `NEXT_PUBLIC_EXPERIMENTS_WAIT_FOR_CONSENT=true`, none is sent for the page on which the visitor first allows analytics, because that page showed control to a visitor who had not been assigned yet. The next page load is assigned and sends the exposure.

### `sign_up_click`

The primary metric of both experiments. Sent when the visitor clicks any link to `/signup`.

| Parameter | Example | Meaning |
| --- | --- | --- |
| `cta_location` | `hero` | Where the link was: `header`, `hero`, `cta-band`, `footer` or `other` |

## Google Tag Manager setup

In a web container:

1. **Data Layer Variables.** Create three variables of type *Data Layer Variable* (Version 2):

   | Variable name | Data Layer Variable Name |
   | --- | --- |
   | `DLV - experiment_id` | `experiment_id` |
   | `DLV - variant_id` | `variant_id` |
   | `DLV - cta_location` | `cta_location` |

2. **Triggers.** Create two triggers of type *Custom Event*, firing on all custom events with these event names:
   - `CE - experiment_exposure`, event name `experiment_exposure`
   - `CE - sign_up_click`, event name `sign_up_click`
3. **Google tag.** Add a *Google tag* with your GA4 measurement ID (`G-…`), firing on *Initialization - All Pages*. Tag Manager only loads after consent, so this trigger never fires without it.
4. **GA4 event tags.** Add two tags of type *Google Analytics: GA4 Event*, using the same measurement ID:
   - **Exposure:** event name `experiment_exposure`, with event parameters `experiment_id` = `{{DLV - experiment_id}}` and `variant_id` = `{{DLV - variant_id}}`. Trigger: `CE - experiment_exposure`.
   - **Sign-up click:** event name `sign_up_click`, with event parameter `cta_location` = `{{DLV - cta_location}}`. Trigger: `CE - sign_up_click`.
5. **Publish**, then set `NEXT_PUBLIC_GTM_ID` to the container ID (`GTM-…`) and rebuild.

To check the setup, open Tag Manager's **Preview** mode against the site, allow analytics in the banner, and confirm that each `experiment_exposure` and `sign_up_click` event fires its tag with the parameters filled in.

## GA4 setup

1. **Custom dimensions.** In GA4, go to **Admin → Data display → Custom definitions** and create three custom dimensions, all with **Event** scope:

   | Dimension name | Scope | Event parameter |
   | --- | --- | --- |
   | Experiment ID | Event | `experiment_id` |
   | Variant ID | Event | `variant_id` |
   | CTA location | Event | `cta_location` |

   Custom dimensions only collect data from the time they are created, so create them before the experiment starts.
2. **Key event.** Mark `sign_up_click` as a key event (**Admin → Data display → Events**), so it can be counted as a conversion in reports.
3. **Reading results.** GA4 has no built-in report for experiments. Build an exploration that uses *Experiment ID* and *Variant ID* as dimensions and event counts of `experiment_exposure` and `sign_up_click` as metrics, or export the events to BigQuery for analysis.

Count visitors from `experiment_exposure`, not from page views. Only exposed visitors are part of an experiment, and with the consent requirement, only visitors who allowed analytics are counted at all.

## Local development

Without `NEXT_PUBLIC_GTM_ID`, the site pushes the same `dataLayer` events but loads no Tag Manager script. That is the default for local development. To watch the events, allow analytics in the banner and inspect `window.dataLayer` in the browser console.

CI's end-to-end job builds with the made-up container ID `GTM-TEST000`, so the Tag Manager loader is tested. The tests answer the request locally, so nothing reaches Google.
