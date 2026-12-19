import "server-only";
import { createWalletClient, type PublicClient, type WalletClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { chainFor, ANVIL_ID } from "@kese/shared/chains";
import { createKesePublicClient, rpcTransport } from "@kese/shared/client";
import { loadDeployment, type Deployment, type MemberName } from "@kese/shared/deployment";
import { loadRootEnv, requireEnv } from "@kese/shared/env";
import { deriveMemberKey } from "@kese/shared/keys";

/**
 * Server-only runtime: network selection, clients and test signers.
 * Private keys are read from the repository-root .env and never leave the server.
 * Config is immutable after first use, so a module-level singleton is safe.
 */
interface Runtime {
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
  const rpcUrl = chainId === ANVIL_ID ? (process.env.LOCAL_RPC_URL ?? "http://127.0.0.1:8545") : requireEnv("RPC_URL");
  const chain = chainFor(chainId, rpcUrl);
  const transport = rpcTransport(rpcUrl);
  const demoPk = requireEnv("DEMO_PK") as `0x${string}`;
  const wallet = (pk: `0x${string}`) => createWalletClient({ chain, transport, account: privateKeyToAccount(pk) });
  const members = new Map<MemberName, WalletClient>();
  runtime = {
    chainId,
    deployment: loadDeployment(chainId),
    publicClient: createKesePublicClient(chainId, rpcUrl),
    demo: wallet(demoPk),
    member: (name) => {
      let w = members.get(name);
      if (!w) {
        w = wallet(deriveMemberKey(demoPk, name));
        members.set(name, w);
      }
      return w;
    },
  };
  return runtime;
}
