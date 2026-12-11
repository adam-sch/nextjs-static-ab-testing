import { ButtonLink, type ButtonSurface } from "@/components/button-link";
import { cx } from "@/lib/cx";

export type CtaLink = {
  label: string;
  href: string;
};

export type CtaGroupProps = {
  primary: CtaLink;
  /** Leave out for a single-button layout. */
  secondary?: CtaLink;
  /** The background the group sits on. */
  surface?: ButtonSurface;
  align?: "start" | "center";
  className?: string;
};

/**
 * One or two calls to action. The layout is decided entirely by props, so a
 * one-button and a two-button version can be rendered from the same
 * component.
 */
export function CtaGroup({
  primary,
  secondary,
  surface = "light",
  align = "start",
  className,
}: CtaGroupProps) {
  return (
    <div
      className={cx(
        "flex flex-col gap-3 sm:flex-row sm:flex-wrap",
        align === "center" && "sm:justify-center",
        className,
      )}
    >
      <ButtonLink href={primary.href} variant="primary" surface={surface}>
        {primary.label}
      </ButtonLink>
      {secondary ? (
        <ButtonLink href={secondary.href} variant="secondary" surface={surface}>
          {secondary.label}
        </ButtonLink>
      ) : null}
    </div>
  );
}
