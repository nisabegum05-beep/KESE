import { ANVIL_ID } from "@kese/shared/chains";
import { formatPrice8 } from "@kese/shared/format";
import type { StateDTO } from "@/lib/types";
import { ago } from "@/lib/view";
import { AddressLink } from "./AddressLink";
import { Logo } from "./Logo";

interface Props {
  chainId: number;
  kese: string;
  s: StateDTO;
  now: number; // chain time, seconds
  connectionLost: boolean;
  onRetry: () => void;
}

function termText(s: StateDTO, now: number) {
  if (s.setupOpen) return "Kurulum açık";
  const left = Number(s.termEnd) - now;
  if (left <= 0) return "Dönem bitti · hesaplaşma";
  return `Dönem açık · ${Math.ceil(left / 86400)} gün kaldı`;
}

export function TopBar({ chainId, kese, s, now, connectionLost, onRetry }: Props) {
  const local = chainId === ANVIL_ID;
  return (
    <header className="topbar">
      <div className="brand">
        <Logo />
        <span className="wordmark">KESE</span>
      </div>

      <div className="topbar-facts">
        <span className={`netbadge ${local ? "local" : "testnet"}`}>
          <span className="dot" />
          {local ? "Yerel Anvil (yedek)" : "Monad testnet"} · chain {chainId} · blok <span className="num">{s.blockNumber}</span>
        </span>
        <span className="fact">
          KESE <AddressLink chainId={chainId} address={kese} />
        </span>
        <span className="fact">{termText(s, now)}</span>
        <span className="fact">
          Test WMON fiyatı <strong className="num">{formatPrice8(s.price8)} $</strong>
          <span className="muted"> · {ago(now - Number(s.priceUpdatedAt))}</span>
        </span>
      </div>

      <div className="topbar-end">
        {connectionLost ? (
          <button className="linkbtn warn" onClick={onRetry}>
            Bağlantı koptu · yeniden dene
          </button>
        ) : null}
        <span className="signnote">Demo hesaplar sunucuda imzalanır (yalnız testnet)</span>
      </div>
    </header>
  );
}

export function IntroStrip() {
  return (
    <section className="intro">
      <h1>Kasada para varken Ayşe neden bekliyor?</h1>
      <p>Herkes tetikleyebilir. Sırayı ve bütçeyi sözleşme belirler. Teminat satılmaz, borç doğrudan test havuzuna ödenir.</p>
    </section>
  );
}
