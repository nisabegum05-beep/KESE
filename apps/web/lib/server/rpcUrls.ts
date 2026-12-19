import { MONAD_TESTNET_ID } from "@kese/shared/chains";

/**
 * Public Monad testnet endpoints used as fallbacks when the configured one hits its rate limit.
 * drpc answers reads reliably but rejects gas estimation, so a send falls through to the next one.
 */
export const MONAD_TESTNET_FALLBACKS = [
  "https://monad-testnet.drpc.org",
  "https://rpc.ankr.com/monad_testnet",
  "https://testnet-rpc.monad.xyz",
  "https://rpc-testnet.monadinfra.com",
] as const;

/** RPC_URL may be one URL or a comma-separated list. The configured order wins; fallbacks follow. */
export function rpcUrls(chainId: number, setting: string): string[] {
  const configured = setting.split(",").map((u) => u.trim()).filter(Boolean);
  const extra = chainId === MONAD_TESTNET_ID ? MONAD_TESTNET_FALLBACKS : [];
  return [...new Set([...configured, ...extra])];
}
