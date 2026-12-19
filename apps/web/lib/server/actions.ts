import "server-only";
import type { Hash, WalletClient } from "viem";
import { keseAbi, oracleAbi, tokenAbi } from "@kese/shared/abi";
import { MEMBER_NAMES, type MemberName } from "@kese/shared/deployment";
import type { KeseEvent } from "@kese/shared/events";
import { getRuntime } from "./runtime";
import { addReceiptLogs } from "./eventLog";

export type ActionRequest =
  | { action: "priceDrop" }
  | { action: "priceRise" }
  | { action: "refreshPrice" }
  | { action: "rescue" }
  | { action: "repay"; member: MemberName };

export interface ActionResult {
  hash: Hash;
  status: "success" | "reverted";
  events: KeseEvent[];
  approveHash?: Hash;
}

export function parseAction(body: unknown): ActionRequest {
  const b = body as { action?: unknown; member?: unknown };
  if (b?.action === "priceDrop" || b?.action === "priceRise" || b?.action === "rescue" || b?.action === "refreshPrice") {
    return { action: b.action };
  }
  if (b?.action === "repay" && MEMBER_NAMES.includes(b.member as MemberName)) {
    return { action: "repay", member: b.member as MemberName };
  }
  throw new Error("Geçersiz işlem");
}

/** Sends the requested test transaction, waits for the receipt and returns decoded events. */
export async function runAction(req: ActionRequest): Promise<ActionResult> {
  const { publicClient: pub, deployment: dep, demo, member } = getRuntime();

  const send = async (wallet: WalletClient, call: Parameters<typeof pub.simulateContract>[0]) => {
    const { request } = await pub.simulateContract({ ...call, account: wallet.account });
    const hash = await wallet.writeContract(request);
    const receipt = await pub.waitForTransactionReceipt({ hash });
    return { hash, receipt };
  };

  switch (req.action) {
    case "priceDrop":
    case "priceRise": {
      // Real oracle write on the test oracle (owner = demo). HF is then read back from the pool, never computed here.
      const current = await pub.readContract({ address: dep.oracle, abi: oracleAbi, functionName: "fiyat8" });
      const next = req.action === "priceDrop" ? (current * 90n) / 100n : (current * 105n) / 100n;
      const { hash, receipt } = await send(demo, {
        address: dep.oracle,
        abi: oracleAbi,
        functionName: "fiyatAyarla",
        args: [next],
      });
      return { hash, status: receipt.status, events: [] };
    }
    case "refreshPrice": {
      const { hash, receipt } = await send(demo, { address: dep.oracle, abi: oracleAbi, functionName: "tazele" });
      return { hash, status: receipt.status, events: [] };
    }
    case "rescue": {
      const { hash, receipt } = await send(demo, { address: dep.kese, abi: keseAbi, functionName: "kurtar" });
      return { hash, status: receipt.status, events: addReceiptLogs(dep, receipt.logs) };
    }
    case "repay": {
      const who = dep[req.member];
      const wallet = member(req.member);
      const [record] = await Promise.all([
        pub.readContract({ address: dep.kese, abi: keseAbi, functionName: "kayitlar", args: [who] }),
      ]);
      const [r, , , , open] = record;
      if (!open) throw new Error("Açık destek kaydı yok");
      const due = r + r / 100n;
      const allowance = await pub.readContract({
        address: dep.tusd,
        abi: tokenAbi,
        functionName: "allowance",
        args: [who, dep.kese],
      });
      let approveHash: Hash | undefined;
      if (allowance < due) {
        approveHash = (
          await send(wallet, { address: dep.tusd, abi: tokenAbi, functionName: "approve", args: [dep.kese, due] })
        ).hash;
      }
      const { hash, receipt } = await send(wallet, {
        address: dep.kese,
        abi: keseAbi,
        functionName: "ode",
        args: [who],
      });
      return { hash, status: receipt.status, events: addReceiptLogs(dep, receipt.logs), approveHash };
    }
  }
}
