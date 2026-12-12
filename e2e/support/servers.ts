// Ports and settings shared by playwright.config.ts and the specs.

/** The main server: `next start` with the weights in experiments.ts. */
export const port = Number(process.env.E2E_PORT ?? 3210);

/** A second `next start` that reads weight overrides from a fake Global Config. */
export const weightsPort = port + 1;

/** The fake Global Config server (e2e/support/fake-global-config.ts). */
export const globalConfigPort = port + 2;

/**
 * What the fake Global Config serves as the `experiment-weights` item: every
 * visitor in the experiments gets headline B and two buttons.
 */
export const weightOverrides = {
  "hero-headline": { a: 0, b: 100 },
  "cta-layout": { "two-buttons": 100, "one-button": 0 },
};
