import { KeseIntro } from "@/components/KeseIntro";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseFixed, requiredPrincipal } from "@kese/shared/math";
import { Dashboard } from "@/components/Dashboard";
import type { HistoryExample } from "@/components/HistoryCard";

export const dynamic = "force-dynamic";

interface MainnetRecord {
  cases: {
    tx: string;
    block: number;
    utc: string;
    observations: { block: number; hf18: string; debt_USDC: number }[];
  }[];
}

/** Reads the recorded mainnet example (data/kese_mainnet.json) and computes R with the contract formula. */
function loadHistory(): HistoryExample {
  const raw = readFileSync(join(process.cwd(), "..", "..", "data", "kese_mainnet.json"), "utf8");
  const record = JSON.parse(raw) as MainnetRecord;
  const c = record.cases.find((x) => x.tx.startsWith("0xe9b34d99"));
  const obs = c?.observations[0];
  if (!c || !obs) throw new Error("historical example missing");
  const debt = parseFixed(obs.debt_USDC, 6);
  return {
    tx: c.tx,
    utc: c.utc,
    block: c.block,
    observedBlock: obs.block,
    debt: debt.toString(),
    hf18: obs.hf18,
    principal: requiredPrincipal(BigInt(obs.hf18), debt).toString(),
  };
}

export default function Page() {
  return <><Dashboard history={loadHistory()} /><KeseIntro /></>;
}
