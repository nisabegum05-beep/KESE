import { defineChain, type Chain } from "viem";

export const MONAD_TESTNET_ID = 10143;
export const ANVIL_ID = 31337;

export const monadTestnet = defineChain({
  id: MONAD_TESTNET_ID,
  name: "Monad Testnet",
  nativeCurrency: { name: "Monad", symbol: "MON", decimals: 18 },
  rpcUrls: { default: { http: ["https://testnet-rpc.monad.xyz"] } },
  blockExplorers: { default: { name: "Monadscan", url: "https://testnet.monadscan.com" } },
  contracts: { multicall3: { address: "0xcA11bde05977b3631167028862bE2a173976CA11" } },
  testnet: true,
});

export const anvil = defineChain({
  id: ANVIL_ID,
  name: "Anvil (local)",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
});

export function chainFor(chainId: number, rpcUrl?: string): Chain {
  const base = chainId === MONAD_TESTNET_ID ? monadTestnet : chainId === ANVIL_ID ? anvil : undefined;
  if (!base) throw new Error(`Unsupported chain id ${chainId}`);
  return rpcUrl ? { ...base, rpcUrls: { default: { http: [rpcUrl] } } } : base;
}

/** User-facing network label (Turkish UI). */
export function networkLabel(chainId: number): string {
  if (chainId === MONAD_TESTNET_ID) return "Monad Testnet · 10143";
  if (chainId === ANVIL_ID) return "Yerel ağ (Anvil)";
  return `Zincir ${chainId}`;
}

export function txUrl(chainId: number, hash: string): string | null {
  return chainId === MONAD_TESTNET_ID ? `${monadTestnet.blockExplorers.default.url}/tx/${hash}` : null;
}

export function addressUrl(chainId: number, address: string): string | null {
  return chainId === MONAD_TESTNET_ID ? `${monadTestnet.blockExplorers.default.url}/address/${address}` : null;
}
