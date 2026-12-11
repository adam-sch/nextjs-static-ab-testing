import Image from "next/image";
import { CtaGroup, type CtaGroupProps } from "@/components/cta-group";
import { HeroHeadline, type HeroHeadlineProps } from "@/components/hero-headline";

export type HeroProps = {
  headline: HeroHeadlineProps;
  cta: CtaGroupProps;
  image: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
};

/**
 * The hero section. The headline and CTA area are passed in as props, so a
 * page can choose which copy and which CTA layout to render.
 */
export function Hero({ headline, cta, image }: HeroProps) {
  const headingId = headline.id ?? "hero-heading";

  return (
    <section aria-labelledby={headingId} className="bg-band">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 sm:py-20 lg:grid-cols-2 lg:py-24">
        <div className="flex flex-col gap-8">
          <HeroHeadline {...headline} id={headingId} />
          <CtaGroup {...cta} />
        </div>
        <Image
          src={image.src}
          alt={image.alt}
          width={image.width}
          height={image.height}
          sizes="(min-width: 1152px) 528px, (min-width: 1024px) 50vw, 100vw"
          loading="eager"
          fetchPriority="high"
          className="h-auto w-full"
        />
      </div>
    </section>
  );
}
