import { ANVIL_ID } from "@kese/shared/chains";
import { formatPrice8 } from "@kese/shared/format";
import type { StateDTO } from "@/lib/types";
import { ago } from "@/lib/view";
import { AddressLink } from "./AddressLink";

interface Props {
  chainId: number;
  kese: string;
  s: StateDTO;
  now: number; // chain time, seconds
  connectionLost: boolean;
  busy: boolean;
  onRetry: () => void;
  onRefreshPrice: () => void;
}

const PRICE_MAX_AGE = 3600; // oracle staleness limit used by the test pool (1 hour)

function termText(s: StateDTO, now: number) {
  if (s.setupOpen) return "Kurulum açık";
  const left = Number(s.termEnd) - now;
  if (left <= 0) return "Dönem bitti · hesaplaşma";
  return `Dönem açık · ${Math.ceil(left / 86400)} gün kaldı`;
}

export function TopBar({ chainId, kese, s, now, connectionLost, busy, onRetry, onRefreshPrice }: Props) {
  const local = chainId === ANVIL_ID;
  const age = now - Number(s.priceUpdatedAt);
  const stale = s.priceStale || age > PRICE_MAX_AGE;
  return (
    <header className="topbar">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="logo-img" src="/kese-logo.png" alt="KESE · Monad Kayseri v2 · Ahilik Dayanışma Sandığı" width={176} height={62} />

      <div className="topbar-facts">
        <span className={`netbadge ${local ? "local" : "testnet"}`}>
          <span className="dot" />
          {local ? "Yerel Anvil (yedek)" : "Monad Testnet"} · Chain {chainId} · Blok <span className="num">{s.blockNumber}</span>
        </span>
        <span className="fact">
          KESE <AddressLink chainId={chainId} address={kese} />
        </span>
        <span className="fact pill olive">{termText(s, now)}</span>
        <span className={`fact pill ${stale ? "red" : ""}`}>
          Test WMON fiyatı <strong className="num">{formatPrice8(s.price8)} $</strong> · {ago(age)}
        </span>
        {stale ? (
          <button className="btn small danger" disabled={busy} onClick={onRefreshPrice}>
            Fiyatı tazele
          </button>
        ) : null}
      </div>

      <div className="topbar-end">
        <button className="linkbtn" onClick={() => document.querySelector<HTMLDialogElement>("#kese-intro")?.showModal()}>KESE nedir?</button>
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
      <h1>Kasada para varken Begüm neden bekliyor?</h1>
      <p>Herkes tetikleyebilir. Sırayı ve bütçeyi sözleşme belirler. Teminat satılmaz, borç doğrudan test havuzuna ödenir.</p>
    </section>
  );
}
