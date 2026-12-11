import type { CtaGroupProps } from "@/components/cta-group";
import { CtaBand } from "@/components/cta-band";
import { FeatureGrid } from "@/components/feature-grid";
import { Hero } from "@/components/hero";
import type { HeroHeadlineProps } from "@/components/hero-headline";
import { LogoStrip } from "@/components/logo-strip";
import {
  ctaBand,
  featureGrid,
  features,
  heroImage,
  logoStrip,
  logos,
} from "@/content/landing";

export type LandingPageProps = {
  /** Hero copy for the visitor's hero headline variant. */
  heroHeadline: HeroHeadlineProps;
  /** Hero calls to action for the visitor's CTA layout variant. */
  heroCta: CtaGroupProps;
};

/**
 * The Acme Cloud landing page. The parts under experiment arrive as props,
 * so each prerendered combination of variants renders from the same markup.
 */
export function LandingPage({ heroHeadline, heroCta }: LandingPageProps) {
  return (
    <main id="main" className="flex-1">
      <Hero headline={heroHeadline} cta={heroCta} image={heroImage} />
      <LogoStrip heading={logoStrip.heading} note={logoStrip.note} logos={logos} />
      <FeatureGrid
        heading={featureGrid.heading}
        intro={featureGrid.intro}
        features={features}
      />
      <CtaBand heading={ctaBand.heading} body={ctaBand.body} cta={ctaBand.cta} />
    </main>
  );
}
