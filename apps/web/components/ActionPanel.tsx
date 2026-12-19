import { formatTusd } from "@kese/shared/format";
import { MEMBER_LABELS, type MemberName } from "@kese/shared/members";
import { repaymentDue } from "@kese/shared/math";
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

/** The three demo controls. Each button sends one real testnet transaction and waits for its receipt. */
export function ActionPanel({ chainId, s, tx, run }: Props) {
  const busy = tx.phase === "pending";
  const pendingOn = (a: ActionName, m?: MemberName) => busy && tx.action === a && (m === undefined || tx.member === m);
  const payers = s.members.filter((m) => m.record.open && BigInt(m.walletTusd) >= repaymentDue(BigInt(m.record.amount)));

  return (
    <section className="actions-card">
      {s.priceStale ? (
        <div className="stale">
          <span>Fiyat 1 saatten eski. Sözleşme bayat fiyatla değerlendirme yapmaz.</span>
          <button className="btn small" disabled={busy} onClick={() => run("refreshPrice")}>
            {pendingOn("refreshPrice") ? "makbuz bekleniyor…" : "Fiyatı tazele"}
          </button>
        </div>
      ) : null}

      <div className="actions">
        <button className="btn secondary" disabled={busy} onClick={() => run("priceDrop")}>
          {pendingOn("priceDrop") ? "makbuz bekleniyor…" : "Fiyatı %10 düşür"}
        </button>
        <button className="btn primary" disabled={busy} onClick={() => run("rescue")}>
          {pendingOn("rescue") ? "makbuz bekleniyor…" : "Keseyi aç"}
        </button>
        {payers.map((m) => (
          <button key={m.name} className="btn ghost" disabled={busy} onClick={() => run("repay", m.name)}>
            {pendingOn("repay", m.name)
              ? "makbuz bekleniyor…"
              : `Öde · ${MEMBER_LABELS[m.name]} ${formatTusd(repaymentDue(BigInt(m.record.amount)))}`}
          </button>
        ))}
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
