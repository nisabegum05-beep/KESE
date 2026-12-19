import { describe, expect, it } from "vitest";
import {
  callerKind,
  callerStats,
  feedRows,
  formatRounded,
  hfBand,
  memberChip,
  previewTreasury,
} from "../lib/view";
import type { ApiState, EventDTO, MemberDTO, PreviewDTO, ProofDTO } from "../lib/types";

const AYSE = "0x00000000000000000000000000000000000000a1";
const ZEYNEP = "0x00000000000000000000000000000000000000c3";
const MEHMET = "0x00000000000000000000000000000000000000b2";
const DEMO = "0x00000000000000000000000000000000000000d0";
const BEKCI = "0x00000000000000000000000000000000000000e0";
const K0 = "300000000";

const addresses: ApiState["addresses"] = { kese: "0x1", havuz: "0x2", oracle: "0x3", tusd: "0x4", demo: DEMO, bekci: BEKCI };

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

// Rehearsal preview after the 10% price drop (spec §5): Zeynep 70, Mehmet 90 eligible; Ayşe deferred.
const rehearsalPreview: PreviewDTO = {
  applicable: 2,
  entries: [
    { member: ZEYNEP, reason: 0, hf: "1030000000000000000", amount: "70000000", tip: "350000" },
    { member: MEHMET, reason: 0, hf: "1040000000000000000", amount: "90000000", tip: "450000" },
    { member: AYSE, reason: 4, hf: "1020000000000000000", amount: "80000000", tip: "400000" },
  ],
};

describe("hfBand (same edges as the contract)", () => {
  it("maps 1.10 / 1.05 / 1.00 edges", () => {
    expect(hfBand("1100000000000000000")).toBe("safe");
    expect(hfBand("1099999999999999999")).toBe("watch");
    expect(hfBand("1050000000000000000")).toBe("watch");
    expect(hfBand("1049999999999999999")).toBe("window");
    expect(hfBand("1000000000000000000")).toBe("window");
    expect(hfBand("999999999999999999")).toBe("out");
    expect(hfBand(null)).toBe("unknown");
  });
});

describe("previewTreasury mirrors tara()", () => {
  it("deducts principal + tip of each eligible candidate ahead in the queue", () => {
    const t = previewTreasury(rehearsalPreview, K0);
    expect(t.get(ZEYNEP)).toBe(300_000000n);
    expect(t.get(MEHMET)).toBe(229_650000n);
    expect(t.get(AYSE)).toBe(139_200000n); // matches the on-chain treasury after round 1
  });
});

describe("memberChip", () => {
  it("explains Ayşe's wait with the treasury the contract compared, not the current one", () => {
    const c = memberChip(member(), rehearsalPreview, K0, K0);
    expect(c.tone).toBe("wait");
    expect(c.text).toContain("Tekrar eşiği");
    expect(c.detail).toBe("kasa 139,20 < yarı 150,00");
  });

  it("shows the queue position for an eligible member", () => {
    const c = memberChip(member({ name: "zeynep", address: ZEYNEP, rescueCount: 0 }), rehearsalPreview, K0, K0);
    expect(c.tone).toBe("copper");
    expect(c.detail).toContain("70,00");
  });

  it("shows the repayment due for an open record (R + 1%)", () => {
    const c = memberChip(member({ hf: "1100000000000000000", record: { open: true, amount: "90000000", tip: "450000", dueAt: "1", id: "2" } }), null, K0, K0);
    expect(c.tone).toBe("navy");
    expect(c.detail).toContain("90,90");
  });

  it("reports a stale price instead of guessing", () => {
    expect(memberChip(member({ hf: null }), null, K0, K0).text).toBe("Fiyat bayat");
  });

  it("1.05 <= HF < 1.10 is watched, not safe", () => {
    expect(memberChip(member({ hf: "1050000000000000000" }), { applicable: 0, entries: [] }, K0, K0).text).toBe("İzleniyor");
  });
});

describe("callers", () => {
  it("labels the keeper and the manual caller by address", () => {
    expect(callerKind(BEKCI.toUpperCase().replace("0X", "0x"), addresses)).toBe("keeper");
    expect(callerKind(DEMO, addresses)).toBe("manual");
    expect(callerKind("0x00000000000000000000000000000000000000ff", addresses)).toBe("other");
  });

  it("counts kurtar() transactions per signer and finds the latest", () => {
    const proof: ProofDTO = {
      latestBlock: "10",
      latestTime: "100",
      balances: { demo: "0", bekci: "0" },
      rounds: [
        { txHash: "0xa", from: DEMO, blockNumber: "3", time: "30" },
        { txHash: "0xb", from: BEKCI, blockNumber: "7", time: "70" },
        { txHash: "0xc", from: null, blockNumber: "8", time: null },
      ],
    };
    expect(callerStats(proof, DEMO)).toMatchObject({ rounds: 1, last: { txHash: "0xa" } });
    expect(callerStats(proof, BEKCI)).toMatchObject({ rounds: 1, last: { txHash: "0xb" } });
    expect(callerStats(null, BEKCI)).toEqual({ rounds: 0, last: null });
  });
});

describe("feedRows", () => {
  it("lists newest transaction first and keeps the contract's log order inside a transaction", () => {
    const ev: EventDTO[] = [
      { kind: "rescued", txHash: "0x1", blockNumber: "1", logIndex: 0, round: "1", member: MEHMET, recordId: "1", amount: "90000000", tip: "450000", hfBefore: "1040000000000000000", hfAfter: "1100000000000000000", collateral: "3", caller: DEMO },
      { kind: "deferred", txHash: "0x1", blockNumber: "1", logIndex: 1, round: "1", member: AYSE, reason: 4, hf: "1", amount: "80000000", treasury: "139200000" },
      { kind: "roundEnded", txHash: "0x1", blockNumber: "1", logIndex: 2, round: "1", successes: "1", treasury: "139200000" },
      { kind: "repaid", txHash: "0x2", blockNumber: "2", logIndex: 0, member: MEHMET, payer: MEHMET, amount: "90900000", treasury: "230100000" },
      { kind: "rescued", txHash: "0x3", blockNumber: "3", logIndex: 0, round: "2", member: AYSE, recordId: "3", amount: "80000000", tip: "400000", hfBefore: "1020000000000000000", hfAfter: "1100000000000000000", collateral: "3", caller: BEKCI },
    ];
    const rows = feedRows(ev, K0, addresses);
    expect(rows.map((r) => r.kind)).toEqual(["rescued", "repaid", "rescued", "deferred"]);
    expect(rows[0]).toMatchObject({ round: "2", amount: "80,00", hfBefore: "1,02", hfAfter: "1,10", tip: "0,40", caller: "keeper" });
    expect(rows[1]).toMatchObject({ amount: "90,90", treasury: "230,10" });
    expect(rows[3]).toMatchObject({ reason: "tekrar eşiği (kasa 139,20 < yarı 150,00)" });
  });
});

describe("formatRounded (historical card)", () => {
  it("rounds half up, unlike the truncating HF formatter", () => {
    expect(formatRounded("1020508533565179813", 18, 6)).toBe("1,020509");
    expect(formatRounded("1752598677", 6, 2)).toBe("1.752,60");
  });
});
