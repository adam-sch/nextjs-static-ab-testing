import { useSyncExternalStore } from "react";
import {
  CONSENT_COOKIE,
  type ConsentChoice,
  type ConsentState,
  consentCookieString,
  consentStateFromCookie,
  readCookie,
} from "@/lib/consent";

// Browser-side consent state. The cookie is the source of truth; a window
// event tells every component on the page when it changes.

const CHANGE_EVENT = "acme:consent-change";
const OPEN_SETTINGS_EVENT = "acme:consent-open";

function getSnapshot(): ConsentState {
  return consentStateFromCookie(readCookie(document.cookie, CONSENT_COOKIE));
}

/** The page is prerendered, so there is no consent state on the server. */
function getServerSnapshot(): ConsentState | undefined {
  return undefined;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => window.removeEventListener(CHANGE_EVENT, onChange);
}

/**
 * The visitor's consent state, or undefined during prerendering and
 * hydration, before the cookie can be read.
 */
export function useConsent(): ConsentState | undefined {
  return useSyncExternalStore<ConsentState | undefined>(
    subscribe,
    getSnapshot,
    getServerSnapshot,
  );
}

/** Stores the visitor's choice and tells the page. */
export function setConsent(choice: ConsentChoice) {
  // Written in the browser because the page is static and has no server
  // round trip to set it. proxy.ts reads it on the next request.
  document.cookie = consentCookieString(choice, location.protocol === "https:");
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Asks the consent banner to open, for example from a footer link. */
export function openConsentSettings() {
  window.dispatchEvent(new Event(OPEN_SETTINGS_EVENT));
}

/** Calls `onOpen` whenever something asks for the consent settings. */
export function onOpenConsentSettings(onOpen: () => void) {
  window.addEventListener(OPEN_SETTINGS_EVENT, onOpen);
  return () => window.removeEventListener(OPEN_SETTINGS_EVENT, onOpen);
}
