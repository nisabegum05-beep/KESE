import { decision, ELIGIBLE } from "@kese/shared/reasons";
import { formatFixed, formatHf, formatTusd } from "@kese/shared/format";
import type { MemberName } from "@kese/shared/members";
import { DISPLAY_NAME as MEMBER_LABELS } from "./names";
import { repaymentDue } from "@kese/shared/math";
import type { ApiState, EventDTO, MemberDTO, PreviewDTO, ProofDTO } from "./types";

/**
 * Pure presentation logic. Every string here is derived from on-chain state, the contract's own
 * tara() preview, decoded events or receipts. No outcome is hard-coded.
 */

const E18 = 10n ** 18n;
export const HF_ONE = E18;
export const HF_WINDOW_HIGH = 105n * 10n ** 16n; // 1.05: upper edge of the rescue window (contract)
export const HF_TARGET = 110n * 10n ** 16n; // 1.10: rescue target (contract TARGET_BPS)
export const ALLOWANCE = 500_000000n; // contract TOPLAM_HAK, 500 tUSD per term

/* ───────────────────────── health-factor bands (same edges as the contract) ───────────────────────── */

export type Band = "safe" | "watch" | "window" | "out" | "unknown";

export function hfBand(hf: string | bigint | null): Band {
  if (hf === null) return "unknown";
  const v = BigInt(hf);
  if (v >= HF_TARGET) return "safe";
  if (v >= HF_WINDOW_HIGH) return "watch";
  if (v >= HF_ONE) return "window";
  return "out";
}

export const BAND_LABEL: Record<Band, string> = {
  safe: "güvende",
  watch: "izleniyor",
  window: "yardım penceresi",
  out: "pencere dışı · risk",
  unknown: "fiyat bayat",
};

/* ───────────────────────── member chip (from tara() reason codes) ───────────────────────── */

export type ChipTone = "ok" | "neutral" | "copper" | "wait" | "navy" | "risk";

export interface Chip {
  tone: ChipTone;
  text: string;
  detail: string | null;
}

const SHORT_REASON: Record<number, string> = {
  1: "Açık kaydı var",
  2: "Borç sınırı aşıldı",
  3: "Hakkı yetmiyor",
  4: "Tekrar eşiği · bekliyor",
  5: "Kasa yetmiyor · bekliyor",
  6: "Risk bütçesi dolu · bekliyor",
  7: "Havuz hatası",
  8: "Tur dolu · sonraki tura",
};

export function previewEntry(m: MemberDTO, preview: PreviewDTO | null) {
  const a = m.address.toLowerCase();
  return preview?.entries.find((e) => e.member.toLowerCase() === a) ?? null;
}

/**
 * Treasury value each preview candidate is evaluated against. Mirrors tara(): every eligible
 * candidate ahead in the queue reduces the simulated treasury by principal + tip.
 */
export function previewTreasury(preview: PreviewDTO | null, treasury: string): Map<string, bigint> {
  const out = new Map<string, bigint>();
  let t = BigInt(treasury);
  for (const e of preview?.entries ?? []) {
    out.set(e.member.toLowerCase(), t);
    if (e.reason === ELIGIBLE) t -= BigInt(e.amount) + BigInt(e.tip);
  }
  return out;
}

export function memberChip(m: MemberDTO, preview: PreviewDTO | null, k0: string, treasury: string): Chip {
  if (!m.active) return { tone: "risk", text: "Vadesinde ödemedi", detail: "Üyelik pasif, kayıp kesinleşti" };
  const p = previewEntry(m, preview);
  if (p) {
    if (p.reason === ELIGIBLE) {
      return { tone: "copper", text: "Sırada · kese açılınca", detail: `${formatTusd(p.amount)} tUSD destek alacak` };
    }
    const atEval = previewTreasury(preview, treasury).get(m.address.toLowerCase()) ?? BigInt(treasury);
    return {
      tone: "wait",
      text: SHORT_REASON[p.reason] ?? decision(p.reason).label,
      detail: reasonDetail(p.reason, atEval.toString(), k0),
    };
  }
  if (m.record.open) {
    return {
      tone: "navy",
      text: "Destek aldı · ödeme bekleniyor",
      detail: `${formatTusd(repaymentDue(BigInt(m.record.amount)))} tUSD geri ödeyecek`,
    };
  }
  const band = hfBand(m.hf);
  if (band === "unknown") return { tone: "neutral", text: "Fiyat bayat", detail: "Sözleşme değerlendirme yapmıyor" };
  if (band === "out") return { tone: "risk", text: "Pencere dışı", detail: "HF 1,00'ın altında; KESE müdahale etmez" };
  if (band === "safe") return { tone: "ok", text: "Güvende", detail: null };
  if (band === "watch") return { tone: "neutral", text: "İzleniyor", detail: null };
  return { tone: "copper", text: "Yardım penceresinde", detail: null };
}

