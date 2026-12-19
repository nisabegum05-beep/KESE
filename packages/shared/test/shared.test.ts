import { describe, expect, it } from "vitest";
import { privateKeyToAccount } from "viem/accounts";
import { formatHf, formatPrice8, formatTusd } from "../src/format";
import { DECISIONS, decision } from "../src/reasons";
import { deriveMemberKey } from "../src/keys";
import { keseAbi } from "../src/abi";
import { networkLabel, txUrl } from "../src/chains";

describe("format (exact BigInt, Turkish locale)", () => {
  it("formats the §5 treasury path", () => {
    expect([300_000000n, 139_200000n, 230_100000n, 149_700000n, 301_200000n].map(formatTusd)).toEqual([
      "300,00",
      "139,20",
      "230,10",
      "149,70",
      "301,20",
    ]);
  });

  it("keeps significant micro-units", () => {
    expect(formatTusd(86_685000n)).toBe("86,685");
    expect(formatTusd(72_727273n)).toBe("72,727273");
    expect(formatTusd(1_752_598677n)).toBe("1.752,598677");
    expect(formatTusd("82920000")).toBe("82,92");
  });

  it("truncates health factor and handles zero debt", () => {
    expect(formatHf(1_020000000000000000n)).toBe("1,02");
    expect(formatHf(1_020508533565179813n, 6)).toBe("1,020508");
    expect(formatHf(2n ** 256n - 1n)).toBe("∞");
    expect(formatHf(null)).toBe("—");
  });

  it("formats 8-decimal prices", () => {
    expect(formatPrice8(90000000n)).toBe("0,90");
    expect(formatPrice8(100000000n)).toBe("1,00");
  });
});

describe("decision adapter", () => {
  it("matches the on-chain enum order", () => {
    const sebep = keseAbi.find((x) => x.type === "function" && x.name === "tara");
    expect(sebep).toBeDefined();
    expect(DECISIONS.map((d) => d.onchain)).toEqual([
      "YOK",
      "ACIK_KAYIT",
      "BORC_LIMIT",
      "HAK_YETERSIZ",
      "TEKRAR_ESIK",
      "YETERSIZ_KASA",
      "ORTAK_RISK",
      "HAVUZ_HATA",
      "TUR_DOLU",
    ]);
    expect(decision(4).code).toBe("REPEAT_THRESHOLD");
    expect(decision(6).code).toBe("RISK_BUDGET_EXCEEDED");
    expect(() => decision(99)).toThrow();
  });
});

describe("member key derivation", () => {
  it("matches Sahne.s.sol (checked independently with cast)", () => {
    const anvil0 = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
    const key = deriveMemberKey(anvil0, "mehmet");
    expect(privateKeyToAccount(key).address).toBe("0xF0d2A6F184d1768506741e5ac018E35F40d7C514");
  });
});

describe("network labels", () => {
  it("labels testnet and local chains distinctly", () => {
    expect(networkLabel(10143)).toContain("Monad Testnet");
    expect(networkLabel(31337)).toContain("Yerel");
    expect(txUrl(31337, "0xabc")).toBeNull();
    expect(txUrl(10143, "0xabc")).toBe("https://testnet.monadscan.com/tx/0xabc");
  });
});

import { parseFixed, repaymentDue, requiredPrincipal, keeperTip } from "../src/math";

describe("math mirrors Kese.sol", () => {
  it("reproduces §5 and stress amounts", () => {
    expect(requiredPrincipal(1_020000000000000000n, 1_100_000000n)).toBe(80_000000n);
    expect(requiredPrincipal(1_030000000000000000n, 1_100_000000n)).toBe(70_000000n);
    expect(requiredPrincipal(1_040000000000000000n, 1_650_000000n)).toBe(90_000000n);
    expect(requiredPrincipal(1_040000000000000000n, 1_980_000000n)).toBe(108_000000n);
    expect(requiredPrincipal(1_030000000000000000n, 1_980_000000n)).toBe(126_000000n);
    expect(requiredPrincipal(1_020000000000000000n, 1_000_000000n)).toBe(72_727273n);
    expect(requiredPrincipal(1_040000000000000000n, 2_000_000000n)).toBe(109_090910n);
    expect(requiredPrincipal(1_100000000000000000n, 1_000_000000n)).toBe(0n);
    expect(keeperTip(90_000000n)).toBe(450000n);
    expect(repaymentDue(90_000000n)).toBe(90_900000n);
  });

  it("reproduces the historical Neverland example from the recorded data", () => {
    const debt = parseFixed("1752.598677", 6);
    expect(requiredPrincipal(1020508533565179813n, debt)).toBe(126_665087n);
    expect(parseFixed(1752.598677, 6)).toBe(1_752_598677n);
  });
});
