"use client";

import { useEffect, useRef } from "react";
import {
  analyticsCookieNames,
  ctaLocation,
  gtag,
  parseGtmId,
  pushToDataLayer,
} from "@/lib/analytics";
import { readCookie } from "@/lib/consent";
import { useConsent } from "@/lib/consent-store";
import { QA_COOKIE } from "@/lib/qa-override";

const gtmId = parseGtmId(process.env.NEXT_PUBLIC_GTM_ID);

/** Loads Tag Manager. Called once per page, and only after analytics consent. */
function loadTagManager(containerId: string) {
  // Consent Mode: everything denied by default, then analytics allowed.
  // Advertising stays denied; this site has no advertising tags.
  gtag("consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: "denied",
  });
  gtag("consent", "update", { analytics_storage: "granted" });

  window.dataLayer ??= [];
  window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
  document.head.append(script);
}

/** Removes Google Analytics cookies from this host and its parent domains. */
function removeAnalyticsCookies() {
  const labels = location.hostname.split(".");
  const domains = labels.map((_, index) => labels.slice(index).join("."));
  for (const name of analyticsCookieNames(document.cookie)) {
    const expire = `${name}=; Path=/; Max-Age=0`;
    document.cookie = expire;
    for (const domain of domains) document.cookie = `${expire}; Domain=${domain}`;
  }
}

/**
 * Site-wide analytics, gated on consent. Before the visitor allows
 * analytics, nothing is pushed to the dataLayer and no Google script or
 * request is made. After they allow it:
 *
 * - Tag Manager loads, if NEXT_PUBLIC_GTM_ID is set.
 * - Clicks on links to /signup push a sign_up_click event, the experiments'
 *   primary metric.
 *
 * If the visitor withdraws consent, analytics storage is denied, the GA
 * cookies are removed, and nothing more is pushed. Tag Manager stays out of
 * every later page load.
 */
export function Analytics() {
  const consent = useConsent();
  const tagManagerLoaded = useRef(false);

  useEffect(() => {
    if (consent === "granted" && gtmId && !tagManagerLoaded.current) {
      tagManagerLoaded.current = true;
      loadTagManager(gtmId);
    }
    if (consent === "denied") {
      if (tagManagerLoaded.current) gtag("consent", "update", { analytics_storage: "denied" });
      removeAnalyticsCookies();
    }
  }, [consent]);

  useEffect(() => {
    if (consent !== "granted") return;

    const onClick = (event: MouseEvent) => {
      const link = event.target instanceof Element ? event.target.closest("a[href]") : null;
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href, location.href);
      // QA views with forced variants are not counted.
      if (readCookie(document.cookie, QA_COOKIE)) return;
      if (url.origin === location.origin && url.pathname === "/signup") {
        pushToDataLayer({ event: "sign_up_click", cta_location: ctaLocation(link) });
      }
    };

    // Capture phase, so the event is pushed before client-side navigation.
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [consent]);

  return null;
}
