"use client";

import { useKese } from "@/hooks/useKese";
import { useProof } from "@/hooks/useProof";
import { callerKind, lastRescue, memberChip } from "@/lib/view";
import { ActionPanel } from "./ActionPanel";
import { CallerProof } from "./CallerProof";
import { DecisionFeed } from "./DecisionFeed";
import { HistoryCard, type HistoryExample } from "./HistoryCard";
import { KilimBand } from "./icons";
import { MemberCard } from "./MemberCard";
import { PreviewBox } from "./PreviewBox";
import { ErrorScreen, LoadingScreen } from "./StateScreens";
import { IntroStrip, TopBar } from "./TopBar";
import { TreasuryPanel } from "./TreasuryPanel";

/**
 * 1920×1080 single-view layout:
 *   top bar · intro strip · [members | treasury + actions + tara() | two callers] · [decision feed | history] · footer
 * Every number comes from /api/state (chain reads, tara(), decoded logs) or /api/proof (tx signers, block times).
 */
export function Dashboard({ history }: { history: HistoryExample }) {
  const { data, loadError, tx, run, refresh } = useKese();
  const lastEvent = data?.events.at(-1);
  const { proof, error: proofError } = useProof(lastEvent ? `${lastEvent.txHash}:${lastEvent.logIndex}` : undefined);

  if (!data) {
    return loadError ? <ErrorScreen error={loadError} onRetry={() => void refresh()} /> : <LoadingScreen />;
  }

  const { state: s, network, addresses, events } = data;
  const chainId = network.chainId;
  const busy = tx.phase === "pending";
  // Chain time: latest block timestamp when known, else the server's read time.
  const now = proof ? Number(proof.latestTime) : Math.floor(s.readAt / 1000);

  return (
    <main className="page">
      <KilimBand />
      <TopBar chainId={chainId} kese={addresses.kese} s={s} now={now} connectionLost={loadError !== null} onRetry={() => void refresh()} />
      <IntroStrip />

      <div className="grid">
        <section className="col members" aria-label="Üyeler">
          {s.members.map((m) => {
            const rescue = lastRescue(m, events);
            return (
              <MemberCard
                key={m.name}
                chainId={chainId}
                member={m}
                chip={memberChip(m, s.preview, s.k0, s.treasury)}
                rescue={rescue}
                rescueCaller={rescue ? callerKind(rescue.caller, addresses) : null}
                now={now}
                busy={busy}
                repaying={busy && tx.action === "repay" && tx.member === m.name}
                onRepay={() => void run("repay", m.name)}
              />
            );
          })}
        </section>

        <section className="col center" aria-label="Kasa ve kurallar">
          <TreasuryPanel s={s} />
          <ActionPanel chainId={chainId} s={s} tx={tx} run={(a, m) => void run(a, m)} />
          <PreviewBox s={s} members={s.members} />
        </section>

        <section className="col" aria-label="Çağıranlar">
          <CallerProof chainId={chainId} addresses={addresses} proof={proof} proofError={proofError} />
        </section>
      </div>

      <div className="bottom">
        <DecisionFeed chainId={chainId} events={events} members={s.members} k0={s.k0} addresses={addresses} />
        <HistoryCard h={history} />
      </div>

      <footer className="foot">
        Deneysel demo. Yalnız Monad testnet ve değersiz test tokenları. Sigorta veya garantili kurtarma değildir. 100 tUSD katkı
        kayıp riski taşır.
      </footer>
      <KilimBand />
    </main>
  );
}
