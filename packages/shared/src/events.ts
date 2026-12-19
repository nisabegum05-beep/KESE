import { parseEventLogs, type Address, type Hash, type Log } from "viem";
import { keseAbi } from "./abi";

/** English view of Kese events, decoded from receipts or logs (never hand-written results). */
export type KeseEvent =
  | {
      kind: "rescued";
      txHash: Hash;
      blockNumber: bigint;
      logIndex: number;
      round: bigint;
      member: Address;
      recordId: bigint;
      amount: bigint;
      tip: bigint;
      hfBefore: bigint;
      hfAfter: bigint;
      collateral: bigint;
      caller: Address;
    }
  | {
      kind: "deferred";
      txHash: Hash;
      blockNumber: bigint;
      logIndex: number;
      round: bigint;
      member: Address;
      reason: number;
      hf: bigint;
      amount: bigint;
      treasury: bigint;
    }
  | {
      kind: "roundEnded";
      txHash: Hash;
      blockNumber: bigint;
      logIndex: number;
      round: bigint;
      successes: bigint;
      treasury: bigint;
    }
  | {
      kind: "repaid";
      txHash: Hash;
      blockNumber: bigint;
      logIndex: number;
      member: Address;
      payer: Address;
      amount: bigint;
      treasury: bigint;
    }
  | {
      kind: "defaulted";
      txHash: Hash;
      blockNumber: bigint;
      logIndex: number;
      member: Address;
      loss: bigint;
    };

export function decodeKeseLogs(logs: Log[]): KeseEvent[] {
  const parsed = parseEventLogs({ abi: keseAbi, logs, strict: false });
  const out: KeseEvent[] = [];
  for (const l of parsed) {
    const meta = { txHash: l.transactionHash as Hash, blockNumber: l.blockNumber ?? 0n, logIndex: l.logIndex ?? 0 };
    const a = l.args as Record<string, unknown>;
    switch (l.eventName) {
      case "Yardim":
        out.push({
          kind: "rescued",
          ...meta,
          round: a.tur as bigint,
          member: a.uye as Address,
          recordId: a.kayitNo as bigint,
          amount: a.r as bigint,
          tip: a.bahsis as bigint,
          hfBefore: a.hfOnce as bigint,
          hfAfter: a.hfSonra as bigint,
          collateral: a.teminat as bigint,
          caller: a.cagiran as Address,
        });
        break;
      case "Atlandi":
        out.push({
          kind: "deferred",
          ...meta,
          round: a.tur as bigint,
          member: a.uye as Address,
          reason: Number(a.sebep),
          hf: a.hf as bigint,
          amount: a.r as bigint,
          treasury: a.kasa as bigint,
        });
        break;
      case "TurBitti":
        out.push({
          kind: "roundEnded",
          ...meta,
          round: a.tur as bigint,
          successes: a.basari as bigint,
          treasury: a.kasa as bigint,
        });
        break;
      case "Odendi":
        out.push({
          kind: "repaid",
          ...meta,
          member: a.uye as Address,
          payer: a.odeyen as Address,
          amount: a.tutar as bigint,
          treasury: a.kasa as bigint,
        });
        break;
      case "Temerrut":
        out.push({ kind: "defaulted", ...meta, member: a.uye as Address, loss: a.kayip as bigint });
        break;
      default:
        break;
    }
  }
  return out;
}
