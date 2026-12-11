import { createFlagsDiscoveryEndpoint, getProviderData } from "flags/next";
import { ctaLayoutFlag, heroHeadlineFlag, holdoutFlag } from "@/flags";

/**
 * Lists the flags for Flags Explorer in the Vercel Toolbar, so QA can force
 * variants from the toolbar. Requests must carry an access proof signed with
 * FLAGS_SECRET (the toolbar sends one); anything else gets a 401.
 */
export const GET = createFlagsDiscoveryEndpoint(() =>
  getProviderData({ heroHeadlineFlag, ctaLayoutFlag, holdoutFlag }),
);
