import { useEffect, useState } from "react";
import { createPublicClient, http, type Hash } from "viem";
import { chainFor } from "@kese/shared/chains";
import { formatTusd } from "@kese/shared/format";
import type { MemberName } from "@kese/shared/members";
import { repaymentDue } from "@kese/shared/math";
import { DISPLAY_NAME } from "@/lib/names";
import type { ActionName, StateDTO, TxPhase } from "@/lib/types";
import { TxLink } from "./TxLink";

/** Vercel builds expose NEXT_PUBLIC_VERCEL_ENV; that deployment holds no keys, so it cannot send transactions. */
const readOnly = Boolean(process.env.NEXT_PUBLIC_VERCEL_ENV);

const DONE_TEXT: Record<ActionName, string> = {
  priceDrop: "Fiyat düşürüldü",
  priceRise: "Fiyat yükseltildi",
  refreshPrice: "Fiyat tazelendi",
  rescue: "Kese açıldı",
  repay: "Geri ödeme yapıldı",
};

interface Props {
  chainId: number;
  s: StateDTO;
  tx: TxPhase;
  run: (action: ActionName, member?: MemberName) => void;
}

/** Three demo controls, each shown once. Every press sends one real testnet transaction and waits for its receipt. */
export function ActionPanel({ chainId, s, tx, run }: Props) {
  const hash=tx.phase==="confirmed"?tx.hash:undefined;
  const [receipt,setReceipt]=useState<{hash:string;block:bigint}|null>(null);
  useEffect(()=>{
    if(!hash)return;
    let active=true;
    const client=createPublicClient({chain:chainFor(chainId),transport:http()});
    void client.getTransactionReceipt({hash:hash as Hash}).then(r=>{if(active && r.status==="success")setReceipt({hash,block:r.blockNumber});}).catch(()=>{});
    return ()=>{active=false};
  },[hash,chainId]);
  const busy = tx.phase === "pending";
  const pendingOn = (a: ActionName) => busy && tx.action === a;
  const open = s.members.filter((m) => m.record.open);
  const payer = open.find((m) => BigInt(m.walletTusd) >= repaymentDue(BigInt(m.record.amount))) ?? null;
  const payLabel = payer
    ? `Öde · ${DISPLAY_NAME[payer.name]} ${formatTusd(repaymentDue(BigInt(payer.record.amount)))}`
    : open.length > 0
      ? "Öde · bakiye yetmiyor"
      : "Öde · açık kayıt yok";

  return (
    <section className="actions-card">
      <div className="actions">
        <div className="price-ctrl">
          <button className="btn secondary" disabled={busy || readOnly} onClick={() => run("priceDrop")}>
            {pendingOn("priceDrop") ? "makbuz bekleniyor…" : "Fiyatı %10 düşür"}
          </button>
          <button className="btn secondary" disabled={busy || readOnly} onClick={() => run("priceRise")}>
            {pendingOn("priceRise") ? "makbuz bekleniyor…" : "Fiyatı %5 yükselt"}
          </button>
        </div>
        <button className="btn primary" disabled={busy || readOnly} onClick={() => run("rescue")}>
          {pendingOn("rescue") ? "makbuz bekleniyor…" : "KESEYİ AÇ"}
        </button>
        <button className="btn ghost" title={payLabel} disabled={busy || readOnly || payer === null} onClick={() => payer && run("repay", payer.name)}>
          {pendingOn("repay") ? "makbuz bekleniyor…" : "Öde"}
        </button>
      </div>
      <div className={`txstatus ${tx.phase}`} aria-live="polite">
        {tx.phase === "idle" && readOnly ? "Salt okunur yayın: işlem gönderen düğmeler yalnız yerel demoda çalışır." : null}
        {tx.phase === "pending" ? "İstek gönderildi → makbuz bekleniyor…" : null}
        {tx.phase === "failed" ? `İşlem başarısız: ${tx.error}` : null}
        {tx.phase === "confirmed" ? (
          <>
            ✓ {DONE_TEXT[tx.action]} · {receipt?.hash === tx.hash ? `blok ${receipt.block}` : "makbuz onaylandı"} · <TxLink chainId={chainId} hash={tx.hash} />
          </>
        ) : null}
      </div>
    </section>
  );
}
