import { formatTusd } from "@kese/shared/format";
import { formatRounded } from "@/lib/view";

export interface HistoryExample {
  tx: string;
  utc: string;
  block: number;
  observedBlock: number;
  debt: string; // micro-USDC
  hf18: string;
  principal: string; // computed from the record with the contract formula
}

/** Read-only historical evidence from Monad mainnet. Visually separated from the testnet demo. */
export function HistoryCard({ h }: { h: HistoryExample }) {
  return (
    <section className="card history">
      <span className="history-tag">TARİHSEL VERİ · Monad mainnet · salt okunur</span>
      <p>
        Neverland, blok <span className="num">{h.observedBlock}</span>: borç ≈ <span className="num">{formatRounded(h.debt, 6, 2)}</span> USDC, HF{" "}
        <span className="num">{formatRounded(h.hf18, 18, 6)}</span>. 1,10 hedefi için hesaplanan R ={" "}
        <strong className="num">{formatTusd(h.principal)}</strong> USDC.
      </p>
      <p className="muted">
        Likidasyon {h.block - h.observedBlock} blok sonra ({h.utc.replace("T", " ").slice(0, 16)} UTC,{" "}
        <a href={`https://monadscan.com/tx/${h.tx}`} target="_blank" rel="noreferrer">
          işlem ↗
        </a>
        ). KESE bu işlemi gerçekleştirmedi.
      </p>
    </section>
  );
}
