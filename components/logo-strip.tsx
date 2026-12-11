import Image from "next/image";
import type { Logo } from "@/content/landing";

export type LogoStripProps = {
  heading: string;
  /** Visible note that marks the logos as sample content. */
  note: string;
  logos: readonly Logo[];
};

export function LogoStrip({ heading, note, logos }: LogoStripProps) {
  return (
    <section
      id="customers"
      aria-labelledby="customers-heading"
      className="border-b border-rule"
    >
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-6 py-12">
        <div className="text-center">
          <h2
            id="customers-heading"
            className="font-heading text-base font-semibold text-ink"
          >
            {heading}
          </h2>
          <p className="mt-1 text-sm text-muted">{note}</p>
        </div>
        <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-6">
          {logos.map((logo) => (
            <li key={logo.name}>
              <Image
                src={logo.src}
                alt={logo.name}
                width={logo.width}
                height={logo.height}
                className="h-8 w-auto"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
