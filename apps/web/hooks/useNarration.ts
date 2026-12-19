"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatTusd, shortAddress } from "@kese/shared/format";
import { decision } from "@kese/shared/reasons";
import type { MemberName } from "@kese/shared/members";
import type { ApiState, EventDTO, TxPhase } from "@/lib/types";
import { usePriceDrop } from "./usePriceDrop";
import { callerKind, nameOf } from "@/lib/view";

export interface Notice {
  key: string;
  target: MemberName | "price";
  text: string;
  txHash: string;
}

function narrate(events: EventDTO[], data: ApiState): Notice[] {
  const notes: Notice[] = [];
  const members = data.state.members;
  const who = (address: string) => nameOf(members, address);
  const narrated = new Set<string>();
  for (const e of events) {
    if (e.kind === "roundEnded") continue;
    const target = members.find(m => m.address.toLowerCase() === e.member.toLowerCase())?.name;
    if (!target) continue;
    let text: string;
    if (e.kind === "rescued") {
      if (narrated.has(e.txHash)) continue;
      narrated.add(e.txHash);
      const rescues = events.filter((r): r is typeof e => r.kind === "rescued" && r.txHash === e.txHash);
      const amounts = rescues.map(r => `${who(r.member)} · ${formatTusd(r.amount)} tUSD`).join(", ");
      const caller = callerKind(e.caller, data.addresses);
      const addr = shortAddress(e.caller);
      if (caller === "manual") text = `Bu kurtarmayı Demo hesap (${addr}) gönderdi. ${amounts}. Kararı sözleşme verdi.`;
      else if (caller === "keeper") {
        const tip = rescues.reduce((sum, r) => sum + BigInt(r.tip), 0n);
        text = `Bunu ben gönderdim (${addr}). ${amounts}. Bahşiş ${formatTusd(tip)} tUSD bana geldi.`;
      } else text = `Bunu ben yapmadım, ${addr} adresi tetikledi. Sözleşme yine aynı sırayı uyguladı. ${amounts}.`;
    } else if (e.kind === "deferred") {
      text = e.reason === 4
        ? `${who(e.member)} bekliyor: tekrar eşiği. Karar anında kasa ${formatTusd(e.treasury)}, gereken ${formatTusd(BigInt(data.state.k0) / 2n)}.`
        : `${who(e.member)} bekliyor: ${decision(e.reason).label}.`;
    } else if (e.kind === "repaid") {
      text = `${who(e.payer)} ${formatTusd(e.amount)} tUSD geri ödedi. Kasa ${formatTusd(e.treasury)} tUSD oldu.`;
    } else {
      text = `${who(e.member)} vadesinde ödemedi. Kayıp ${formatTusd(e.loss)} tUSD.`;
    }
    notes.push({ key: `${e.txHash}:${e.logIndex}`, txHash: e.txHash, target, text });
  }
  return notes;
}

export function useNarration(data: ApiState | null, tx: TxPhase) {
  const drop = usePriceDrop(data);
  const seen = useRef(new Set<string>());
  const deployment = useRef("");
  const [queue, setQueue] = useState<Notice[]>([]);
  const next = useCallback(() => setQueue(q => q.slice(1)), []);
  useEffect(() => {
    if (!data) return;
    const scene = `${data.network.chainId}:${data.addresses.kese}`;
    const initial = deployment.current !== scene;
    if (initial) {
      deployment.current = scene;
      seen.current.clear();
      setQueue([]);
    }
    const events = [...data.events, ...(tx.phase === "confirmed" ? tx.events : [])];
    const fresh = events.filter(e => {
      const key = `${e.txHash}:${e.logIndex}`;
      if (seen.current.has(key)) return false;
      seen.current.add(key);
      return true;
    }).sort((a,b) => Number(BigInt(a.blockNumber) - BigInt(b.blockNumber)) || a.logIndex - b.logIndex);
    if (initial) return;
    const notes = narrate(fresh, data);
    if (tx.phase === "confirmed" && tx.action === "priceDrop" && !seen.current.has(tx.hash)) {
      seen.current.add(tx.hash);
      notes.unshift({ key: tx.hash, txHash: tx.hash, target: "price", text: "Test fiyatı %10 düştü." });
    }
    if (drop && !seen.current.has(drop.key)) {
      seen.current.add(drop.key);
      notes.unshift(drop);
    }
    if (notes.length) setQueue(q => [...q, ...notes].slice(0, 3));
  }, [data, tx, drop]);
  return { notice: queue[0], next, drop };
}
