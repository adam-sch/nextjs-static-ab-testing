export type HeroHeadlineProps = {
  /** Short label above the headline. */
  eyebrow?: string;
  headline: string;
  subhead: string;
  /** id of the h1, so the hero section can point aria-labelledby at it. */
  id?: string;
};

/** The hero's eyebrow, h1 and supporting line, driven entirely by props. */
export function HeroHeadline({
  eyebrow,
  headline,
  subhead,
  id = "hero-heading",
}: HeroHeadlineProps) {
  return (
    <div className="flex flex-col gap-5">
      {eyebrow ? (
        <p className="inline-flex items-center gap-2 font-heading text-sm font-semibold tracking-wider text-ink uppercase">
          <span aria-hidden="true" className="size-2 rounded-full bg-highlight" />
          {eyebrow}
        </p>
      ) : null}
      <h1
        id={id}
        className="font-display text-4xl leading-tight font-semibold tracking-tight text-ink sm:text-5xl lg:text-6xl"
      >
        {headline}
      </h1>
      <p className="max-w-xl text-lg leading-relaxed text-muted sm:text-xl">
        {subhead}
      </p>
    </div>
  );
}
