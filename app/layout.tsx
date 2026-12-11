import type { Metadata, Viewport } from "next";
import { Analytics } from "@/components/analytics";
import { ConsentBanner } from "@/components/consent-banner";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { footer, headerCta, navLinks } from "@/content/landing";
import { cx } from "@/lib/cx";
import { inter, lato, outfit } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Acme Cloud | Deploy and scale apps without managing servers",
    template: "%s | Acme Cloud",
  },
  description:
    "Acme Cloud is a fictional cloud platform. This landing page is a demo of static rendering and A/B testing in Next.js.",
};

export const viewport: Viewport = {
  themeColor: "#4e6658",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={cx(outfit.variable, inter.variable, lato.variable, "antialiased")}
    >
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only rounded-md bg-white px-4 py-2 font-heading font-semibold text-ink shadow-lg focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
        >
          Skip to main content
        </a>
        <SiteHeader links={navLinks} cta={headerCta} />
        {children}
        <SiteFooter links={navLinks} disclaimer={footer.disclaimer} />
        <ConsentBanner />
        <Analytics />
      </body>
    </html>
  );
}
