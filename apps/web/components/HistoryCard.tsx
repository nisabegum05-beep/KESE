import { formatHf, formatTusd } from "@kese/shared/format";

export interface HistoryExample {
  tx: string;
  utc: string;
  block: number;
  observedBlock: number;
  debt: string; // micro-USDC
  hf18: string;
  principal: string; // computed from the record with the contract formula
}

/** Read-only historical evidence from Monad mainnet. Clearly separated from the testnet demo. */
export function HistoryCard({ h }: { h: HistoryExample }) {
  return (
    <section className="card history">
      <span className="tag">Tarihsel veri · Monad mainnet · salt okunur</span>
      <h3>Gerçek bir Neverland pozisyonu</h3>
      <p>
        Blok {h.observedBlock.toLocaleString("tr-TR")}: borç {formatTusd(h.debt)} USDC, sağlık {formatHf(h.hf18, 4)}.
        1,10 hedefi için gereken destek <strong>{formatTusd(h.principal)} USDC</strong>.
      </p>
      <p className="hint">
        100 blok sonra likide edildi ({h.utc.replace("T", " ").slice(0, 16)} UTC,{" "}
        <a href={`https://monadscan.com/tx/${h.tx}`} target="_blank" rel="noreferrer">
          işlem ↗
        </a>
        ). KESE bu işlemi gerçekleştirmedi; bu kart yalnız ihtiyacın büyüklüğünü gösterir.
      </p>
    </section>
  );
}
