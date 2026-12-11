import Link from "next/link";
import { CookieSettingsButton } from "@/components/cookie-settings-button";
import type { NavLink } from "@/components/site-header";
import { Wordmark } from "@/components/wordmark";

export type SiteFooterProps = {
  links: readonly NavLink[];
  disclaimer: string;
};

export function SiteFooter({ links, disclaimer }: SiteFooterProps) {
  return (
    <footer className="border-t border-rule bg-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-12 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex max-w-md flex-col gap-3">
          <Wordmark />
          <p className="text-sm leading-relaxed text-muted">{disclaimer}</p>
        </div>
        <nav aria-label="Footer">
          <ul className="flex flex-col gap-3 sm:items-end">
            {links.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="rounded-sm font-heading text-sm font-medium text-ink underline-offset-4 hover:underline"
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <CookieSettingsButton className="cursor-pointer rounded-sm font-heading text-sm font-medium text-ink underline-offset-4 hover:underline" />
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
