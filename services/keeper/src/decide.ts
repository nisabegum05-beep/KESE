import { ELIGIBLE } from "@kese/shared/reasons";
import type { KeseState } from "@kese/shared/state";

export type KeeperDecision =
  | { send: true; eligible: number }
  | { send: false; why: "stale-price" | "setup-open" | "no-candidate" | "busy" };

/**
 * Pure decision: send `kurtar()` only when the contract's own preview reports at least one rescue that
 * would succeed. Repeat-threshold, open-record or risk deferrals alone never trigger a transaction.
 */
export function decide(
  preview: KeseState["preview"],
  opts: { setupOpen: boolean; busy: boolean },
): KeeperDecision {
  if (opts.busy) return { send: false, why: "busy" };
  if (opts.setupOpen) return { send: false, why: "setup-open" };
  if (preview === null) return { send: false, why: "stale-price" };
  const eligible = preview.entries.filter((e) => e.reason === ELIGIBLE).length;
  if (preview.applicable === 0 || eligible === 0) return { send: false, why: "no-candidate" };
  return { send: true, eligible };
}
