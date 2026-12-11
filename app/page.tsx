import { LandingPage } from "@/components/landing-page";
import { heroCta, heroHeadline } from "@/content/landing";

// The landing page must be served from static output on every request and
// navigation. The build fails if anything in this route (page or layouts)
// reads request data such as cookies() or headers(), or does uncached work.
export const ensureStatic = "navigation";

/** The control of every experiment, until proxy.ts routes "/" to a variant. */
export default function Home() {
  return <LandingPage heroHeadline={heroHeadline} heroCta={heroCta} />;
}
