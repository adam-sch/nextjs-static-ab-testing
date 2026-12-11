import type { CtaGroupProps } from "@/components/cta-group";
import type { HeroHeadlineProps } from "@/components/hero-headline";
import type { CtaLayoutVariant, HeroHeadlineVariant } from "@/experiments";

// Copy and sample data for the Acme Cloud landing page. Acme Cloud and every
// company named here are fictional.

export const signupHref = "/signup";

/** Hero copy for each variant of the hero headline experiment. */
export const heroHeadlineVariants = {
  a: {
    eyebrow: "Cloud platform for product teams",
    headline: "Ship web apps without managing servers",
    subhead:
      "Acme Cloud builds and deploys your app on every push, gives each pull request its own preview, and puts logs, metrics and costs in one dashboard.",
  },
  b: {
    eyebrow: "Cloud platform for product teams",
    headline: "Push your code. Acme Cloud runs it.",
    subhead:
      "Acme Cloud builds and deploys your app on every push, gives each pull request its own preview, and puts logs, metrics and costs in one dashboard.",
  },
} satisfies Record<HeroHeadlineVariant, HeroHeadlineProps>;

/** Hero calls to action for each variant of the CTA layout experiment. */
export const heroCtaVariants = {
  "two-buttons": {
    primary: { label: "Start free trial", href: signupHref },
    secondary: { label: "Explore features", href: "/#features" },
  },
  "one-button": {
    primary: { label: "Start free trial", href: signupHref },
  },
} satisfies Record<CtaLayoutVariant, CtaGroupProps>;

/** The control copy: what visitors see when no experiment applies. */
export const heroHeadline = heroHeadlineVariants.a;
export const heroCta = heroCtaVariants["two-buttons"];

export const heroImage = {
  src: "/images/hero-console.png",
  alt: "Illustration of the Acme Cloud console: a request chart, recent deployments and response times for a sample project.",
  width: 1280,
  height: 960,
} as const;

export type Logo = {
  name: string;
  src: string;
  width: number;
  height: number;
};

/** Fictional companies, shown as sample content in the logo strip. */
export const logos: readonly Logo[] = [
  { name: "Brindlebyte", src: "/logos/brindlebyte.svg", width: 169, height: 40 },
  { name: "Fernhollow", src: "/logos/fernhollow.svg", width: 165, height: 40 },
  { name: "Nimbusfold", src: "/logos/nimbusfold.svg", width: 162, height: 40 },
  { name: "Quillmark", src: "/logos/quillmark.svg", width: 142, height: 40 },
  { name: "Sablewing", src: "/logos/sablewing.svg", width: 172, height: 40 },
  { name: "Tallgrass", src: "/logos/tallgrass.svg", width: 145, height: 40 },
];

export type FeatureIcon =
  | "deploy"
  | "preview"
  | "database"
  | "cache"
  | "observability"
  | "access";

export type Feature = {
  icon: FeatureIcon;
  title: string;
  description: string;
};

export const features: readonly Feature[] = [
  {
    icon: "deploy",
    title: "Deploy from git",
    description:
      "Push a branch and Acme Cloud builds and ships it. Roll back to any earlier build in one step.",
  },
  {
    icon: "preview",
    title: "Preview every pull request",
    description:
      "Each pull request gets its own URL, so reviewers can try a change before it merges.",
  },
  {
    icon: "database",
    title: "Managed Postgres",
    description:
      "Create a database next to your app, with automated backups and point-in-time restore.",
  },
  {
    icon: "cache",
    title: "Caching close to visitors",
    description:
      "Static pages and assets are cached near your visitors and refreshed on every deploy.",
  },
  {
    icon: "observability",
    title: "Logs and metrics in one place",
    description:
      "Search logs, follow traces and set alerts for every service from the same dashboard.",
  },
  {
    icon: "access",
    title: "Access controls",
    description:
      "Single sign-on, role-based permissions and an audit log of who changed what.",
  },
];

export const ctaBand = {
  heading: "Try Acme Cloud on your next project",
  body: "Start on the free tier and add capacity when you need it. No credit card required.",
  cta: {
    primary: { label: "Create your account", href: signupHref },
  } satisfies CtaGroupProps,
};

export const navLinks = [
  { label: "Features", href: "/#features" },
  { label: "Customers", href: "/#customers" },
  { label: "Get started", href: "/#get-started" },
] as const;

export const headerCta = { label: "Start free trial", href: signupHref };

export const logoStrip = {
  heading: "Teams building on Acme Cloud",
  note: "Sample logos. These companies are fictional.",
};

export const featureGrid = {
  heading: "Everything you need to ship and run your app",
  intro:
    "From the first deploy to the on-call page, the tools your team needs come with the platform.",
};

export const footer = {
  disclaimer:
    "Acme Cloud is a fictional product. This page is a demo of static rendering and A/B testing in Next.js, and its logos and product details are sample content.",
};
