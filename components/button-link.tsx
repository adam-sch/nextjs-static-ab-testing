import Link from "next/link";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type ButtonVariant = "primary" | "secondary";

/** The background the button sits on, which decides its colours. */
export type ButtonSurface = "light" | "accent";

export type ButtonSize = "sm" | "md";

const base =
  "inline-flex items-center justify-center rounded-full text-center font-heading font-semibold motion-safe:transition-[color,background-color,border-color]";

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-10 px-4 py-2 text-sm",
  md: "min-h-12 px-6 py-3 text-base",
};

// Every text/background pair below meets WCAG AA (4.5:1) in its rest and
// hover states.
const styles: Record<ButtonSurface, Record<ButtonVariant, string>> = {
  light: {
    primary: "bg-accent text-white hover:bg-accent-dark",
    secondary: "border-2 border-accent bg-white text-accent hover:bg-band",
  },
  accent: {
    primary: "bg-highlight text-body hover:bg-highlight-light",
    secondary: "border-2 border-white text-white hover:bg-white/10",
  },
};

export type ButtonLinkProps = {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  surface?: ButtonSurface;
  size?: ButtonSize;
  className?: string;
};

/** A link styled as a button. Internal paths use next/link. */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  surface = "light",
  size = "md",
  className,
}: ButtonLinkProps) {
  const classes = cx(base, sizes[size], styles[surface][variant], className);
  const isInternalPath = href.startsWith("/") && !href.startsWith("//");

  if (isInternalPath) {
    return (
      <Link href={href} className={classes}>
        {children}
      </Link>
    );
  }

  return (
    <a href={href} className={classes}>
      {children}
    </a>
  );
}
