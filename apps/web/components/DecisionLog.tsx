import { MEMBER_LABELS, type MemberName } from "@kese/shared/members";
import { formatTusd } from "@kese/shared/format";
import type { EventDTO } from "@/lib/types";
import { timeline } from "@/lib/view";
import { TxLink } from "./TxLink";

interface Props {
  chainId: number;
  events: EventDTO[];
  names: Record<string, MemberName>;
  demo: string;
  bekci: string;
}

/** Contract decisions read from transaction receipts and logs. */
export function DecisionLog({ chainId, events, names, demo, bekci }: Props) {
  const items = timeline(events);
  const who = (a: string) => {
    const n = names[a.toLowerCase()];
    return n ? MEMBER_LABELS[n] : a.slice(0, 8);
  };
  const callerLabel = (c: string | null) =>
    c === null ? "" : c.toLowerCase() === bekci.toLowerCase() ? "Bekçi (otomatik)" : c.toLowerCase() === demo.toLowerCase() ? "Elle" : c.slice(0, 8);
  return (
    <section className="card log">
      <h3>Sözleşmenin kararları</h3>
      {items.length === 0 ? <p className="hint">Henüz kese açılmadı.</p> : null}
      <ol>
        {items.map((it) =>
          "lines" in it ? (
            <li key={it.txHash} className="round">
              <div className="row-between">
                <strong>
                  Tur {it.round}
                  {it.caller ? <span className="caller"> · {callerLabel(it.caller)}</span> : null}
                </strong>
                <TxLink chainId={chainId} hash={it.txHash} />
              </div>
              <ul>
                {it.lines.map((l) => (
                  <li key={l.member} className={l.ok ? "ok" : "wait"}>
                    <span className="who">{who(l.member)}</span> {l.ok ? "✓" : "⏸"} {l.text}
                  </li>
                ))}
              </ul>
              {it.treasuryAfter ? <div className="hint">Kasa: {formatTusd(it.treasuryAfter)} tUSD</div> : null}
            </li>
          ) : (
            <li key={`${it.txHash}:${it.logIndex}`} className="repaid">
              <div className="row-between">
                <span>
                  <span className="who">{who(it.member)}</span>{" "}
                  {it.kind === "repaid"
                    ? `${formatTusd(it.amount)} tUSD geri ödedi · kasa ${formatTusd(it.treasury)}`
                    : `ödemedi · kayıp ${formatTusd(it.loss)}`}
                </span>
                <TxLink chainId={chainId} hash={it.txHash} />
              </div>
            </li>
          ),
        )}
      </ol>
    </section>
  );
}
