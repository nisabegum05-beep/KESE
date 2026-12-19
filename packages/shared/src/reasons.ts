/**
 * English adapter for the on-chain `Sebep` enum (index = uint8 value in Kese.sol).
 * `code` is for developers and logs; `label` is the plain Turkish text shown in the UI.
 */
export const DECISIONS = [
  { code: "ELIGIBLE", onchain: "YOK", label: "Uygun" },
  { code: "OPEN_RECORD", onchain: "ACIK_KAYIT", label: "Önceki desteğini henüz geri ödemedi" },
  { code: "DEBT_LIMIT", onchain: "BORC_LIMIT", label: "Borcu 2.000 sınırının üstünde" },
  { code: "ALLOWANCE_EXHAUSTED", onchain: "HAK_YETERSIZ", label: "Kalan hakkı gereken tutara yetmiyor" },
  {
    code: "REPEAT_THRESHOLD",
    onchain: "TEKRAR_ESIK",
    label: "Daha önce destek aldı; kasa yarı çizginin altında",
  },
  { code: "INSUFFICIENT_LIQUIDITY", onchain: "YETERSIZ_KASA", label: "Kasada yeterli nakit yok" },
  { code: "RISK_BUDGET_EXCEEDED", onchain: "ORTAK_RISK", label: "Ortak risk bütçesi bu yardıma yetmiyor" },
  { code: "POOL_FAILURE", onchain: "HAVUZ_HATA", label: "Havuz işlemi tutmadı, geri alındı" },
  { code: "ROUND_FULL", onchain: "TUR_DOLU", label: "Bu turda 3 yardım sınırı doldu" },
] as const;

export type DecisionCode = (typeof DECISIONS)[number]["code"];

export function decision(index: number) {
  const d = DECISIONS[index];
  if (!d) throw new Error(`Unknown decision code ${index}`);
  return d;
}

export const ELIGIBLE = 0;
