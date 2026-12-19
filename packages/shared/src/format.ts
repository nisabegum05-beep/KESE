/**
 * Exact BigInt formatting for the Turkish UI (decimal comma, dot thousands separator).
 * No floating point is used for money.
 */

export const TUSD_DECIMALS = 6;
export const HF_DECIMALS = 18;

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Formats a fixed-point integer, keeping at least `minFraction` and trimming trailing zeros beyond it. */
export function formatFixed(value: bigint | string, decimals: number, minFraction = 2, maxFraction = decimals): string {
  let v = typeof value === "string" ? BigInt(value) : value;
  const negative = v < 0n;
  if (negative) v = -v;
  const scale = 10n ** BigInt(decimals);
  const intPart = (v / scale).toString();
  let frac = (v % scale).toString().padStart(decimals, "0").slice(0, maxFraction);
  while (frac.length > minFraction && frac.endsWith("0")) frac = frac.slice(0, -1);
  const body = frac.length > 0 ? `${groupThousands(intPart)},${frac}` : groupThousands(intPart);
  return negative ? `-${body}` : body;
}

/** 139200000n -> "139,20"; 86685000n -> "86,685"; 72727273n -> "72,727273". */
export function formatTusd(value: bigint | string): string {
  return formatFixed(value, TUSD_DECIMALS, 2);
}

/** Health factor, truncated: 1020000000000000000n -> "1,02". Zero debt (uint256 max) -> "∞". */
export function formatHf(value: bigint | string | null, fraction = 2): string {
  if (value === null) return "—";
  const v = typeof value === "string" ? BigInt(value) : value;
  if (v >= 2n ** 255n) return "∞";
  return formatFixed(v, HF_DECIMALS, fraction, fraction);
}

/** 8-decimal oracle price: 90000000n -> "0,90". */
export function formatPrice8(value: bigint | string): string {
  return formatFixed(value, 8, 2, 4);
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
