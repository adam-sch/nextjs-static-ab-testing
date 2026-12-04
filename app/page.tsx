import { CtaBand } from "@/components/cta-band";
import { FeatureGrid } from "@/components/feature-grid";
import { Hero } from "@/components/hero";
import { LogoStrip } from "@/components/logo-strip";
import {
  ctaBand,
  featureGrid,
  features,
  heroCta,
  heroHeadline,
  heroImage,
  logoStrip,
  logos,
} from "@/content/landing";

export default function Home() {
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
