import { loadDeployment } from "@kese/shared/deployment";
import { loadRootEnv, requireEnv } from "@kese/shared/env";
import { Keeper } from "./keeper";

loadRootEnv();
const chainId = Number(process.env.CHAIN_ID ?? 10143);
const rpcUrl = chainId === 31337 ? (process.env.LOCAL_RPC_URL ?? "http://127.0.0.1:8545") : requireEnv("RPC_URL");
const keeper = new Keeper({
  rpcUrl,
  deployment: loadDeployment(chainId),
  privateKey: requireEnv("BEKCI_PK") as `0x${string}`,
});

keeper.start();
process.on("SIGINT", () => {
  keeper.stop();
  process.exit(0);
});
