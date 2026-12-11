"use client";

import { useEffect, useRef, useState } from "react";
import { onOpenConsentSettings, setConsent, useConsent } from "@/lib/consent-store";

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-full border-2 border-accent px-5 py-2 font-heading text-sm font-semibold motion-safe:transition-[color,background-color]";

/**
 * Asks whether the page may load analytics. It appears after hydration
 * (the page is prerendered, so only the browser can read the choice), as a
 * fixed panel that covers part of the page instead of pushing it around, so
 * it causes no layout shift.
 *
 * Accepting and rejecting are equally easy: same size, same place, one click.
 */
export function ConsentBanner() {
  const consent = useConsent();
  const [reopened, setReopened] = useState(false);
  const firstButton = useRef<HTMLButtonElement>(null);

  useEffect(
    () =>
      onOpenConsentSettings(() => {
        setReopened(true);
        // Opened on request, so move focus there. On a first visit the
        // banner does not take focus away from the page.
        requestAnimationFrame(() => firstButton.current?.focus());
      }),
    [],
  );

  if (consent === undefined || (consent !== "unset" && !reopened)) return null;

  const choose = (choice: "analytics" | "necessary") => {
    setConsent(choice);
    setReopened(false);
  };

  return (
    <section
      aria-labelledby="consent-heading"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-rule bg-white shadow-[0_-4px_24px_rgb(0_0_0/0.08)]"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-5 md:flex-row md:items-center md:justify-between md:gap-8">
        <div className="flex max-w-3xl flex-col gap-1">
          <h2 id="consent-heading" className="font-heading text-base font-semibold text-ink">
            Cookies on this demo
          </h2>
          <p className="text-sm leading-relaxed text-muted">
            A cookie keeps the version of this page you see the same between
            visits. With your permission, the page also records which version
            you saw and whether you clicked through to sign up, using Google
            Tag Manager and Google Analytics.
            {consent !== "unset" ? (
              <>
                {" "}
                You currently {consent === "granted" ? "allow" : "do not allow"} analytics.
              </>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row">
          <button
            ref={firstButton}
            type="button"
            className={`${buttonClass} bg-accent text-white hover:bg-accent-dark`}
            onClick={() => choose("analytics")}
          >
            Allow analytics
          </button>
          <button
            type="button"
            className={`${buttonClass} bg-accent text-white hover:bg-accent-dark`}
            onClick={() => choose("necessary")}
          >
            Reject analytics
          </button>
        </div>
      </div>
    </section>
  );
}
