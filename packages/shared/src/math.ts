/** BigInt mirrors of Kese.sol arithmetic, for display and cross-checks (the contract stays authoritative). */

export const TARGET_BPS = 11_000n;

/** ceil((11000 - floor(hf18 / 1e14)) * debt / 11000); zero at or above the 1.10 target. */
export function requiredPrincipal(hf18: bigint, debt: bigint): bigint {
  const hBps = hf18 / 10n ** 14n;
  if (hBps >= TARGET_BPS) return 0n;
  return ((TARGET_BPS - hBps) * debt + TARGET_BPS - 1n) / TARGET_BPS;
}

export const keeperTip = (principal: bigint) => principal / 200n;
export const repaymentDue = (principal: bigint) => principal + principal / 100n;

/** Exact decimal string -> fixed-point integer ("1752.598677", 6) -> 1752598677n. */
export function parseFixed(value: string | number, decimals: number): bigint {
  const s = typeof value === "number" ? value.toFixed(decimals) : value;
  const [i = "0", f = ""] = s.split(".");
  return BigInt(i + f.padEnd(decimals, "0").slice(0, decimals));
}
