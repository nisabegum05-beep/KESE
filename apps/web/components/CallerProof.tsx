import { shortAddress } from "@kese/shared/format";
import type { ReactNode, RefObject } from "react";
import type { ApiState, ProofDTO } from "@/lib/types";
import { ago, callerStats, formatMon, sameCaller, type CallerStats } from "@/lib/view";
import { AddressLink } from "./AddressLink";
import { HandIcon, LanternIcon } from "./icons";
import { TxLink } from "./TxLink";

interface Props {
  chainId: number;
  addresses: ApiState["addresses"];
  proof: ProofDTO | null;
  proofError: string | null;
  puppetHomeRef: RefObject<HTMLDivElement | null>;
}

/**
 * Evidence that the manual caller and the keeper are two different addresses.
 * Counts and "last seen" come only from kurtar() transactions read on-chain (tx.from).
 * The keeper writes no heartbeat, so its liveness is never claimed: without a transaction it is "bilinmiyor".
 */
export function CallerProof({ chainId, addresses, proof, proofError, puppetHomeRef }: Props) {
  const same = sameCaller(addresses);
  const now = proof ? Number(proof.latestTime) : null;
  const manual = callerStats(proof, addresses.demo);
  const keeper = callerStats(proof, addresses.bekci);

  return (
    <section className={`card proof ${same ? "alarm" : ""}`}>
      <div className="proof-head">
        <h3>İki ayrı çağıran</h3>
        <span className="muted">kurtar() işlemlerinin imzacısı zincirden okunur</span>
      </div>

      {same ? (
        <p className="alarm-text">Bekçi ve elle çağıran aynı adres. Otomasyon kanıtı yok.</p>
      ) : null}

      <CallerRow
        icon={<HandIcon />}
        title="Elle tetikleyen"
        sub="Demo hesap"
        kind="manual"
        chainId={chainId}
        address={addresses.demo}
        balance={proof?.balances.demo ?? null}
        stats={manual}
        known={!!proof && proof.rounds.every(r => r.from !== null)}
        now={now}
      />
      <div className="kukla-home" ref={puppetHomeRef} aria-hidden="true" />
      <small className="puppet-label">Bekçi · ayrı test adresi {shortAddress(addresses.bekci)} · Sürükle</small>
      <CallerRow
        icon={<LanternIcon />}
        title="Bekçi"
        sub="ayrı test adresi"
        kind="keeper"
        chainId={chainId}
        address={addresses.bekci}
        balance={proof?.balances.bekci ?? null}
        stats={keeper}
        known={!!proof && proof.rounds.every(r => r.from !== null)}
        now={now}
      />

      <p className="hint">
        Kurallar çağırana göre değişmez: sırayı ve tutarı sözleşme belirler. Bahşiş (R/200) işlemi gönderen adrese gider.
      </p>

      <div className="keeper-state">
        <span className="eyebrow">Bekçi durumu</span>
        <strong>bilinmiyor</strong>
        {keeper.last ? (
          <span>
            Son görülme: blok <span className="num">{keeper.last.blockNumber}</span>
            {keeper.last.time && now ? <span className="muted"> · {ago(now - Number(keeper.last.time))}</span> : null}
            <span className="muted"> (son kurtar() işlemi)</span>
          </span>
        ) : (
          <span>

            <span className="muted"> · kalp atışı kaydı yok</span>
          </span>
        )}
      </div>
      {proofError ? <p className="hint warn">Kanıt verisi okunamadı ({proofError}); son okunan değerler gösteriliyor.</p> : null}
    </section>
  );
}

interface RowProps {
  icon: ReactNode;
  title: string;
  sub: string;
  kind: "manual" | "keeper";
  chainId: number;
  address: string;
  balance: string | null;
  stats: CallerStats;
  known: boolean;
  now: number | null;
}

function CallerRow({ icon, title, sub, kind, chainId, address, balance, stats, known, now }: RowProps) {
  return (
    <div className={`caller-row ${kind}`}>
      <div className="caller-icon">{icon}</div>
      <div className="caller-body">
        <div className="caller-title">
          <strong>{title}</strong> <span className="muted">· {sub}</span>
        </div>
        <div className="caller-facts">
          <AddressLink chainId={chainId} address={address} />
          <span className="num">{balance === null ? "—" : `${formatMon(balance)} MON`}</span>
          <span>
            kurtar(): <strong className="num">{known ? stats.rounds : "—"}</strong>
          </span>
        </div>
        <div className="caller-last">
          {stats.last ? (
            <>
              Son: <TxLink chainId={chainId} hash={stats.last.txHash} />
              {stats.last.time && now ? <span className="muted"> · {ago(now - Number(stats.last.time))}</span> : null}
            </>
          ) : (
            <span className="muted">{known ? "Bu sahnede kurtar() göndermedi" : "İmzacı verisi eksik"}</span>
          )}
        </div>
      </div>
    </div>
  );
}
