"use client";

import { openConsentSettings } from "@/lib/consent-store";

/** Reopens the consent banner so the visitor can change their choice. */
export function CookieSettingsButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={openConsentSettings}>
      Cookie settings
    </button>
  );
}
