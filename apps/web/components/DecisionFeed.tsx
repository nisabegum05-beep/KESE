import type { ApiState, EventDTO, MemberDTO, ProofDTO } from "@/lib/types";
import { CALLER_LABEL, callerKind, feedRows, nameOf } from "@/lib/view";
import { TxLink } from "./TxLink";

interface Props {
  chainId: number;
  events: EventDTO[];
  members: MemberDTO[];
  k0: string;
  proof: ProofDTO | null;
  addresses: ApiState["addresses"];
}

/** Round-by-round decisions decoded from receipts and logs, newest first. */
export function DecisionFeed({ chainId, events, members, k0, addresses, proof }: Props) {
  const rows = feedRows(events, k0, addresses);
  const callers = new Map<string, string>();
  for (const round of proof?.rounds ?? []) {
    if (round.from) callers.set(round.txHash, round.from);
  }
  for (const event of events) {
    if (event.kind === "rescued") callers.set(event.txHash, event.caller);
  }
  const who = (a: string) => nameOf(members, a);
  return (
    <section className="card feed">
      <h3>Karar akışı</h3>
      {rows.length === 0 ? (
        <p className="muted empty">Henüz KESE işlemi yok</p>
      ) : (
        <ol>
          {rows.map((r) => (
            <li key={r.key} className={`feed-row ${r.kind}`}>
              <span className="feed-mark" aria-hidden="true" />
              <span className="feed-text num">
                {r.kind === "rescued" ? (
                  <>
                    Tur {r.round} · <strong>{who(r.member)}</strong> {r.amount} tUSD · HF {r.hfBefore} → {r.hfAfter} · bahşiş {r.tip} →{" "}
                    <span className={`callchip ${r.caller}`}>{CALLER_LABEL[r.caller]}</span>
                  </>
                ) : null}
                {r.kind === "deferred" ? (
                  <>
                    Tur {r.round} · <strong>{who(r.member)}</strong> bekledi: {r.reason}{" "}
                    {callers.has(r.txHash) && (
                      <span className={`callchip ${callerKind(callers.get(r.txHash), addresses)}`}>
                        {CALLER_LABEL[callerKind(callers.get(r.txHash), addresses)]}
                      </span>
                    )}
                  </>
                ) : null}
                {r.kind === "repaid" ? (
                  <>
                    <strong>{who(r.member)}</strong> {r.amount} tUSD geri ödedi · kasa {r.treasury}
                  </>
                ) : null}
                {r.kind === "defaulted" ? (
                  <>
                    <strong>{who(r.member)}</strong> vadesinde ödemedi · kayıp {r.loss} tUSD
                  </>
                ) : null}
              </span>
              <span className="feed-src">kaynak: sözleşme olayı</span>
              <TxLink chainId={chainId} hash={r.txHash} />
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
