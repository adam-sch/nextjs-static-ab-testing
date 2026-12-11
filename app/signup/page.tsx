import type { Metadata } from "next";
import { ButtonLink } from "@/components/button-link";

export const ensureStatic = "navigation";

export const metadata: Metadata = {
  title: "Start your free trial",
};

/** Placeholder destination for the landing page's calls to action. */
export default function SignupPage() {
  return (
    <main id="main" className="flex-1 bg-band">
      <div className="mx-auto flex max-w-2xl flex-col items-start gap-6 px-6 py-24">
        <h1 className="font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
          Sign-up isn&apos;t part of this demo
        </h1>
        <p className="text-lg leading-relaxed text-muted">
          Acme Cloud is a fictional product. This page gives the landing page&apos;s
          calls to action a real destination, so clicks can be measured.
        </p>
        <ButtonLink href="/">Back to the landing page</ButtonLink>
      </div>
    </main>
  );
}