/** Plain-Turkish reason with the numbers the contract compared (no invented values). */
export function reasonDetail(reason: number, treasury: string, k0: string): string {
  if (reason === 4) {
    // Contract test is treasury * 2 < K0; K0 / 2 is shown rounded down to the micro-unit.
    return `kasa ${formatTusd(treasury)} < yarı ${formatTusd(BigInt(k0) / 2n)}`;
  }
  if (reason === 5) return `kasa ${formatTusd(treasury)} tUSD`;
  return decision(reason).label;
}

/* ───────────────────────── callers ───────────────────────── */

export type CallerKind = "manual" | "keeper" | "other";

export function callerKind(addr: string | null | undefined, addresses: ApiState["addresses"]): CallerKind {
  const a = addr?.toLowerCase();
  if (a && a === addresses.bekci.toLowerCase()) return "keeper";
  if (a && a === addresses.demo.toLowerCase()) return "manual";
  return "other";
}

export const CALLER_LABEL: Record<CallerKind, string> = { manual: "Elle", keeper: "Bekçi", other: "Başka adres" };

export function sameCaller(addresses: ApiState["addresses"]) {
  return addresses.demo.toLowerCase() === addresses.bekci.toLowerCase();
}

type Rescued = Extract<EventDTO, { kind: "rescued" }>;

export function lastRescue(m: MemberDTO, events: EventDTO[]): Rescued | null {
  const a = m.address.toLowerCase();
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e?.kind === "rescued" && e.member.toLowerCase() === a) return e;
  }
  return null;
}

export function lastRepaid(m: MemberDTO, events: EventDTO[]): Extract<EventDTO, { kind: "repaid" }> | null {
  const a = m.address.toLowerCase();
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e?.kind === "repaid" && e.member.toLowerCase() === a) return e;
  }
  return null;
}

/**
 * What the keeper puppet says about a member: the member's real tara() decision in plain Turkish.
 * Never invents a number; uses the treasury the contract compared (see previewTreasury).
 */
export function puppetSpeech(m: MemberDTO, preview: PreviewDTO | null, k0: string, treasury: string): string {
  const name = MEMBER_LABELS[m.name as MemberName];
  if (preview === null) return `Fiyat bayat; sözleşme şu an kimseyi değerlendirmiyor. ${name} için karar yok.`;
  const p = previewEntry(m, preview);
  if (p) {
    if (p.reason === ELIGIBLE) return `Üyeyi ben seçemem. Sıra ${name} için geldi: sözleşme kese açılınca ${formatTusd(p.amount)} tUSD verecek. Henüz işlem değil.`;
    const atEval = previewTreasury(preview, treasury).get(m.address.toLowerCase()) ?? BigInt(treasury);
    if (p.reason === 4) {
      return `${name} için seçim benim değil. Sözleşme diyor ki: tekrar eşiği. Kasa ${formatTusd(atEval)}, gereken ${formatTusd(BigInt(k0) / 2n)}.`;
    }
    return `${name} için seçim benim değil. Sözleşme diyor ki: ${decision(p.reason).label}.`;
  }
  if (m.record.open) {
    return `Seçimi sözleşme yapar. ${name} için tara() listesinde karar yok. Açık kaydı için ${formatTusd(repaymentDue(BigInt(m.record.amount)))} tUSD geri ödemeli.`;
  }
  return `${name} şu an tara() listesinde değil: HF ${formatHf(m.hf)} (${BAND_LABEL[hfBand(m.hf)]}).`;
}

export interface CallerStats {
  rounds: number;
  last: ProofDTO["rounds"][number] | null;
}

/** Counts kurtar() transactions by their signer (tx.from read from the chain). */
export function callerStats(proof: ProofDTO | null, address: string): CallerStats {
  const a = address.toLowerCase();
  const mine = (proof?.rounds ?? []).filter((r) => r.from?.toLowerCase() === a);
  const last = mine.reduce<CallerStats["last"]>(
    (best, r) => (best === null || BigInt(r.blockNumber) > BigInt(best.blockNumber) ? r : best),
    null,
  );
  return { rounds: mine.length, last };
}

