import { FeatureIcon } from "@/components/feature-icon";
import type { Feature } from "@/content/landing";

export type FeatureGridProps = {
  heading: string;
  intro: string;
  features: readonly Feature[];
};

export function FeatureGrid({ heading, intro, features }: FeatureGridProps) {
  return (
    <section id="features" aria-labelledby="features-heading">
      <div className="mx-auto max-w-6xl px-6 py-20 sm:py-24">
        <div className="max-w-2xl">
          <h2
            id="features-heading"
            className="font-heading text-3xl font-bold tracking-tight text-ink sm:text-4xl"
          >
            {heading}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-muted">{intro}</p>
        </div>
        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <li
              key={feature.title}
              className="flex flex-col gap-4 rounded-2xl border border-rule bg-white p-6"
            >
              <span className="inline-flex size-12 items-center justify-center rounded-xl bg-band text-accent">
                <FeatureIcon name={feature.icon} />
              </span>
              <h3 className="font-heading text-lg font-semibold text-ink">
                {feature.title}
              </h3>
              <p className="leading-relaxed text-muted">{feature.description}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
