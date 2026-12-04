import localFont from "next/font/local";

// The font files come from the Fontsource npm packages and are self-hosted
// through next/font/local. The build never contacts a font CDN, and the
// generated fallback metrics keep layout shift low while the fonts load.

/** Display text: the hero headline and the wordmark. */
export const outfit = localFont({
  src: "../node_modules/@fontsource-variable/outfit/files/outfit-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-outfit",
  display: "swap",
});

/** Section and card headings. */
export const inter = localFont({
  src: "../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

/** Body copy. */
export const lato = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/lato/files/lato-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource/lato/files/lato-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-lato",
  display: "swap",
});
