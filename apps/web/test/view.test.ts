import { describe, expect, it } from "vitest";
import { memberStatus, timeline } from "../lib/view";
import type { EventDTO, MemberDTO, PreviewDTO } from "../lib/types";

const AYSE = "0x00000000000000000000000000000000000000a1";
const MEHMET = "0x00000000000000000000000000000000000000b2";

const member = (over: Partial<MemberDTO> = {}): MemberDTO => ({
  name: "ayse",
  address: AYSE,
  number: 1,
  active: true,
  rescueCount: 1,
  usedAllowance: "300000000",
  collateral: "1662222222222222222223",
  debt: "1100000000",
  hf: "1020000000000000000",
  walletTusd: "0",
  record: { open: false, amount: "0", tip: "0", dueAt: "0", id: "0" },
  ...over,
});

describe("memberStatus", () => {
  it("explains why Ayşe waits using the contract preview (repeat threshold)", () => {
    const preview: PreviewDTO = { applicable: 0, entries: [{ member: AYSE, reason: 4, hf: "1020000000000000000", amount: "80000000", tip: "400000" }] };
    const s = memberStatus(member(), preview, []);
    expect(s.title).toBe("Bekliyor");
    expect(s.detail).toContain("yarı çizgi");
  });

  it("shows the repayment due for an open record (R + 1%)", () => {
    const s = memberStatus(member({ record: { open: true, amount: "90000000", tip: "450000", dueAt: "1", id: "2" } }), null, []);
    expect(s.title).toContain("90,00");
    expect(s.detail).toContain("90,90");
  });

  it("reports a stale price instead of guessing", () => {
    expect(memberStatus(member({ hf: null }), null, []).title).toBe("Fiyat verisi bayat");
  });

  it("treats HF >= 1.05 as safe", () => {
    expect(memberStatus(member({ hf: "1050000000000000000" }), { applicable: 0, entries: [] }, []).tone).toBe("ok");
  });
});

describe("timeline", () => {
  it("groups one rescue transaction into a round and keeps repayments separate", () => {
    const ev: EventDTO[] = [
      { kind: "rescued", txHash: "0x1", blockNumber: "1", logIndex: 0, round: "1", member: MEHMET, recordId: "1", amount: "90000000", tip: "450000", hfBefore: "1", hfAfter: "2", collateral: "3", caller: "0xc" },
      { kind: "deferred", txHash: "0x1", blockNumber: "1", logIndex: 1, round: "1", member: AYSE, reason: 4, hf: "1", amount: "80000000", treasury: "139200000" },
      { kind: "roundEnded", txHash: "0x1", blockNumber: "1", logIndex: 2, round: "1", successes: "1", treasury: "139200000" },
      { kind: "repaid", txHash: "0x2", blockNumber: "2", logIndex: 0, member: MEHMET, payer: MEHMET, amount: "90900000", treasury: "230100000" },
    ];
    const t = timeline(ev);
    expect(t).toHaveLength(2);
    expect(t[0]).toMatchObject({ kind: "repaid" });
    const round = t[1] as { lines: { ok: boolean }[]; treasuryAfter: string; caller: string };
    expect(round.lines.map((l) => l.ok)).toEqual([true, false]);
    expect(round.treasuryAfter).toBe("139200000");
    expect(round.caller).toBe("0xc");
  });
});
