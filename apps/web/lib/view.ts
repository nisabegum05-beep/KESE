import { decision, ELIGIBLE } from "@kese/shared/reasons";
import { formatTusd } from "@kese/shared/format";
import { repaymentDue } from "@kese/shared/math";
import type { EventDTO, MemberDTO, PreviewDTO } from "./types";

export const HF_WINDOW_LOW = 10n ** 18n;
export const HF_WINDOW_HIGH = 105n * 10n ** 16n;

export type Tone = "ok" | "helped" | "waiting" | "risk" | "idle";

export interface MemberStatus {
  tone: Tone;
  title: string;
  detail: string | null;
}

/**
 * Plain-language status for a member card, derived only from on-chain state, the contract preview
 * and decoded events. No outcome is hard-coded.
 */
export function memberStatus(m: MemberDTO, preview: PreviewDTO | null, events: EventDTO[]): MemberStatus {
  const addr = m.address.toLowerCase();
  if (!m.active) return { tone: "risk", title: "Vadesinde ödemedi", detail: "Üyelik pasif, kayıp kesinleşti" };
  if (m.record.open) {
    const due = repaymentDue(BigInt(m.record.amount));
    return {
      tone: "helped",
      title: `Destek aldı · ${formatTusd(m.record.amount)} tUSD`,
      detail: `7 gün içinde ${formatTusd(due)} tUSD geri ödeyecek`,
    };
  }
  const p = preview?.entries.find((e) => e.member.toLowerCase() === addr);
  if (p && p.reason !== ELIGIBLE) {
    return { tone: "waiting", title: "Bekliyor", detail: decision(p.reason).label };
  }
  if (p && p.reason === ELIGIBLE) {
    return { tone: "waiting", title: "Destek sırasında", detail: `Kese açılınca ${formatTusd(p.amount)} tUSD alacak` };
  }
  const last = [...events].reverse().find((e) => "member" in e && e.member.toLowerCase() === addr);
  if (last?.kind === "repaid") return { tone: "ok", title: "Geri ödedi", detail: `${formatTusd(last.amount)} tUSD kasaya döndü` };
  if (m.hf === null) return { tone: "idle", title: "Fiyat verisi bayat", detail: "Sözleşme değerlendirme yapmıyor" };
  const hf = BigInt(m.hf);
  if (hf >= HF_WINDOW_HIGH) return { tone: "ok", title: "Güvende", detail: null };
  if (hf < HF_WINDOW_LOW) return { tone: "risk", title: "Pencerenin altında", detail: "HF 1,00'ın altında; KESE müdahale etmez" };
  return { tone: "waiting", title: "Risk penceresinde", detail: null };
}

export interface RoundView {
  txHash: string;
  round: string;
  caller: string | null;
  lines: { member: string; ok: boolean; text: string }[];
  treasuryAfter: string | null;
}

/** Groups decoded events into rounds (one per transaction) and repayments, newest first. */
export function timeline(events: EventDTO[]): (RoundView | (EventDTO & { kind: "repaid" | "defaulted" }))[] {
  const rounds = new Map<string, RoundView>();
  const out: (RoundView | (EventDTO & { kind: "repaid" | "defaulted" }))[] = [];
  for (const e of events) {
    if (e.kind === "repaid" || e.kind === "defaulted") {
      out.push(e);
      continue;
    }
    let r = rounds.get(e.txHash);
    if (!r) {
      r = { txHash: e.txHash, round: e.round, caller: null, lines: [], treasuryAfter: null };
      rounds.set(e.txHash, r);
      out.push(r);
    }
    if (e.kind === "rescued") {
      r.caller = e.caller;
      r.lines.push({ member: e.member, ok: true, text: `${formatTusd(e.amount)} tUSD destek` });
    } else if (e.kind === "deferred") {
      r.lines.push({ member: e.member, ok: false, text: decision(e.reason).label });
    } else if (e.kind === "roundEnded") {
      r.treasuryAfter = e.treasury;
    }
  }
  return out.reverse();
}
