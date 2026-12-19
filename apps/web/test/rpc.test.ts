import { describe, expect, it } from "vitest";
import { rpcUrls, MONAD_TESTNET_FALLBACKS } from "../lib/server/rpcUrls";

describe("rpcUrls", () => {
  it("keeps the configured endpoint first and adds the public testnet fallbacks", () => {
    const urls = rpcUrls(10143, "https://testnet-rpc.monad.xyz");
    expect(urls[0]).toBe("https://testnet-rpc.monad.xyz");
    for (const u of MONAD_TESTNET_FALLBACKS) expect(urls).toContain(u);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("splits a comma-separated list, trims it and drops duplicates", () => {
    expect(rpcUrls(10143, " https://a.example , https://b.example,,https://a.example ").slice(0, 2))
      .toEqual(["https://a.example", "https://b.example"]);
  });

  it("never treats the whole comma list as one URL", () => {
    expect(rpcUrls(10143, "https://a.example,https://b.example").some((u) => u.includes(","))).toBe(false);
  });

  it("adds no public fallbacks to a local Anvil chain", () => {
    expect(rpcUrls(31337, "http://127.0.0.1:8545")).toEqual(["http://127.0.0.1:8545"]);
  });
});
