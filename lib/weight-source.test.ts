import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@vercel/global-config", () => ({
  createClient: vi.fn(() => ({ get })),
}));

const { createClient } = await import("@vercel/global-config");
const { WEIGHTS_ITEM_KEY, WEIGHTS_TIMEOUT_MS, loadWeightOverrides } = await import(
  "@/lib/weight-source"
);

const connection = "https://global-config.example/ecfg_test?token=test";

describe("loadWeightOverrides", () => {
  beforeEach(() => {
    get.mockReset();
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("reads nothing without a connection string", async () => {
    await expect(loadWeightOverrides("")).resolves.toBeUndefined();
    expect(get).not.toHaveBeenCalled();
  });

  it("returns the stored overrides", async () => {
    const stored = { "hero-headline": { a: 90, b: 10 } };
    get.mockResolvedValue(stored);
    await expect(loadWeightOverrides(connection)).resolves.toEqual(stored);
    expect(get).toHaveBeenCalledWith(WEIGHTS_ITEM_KEY);
  });

  it("reuses one client per connection string", async () => {
    get.mockResolvedValue(undefined);
    await loadWeightOverrides(`${connection}&reuse`);
    await loadWeightOverrides(`${connection}&reuse`);
    const calls = vi.mocked(createClient).mock.calls.filter(([value]) => value?.endsWith("&reuse"));
    expect(calls).toHaveLength(1);
  });

  it("returns nothing when the item is missing", async () => {
    get.mockResolvedValue(undefined);
    await expect(loadWeightOverrides(connection)).resolves.toBeUndefined();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it("ignores a malformed item and says why", async () => {
    get.mockResolvedValue({ "hero-headline": "90/10" });
    await expect(loadWeightOverrides(connection)).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it("falls back when the read fails", async () => {
    get.mockRejectedValue(new Error("network error"));
    await expect(loadWeightOverrides(connection)).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it("falls back when the read is slower than the timeout", async () => {
    vi.useFakeTimers();
    get.mockReturnValue(new Promise(() => {}));
    const result = loadWeightOverrides(connection);
    await vi.advanceTimersByTimeAsync(WEIGHTS_TIMEOUT_MS);
    await expect(result).resolves.toBeUndefined();
  });
});
