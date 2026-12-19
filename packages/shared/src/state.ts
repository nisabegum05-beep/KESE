import type { Address, PublicClient } from "viem";
import { keseAbi, lendingPoolAbi, oracleAbi, tokenAbi } from "./abi";
import { MEMBER_NAMES, type Deployment, type MemberName } from "./deployment";

export interface MemberState {
  name: MemberName;
  address: Address;
  number: number;
  active: boolean;
  rescueCount: number;
  usedAllowance: bigint;
  collateral: bigint;
  debt: bigint;
  hf: bigint | null; // null when the oracle price is stale
  walletTusd: bigint;
  record: { open: boolean; amount: bigint; tip: bigint; dueAt: bigint; id: bigint };
}

export interface PreviewEntry {
  member: Address;
  reason: number;
  hf: bigint;
  amount: bigint;
  tip: bigint;
}

export interface KeseState {
  chainId: number;
  blockNumber: bigint;
  readAt: number;
  setupOpen: boolean;
  termEnd: bigint;
  k0: bigint;
  treasury: bigint;
  riskBudget: bigint;
  openRisk: bigint;
  realisedRisk: bigint;
  totalLoss: bigint;
  round: bigint;
  price8: bigint;
  priceUpdatedAt: bigint;
  priceStale: boolean;
  members: MemberState[];
  preview: { entries: PreviewEntry[]; applicable: number } | null;
}

/** Reads the full demo state in parallel. Pure read; never sends a transaction. */
export async function readKeseState(client: PublicClient, dep: Deployment): Promise<KeseState> {
  const k = { address: dep.kese, abi: keseAbi } as const;
  const [blockNumber, setupOpen, termEnd, k0, treasury, riskBudget, openRisk, realisedRisk, totalLoss, round, price8, priceUpdatedAt] =
    await Promise.all([
      client.getBlockNumber(),
      client.readContract({ ...k, functionName: "kurulumAcik" }),
      client.readContract({ ...k, functionName: "donemBitis" }),
      client.readContract({ ...k, functionName: "K0" }),
      client.readContract({ ...k, functionName: "kasa" }),
      client.readContract({ ...k, functionName: "riskButcesi" }),
      client.readContract({ ...k, functionName: "acikRisk" }),
      client.readContract({ ...k, functionName: "kesinRisk" }),
      client.readContract({ ...k, functionName: "toplamKayip" }),
      client.readContract({ ...k, functionName: "tur" }),
      client.readContract({ address: dep.oracle, abi: oracleAbi, functionName: "fiyat8" }),
      client.readContract({ address: dep.oracle, abi: oracleAbi, functionName: "guncellenme" }),
    ]);

  const [members, preview] = await Promise.all([
    Promise.all(MEMBER_NAMES.map((name) => readMember(client, dep, name))),
    readPreview(client, dep),
  ]);

  return {
    chainId: dep.chainId,
    blockNumber,
    readAt: Date.now(),
    setupOpen,
    termEnd,
    k0,
    treasury,
    riskBudget,
    openRisk,
    realisedRisk,
    totalLoss,
    round,
    price8,
    priceUpdatedAt,
    priceStale: members.some((m) => m.debt > 0n && m.hf === null),
    members,
    preview,
  };
}

async function readMember(client: PublicClient, dep: Deployment, name: MemberName): Promise<MemberState> {
  const address = dep[name];
  const pool = { address: dep.havuz, abi: lendingPoolAbi } as const;
  const [collateral, debt, hf, member, record, recordId, walletTusd] = await Promise.all([
    client.readContract({ ...pool, functionName: "teminat", args: [address] }),
    client.readContract({ ...pool, functionName: "borc", args: [address] }),
    client.readContract({ ...pool, functionName: "saglik", args: [address] }).catch(() => null),
    client.readContract({ address: dep.kese, abi: keseAbi, functionName: "uyeler", args: [address] }),
    client.readContract({ address: dep.kese, abi: keseAbi, functionName: "kayitlar", args: [address] }),
    client.readContract({ address: dep.kese, abi: keseAbi, functionName: "kayitNo", args: [address] }),
    client.readContract({ address: dep.tusd, abi: tokenAbi, functionName: "balanceOf", args: [address] }),
  ]);
  const [no, aktif, yardimSayisi, , kullanilan] = member;
  const [r, bahsis, , vade, acik] = record;
  return {
    name,
    address,
    number: Number(no),
    active: aktif,
    rescueCount: Number(yardimSayisi),
    usedAllowance: kullanilan,
    collateral,
    debt,
    hf,
    walletTusd,
    record: { open: acik, amount: r, tip: bahsis, dueAt: vade, id: recordId },
  };
}

async function readPreview(client: PublicClient, dep: Deployment): Promise<KeseState["preview"]> {
  try {
    const [entries, applicable] = await client.readContract({ address: dep.kese, abi: keseAbi, functionName: "tara" });
    return {
      applicable: Number(applicable),
      entries: entries.map((e) => ({ member: e.uye, reason: e.sebep, hf: e.hf, amount: e.r, tip: e.bahsis })),
    };
  } catch {
    return null; // stale oracle price: the contract itself refuses to evaluate
  }
}