/* ───────────────────────── decision feed ───────────────────────── */

export type FeedRow =
  | {
      kind: "rescued";
      key: string;
      round: string;
      member: string;
      amount: string;
      hfBefore: string;
      hfAfter: string;
      tip: string;
      caller: CallerKind;
      txHash: string;
    }
  | { kind: "deferred"; key: string; round: string; member: string; reason: string; txHash: string }
  | { kind: "repaid"; key: string; member: string; amount: string; treasury: string; txHash: string }
  | { kind: "defaulted"; key: string; member: string; loss: string; txHash: string };

/** Newest transaction first; inside a transaction, the contract's log order. */
export function feedRows(events: EventDTO[], k0: string, addresses: ApiState["addresses"]): FeedRow[] {
  const groups = new Map<string, EventDTO[]>();
  for (const e of events) {
    const g = groups.get(e.txHash);
    if (g) g.push(e);
    else groups.set(e.txHash, [e]);
  }
  const rows: FeedRow[] = [];
  for (const group of [...groups.values()].reverse()) {
    for (const e of group) {
      const key = `${e.txHash}:${e.logIndex}`;
      if (e.kind === "rescued") {
        rows.push({
          kind: "rescued",
          key,
          round: e.round,
          member: e.member,
          amount: formatTusd(e.amount),
          hfBefore: formatHf(e.hfBefore),
          hfAfter: formatHf(e.hfAfter),
          tip: formatTusd(e.tip),
          caller: callerKind(e.caller, addresses),
          txHash: e.txHash,
        });
      } else if (e.kind === "deferred") {
        const label = SHORT_REASON[e.reason]?.split(" · ")[0]?.toLowerCase() ?? decision(e.reason).label;
        const why = e.reason === 4 || e.reason === 5 ? `${label} (${reasonDetail(e.reason, e.treasury, k0)})` : label;
        rows.push({ kind: "deferred", key, round: e.round, member: e.member, reason: why, txHash: e.txHash });
      } else if (e.kind === "repaid") {
        rows.push({ kind: "repaid", key, member: e.member, amount: formatTusd(e.amount), treasury: formatTusd(e.treasury), txHash: e.txHash });
      } else if (e.kind === "defaulted") {
        rows.push({ kind: "defaulted", key, member: e.member, loss: formatTusd(e.loss), txHash: e.txHash });
      }
    }
  }
  return rows;
}

/* ───────────────────────── small formatters ───────────────────────── */

export function nameOf(members: MemberDTO[], addr: string): string {
  const a = addr.toLowerCase();
  const m = members.find((x) => x.address.toLowerCase() === a);
  return m ? MEMBER_LABELS[m.name as MemberName] : `${addr.slice(0, 6)}…${addr.slice(-4)}`;
}

/** "12 sn önce", "4 dk önce", "2 sa önce", "3 g önce". */
export function ago(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 60) return `${s} sn önce`;
  if (s < 3600) return `${Math.floor(s / 60)} dk önce`;
  if (s < 86400) return `${Math.floor(s / 3600)} sa önce`;
  return `${Math.floor(s / 86400)} g önce`;
}

/** Remaining time until the repayment deadline: "6 g 23 sa", "4 sa 12 dk", or "süresi doldu". */
export function dueIn(dueAt: string, now: number): string {
  const left = Number(dueAt) - now;
  if (left <= 0) return "süresi doldu";
  const d = Math.floor(left / 86400);
  const h = Math.floor((left % 86400) / 3600);
  const m = Math.floor((left % 3600) / 60);
  return d > 0 ? `${d} g ${h} sa` : `${h} sa ${m} dk`;
}

/** Half-up rounding of a fixed-point integer to `fraction` digits, Turkish separators. */
export function formatRounded(value: string | bigint, decimals: number, fraction: number): string {
  const v = BigInt(value);
  const drop = 10n ** BigInt(decimals - fraction);
  const rounded = ((v + drop / 2n) / drop) * drop;
  return formatFixed(rounded, decimals, fraction, fraction);
}

export function pct(part: bigint, whole: bigint): number {
  if (whole <= 0n) return 0;
  const p = Number((part * 10000n) / whole) / 100;
  return Math.min(100, Math.max(0, p));
}

export function formatMon(wei: string): string {
  return formatFixed(wei, 18, 2, 2);
}
