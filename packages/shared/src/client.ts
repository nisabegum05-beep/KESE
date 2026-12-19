import { createPublicClient, http, type PublicClient, type Transport } from "viem";
import { chainFor, MONAD_TESTNET_ID } from "./chains";

/**
 * Single place that builds RPC clients for web and keeper.
 * On Monad testnet, reads are batched through Multicall3 (one eth_call per poll instead of ~34) and HTTP
 * calls retry, which keeps the public/alternative RPC rate limits from breaking the dashboard.
 */
export function rpcTransport(rpcUrl: string): Transport {
  return http(rpcUrl, { retryCount: 4, retryDelay: 400, timeout: 20_000 });
}

export function createKesePublicClient(chainId: number, rpcUrl: string): PublicClient {
  const chain = chainFor(chainId, rpcUrl);
  return createPublicClient({
    chain,
    transport: rpcTransport(rpcUrl),
    batch: chainId === MONAD_TESTNET_ID ? { multicall: { wait: 16 } } : undefined,
  }) as PublicClient;
}
