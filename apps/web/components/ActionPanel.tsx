import { formatTusd } from "@kese/shared/format";
import type { MemberName } from "@kese/shared/members";
import { repaymentDue } from "@kese/shared/math";
import { DISPLAY_NAME } from "@/lib/names";
import type { ActionName, StateDTO, TxPhase } from "@/lib/types";
import { TxLink } from "./TxLink";

const DONE_TEXT: Record<ActionName, string> = {
  priceDrop: "Fiyat düşürüldü",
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
        <button className="btn secondary" disabled={busy} onClick={() => run("priceDrop")}>
          {pendingOn("priceDrop") ? "makbuz bekleniyor…" : "Fiyatı %10 düşür"}
        </button>
        <button className="btn primary" disabled={busy} onClick={() => run("rescue")}>
          {pendingOn("rescue") ? "makbuz bekleniyor…" : "KESEYİ AÇ"}
        </button>
        <button className="btn ghost" title={payLabel} disabled={busy || payer === null} onClick={() => payer && run("repay", payer.name)}>
          {pendingOn("repay") ? "makbuz bekleniyor…" : "Öde"}
        </button>
      </div>
      <div className={`txstatus ${tx.phase}`} aria-live="polite">
        {tx.phase === "idle" ? "Hazır. Her düğme Monad testnet'e tek bir işlem gönderir." : null}
        {tx.phase === "pending" ? "İşlem gönderildi, makbuz bekleniyor…" : null}
        {tx.phase === "failed" ? `İşlem başarısız: ${tx.error}` : null}
        {tx.phase === "confirmed" ? (
          <>
            Makbuz geldi · {DONE_TEXT[tx.action]} · <TxLink chainId={chainId} hash={tx.hash} />
          </>
        ) : null}
      </div>
    </section>
  );
}
