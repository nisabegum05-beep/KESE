"use client";

import { useCallback, useMemo, useRef } from "react";
import { formatHf, formatTusd } from "@kese/shared/format";
import { MEMBER_NAMES, type MemberName } from "@kese/shared/members";
import { useKese } from "@/hooks/useKese";
import { useProof } from "@/hooks/useProof";
import { DISPLAY_NAME } from "@/lib/names";
import type { EventDTO } from "@/lib/types";
import { callerKind, lastRepaid, lastRescue, memberChip, puppetSpeech } from "@/lib/view";
import { ActionPanel } from "./ActionPanel";
import { BekciKuklasi, type KeeperRescue } from "./BekciKuklasi";
import { CallerProof } from "./CallerProof";
import { DecisionFeed } from "./DecisionFeed";
import { HistoryCard, type HistoryExample } from "./HistoryCard";
import { KeseMerkez } from "./KeseMerkez";
import { KilimBand } from "./icons";
import { MemberCard } from "./MemberCard";
import { PreviewBox } from "./PreviewBox";
import { ErrorScreen, LoadingScreen } from "./StateScreens";
import { IntroStrip, TopBar } from "./TopBar";

/**
 * 1920×1080 single view (UstCubuk · GirisSorusu · 28/40/32 grid · 62/38 bottom strip · AltBilgi).
 * Every number comes from /api/state (chain reads, tara(), decoded logs) or /api/proof (tx signers, block times).
 */
export function Dashboard({ history }: { history: HistoryExample }) {
  const { data, loadError, tx, run, refresh } = useKese();
  const lastEvent = data?.events.at(-1);
  const { proof, error: proofError } = useProof(lastEvent ? `${lastEvent.txHash}:${lastEvent.logIndex}` : undefined);
  const pageRef = useRef<HTMLElement>(null);
  const homeRef = useRef<HTMLDivElement>(null);

  // Latest Yardım event signed by the keeper address (deployment record), if any.
  const keeperRescue = useMemo<KeeperRescue | null>(() => {
    if (!data) return null;
    const ev = [...data.events]
      .reverse()
      .find((e): e is Extract<EventDTO, { kind: "rescued" }> => e.kind === "rescued" && callerKind(e.caller, data.addresses) === "keeper");
    const m = ev && data.state.members.find((x) => x.address.toLowerCase() === ev.member.toLowerCase());
    if (!ev || !m) return null;
    return {
      key: `${ev.txHash}:${ev.logIndex}`,
      member: m.name,
      text: `Kurtar() gönderdim · ${DISPLAY_NAME[m.name]} ${formatTusd(ev.amount)} tUSD · HF ${formatHf(ev.hfBefore)} → ${formatHf(ev.hfAfter)}`,
      txHash: ev.txHash,
    };
  }, [data]);

  const speech = useCallback(
    (name: MemberName) => {
      const m = data?.state.members.find((x) => x.name === name);
      return m && data ? puppetSpeech(m, data.state.preview, data.state.k0, data.state.treasury) : "Bu üye için veri yok.";
    },
    [data],
  );

  if (!data) {
    return loadError ? <ErrorScreen error={loadError} onRetry={() => void refresh()} /> : <LoadingScreen />;
  }

  const { state: s, network, addresses, events } = data;
  const chainId = network.chainId;
  const busy = tx.phase === "pending";
  // Chain time: latest block timestamp when known, else the server's read time.
  const now = proof ? Number(proof.latestTime) : Math.floor(s.readAt / 1000);

  return (
    <main className="page" ref={pageRef}>
      <KilimBand />
      <TopBar
        chainId={chainId}
        kese={addresses.kese}
        s={s}
        now={now}
        busy={busy}
        connectionLost={loadError !== null}
        onRetry={() => void refresh()}
        onRefreshPrice={() => void run("refreshPrice")}
      />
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
                repaid={lastRepaid(m, events)}
                now={now}
                busy={busy}
                repaying={busy && tx.action === "repay" && tx.member === m.name}
                onRepay={() => void run("repay", m.name)}
              />
            );
          })}
        </section>

        <section className="col center" aria-label="Kese">
          <KeseMerkez chainId={chainId} s={s} events={events} addresses={addresses} now={now} tx={tx} />
          <ActionPanel chainId={chainId} s={s} tx={tx} run={(a, m) => void run(a, m)} />
          <PreviewBox s={s} members={s.members} />
        </section>

        <section className="col" aria-label="Çağıranlar">
          <CallerProof chainId={chainId} addresses={addresses} proof={proof} proofError={proofError} puppetHomeRef={homeRef} />
        </section>
      </div>

      <div className="bottom">
        <DecisionFeed chainId={chainId} events={events} members={s.members} k0={s.k0} addresses={addresses} />
        <HistoryCard h={history} />
      </div>

      <footer className="foot">
        Deneysel demo · yalnız testnet ve değersiz test tokenları · sigorta veya garanti değildir · 100 tUSD katkı kayıp riski taşır
      </footer>
      <KilimBand />

      <BekciKuklasi
        chainId={chainId}
        containerRef={pageRef}
        homeRef={homeRef}
        order={[...MEMBER_NAMES]}
        labels={DISPLAY_NAME}
        speech={speech}
        keeperRescue={keeperRescue}
      />
    </main>
  );
}
