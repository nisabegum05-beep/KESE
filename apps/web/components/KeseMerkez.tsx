"use client";

import { useEffect, useRef, useState } from "react";
import { formatPrice8, formatTusd } from "@kese/shared/format";
import type { ApiState, EventDTO, StateDTO, TxPhase } from "@/lib/types";
import { ago, callerKind, nameOf, pct } from "@/lib/view";
import { TxLink } from "./TxLink";

/** Flat kilim-patterned pouch. The pattern stays on the body rim; the treasury panel above it is opaque. */
function PouchSvg() {
  return (
    <svg className="pouch-svg" viewBox="0 0 400 420" aria-hidden="true" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="kilimP" width="36" height="36" patternUnits="userSpaceOnUse">
          <rect width="36" height="36" fill="#a8322a" />
          <path d="M18 2l16 16-16 16L2 18z" fill="#1f2a44" />
          <path d="M18 8l10 10-10 10L8 18z" fill="#b8652f" />
          <path d="M18 13l5 5-5 5-5-5z" fill="#f6eedf" />
          <path d="M0 0l6 0-6 6zM36 0l-6 0 6 6zM0 36l6 0-6-6zM36 36l-6 0 6-6z" fill="#c89b2c" />
        </pattern>
      </defs>
      {/* neck ruffle */}
      <path d="M130 52c15-30 125-30 140 0l-18 52H148z" fill="url(#kilimP)" stroke="#2b1a12" strokeWidth="3" />
      {/* body */}
      <path
        d="M150 100C60 140 22 250 46 330c22 72 286 72 308 0 24-80-14-190-104-230z"
        fill="url(#kilimP)"
        stroke="#2b1a12"
        strokeWidth="3"
      />
      {/* drawstring with tassels */}
      <path d="M140 102c40 14 80 14 120 0" fill="none" stroke="#e8d2a8" strokeWidth="7" strokeLinecap="round" />
      <path d="M140 102c40 14 80 14 120 0" fill="none" stroke="#2b1a12" strokeWidth="1.5" strokeDasharray="4 5" />
      <path d="M150 106c-30 18-50 40-62 70M250 106c30 18 50 40 62 70" fill="none" stroke="#e8d2a8" strokeWidth="4" strokeLinecap="round" />
      <path d="M80 170l16 4-6 34-12-2z" fill="#b8652f" stroke="#2b1a12" strokeWidth="1.5" />
      <path d="M320 170l-16 4 6 34 12-2z" fill="#b8652f" stroke="#2b1a12" strokeWidth="1.5" />
    </svg>
  );
}

type NodeKey = "price" | "manual" | "repaid" | "keeper";

interface RingNode {
  key: NodeKey;
  title: string;
  value: string | null; // null = no event yet
  sub: string | null;
  txHash: string | null;
  stamp: string | null; // changes when a new receipt/event arrives
}

function latest<T extends EventDTO["kind"]>(events: EventDTO[], kind: T, pred: (e: Extract<EventDTO, { kind: T }>) => boolean = () => true) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i] as EventDTO;
    if (e.kind === kind && pred(e as Extract<EventDTO, { kind: T }>)) return e as Extract<EventDTO, { kind: T }>;
  }
  return null;
}

/** Nodes are built only from chain reads and decoded contract events. No timers, no fixed results. */
function ringNodes(s: StateDTO, events: EventDTO[], addresses: ApiState["addresses"], now: number, priceTx: string | null): RingNode[] {
  const manual = latest(events, "rescued", (e) => callerKind(e.caller, addresses) !== "keeper");
  const keeper = latest(events, "rescued", (e) => callerKind(e.caller, addresses) === "keeper");
  const repaid = latest(events, "repaid");
  return [
    {
      key: "price",
      title: "Test fiyatı",
      value: `${formatPrice8(s.price8)} $`,
      sub: `güncellendi ${ago(now - Number(s.priceUpdatedAt))}`,
      txHash: priceTx,
      stamp: s.priceUpdatedAt,
    },
    {
      key: "manual",
      title: "Yardım · elle",
      value: manual ? `${nameOf(s.members, manual.member)} ${formatTusd(manual.amount)} tUSD` : null,
      sub: manual ? `Tur ${manual.round}` : null,
      txHash: manual?.txHash ?? null,
      stamp: manual ? `${manual.txHash}:${manual.logIndex}` : null,
    },
    {
      key: "repaid",
      title: "Geri ödeme",
      value: repaid ? `${nameOf(s.members, repaid.member)} ${formatTusd(repaid.amount)} tUSD` : null,
      sub: repaid ? `kasa ${formatTusd(repaid.treasury)}` : null,
      txHash: repaid?.txHash ?? null,
      stamp: repaid ? `${repaid.txHash}:${repaid.logIndex}` : null,
    },
    {
      key: "keeper",
      title: "Bekçi yardımı",
      value: keeper ? `${nameOf(s.members, keeper.member)} ${formatTusd(keeper.amount)} tUSD` : null,
      sub: keeper ? `Tur ${keeper.round}` : null,
      txHash: keeper?.txHash ?? null,
      stamp: keeper ? `${keeper.txHash}:${keeper.logIndex}` : null,
    },
  ];
}

