import "server-only";
import { createPublicClient, createWalletClient, fallback, http, type PublicClient, type WalletClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chainFor, ANVIL_ID, MONAD_TESTNET_ID } from "@kese/shared/chains";
import { createKesePublicClient, rpcTransport } from "@kese/shared/client";
import { loadDeployment, type Deployment, type MemberName } from "@kese/shared/deployment";
import { loadRootEnv } from "@kese/shared/env";
import { deriveMemberKey } from "@kese/shared/keys";
import { rpcUrls } from "./rpcUrls";

/**
 * Server-only runtime: network selection, clients and test signers.
 * Private keys are read from the repository-root .env and never leave the server.
 * Config is immutable after first use, so a module-level singleton is safe.
 */
export const READ_ONLY_MESSAGE = "Bu yayın salt okunurdur; işlem gönderen düğmeler yalnız yerel demoda çalışır.";

interface Runtime {
  readOnly: boolean;
  chainId: number;
  deployment: Deployment;
  publicClient: PublicClient;
  demo: WalletClient; // oracle/pool owner and the manual "Keseyi aç" caller
  member: (name: MemberName) => WalletClient; // members sign their own repayments
}

let runtime: Runtime | null = null;

export function getRuntime(): Runtime {
  if (runtime) return runtime;
  loadRootEnv();
  const chainId = Number(process.env.CHAIN_ID ?? 10143);
  const rpcSetting = chainId === ANVIL_ID ? (process.env.LOCAL_RPC_URL ?? "http://127.0.0.1:8545") : (process.env.RPC_URL ?? "");
  // A rate-limited endpoint hands the request to the next one (see rpcUrls).
  const urls = rpcUrls(chainId, rpcSetting);
  const rpcUrl = urls[0] ?? rpcSetting;
  const chain = chainFor(chainId, rpcUrl);
  const transport = urls.length > 1
    ? fallback(urls.map((u) => http(u, { retryCount: 0, timeout: 15_000 })), { retryCount: 2, retryDelay: 400 })
    : rpcTransport(rpcUrl);
  // Without DEMO_PK (public deployments such as Vercel) the server is read-only: keys stay on the local machine.
  const demoPk = (process.env.DEMO_PK || undefined) as `0x${string}` | undefined;
  const key = (): `0x${string}` => {
    if (!demoPk) throw new Error(READ_ONLY_MESSAGE);
    return demoPk;
  };
  const wallet = (pk: `0x${string}`) => createWalletClient({ chain, transport, account: privateKeyToAccount(pk) });
  const members = new Map<MemberName, WalletClient>();
  let demoWallet: WalletClient | undefined;
  runtime = {
    readOnly: !demoPk,
    chainId,
    deployment: loadDeployment(chainId),
    publicClient: urls.length > 1
      ? (createPublicClient({ chain, transport, batch: chainId === MONAD_TESTNET_ID ? { multicall: { wait: 16 } } : undefined }) as PublicClient)
      : createKesePublicClient(chainId, rpcUrl),
    get demo() {
      return (demoWallet ??= wallet(key()));
    },
    member: (name) => {
      let w = members.get(name);
      if (!w) {
        w = wallet(deriveMemberKey(key(), name));
        members.set(name, w);
      }
      return w;
    },
  };
  return runtime;
}
