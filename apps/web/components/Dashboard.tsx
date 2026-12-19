"use client";

import { useMemo, useRef } from "react";
import { addressUrl } from "@kese/shared/chains";
import type { MemberName } from "@kese/shared/members";
import { formatPrice8, shortAddress } from "@kese/shared/format";
import { useKese } from "@/hooks/useKese";
import type { TxPhase } from "@/lib/types";
import { memberStatus } from "@/lib/view";
import { DecisionLog } from "./DecisionLog";
import { HistoryCard, type HistoryExample } from "./HistoryCard";
import { Logo } from "./Logo";
import { MemberCard } from "./MemberCard";
import { TreasuryPanel } from "./TreasuryPanel";
import { TxLink } from "./TxLink";

const ACTION_TEXT = {
  priceDrop: "Fiyat düşürülüyor",
  refreshPrice: "Fiyat tazeleniyor",
  rescue: "Kese açılıyor",
  repay: "Geri ödeme gönderiliyor",
} as const;

export function Dashboard({ history }: { history: HistoryExample }) {
  const { data, loadError, tx, run } = useKese();
  const firstCollateral = useRef(new Map<string, string>());

  const names = useMemo(() => {
    const map: Record<string, MemberName> = {};
    for (const m of data?.state.members ?? []) map[m.address.toLowerCase()] = m.name;
    return map;
  }, [data?.state.members]);

  if (!data) {
    return (
      <main className="shell center">
        <Logo size={56} />
        <p>{loadError ? `Zincire bağlanılamadı: ${loadError}` : "Zincirden okunuyor…"}</p>
      </main>
    );
  }

  const { state: s, network, addresses, events } = data;
  const busy = tx.phase === "pending";
  for (const m of s.members) if (!firstCollateral.current.has(m.name)) firstCollateral.current.set(m.name, m.collateral);
  const keseUrl = addressUrl(network.chainId, addresses.kese);

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <div>
            <h1>KESE</h1>
            <p className="tagline">Ahi sandığından ilham alan ortak borç desteği</p>
          </div>
        </div>
        <div className="question">Kasada para varken Ayşe neden bekliyor?</div>
        <div className="netinfo">
          <span className={`net ${network.chainId === 10143 ? "testnet" : "local"}`}>{network.label}</span>
          <span className="price">
            WMON {formatPrice8(s.price8)} $ <small>(test fiyatı)</small>
          </span>
          {keseUrl ? (
            <a href={keseUrl} target="_blank" rel="noreferrer" className="mono small">
              KESE {shortAddress(addresses.kese)} ↗
            </a>
          ) : (
            <span className="mono small">KESE {shortAddress(addresses.kese)}</span>
          )}
        </div>
      </header>

      <section className="members">
        {s.members.map((m) => (
          <MemberCard
            key={m.name}
            member={m}
            status={memberStatus(m, s.preview, events)}
            initialCollateral={firstCollateral.current.get(m.name) ?? null}
            canRepay={m.record.open}
            repaying={tx.phase === "pending" && tx.action === "repay" && tx.member === m.name}
            onRepay={() => void run("repay", m.name)}
          />
        ))}
      </section>

      <section className="lower">
        <div className="col">
          <TreasuryPanel s={s} />
          <div className="actions">
            <button className="btn primary" disabled={busy} onClick={() => void run("rescue")}>
              Keseyi aç
            </button>
            <button className="btn" disabled={busy} onClick={() => void run("priceDrop")}>
              Fiyatı %10 düşür
            </button>
            {s.priceStale ? (
              <button className="btn" disabled={busy} onClick={() => void run("refreshPrice")}>
                Fiyatı tazele
              </button>
            ) : null}
          </div>
          <TxBanner tx={tx} chainId={network.chainId} />
        </div>
        <div className="col">
          <DecisionLog chainId={network.chainId} events={events} names={names} demo={addresses.demo} bekci={addresses.bekci} />
          <HistoryCard h={history} />
        </div>
      </section>

      <footer className="foot">
        Kararı sunucu değil, sözleşme verir. Herkes keseyi açabilir. Teminat satılmaz. Sigorta değildir, kurtarma garantisi
        yoktur. Yalnız test tokenları.
      </footer>
    </main>
  );
}

function TxBanner({ tx, chainId }: { tx: TxPhase; chainId: number }) {
  if (tx.phase === "idle") return <div className="txbanner muted">Hazır.</div>;
  if (tx.phase === "pending") return <div className="txbanner pending">{ACTION_TEXT[tx.action]}… zincir onayı bekleniyor</div>;
  if (tx.phase === "failed") return <div className="txbanner failed">İşlem başarısız: {tx.error}</div>;
  return (
    <div className="txbanner confirmed">
      Onaylandı · <TxLink chainId={chainId} hash={tx.hash} />
    </div>
  );
}
