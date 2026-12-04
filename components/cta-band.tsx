import { CtaGroup, type CtaGroupProps } from "@/components/cta-group";

export type CtaBandProps = {
  heading: string;
  body: string;
  cta: CtaGroupProps;
};

/** Full-width closing call to action on the accent colour. */
export function CtaBand({ heading, body, cta }: CtaBandProps) {
  return (
    <section
      id="get-started"
      aria-labelledby="get-started-heading"
      data-surface="accent"
      className="bg-accent"
    >
      <div className="mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 py-20 text-center">
        <h2
          id="get-started-heading"
          className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl"
        >
          {heading}
        </h2>
        <p className="max-w-2xl text-lg leading-relaxed text-band">{body}</p>
        <CtaGroup {...cta} surface="accent" align="center" className="mt-2" />
      </div>
    </section>
  );
}
