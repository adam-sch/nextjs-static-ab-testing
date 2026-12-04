import Link from "next/link";
import { ButtonLink } from "@/components/button-link";
import { Wordmark } from "@/components/wordmark";

export type NavLink = {
  label: string;
  href: string;
};

export type SiteHeaderProps = {
  links: readonly NavLink[];
  cta: NavLink;
};

export function SiteHeader({ links, cta }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
        <Link href="/" className="rounded-md">
          <Wordmark />
        </Link>
        <nav aria-label="Primary" className="flex items-center gap-6">
          <ul className="hidden items-center gap-6 sm:flex">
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
          </ul>
          <ButtonLink href={cta.href} size="sm">
            {cta.label}
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
