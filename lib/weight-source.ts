import { type GlobalConfigClient, createClient } from "@vercel/global-config";
import { type WeightOverrides, parseWeightOverrides } from "@/lib/weights";

/** The Global Config (formerly Edge Config) item that holds the weight overrides. */
export const WEIGHTS_ITEM_KEY = "experiment-weights";

/** How long a request waits for the overrides before using the weights in experiments.ts. */
export const WEIGHTS_TIMEOUT_MS = 300;

const clients = new Map<string, GlobalConfigClient>();

function clientFor(connectionString: string): GlobalConfigClient {
  let client = clients.get(connectionString);
  if (!client) {
    client = createClient(connectionString);
    clients.set(connectionString, client);
  }
  return client;
}

function timeout(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error(`no answer within ${ms} ms`)), ms).unref?.();
  });
}

/**
 * Reads the weight overrides from Global Config, when a connection string is
 * set. Returns undefined, so experiments.ts decides, when none is set, when
 * the item is missing or malformed, or when the read fails or is slow: a
 * config problem must never stop the page from being served.
 */
export async function loadWeightOverrides(
  connectionString: string | undefined = process.env.GLOBAL_CONFIG ?? process.env.EDGE_CONFIG,
): Promise<WeightOverrides | undefined> {
  if (!connectionString) return undefined;

  try {
    const value = await Promise.race([
      clientFor(connectionString).get(WEIGHTS_ITEM_KEY),
      timeout(WEIGHTS_TIMEOUT_MS),
    ]);
    const { overrides, problem } = parseWeightOverrides(value);
    if (problem) console.warn(`Ignoring ${WEIGHTS_ITEM_KEY}: ${problem}`);
    return overrides;
  } catch (error) {
    console.warn(`Could not read ${WEIGHTS_ITEM_KEY}, using the weights in experiments.ts:`, error);
    return undefined;
  }
}