/** Remembers each node's stamp; a node glows for 4 s when its stamp changes after the first render. */
function useGlow(nodes: RingNode[]) {
  const seen = useRef<Map<NodeKey, string | null> | null>(null);
  const [glow, setGlow] = useState<Set<NodeKey>>(new Set());
  const sig = nodes.map((n) => `${n.key}=${n.stamp}`).join("|");
  useEffect(() => {
    if (seen.current === null) {
      seen.current = new Map(nodes.map((n) => [n.key, n.stamp]));
      return;
    }
    const changed = nodes.filter((n) => n.stamp !== null && seen.current?.get(n.key) !== n.stamp).map((n) => n.key);
    for (const n of nodes) seen.current.set(n.key, n.stamp);
    if (changed.length === 0) return;
    setGlow(new Set(changed));
    const t = setTimeout(() => setGlow(new Set()), 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return glow;
}

interface Props {
  chainId: number;
  s: StateDTO;
  events: EventDTO[];
  addresses: ApiState["addresses"];
  now: number;
  tx: TxPhase;
}

export function KeseMerkez({ chainId, s, events, addresses, now, tx }: Props) {
  const k0 = BigInt(s.k0);
  const treasury = BigInt(s.treasury);
  const scale = (k0 > treasury ? k0 : treasury) + k0 / 20n;
  const half = k0 / 2n;
  const used = BigInt(s.openRisk) + BigInt(s.realisedRisk);
  const budget = BigInt(s.riskBudget);
  const below = treasury * 2n < k0;

  // Price-drop receipts are known only for transactions sent from this page.
  const priceTx = tx.phase === "confirmed" && (tx.action === "priceDrop" || tx.action === "refreshPrice") ? tx.hash : null;
  const nodes = ringNodes(s, events, addresses, now, priceTx);
  const glow = useGlow(nodes);

  return (
    <div className="kese-merkez">
      <svg className="ring" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0 0L10 5L0 10z" fill="#8a6a52" />
          </marker>
        </defs>
        <path d="M22 14C40 2 60 2 78 14" className="ring-path" markerEnd="url(#arrow)" />
        <path d="M86 34C92 50 92 62 86 74" className="ring-path" markerEnd="url(#arrow)" />
        <path d="M78 92C60 100 40 100 22 92" className="ring-path" markerEnd="url(#arrow)" />
        <path d="M14 74C8 62 8 50 14 34" className="ring-path" markerEnd="url(#arrow)" />
      </svg>

      {nodes.map((n) => (
        <div key={n.key} className={`ring-node pos-${n.key} ${n.value ? "on" : "off"} ${glow.has(n.key) ? "glow" : ""}`}>
          <span className="ring-title">{n.title}</span>
          {n.value ? (
            <>
              <strong className="num">{n.value}</strong>
              {n.sub ? <span className="ring-sub num">{n.sub}</span> : null}
              {n.txHash ? <TxLink chainId={chainId} hash={n.txHash} compact /> : null}
            </>
          ) : (
            <span className="ring-sub">henüz yok</span>
          )}
        </div>
      ))}

      <div className="pouch">
        <PouchSvg />
        <div className="pouch-panel">
          <span className="eyebrow">Kasa</span>
          <span className="treasury-value num">
            {formatTusd(treasury)} <small>tUSD</small>
          </span>
          <div className="tbar" role="img" aria-label={`Kasa ${formatTusd(treasury)} tUSD; yarı çizgi ${formatTusd(half)}; K0 ${formatTusd(k0)}`}>
            <div className={`tbar-fill ${below ? "below" : ""}`} style={{ width: `${pct(treasury, scale)}%` }} />
            <div className="tmark half" style={{ left: `${pct(half, scale)}%` }}>
              <span>yarı {formatTusd(half)}</span>
            </div>
            <div className="tmark k0" style={{ left: `${pct(k0, scale)}%` }}>
              <span>K0 {formatTusd(k0)}</span>
            </div>
          </div>
          <p className="hint">Daha önce yardım alan üye, kasa yarı çizginin üstündeyse tekrar yardım alır.</p>
          <div className="risk-head">
            <span className="eyebrow">Ortak risk · K0×%10</span>
            <span className="num">
              {formatTusd(used)} / {formatTusd(budget)}
            </span>
          </div>
          <div className="meter">
            <div className="meter-fill red" style={{ width: `${pct(used, budget)}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}
