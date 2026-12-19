import { describe, expect, it } from "vitest";
import { decide } from "../src/decide";

const A = "0x00000000000000000000000000000000000000a1" as const;
const B = "0x00000000000000000000000000000000000000b2" as const;
const entry = (member: `0x${string}`, reason: number) => ({ member, reason, hf: 10n ** 18n, amount: 1n, tip: 0n });

describe("keeper decision", () => {
  it("does not send when only the repeat threshold blocks (§5 after round 1)", () => {
    expect(decide({ applicable: 0, entries: [entry(A, 4)] }, { setupOpen: false, busy: false })).toEqual({
      send: false,
      why: "no-candidate",
    });
  });

  it("does not send for open-record or risk-budget deferrals", () => {
    const p = { applicable: 0, entries: [entry(A, 1), entry(B, 6)] };
    expect(decide(p, { setupOpen: false, busy: false }).send).toBe(false);
  });

  it("sends when the contract preview reports an eligible rescue (after Mehmet repays)", () => {
    expect(decide({ applicable: 1, entries: [entry(A, 0)] }, { setupOpen: false, busy: false })).toEqual({
      send: true,
      eligible: 1,
    });
  });

  it("never sends while a transaction is in flight", () => {
    expect(decide({ applicable: 1, entries: [entry(A, 0)] }, { setupOpen: false, busy: true }).send).toBe(false);
  });

  it("does not send on stale price or open setup", () => {
    expect(decide(null, { setupOpen: false, busy: false })).toEqual({ send: false, why: "stale-price" });
    expect(decide({ applicable: 1, entries: [entry(A, 0)] }, { setupOpen: true, busy: false }).send).toBe(false);
  });
});
