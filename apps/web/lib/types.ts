import type { MemberName } from "@kese/shared/members";

/** Wire types returned by /api/state. bigint values arrive as decimal strings (exact). */
export type Big = string;

export interface MemberDTO {
  name: MemberName;
  address: string;
  number: number;
  active: boolean;
  rescueCount: number;
  usedAllowance: Big;
  collateral: Big;
  debt: Big;
  hf: Big | null;
  walletTusd: Big;
  record: { open: boolean; amount: Big; tip: Big; dueAt: Big; id: Big };
}

export interface PreviewDTO {
  applicable: number;
  entries: { member: string; reason: number; hf: Big; amount: Big; tip: Big }[];
}

export interface StateDTO {
  chainId: number;
  blockNumber: Big;
  readAt: number;
  setupOpen: boolean;
  termEnd: Big;
  k0: Big;
  treasury: Big;
  riskBudget: Big;
  openRisk: Big;
  realisedRisk: Big;
  totalLoss: Big;
  round: Big;
  price8: Big;
  priceUpdatedAt: Big;
  priceStale: boolean;
  members: MemberDTO[];
  preview: PreviewDTO | null;
}

interface EventBase {
  txHash: string;
  blockNumber: Big;
  logIndex: number;
}
export type EventDTO = EventBase &
  (
    | {
        kind: "rescued";
        round: Big;
        member: string;
        recordId: Big;
        amount: Big;
        tip: Big;
        hfBefore: Big;
        hfAfter: Big;
        collateral: Big;
        caller: string;
      }
    | { kind: "deferred"; round: Big; member: string; reason: number; hf: Big; amount: Big; treasury: Big }
    | { kind: "roundEnded"; round: Big; successes: Big; treasury: Big }
    | { kind: "repaid"; member: string; payer: string; amount: Big; treasury: Big }
    | { kind: "defaulted"; member: string; loss: Big }
  );

export interface ApiState {
  network: { chainId: number; label: string };
  addresses: { kese: string; havuz: string; oracle: string; tusd: string; demo: string; bekci: string };
  state: StateDTO;
  events: EventDTO[];
}

/**
 * /api/proof: read-only evidence for the "two separate callers" panel. Separate endpoint, so the
 * /api/state shape stays unchanged. `from` is the signer of each kurtar() transaction, read from the chain.
 */
export interface ProofDTO {
  latestBlock: Big;
  latestTime: Big; // block timestamp, seconds
  balances: { demo: Big; bekci: Big }; // MON, wei
  rounds: { txHash: string; from: string | null; blockNumber: Big; time: Big | null }[];
}

export type ActionName = "priceDrop" | "priceRise" | "refreshPrice" | "rescue" | "repay";

export type TxPhase =
  | { phase: "idle" }
  | { phase: "pending"; action: ActionName; member?: MemberName }
  | { phase: "confirmed"; action: ActionName; hash: string; events: EventDTO[] }
  | { phase: "failed"; action: ActionName; error: string };
